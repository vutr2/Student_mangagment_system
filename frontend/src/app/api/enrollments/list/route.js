import { supabaseAdmin } from '@/lib/db';
import { requireAuth } from '@/lib/apiHelpers';

export async function GET(request) {
  const { error: authError } = await requireAuth();
  if (authError) return authError;

  const { searchParams } = new URL(request.url);
  const page  = Math.max(0, parseInt(searchParams.get('page')  ?? '0', 10));
  const limit = Math.min(100, parseInt(searchParams.get('limit') ?? '50', 10));

  const { data, error } = await supabaseAdmin
    .from('enrollments')
    .select(`
      id,
      student_id,
      class_id,
      start_date,
      end_date,
      status,
      transfer_reason,
      users(name),
      classes(name)
    `)
    .order('student_id', { ascending: true })
    .order('start_date', { ascending: false })
    .range(page * limit, (page + 1) * limit - 1);

  if (error) return Response.json({ error: error.message }, { status: 500 });

  const result = data.map((e) => ({
    id: e.id,
    student_id: e.student_id,
    student_name: e.users?.name ?? '—',
    class_id: e.class_id,
    class_name: e.classes?.name ?? '—',
    start_date: e.start_date,
    end_date: e.end_date,
    status: e.status,
    transfer_reason: e.transfer_reason,
  }));

  return Response.json({ data: result, page, limit, hasMore: data.length === limit });
}
