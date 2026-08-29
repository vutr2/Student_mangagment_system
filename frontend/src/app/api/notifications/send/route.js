import { supabaseAdmin } from '@/lib/db';
import { requirePermission } from '@/lib/apiHelpers';

const VALID_ROLES = ['admin', 'sub_admin', 'teacher', 'parent', 'student'];

export async function POST(request) {
  const { user, error: authError } = await requirePermission('send_notifications');
  if (authError) return authError;

  const { message, roles } = await request.json();

  if (!message?.trim()) {
    return Response.json({ error: 'Nội dung thông báo không được trống' }, { status: 400 });
  }
  if (!Array.isArray(roles) || roles.length === 0) {
    return Response.json({ error: 'Cần chọn ít nhất một nhóm người nhận' }, { status: 400 });
  }
  const invalidRoles = roles.filter((r) => !VALID_ROLES.includes(r));
  if (invalidRoles.length > 0) {
    return Response.json({ error: `Vai trò không hợp lệ: ${invalidRoles.join(', ')}` }, { status: 400 });
  }

  // Fetch all user IDs for the selected roles (exclude the sender)
  const { data: recipients, error: recipientError } = await supabaseAdmin
    .from('users')
    .select('id')
    .in('role', roles)
    .neq('id', user.id);

  if (recipientError) return Response.json({ error: recipientError.message }, { status: 500 });
  if (!recipients || recipients.length === 0) {
    return Response.json({ error: 'Không tìm thấy người nhận nào' }, { status: 404 });
  }

  const notifications = recipients.map((r) => ({
    user_id: r.id,
    type:    'announcement',
    message: message.trim(),
  }));

  const { error: insertError } = await supabaseAdmin
    .from('notifications')
    .insert(notifications);

  if (insertError) return Response.json({ error: insertError.message }, { status: 500 });

  return Response.json({ ok: true, sent: recipients.length });
}
