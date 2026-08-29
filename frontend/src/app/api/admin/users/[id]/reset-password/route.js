import bcrypt from 'bcryptjs';
import { supabaseAdmin } from '@/lib/db';
import { requireCenterSession } from '@/lib/apiHelpers';

export async function PATCH(request, { params }) {
  const { error: authError, centerId } = await requireCenterSession(['admin', 'sub_admin']);
  if (authError) return authError;

  const { id: rawId } = await params;
  const id = parseInt(rawId, 10);

  const { newPassword } = await request.json();

  if (!newPassword || newPassword.length < 6) {
    return Response.json({ error: 'Mật khẩu phải có ít nhất 6 ký tự' }, { status: 400 });
  }

  const password_hash = await bcrypt.hash(newPassword, 10);

  // Ownership check baked into the WHERE clause: a target from another
  // center simply matches zero rows instead of leaking whether it exists.
  const { data, error } = await supabaseAdmin
    .from('users')
    .update({ password_hash })
    .eq('id', id)
    .eq('center_id', centerId)
    .select('id')
    .maybeSingle();

  if (error) return Response.json({ error: error.message }, { status: 500 });
  if (!data) return Response.json({ error: 'Không tìm thấy tài khoản' }, { status: 404 });

  return Response.json({ ok: true });
}
