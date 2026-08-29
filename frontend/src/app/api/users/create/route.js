import bcrypt from 'bcryptjs';
import { supabaseAdmin } from '@/lib/db';
import { requirePermission } from '@/lib/apiHelpers';

export async function POST(request) {
  const { error: authError } = await requirePermission('manage_users');
  if (authError) return authError;

  const { username, password, role } = await request.json();

  if (!username || !password || !role) {
    return Response.json({ error: 'Mã học viên, mật khẩu và vai trò là bắt buộc' }, { status: 400 });
  }

  const validRoles = ['admin', 'sub_admin', 'teacher', 'parent', 'student'];
  if (!validRoles.includes(role)) {
    return Response.json({ error: 'Invalid role' }, { status: 400 });
  }

  const password_hash = await bcrypt.hash(password, 10);

  const { data, error } = await supabaseAdmin
    .from('users')
    .insert({ username: username.trim().toUpperCase(), password_hash, role, profile_completed: false })
    .select('id, username, role, profile_completed')
    .single();

  if (error) {
    if (error.code === '23505') {
      return Response.json({ error: 'Mã học viên đã tồn tại' }, { status: 409 });
    }
    return Response.json({ error: error.message }, { status: 500 });
  }

  return Response.json({ data });
}
