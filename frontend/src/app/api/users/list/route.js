import { supabaseAdmin } from '@/lib/db';
import { requireCenterSession } from '@/lib/apiHelpers';

export async function GET(request) {
  const { error: authError, centerId } = await requireCenterSession();
  if (authError) return authError;

  const { searchParams } = new URL(request.url);
  const page  = Math.max(0, parseInt(searchParams.get('page')  ?? '0', 10));
  const limit = Math.min(100, parseInt(searchParams.get('limit') ?? '50', 10));
  const role  = searchParams.get('role');

  let query = supabaseAdmin
    .from('users')
    .select('id, name, username, role')
    .eq('center_id', centerId)
    .order('role')
    .order('name')
    .range(page * limit, (page + 1) * limit - 1);

  if (role) query = query.eq('role', role);

  const { data, error } = await query;

  if (error) return Response.json({ error: error.message }, { status: 500 });

  return Response.json({ data, page, limit, hasMore: data.length === limit });
}
