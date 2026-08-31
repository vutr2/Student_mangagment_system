import { supabaseAdmin } from '@/lib/db';
import { requireCenterSession } from '@/lib/apiHelpers';
import { getCenterState } from '@/lib/centerConfig';
import { FEATURES } from '@/lib/features';

export async function GET() {
  const { error: authError, centerId } = await requireCenterSession(['admin']);
  if (authError) return authError;

  try {
    const center = await getCenterState(supabaseAdmin, centerId);
    return Response.json({ center, availableFeatures: FEATURES });
  } catch (err) {
    return Response.json({ error: err.message }, { status: 500 });
  }
}
