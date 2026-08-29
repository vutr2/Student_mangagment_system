export async function writeAuditLog(supabaseAdmin, { changedBy, centerId, action, targetTable = null, targetId = null, note = null }) {
  try {
    await supabaseAdmin.from('audit_logs').insert({
      center_id:    centerId,
      changed_by:   changedBy,
      action,
      target_table: targetTable,
      target_id:    targetId,
      note,
    });
  } catch {
    // Non-blocking — audit log failure should not break the main operation
  }
}
