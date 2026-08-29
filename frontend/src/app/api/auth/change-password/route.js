import { supabaseAdmin } from '@/lib/db';
import { requireAuth } from '@/lib/apiHelpers';
import bcrypt from 'bcryptjs';

export async function POST(request) {
  const { user: sessionUser, error: authError } = await requireAuth();
  if (authError) return authError;

  const { currentPassword, newPassword } = await request.json();

  if (!currentPassword || !newPassword) {
    return Response.json({ error: 'Vui lòng điền đầy đủ thông tin' }, { status: 400 });
  }
  if (newPassword.length < 6) {
    return Response.json({ error: 'Mật khẩu mới phải có ít nhất 6 ký tự' }, { status: 400 });
  }

  // Fetch current password hash
  const { data: user, error } = await supabaseAdmin
    .from('users')
    .select('password_hash')
    .eq('id', sessionUser.id)
    .single();

  if (error || !user) return Response.json({ error: 'Không tìm thấy tài khoản' }, { status: 404 });

  const valid = await bcrypt.compare(currentPassword, user.password_hash);
  if (!valid) return Response.json({ error: 'Mật khẩu hiện tại không đúng' }, { status: 400 });

  const newHash = await bcrypt.hash(newPassword, 10);
  const { error: updateErr } = await supabaseAdmin
    .from('users')
    .update({ password_hash: newHash })
    .eq('id', sessionUser.id);

  if (updateErr) return Response.json({ error: updateErr.message }, { status: 500 });

  return Response.json({ message: 'Đổi mật khẩu thành công' });
}
