import { cookies } from 'next/headers';
import { supabaseAdmin } from '@/lib/db';
import { requireAuth } from '@/lib/apiHelpers';
import { signToken } from '@/lib/session';

export async function GET() {
  const { user: sessionUser, error: authError } = await requireAuth();
  if (authError) return authError;

  const { data, error } = await supabaseAdmin
    .from('users')
    .select('id, username, name, role, dob, cccd, cccd_issue_date, address, phone, email, school_class, school_name, profile_completed, registered_course, entry_score, entry_test_date, expected_end_date, counselor, registration_notes, ielts_target, ielts_target_date, study_goal')
    .eq('id', sessionUser.id)
    .single();

  if (error) return Response.json({ error: error.message }, { status: 500 });

  // For parents, also fetch declared children
  let children = [];
  if (data.role === 'parent') {
    const { data: rows } = await supabaseAdmin
      .from('parent_children')
      .select('child_name, child_dob, child_code')
      .eq('parent_id', sessionUser.id);
    children = (rows ?? []).map(r => ({ name: r.child_name, dob: r.child_dob, code: r.child_code }));
  }

  return Response.json({ data: { ...data, children } });
}

export async function PATCH(request) {
  const { user: sessionUser, error: authError } = await requireAuth();
  if (authError) return authError;

  // Students cannot edit profile after completing it
  if (sessionUser.role === 'student' && sessionUser.profile_completed) {
    return Response.json({ error: 'Học viên không thể sửa hồ sơ sau khi đã xác nhận' }, { status: 403 });
  }

  const { name, dob, cccd, address, phone, children } = await request.json();

  if (!name || !name.trim()) {
    return Response.json({ error: 'Họ tên là bắt buộc' }, { status: 400 });
  }

  if (sessionUser.role === 'parent') {
    const validChildren = (children ?? []).filter(c => c.name?.trim() && c.dob && c.code?.trim());
    if (validChildren.length === 0) {
      return Response.json({ error: 'Phụ huynh phải khai báo ít nhất một con' }, { status: 400 });
    }
  }

  const { data, error } = await supabaseAdmin
    .from('users')
    .update({
      name: name.trim(),
      dob: dob || null,
      cccd: cccd?.trim() || null,
      address: address?.trim() || null,
      phone: phone?.trim() || null,
    })
    .eq('id', sessionUser.id)
    .select('id, username, name, role, profile_completed')
    .single();

  if (error) return Response.json({ error: error.message }, { status: 500 });

  // Update children for parents
  if (sessionUser.role === 'parent' && Array.isArray(children)) {
    await supabaseAdmin.from('parent_children').delete().eq('parent_id', sessionUser.id);
    const rows = children
      .filter(c => c.name?.trim() && c.dob && c.code?.trim())
      .map(c => ({
        parent_id: sessionUser.id,
        child_name: c.name.trim(),
        child_dob: c.dob,
        child_code: c.code.trim().toUpperCase(),
      }));
    if (rows.length) {
      const { error: childErr } = await supabaseAdmin.from('parent_children').insert(rows);
      if (childErr) return Response.json({ error: childErr.message }, { status: 500 });
    }
  }

  // Re-sign token with updated name
  const newPayload = {
    id: data.id,
    username: data.username,
    name: data.name,
    role: data.role,
    profile_completed: data.profile_completed,
  };
  const token = signToken(newPayload);
  const cookieStore = await cookies();
  cookieStore.set('session', token, {
    httpOnly: true,
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
    sameSite: 'lax',
  });

  return Response.json({ user: newPayload });
}
