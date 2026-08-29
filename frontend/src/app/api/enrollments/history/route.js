import { supabaseAdmin } from '@/lib/db';
import { requireAuth } from '@/lib/apiHelpers';

export async function GET(request) {
  const { error: authError } = await requireAuth();
  if (authError) return authError;

  const { searchParams } = new URL(request.url);
  const studentId = searchParams.get('studentId');

  if (!studentId) {
    return Response.json({ error: 'studentId is required' }, { status: 400 });
  }

  const { data, error } = await supabaseAdmin
    .from('enrollments')
    .select('id, student_id, class_id, start_date, end_date, status, transfer_reason, classes(name)')
    .eq('student_id', studentId)
    .order('start_date', { ascending: false });

  if (error) return Response.json({ error: error.message }, { status: 500 });

  const history = data.map((e) => ({
    ...e,
    class_name: e.classes?.name ?? '—',
    classes: undefined,
  }));

  return Response.json({ data: history });
}
