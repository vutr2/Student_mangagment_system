import { supabaseAdmin } from '@/lib/db';
import { requireAuth } from '@/lib/apiHelpers';

async function getTestAndVerifyAccess(testId, user) {
  const { data: test, error } = await supabaseAdmin
    .from('tests')
    .select('id, class_id, name, type, skill, date, pass_score, classes(name, teacher_id)')
    .eq('id', testId)
    .single();

  if (error || !test) return { error: Response.json({ error: 'Không tìm thấy bài KT' }, { status: 404 }) };

  if (user.role === 'teacher' && test.classes?.teacher_id !== user.id) {
    return { error: Response.json({ error: 'Không có quyền truy cập' }, { status: 403 }) };
  }
  if (user.role === 'sub_admin') {
    const perms = user.permissions ?? [];
    if (!perms.includes('view_students') && !perms.includes('manage_classes')) {
      return { error: Response.json({ error: 'Không có quyền' }, { status: 403 }) };
    }
  }

  return { test };
}

export async function GET(request, { params }) {
  const { user, error: authError } = await requireAuth();
  if (authError) return authError;

  const { id: rawId } = await params;
  const testId = parseInt(rawId);

  const { test, error: accessError } = await getTestAndVerifyAccess(testId, user);
  if (accessError) return accessError;

  // Get all active students of the class
  const { data: enrollments } = await supabaseAdmin
    .from('enrollments')
    .select('student_id, users(id, name, username)')
    .eq('class_id', test.class_id)
    .eq('status', 'active');

  // Get existing results
  const { data: results } = await supabaseAdmin
    .from('test_results')
    .select('student_id, score, note, skill_comments')
    .eq('test_id', testId);

  const resultMap = {};
  (results ?? []).forEach((r) => { resultMap[r.student_id] = r; });

  const students = (enrollments ?? []).map((e) => ({
    student_id:     e.users.id,
    student_name:   e.users.name ?? e.users.username,
    score:          resultMap[e.users.id]?.score ?? null,
    note:           resultMap[e.users.id]?.note ?? '',
    skill_comments: resultMap[e.users.id]?.skill_comments ?? {},
  }));

  const entered = students.filter((s) => s.score !== null).length;
  const passed  = students.filter((s) => s.score !== null && Number(s.score) >= Number(test.pass_score)).length;

  return Response.json({
    test: {
      id:         test.id,
      name:       test.name,
      type:       test.type,
      skill:      test.skill,
      date:       test.date,
      pass_score: test.pass_score,
      class_name: test.classes?.name,
      entered,
      passed,
      pass_rate: entered > 0 ? Math.round((passed / entered) * 100) : null,
    },
    students,
  });
}

export async function POST(request, { params }) {
  const { user, error: authError } = await requireAuth();
  if (authError) return authError;

  const { id: rawId } = await params;
  const testId = parseInt(rawId);

  const { test, error: accessError } = await getTestAndVerifyAccess(testId, user);
  if (accessError) return accessError;

  // Write access check
  if (user.role === 'sub_admin' && !(user.permissions ?? []).includes('manage_classes')) {
    return Response.json({ error: 'Không có quyền' }, { status: 403 });
  }

  const { results } = await request.json();
  if (!Array.isArray(results) || results.length === 0) {
    return Response.json({ error: 'results là bắt buộc' }, { status: 400 });
  }

  for (const r of results) {
    if (r.score !== null && r.score !== undefined) {
      const s = Number(r.score);
      if (s < 0 || s > 9 || (s * 2) % 1 !== 0) {
        return Response.json({ error: `Điểm không hợp lệ: ${r.score}` }, { status: 400 });
      }
    }
  }

  const rows = results.map((r) => ({
    test_id:        testId,
    student_id:     r.studentId,
    score:          r.score !== undefined && r.score !== '' ? Number(r.score) : null,
    note:           r.note || null,
    skill_comments: r.skillComments && Object.keys(r.skillComments).length > 0 ? r.skillComments : null,
  }));

  const { error } = await supabaseAdmin
    .from('test_results')
    .upsert(rows, { onConflict: 'test_id,student_id' });

  if (error) return Response.json({ error: error.message }, { status: 500 });

  return Response.json({ ok: true, saved: rows.length });
}
