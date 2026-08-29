import { supabaseAdmin } from '@/lib/db';
import { requireAuth } from '@/lib/apiHelpers';

export async function GET(request) {
  const { user, error: authError } = await requireAuth(['admin', 'sub_admin', 'teacher', 'student']);
  if (authError) return authError;

  const { searchParams } = new URL(request.url);
  const studentId = searchParams.get('studentId');

  if (!studentId) {
    return Response.json({ error: 'studentId is required' }, { status: 400 });
  }

  // Students can only view their own feedback
  if (user.role === 'student' && String(user.id) !== String(studentId)) {
    return Response.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { data, error } = await supabaseAdmin
    .from('score_feedback')
    .select('id, feedback, solution, created_at, reviewed_at, users!score_feedback_teacher_id_fkey(name, username)')
    .eq('student_id', studentId)
    .eq('status', 'approved')
    .order('reviewed_at', { ascending: false })
    .limit(20);

  if (error) return Response.json({ error: error.message }, { status: 500 });

  const result = data.map((r) => ({
    id:           r.id,
    feedback:     r.feedback,
    solution:     r.solution,
    created_at:   r.created_at,
    teacher_name: r.users?.name ?? r.users?.username ?? '—',
  }));

  return Response.json({ data: result });
}
