import { supabaseAdmin } from '@/lib/db';
import { requireAuth } from '@/lib/apiHelpers';

export async function GET(request) {
  const { user, error: authError } = await requireAuth(['student']);
  if (authError) return authError;

  // Get student's active class IDs
  const { data: enrollments } = await supabaseAdmin
    .from('enrollments')
    .select('class_id')
    .eq('student_id', user.id)
    .eq('status', 'active');

  const classIds = (enrollments ?? []).map((e) => e.class_id);
  if (classIds.length === 0) return Response.json({ data: [] });

  const { searchParams } = new URL(request.url);
  const upcoming = searchParams.get('upcoming') !== 'false';
  const today    = new Date().toISOString().split('T')[0];

  let query = supabaseAdmin
    .from('tests')
    .select('id, name, type, skill, date, pass_score, class_id, classes(name)')
    .in('class_id', classIds)
    .order('date', { ascending: true });

  if (upcoming) query = query.gte('date', today);

  const { data, error } = await query;
  if (error) return Response.json({ error: error.message }, { status: 500 });

  // Check if student already has a result for each test
  const testIds = (data ?? []).map((t) => t.id);
  const { data: myResults } = testIds.length
    ? await supabaseAdmin
        .from('test_results')
        .select('test_id, score')
        .eq('student_id', user.id)
        .in('test_id', testIds)
    : { data: [] };

  const resultMap = {};
  (myResults ?? []).forEach((r) => { resultMap[r.test_id] = r.score; });

  const SKILL_LABEL = { listening: 'Listening', speaking: 'Speaking', reading: 'Reading', writing: 'Writing', overall: 'Overall' };

  const tests = (data ?? []).map((t) => ({
    id:          t.id,
    name:        t.name,
    type:        t.type,
    skill:       t.skill,
    skill_label: t.skill ? (SKILL_LABEL[t.skill] ?? t.skill) : null,
    date:        t.date,
    pass_score:  t.pass_score,
    class_id:    t.class_id,
    class_name:  t.classes?.name ?? '—',
    my_score:    resultMap[t.id] !== undefined ? resultMap[t.id] : null,
    has_result:  resultMap[t.id] !== undefined,
  }));

  return Response.json({ data: tests });
}
