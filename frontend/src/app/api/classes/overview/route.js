import { supabaseAdmin } from '@/lib/db';
import { requireAuth } from '@/lib/apiHelpers';

export async function GET() {
  const { user, error: authError } = await requireAuth(['admin', 'sub_admin']);
  if (authError) return authError;

  const today = new Date().toISOString().split('T')[0];

  // Fetch all classes with teacher info in one query
  let classQuery = supabaseAdmin
    .from('classes')
    .select('id, name, level, course_type, schedule_text, manager_name, manager_id, total_sessions, max_students, teacher_id, users!teacher_id(name, username)')
    .order('course_type', { nullsFirst: false })
    .order('name');

  if (user.role === 'sub_admin') {
    classQuery = classQuery.eq('manager_id', user.id);
  }

  // Fetch all classes with teacher info in one query
  const [classesRes, enrollmentsRes, sessionsRes] = await Promise.all([
    classQuery,

    // Active enrollment count per class
    supabaseAdmin
      .from('enrollments')
      .select('class_id')
      .eq('status', 'active'),

    // Completed sessions (date <= today) per class
    supabaseAdmin
      .from('class_sessions')
      .select('class_id')
      .lte('date', today),
  ]);

  if (classesRes.error)     return Response.json({ error: classesRes.error.message },     { status: 500 });
  if (enrollmentsRes.error) return Response.json({ error: enrollmentsRes.error.message }, { status: 500 });
  if (sessionsRes.error)    return Response.json({ error: sessionsRes.error.message },    { status: 500 });

  // Build lookup maps
  const studentCount = {};
  (enrollmentsRes.data ?? []).forEach((e) => {
    studentCount[e.class_id] = (studentCount[e.class_id] ?? 0) + 1;
  });

  const sessionsCompleted = {};
  (sessionsRes.data ?? []).forEach((s) => {
    sessionsCompleted[s.class_id] = (sessionsCompleted[s.class_id] ?? 0) + 1;
  });

  const classes = (classesRes.data ?? []).map((c) => ({
    id:                c.id,
    name:              c.name,
    level:             c.level,
    course_type:       c.course_type ?? '',
    schedule_text:     c.schedule_text ?? '',
    manager_name:      c.manager_name ?? '',
    manager_id:        c.manager_id ?? null,
    total_sessions:    c.total_sessions ?? 0,
    max_students:      c.max_students ?? null,
    teacher_id:        c.teacher_id,
    teacher_name:      c.users?.name ?? c.users?.username ?? '—',
    student_count:     studentCount[c.id]     ?? 0,
    sessions_completed: sessionsCompleted[c.id] ?? 0,
  }));

  return Response.json({ data: classes });
}
