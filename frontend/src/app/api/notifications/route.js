import { supabaseAdmin } from '@/lib/db';
import { requireAuth } from '@/lib/apiHelpers';

export async function GET(request) {
  const { user: sessionUser, error: authError } = await requireAuth();
  if (authError) return authError;

  const { searchParams } = new URL(request.url);
  const page  = Math.max(0, parseInt(searchParams.get('page')  ?? '0', 10));
  const limit = Math.min(100, parseInt(searchParams.get('limit') ?? '50', 10));

  const { data, error } = await supabaseAdmin
    .from('notifications')
    .select('id, type, message, is_read, created_at')
    .eq('user_id', sessionUser.id)
    .order('created_at', { ascending: false })
    .range(page * limit, (page + 1) * limit - 1);

  if (error) return Response.json({ error: error.message }, { status: 500 });

  return Response.json({ data: data ?? [], page, limit, hasMore: (data?.length ?? 0) === limit });
}
