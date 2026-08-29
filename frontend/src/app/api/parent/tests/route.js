import { supabaseAdmin } from '@/lib/db';
import { requireAuth } from '@/lib/apiHelpers';

const SKILL_LABELS = {
  listening: 'Listening', speaking: 'Speaking',
  reading: 'Reading', writing: 'Writing', overall: 'Overall',
};

export async function GET(request) {
  const { user, error: authError } = await requireAuth(['parent']);
  if (authError) return authError;

  const { searchParams } = new URL(request.url);
  const studentId = parseInt(searchParams.get('studentId'), 10);
  if (!studentId) return Response.json({ error: 'studentId là bắt buộc' }, { status: 400 });

  // Verify this parent owns the student
  const { data: student } = await supabaseAdmin
    .from('users')
    .select('id, username')
    .eq('id', studentId)
    .single();

  if (!student) return Response.json({ error: 'Không tìm thấy học sinh' }, { status: 404 });

  const { data: link } = await supabaseAdmin
    .from('parent_children')
    .select('id')
    .eq('parent_id', user.id)
    .eq('child_code', student.username)
    .single();

  if (!link) return Response.json({ error: 'Không có quyền truy cập' }, { status: 403 });

  // Get student's active class IDs
  const { data: enrollments } = await supabaseAdmin
    .from('enrollments')
    .select('class_id')
    .eq('student_id', studentId)
    .eq('status', 'active');

  const classIds = (enrollments ?? []).map((e) => e.class_id);
  if (classIds.length === 0) return Response.json({ data: [] });

  // Get tests for those classes
  const { data: tests, error } = await supabaseAdmin
    .from('tests')
    .select('id, name, type, skill, date, pass_score, class_id, classes(name)')
    .in('class_id', classIds)
    .order('date', { ascending: false });

  if (error) return Response.json({ error: error.message }, { status: 500 });

  const testIds = (tests ?? []).map((t) => t.id);
  const { data: results } = testIds.length
    ? await supabaseAdmin
        .from('test_results')
        .select('test_id, score')
        .eq('student_id', studentId)
        .in('test_id', testIds)
    : { data: [] };

  const resultMap = {};
  (results ?? []).forEach((r) => { resultMap[r.test_id] = r.score; });

  const data = (tests ?? []).map((t) => ({
    id:         t.id,
    name:       t.name,
    type:       t.type,
    skill:      t.skill,
    skill_label: t.skill ? (SKILL_LABELS[t.skill] ?? t.skill) : 'Tổng hợp',
    date:       t.date,
    pass_score: t.pass_score,
    class_name: t.classes?.name ?? '—',
    my_score:   resultMap[t.id] ?? null,
    has_result: t.id in resultMap,
  }));

  return Response.json({ data });
}
