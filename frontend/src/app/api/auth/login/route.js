import { cookies } from 'next/headers';
import bcrypt from 'bcryptjs';
import { supabaseAdmin } from '@/lib/db';
import { signToken } from '@/lib/session';

async function findUser(slug, username) {
  const normalizedUsername = username.trim().toUpperCase();

  // No slug entered → only super_admin (platform founder, no center) can match.
  // Stopgap until a dedicated /platform/login exists (Sprint 1 step 5).
  if (!slug) {
    const { data: user } = await supabaseAdmin
      .from('users')
      .select('id, username, name, role, password_hash, profile_completed, center_id')
      .is('center_id', null)
      .eq('role', 'super_admin')
      .eq('username', normalizedUsername)
      .maybeSingle();
    return { user, centerError: null };
  }

  const { data: center, error: centerErr } = await supabaseAdmin
    .from('centers')
    .select('id, status, plan, trial_ends_at')
    .eq('slug', slug.trim().toLowerCase())
    .maybeSingle();

  if (centerErr || !center) {
    return { user: null, centerError: 'Không tìm thấy trung tâm với mã này' };
  }
  if (center.status === 'suspended') {
    return { user: null, centerError: 'Trung tâm đã bị tạm ngưng. Vui lòng liên hệ để gia hạn.' };
  }
  if (center.plan === 'trial' && center.trial_ends_at && new Date(center.trial_ends_at) < new Date()) {
    return { user: null, centerError: 'Thời gian dùng thử đã hết hạn. Vui lòng liên hệ để nâng cấp gói.' };
  }

  const { data: user } = await supabaseAdmin
    .from('users')
    .select('id, username, name, role, password_hash, profile_completed, center_id')
    .eq('center_id', center.id)
    .eq('username', normalizedUsername)
    .maybeSingle();

  return { user, centerError: null };
}

export async function POST(request) {
  const { slug, username, password } = await request.json();

  if (!username || !password) {
    return Response.json({ error: 'Vui lòng nhập tên đăng nhập và mật khẩu' }, { status: 400 });
  }

  const { user, centerError } = await findUser(slug, username);
  if (centerError) {
    return Response.json({ error: centerError }, { status: 401 });
  }
  if (!user) {
    return Response.json({ error: 'Tên đăng nhập hoặc mật khẩu không đúng' }, { status: 401 });
  }

  const valid = await bcrypt.compare(password, user.password_hash);
  if (!valid) {
    return Response.json({ error: 'Tên đăng nhập hoặc mật khẩu không đúng' }, { status: 401 });
  }

  let permissions = [];
  if (user.role === 'sub_admin') {
    const { data: perms } = await supabaseAdmin
      .from('sub_admin_permissions')
      .select('permission')
      .eq('user_id', user.id);
    permissions = (perms ?? []).map((p) => p.permission);
  }

  const payload = {
    id: user.id,
    username: user.username,
    name: user.name,
    role: user.role,
    center_id: user.center_id,
    profile_completed: user.profile_completed,
    permissions,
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
