import { supabaseAdmin } from '@/lib/db';
import { requireCenterSession } from '@/lib/apiHelpers';
import { writeAuditLog } from '@/lib/auditLog';

export async function DELETE(request) {
  const { error: authError, user, centerId } = await requireCenterSession(['admin']);
  if (authError) return authError;

  const { ids } = await request.json();

  if (!Array.isArray(ids) || ids.length === 0) {
    return Response.json({ error: 'Không có tài khoản nào được chọn' }, { status: 400 });
  }
  if (ids.length > 200) {
    return Response.json({ error: 'Tối đa 200 tài khoản mỗi lần xoá' }, { status: 400 });
  }

  // Ownership check: only ever delete ids that actually belong to the
  // caller's own center — silently drop any requested id that doesn't.
  const { data: owned } = await supabaseAdmin
    .from('users')
    .select('id')
    .eq('center_id', centerId)
    .in('id', ids);
  const ownedIds = (owned ?? []).map((u) => u.id);

  if (ownedIds.length === 0) {
    return Response.json({ error: 'Không tìm thấy tài khoản nào thuộc trung tâm của bạn' }, { status: 404 });
  }

  // Nullify reviewed_by in score_feedback (nullable FK, no cascade)
  await supabaseAdmin
    .from('score_feedback')
    .update({ reviewed_by: null })
    .in('reviewed_by', ownedIds);

  // Delete audit_logs for these users (NOT NULL FK, no cascade)
  await supabaseAdmin
    .from('audit_logs')
    .delete()
    .in('changed_by', ownedIds);

  // Bulk delete — all other tables cascade automatically
  const { error } = await supabaseAdmin
    .from('users')
    .delete()
    .in('id', ownedIds);

  if (error) return Response.json({ error: error.message }, { status: 500 });

  await writeAuditLog(supabaseAdmin, {
    changedBy: user.id,
    centerId,
    action: 'delete_accounts',
    targetTable: 'users',
    note: `Xoá ${ownedIds.length} tài khoản: ${ownedIds.join(', ')}`,
  });

  return Response.json({ ok: true, deleted: ownedIds.length });
}
