import { cookies } from 'next/headers';
import bcrypt from 'bcryptjs';
import { supabaseAdmin } from '@/lib/db';
import { signToken } from '@/lib/session';
import { writeAuditLog } from '@/lib/auditLog';

const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const TRIAL_DAYS = 14;

// Self-serve tenant creation: a new center + its first admin account, in one
// step. Auto-logs the admin in afterwards (same cookie as /api/auth/login).
//
// No username-uniqueness check needed here: users.username is UNIQUE per
// center, and this always inserts into a brand-new center with zero existing
// users, so any username is available by construction.
export async function POST(request) {
  const body = await request.json();
  const centerName = (body.center_name || '').trim();
  const slug = (body.slug || '').trim().toLowerCase();
  const adminName = (body.admin_name || '').trim();
  const username = (body.username || '').trim().toUpperCase();
  const password = body.password || '';

  if (!centerName || !slug || !username || !password) {
    return Response.json({ error: 'Vui lòng điền đầy đủ thông tin' }, { status: 400 });
  }
  if (!SLUG_RE.test(slug)) {
    return Response.json({ error: 'Slug chỉ gồm chữ thường, số và dấu gạch ngang (VD: abc-english)' }, { status: 400 });
  }
  if (password.length < 6) {
    return Response.json({ error: 'Mật khẩu cần ít nhất 6 ký tự' }, { status: 400 });
  }

  const { data: existingSlug } = await supabaseAdmin
    .from('centers')
    .select('id')
    .eq('slug', slug)
    .maybeSingle();
  if (existingSlug) {
    return Response.json({ error: 'Slug này đã được dùng, vui lòng chọn slug khác' }, { status: 409 });
  }

  const trialEndsAt = new Date();
  trialEndsAt.setDate(trialEndsAt.getDate() + TRIAL_DAYS);

  const { data: center, error: centerErr } = await supabaseAdmin
    .from('centers')
    .insert({
      name: centerName,
      slug,
      plan: 'trial',
      status: 'active',
      trial_ends_at: trialEndsAt.toISOString().slice(0, 10),
    })
    .select('id')
    .single();
  if (centerErr) {
    return Response.json({ error: centerErr.message }, { status: 500 });
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const { data: adminUser, error: userErr } = await supabaseAdmin
    .from('users')
    .insert({
      center_id: center.id,
      username,
      password_hash: passwordHash,
      role: 'admin',
      name: adminName || centerName,
      profile_completed: true,
    })
    .select('id, username, name, role, profile_completed')
    .single();
  if (userErr) {
    // Roll back the center row so a failed signup doesn't leave an orphan tenant.
    await supabaseAdmin.from('centers').delete().eq('id', center.id);
    return Response.json({ error: userErr.message }, { status: 500 });
  }

  await writeAuditLog(supabaseAdmin, {
    changedBy: adminUser.id,
    centerId: center.id,
    action: 'center_signup',
    targetTable: 'centers',
    targetId: center.id,
    note: `center="${centerName}" slug=${slug}`,
  });

  const payload = {
    id: adminUser.id,
    username: adminUser.username,
    name: adminUser.name,
    role: adminUser.role,
    center_id: center.id,
    profile_completed: adminUser.profile_completed,
    permissions: [],
  };
  const token = signToken(payload);
  const cookieStore = await cookies();
  cookieStore.set('session', token, {
    httpOnly: true,
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
    sameSite: 'lax',
  });

  return Response.json({ user: payload });
}
