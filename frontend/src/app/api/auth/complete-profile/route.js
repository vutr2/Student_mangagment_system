import { cookies } from 'next/headers';
import { supabaseAdmin } from '@/lib/db';
import { requireCenterSession } from '@/lib/apiHelpers';
import { signToken } from '@/lib/session';

async function upsertParent(studentId, relation, fields) {
  const row = { student_id: studentId, relation, ...fields };
  const { data: existing } = await supabaseAdmin
    .from('student_parents')
    .select('id')
    .eq('student_id', studentId)
    .eq('relation', relation)
    .single();
  if (existing) {
    await supabaseAdmin.from('student_parents').update(row).eq('id', existing.id);
  } else {
    await supabaseAdmin.from('student_parents').insert(row);
  }
}

export async function POST(request) {
  const { user: sessionUser, centerId, error: authError } = await requireCenterSession();
  if (authError) return authError;

  const {
    name, dob, cccd, address, phone, children,
    email, cccd_issue_date, school_class, school_name,
    parent_relation, parent_name, parent_phone,
    registered_course, entry_score, entry_test_date, expected_end_date, counselor, registration_notes,
    ielts_target, ielts_target_date, study_goal,
  } = await request.json();

  if (!name || !name.trim()) {
    return Response.json({ error: 'Họ tên là bắt buộc' }, { status: 400 });
  }

  // Parents must declare at least one child
  if (sessionUser.role === 'parent') {
    const validChildren = (children ?? []).filter(c => c.name?.trim() && c.dob && c.code?.trim());
    if (validChildren.length === 0) {
      return Response.json({ error: 'Phụ huynh phải khai báo ít nhất một con' }, { status: 400 });
    }
  }

  const updateFields = {
    name: name.trim(),
    dob: dob || null,
    cccd: cccd?.trim() || null,
    address: address?.trim() || null,
    phone: phone?.trim() || null,
    profile_completed: true,
  };

  if (sessionUser.role === 'parent') {
    updateFields.cccd_issue_date = cccd_issue_date || null;
  }

  if (sessionUser.role === 'student') {
    updateFields.email              = email?.trim()              || null;
    updateFields.cccd_issue_date    = cccd_issue_date            || null;
    updateFields.school_class       = school_class?.trim()       || null;
    updateFields.school_name        = school_name?.trim()        || null;
    updateFields.registered_course  = registered_course?.trim()  || null;
    updateFields.entry_score        = entry_score != null && entry_score !== '' ? Number(entry_score) : null;
    updateFields.entry_test_date    = entry_test_date            || null;
    updateFields.expected_end_date  = expected_end_date          || null;
    updateFields.counselor          = counselor?.trim()          || null;
    updateFields.registration_notes = registration_notes?.trim() || null;
    updateFields.ielts_target       = ielts_target != null && ielts_target !== '' ? Number(ielts_target) : null;
    updateFields.ielts_target_date  = ielts_target_date || null;
    updateFields.study_goal         = study_goal?.trim() || null;
  }

  const { data, error } = await supabaseAdmin
    .from('users')
    .update(updateFields)
    .eq('id', sessionUser.id)
    .select('id, username, name, role, profile_completed')
    .single();

  if (error) return Response.json({ error: error.message }, { status: 500 });

  // Save parent info for students
  if (sessionUser.role === 'student' && parent_name?.trim()) {
    const parentRow = {
      student_id:  sessionUser.id,
      relation:    parent_relation || 'father',
      name:        parent_name.trim(),
      phone:       parent_phone?.trim() || null,
    };
    const { data: existing } = await supabaseAdmin
      .from('student_parents')
      .select('id')
      .eq('student_id', sessionUser.id)
      .eq('relation', parentRow.relation)
      .single();
    if (existing) {
      await supabaseAdmin.from('student_parents').update(parentRow).eq('id', existing.id);
    } else {
      await supabaseAdmin.from('student_parents').insert(parentRow);
    }
  }

  // Save children for parents + per-child details
  if (sessionUser.role === 'parent' && Array.isArray(children)) {
    const validChildren = children.filter(c => c.name?.trim() && c.dob && c.code?.trim());

    await supabaseAdmin.from('parent_children').delete().eq('parent_id', sessionUser.id);
    if (validChildren.length) {
      const rows = validChildren.map(c => ({
        parent_id:  sessionUser.id,
        child_name: c.name.trim(),
        child_dob:  c.dob,
        child_code: c.code.trim().toUpperCase(),
      }));
      const { error: childErr } = await supabaseAdmin.from('parent_children').insert(rows);
      if (childErr) return Response.json({ error: childErr.message }, { status: 500 });
    }

    // Per-child: save bố/mẹ contact + enrollment + fee payments
    for (const child of validChildren) {
      const code = child.code.trim().toUpperCase();

      // Resolve student_id from child_code — scoped to the parent's own
      // center, since usernames are only unique per-center and a code that
      // happens to also exist in another center must never resolve there.
      const { data: studentUser } = await supabaseAdmin
        .from('users')
        .select('id')
        .eq('username', code)
        .eq('center_id', centerId)
        .maybeSingle();
      if (!studentUser) continue;
      const studentId = studentUser.id;

      // Upsert bố
      if (child.father_name?.trim() || child.father_phone?.trim()) {
        await upsertParent(studentId, 'father', {
          name:            child.father_name?.trim()           || null,
          phone:           child.father_phone?.trim()          || null,
          cccd:            child.father_cccd?.trim()           || null,
          cccd_issue_date: child.father_cccd_issue_date        || null,
        });
      }

      // Upsert mẹ
      if (child.mother_name?.trim() || child.mother_phone?.trim()) {
        await upsertParent(studentId, 'mother', {
          name:            child.mother_name?.trim()           || null,
          phone:           child.mother_phone?.trim()          || null,
          cccd:            child.mother_cccd?.trim()           || null,
          cccd_issue_date: child.mother_cccd_issue_date        || null,
        });
      }

      // Find active enrollment
      const { data: enrollment } = await supabaseAdmin
        .from('enrollments')
        .select('id')
        .eq('student_id', studentId)
        .eq('status', 'active')
        .order('start_date', { ascending: false })
        .limit(1)
        .single();

      if (enrollment) {
        // Update enrollment meta
        const enrollUpdate = {};
        if (child.counselor?.trim())  enrollUpdate.counselor  = child.counselor.trim();
        if (child.notes?.trim())      enrollUpdate.notes      = child.notes.trim();
        if (child.total_fee !== '')   enrollUpdate.total_fee  = Number(child.total_fee) || null;
        if (Object.keys(enrollUpdate).length) {
          await supabaseAdmin.from('enrollments').update(enrollUpdate).eq('id', enrollment.id);
        }

        // Insert fee payments
        if (Array.isArray(child.payments) && child.payments.length > 0) {
          // Get current max sequence
          const { data: lastPay } = await supabaseAdmin
            .from('fee_payments')
            .select('sequence')
            .eq('enrollment_id', enrollment.id)
            .order('sequence', { ascending: false })
            .limit(1)
            .single();
          let seq = (lastPay?.sequence ?? 0) + 1;

          const payRows = child.payments
            .filter(p => p.amount && p.paid_date)
            .map(p => ({
              enrollment_id: enrollment.id,
              sequence:      seq++,
              amount:        Number(p.amount),
              receipt_code:  p.receipt_code?.trim() || null,
              method:        p.method || 'cash',
              paid_date:     p.paid_date,
            }));
          if (payRows.length) {
            await supabaseAdmin.from('fee_payments').insert(payRows);
          }
        }
      }
    }
  }

  const newPayload = {
    id: data.id,
    username: data.username,
    name: data.name,
    role: data.role,
    profile_completed: true,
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
