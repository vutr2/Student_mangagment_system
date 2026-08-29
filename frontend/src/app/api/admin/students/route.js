import bcrypt from 'bcryptjs';
import { supabaseAdmin } from '@/lib/db';
import { requireAuth } from '@/lib/apiHelpers';

export async function POST(request) {
  const { error: authError } = await requireAuth(['admin']);
  if (authError) return authError;

  const { username, password } = await request.json();

  if (!username?.trim() || !password?.trim()) {
    return Response.json({ error: 'username và password là bắt buộc' }, { status: 400 });
  }

  const password_hash = await bcrypt.hash(password.trim(), 10);

  const { data, error } = await supabaseAdmin
    .from('users')
    .insert({
      username:         username.trim().toUpperCase(),
      password_hash,
      role:             'student',
      profile_completed: false,
    })
    .select('id, username')
    .single();

  if (error) {
    if (error.code === '23505') return Response.json({ error: 'Mã học viên đã tồn tại' }, { status: 409 });
    return Response.json({ error: error.message }, { status: 500 });
  }

  return Response.json({ data }, { status: 201 });
}
