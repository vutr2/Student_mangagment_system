import { supabaseAdmin } from '@/lib/db';
import { requireCenterSession } from '@/lib/apiHelpers';
import { setFeatureEnabled } from '@/lib/centerConfig';
import { writeAuditLog } from '@/lib/auditLog';

export async function PATCH(request) {
  const { user, error: authError, centerId } = await requireCenterSession(['admin']);
  if (authError) return authError;

  const { feature, enabled } = await request.json();

  try {
    const center = await setFeatureEnabled(supabaseAdmin, centerId, feature, Boolean(enabled));

    await writeAuditLog(supabaseAdmin, {
      changedBy: user.id,
      centerId,
      action: enabled ? 'enable_feature' : 'disable_feature',
      targetTable: 'centers',
      targetId: centerId,
      note: feature,
    });

    return Response.json({ center });
  } catch (err) {
    return Response.json({ error: err.message }, { status: 400 });
  }
}
