import { supabaseAdmin } from '@/lib/db';
import { requireCenterSession } from '@/lib/apiHelpers';

export async function DELETE(request, { params }) {
  const { error: authError, centerId } = await requireCenterSession(['admin']);
  if (authError) return authError;

  const { id } = await params;
  const userId = parseInt(id, 10);

  // Ownership check: only proceed if this id actually belongs to the
  // caller's own center. Everything below is scoped by userId, which is
  // now confirmed in-tenant.
  const { data: target } = await supabaseAdmin
    .from('users')
    .select('id')
    .eq('id', userId)
    .eq('center_id', centerId)
    .maybeSingle();
  if (!target) {
    return Response.json({ error: 'Không tìm thấy tài khoản' }, { status: 404 });
  }

  // Nullify reviewed_by in score_feedback (nullable FK, no cascade)
  await supabaseAdmin
    .from('score_feedback')
    .update({ reviewed_by: null })
    .eq('reviewed_by', userId);

  // Delete audit_logs authored by this user (NOT NULL FK, no cascade)
  await supabaseAdmin
    .from('audit_logs')
    .delete()
    .eq('changed_by', userId);

  // Delete the user — all other tables cascade automatically
  const { error } = await supabaseAdmin
    .from('users')
    .delete()
    .eq('id', userId);

  if (error) return Response.json({ error: error.message }, { status: 500 });

  return Response.json({ ok: true });
}
