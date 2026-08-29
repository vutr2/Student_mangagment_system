import { supabaseAdmin } from '@/lib/db';
import { requireAuth } from '@/lib/apiHelpers';
import { notifySessionRecipients } from '@/lib/notifySession';

const VALID_SKILLS = ['listening', 'speaking', 'reading', 'writing', 'overall'];

export async function GET(request) {
  const { user, error: authError } = await requireAuth();
  if (authError) return authError;

  const { searchParams } = new URL(request.url);
  const classId = searchParams.get('classId');

  // Teachers can only query their own classes
  if (user.role === 'teacher') {
    if (!classId) return Response.json({ error: 'classId required for teacher' }, { status: 400 });
    const { data: cls } = await supabaseAdmin.from('classes').select('teacher_id').eq('id', classId).single();
    if (!cls || cls.teacher_id !== user.id) {
      return Response.json({ error: 'Không có quyền truy cập' }, { status: 403 });
    }
  }

  let query = supabaseAdmin
    .from('tests')
    .select('id, name, type, skill, date, pass_score, class_id, classes(name)')
    .order('date', { ascending: false });

  if (classId) query = query.eq('class_id', classId);

  const { data: tests, error } = await query;
  if (error) return Response.json({ error: error.message }, { status: 500 });

  // For each test, compute stats from test_results
  const testIds = tests.map((t) => t.id);
  const { data: allResults } = testIds.length
    ? await supabaseAdmin.from('test_results').select('test_id, score').in('test_id', testIds)
    : { data: [] };

  // Count enrolled active students per class for denominator
  const classIds = [...new Set(tests.map((t) => t.class_id))];
  const { data: enrollments } = classIds.length
    ? await supabaseAdmin.from('enrollments').select('class_id').eq('status', 'active').in('class_id', classIds)
    : { data: [] };

  const enrolledByClass = {};
  (enrollments ?? []).forEach((e) => {
    enrolledByClass[e.class_id] = (enrolledByClass[e.class_id] ?? 0) + 1;
  });

  const resultsByTest = {};
  (allResults ?? []).forEach((r) => {
    if (!resultsByTest[r.test_id]) resultsByTest[r.test_id] = [];
    resultsByTest[r.test_id].push(r.score);
  });

  const data = tests.map((t) => {
    const scores  = resultsByTest[t.id] ?? [];
    const entered = scores.length;
    const passed  = scores.filter((s) => s !== null && Number(s) >= Number(t.pass_score)).length;
    const total   = enrolledByClass[t.class_id] ?? 0;
    return {
      id:         t.id,
      class_id:   t.class_id,
      class_name: t.classes?.name ?? '—',
      name:       t.name,
      type:       t.type,
      skill:      t.skill,
      date:       t.date,
      pass_score: t.pass_score,
      entered,
      passed,
      total,
      pass_rate: entered > 0 ? Math.round((passed / entered) * 100) : null,
    };
  });

  return Response.json({ data });
}

export async function POST(request) {
  const { user, error: authError } = await requireAuth(['admin', 'sub_admin', 'teacher']);
  if (authError) return authError;

  const { classId, name, type, skill, date, pass_score } = await request.json();

  if (!classId || !name || !type || !date) {
    return Response.json({ error: 'classId, name, type, date là bắt buộc' }, { status: 400 });
  }
  if (!['mini', 'full'].includes(type)) {
    return Response.json({ error: 'type phải là mini hoặc full' }, { status: 400 });
  }
  if (skill && !VALID_SKILLS.includes(skill)) {
    return Response.json({ error: 'skill không hợp lệ' }, { status: 400 });
  }
  const ps = pass_score !== undefined ? Number(pass_score) : 5.0;
  if (ps < 0 || ps > 9) {
    return Response.json({ error: 'pass_score phải từ 0 đến 9' }, { status: 400 });
  }

  // sub_admin needs manage_classes; teacher must own the class
  if (user.role === 'sub_admin') {
    if (!(user.permissions ?? []).includes('manage_classes')) {
      return Response.json({ error: 'Không có quyền' }, { status: 403 });
    }
  }
  if (user.role === 'teacher') {
    const { data: cls } = await supabaseAdmin.from('classes').select('teacher_id').eq('id', classId).single();
    if (!cls || cls.teacher_id !== user.id) {
      return Response.json({ error: 'Bạn không phụ trách lớp này' }, { status: 403 });
    }
  }

  const { data, error } = await supabaseAdmin
    .from('tests')
    .insert({ class_id: classId, name, type, skill: skill || null, date, pass_score: ps, created_by: user.id })
    .select()
    .single();

  if (error) return Response.json({ error: error.message }, { status: 500 });

  // Notify teacher + enrolled students about the new test
  const { data: cls } = await supabaseAdmin.from('classes').select('name').eq('id', classId).single();
  const className = cls?.name ?? 'Lớp';
  const [, mm, dd] = date.split('-');
  const typeLabel  = type === 'full' ? 'Full Test' : 'Mini Test';
  const msg = `[${className}] Bài kiểm tra mới: ${name} (${typeLabel}) – ${dd}/${mm}`;
  await notifySessionRecipients(classId, msg);

  return Response.json({ data }, { status: 201 });
}
