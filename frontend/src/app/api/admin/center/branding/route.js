import { supabaseAdmin } from '@/lib/db';
import { requireCenterSession } from '@/lib/apiHelpers';
import { updateBranding } from '@/lib/centerConfig';
import { writeAuditLog } from '@/lib/auditLog';

export async function PATCH(request) {
  const { user, error: authError, centerId } = await requireCenterSession(['admin']);
  if (authError) return authError;

  const body = await request.json();

  try {
    const center = await updateBranding(supabaseAdmin, centerId, {
      name: body.name,
      primary_color: body.primary_color,
      logo_url: body.logo_url,
    });

    await writeAuditLog(supabaseAdmin, {
      changedBy: user.id,
      centerId,
      action: 'update_branding',
      targetTable: 'centers',
      targetId: centerId,
      note: JSON.stringify(body),
    });

    return Response.json({ center });
  } catch (err) {
    return Response.json({ error: err.message }, { status: 400 });
  }
}
