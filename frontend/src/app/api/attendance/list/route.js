import { supabaseAdmin } from '@/lib/db';
import { requireAuth } from '@/lib/apiHelpers';

export async function GET(request) {
  const { error: authError } = await requireAuth();
  if (authError) return authError;

  const { searchParams } = new URL(request.url);
  const studentId = searchParams.get('studentId');
  const classId   = searchParams.get('classId');
  const date      = searchParams.get('date');

  // Class+date mode: return attendance status map for all enrolled students
  if (classId && date) {
    const { data: enrollments } = await supabaseAdmin
      .from('enrollments')
      .select('student_id')
      .eq('class_id', parseInt(classId))
      .eq('status', 'active');
    const studentIds = (enrollments ?? []).map((e) => e.student_id);
    if (studentIds.length === 0) return Response.json({ data: [] });

    const { data, error } = await supabaseAdmin
      .from('attendance')
      .select('student_id, status')
      .eq('date', date)
      .in('student_id', studentIds);
    if (error) return Response.json({ error: error.message }, { status: 500 });
    return Response.json({ data: data ?? [] });
  }

  if (!studentId) {
    return Response.json({ error: 'studentId is required' }, { status: 400 });
  }

  const { data, error } = await supabaseAdmin
    .from('attendance')
    .select('id, student_id, date, status, users(name)')
    .eq('student_id', studentId)
    .order('date', { ascending: false });

  if (error) return Response.json({ error: error.message }, { status: 500 });

  const attendance = data.map((a) => ({
    id:           a.id,
    student_id:   a.student_id,
    date:         a.date,
    status:       a.status,
    student_name: a.users?.name ?? '—',
  }));

  return Response.json({ data: attendance });
}
