import { supabaseAdmin } from '@/lib/db';
import { requirePermission } from '@/lib/apiHelpers';
import { writeAuditLog } from '@/lib/auditLog';

export async function DELETE(request) {
  const { user, error: authError } = await requirePermission('manage_classes');
  if (authError) return authError;

  const { ids } = await request.json();

  if (!Array.isArray(ids) || ids.length === 0) {
    return Response.json({ error: 'Chưa chọn lớp nào' }, { status: 400 });
  }
  if (ids.length > 100) {
    return Response.json({ error: 'Tối đa 100 lớp mỗi lần xoá' }, { status: 400 });
  }

  const { error } = await supabaseAdmin
    .from('classes')
    .delete()
    .in('id', ids);

  if (error) return Response.json({ error: error.message }, { status: 500 });

  await writeAuditLog(supabaseAdmin, {
    changedBy: user.id,
    action: 'delete_classes',
    targetTable: 'classes',
    note: `Xoá ${ids.length} lớp: ${ids.join(', ')}`,
  });

  return Response.json({ ok: true, deleted: ids.length });
}
