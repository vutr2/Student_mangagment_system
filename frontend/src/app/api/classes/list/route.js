import { supabaseAdmin } from '@/lib/db';
import { requireAuth } from '@/lib/apiHelpers';

export async function GET(request) {
  const { user, error: authError } = await requireAuth();
  if (authError) return authError;

  const { searchParams } = new URL(request.url);
  const teacherId = searchParams.get('teacherId');

  const SELECT = 'id, name, level, course_type, schedule_text, schedule_days, manager_name, manager_id, total_sessions, max_students, teacher_id, users!teacher_id(name, username)';

  let query = supabaseAdmin.from('classes').select(SELECT).order('name');

  if (teacherId) {
    query = query.eq('teacher_id', teacherId);
  }

  // Sub-admin only sees classes they manage
  if (user.role === 'sub_admin') {
    query = query.eq('manager_id', user.id);
  }

  const { data, error } = await query;
  if (error) return Response.json({ error: error.message }, { status: 500 });

  function toClass(c, role = 'main') {
    return {
      id:             c.id,
      name:           c.name,
      level:          c.level,
      course_type:    c.course_type,
      schedule_text:  c.schedule_text,
      manager_name:   c.manager_name,
      manager_id:     c.manager_id,
      total_sessions: c.total_sessions,
      max_students:   c.max_students,
      teacher_id:     c.teacher_id,
      teacher_name:   c.users?.name ?? c.users?.username ?? '—',
      schedule_days:  c.schedule_days,
      teacher_role:   role,  // 'main' | 'assistant'
    };
  }

  let classes = (data ?? []).map((c) => toClass(c, 'main'));

  // When filtering by teacher, also include classes where they're an assistant (class_teachers)
  if (teacherId) {
    const { data: assistRows } = await supabaseAdmin
      .from('class_teachers')
      .select('class_id, role')
      .eq('teacher_id', teacherId);

    if (assistRows && assistRows.length > 0) {
      const existingIds = new Set(classes.map((c) => c.id));
      const missing = assistRows.filter((r) => !existingIds.has(r.class_id));
      if (missing.length > 0) {
        const { data: extra } = await supabaseAdmin
          .from('classes')
          .select(SELECT)
          .in('id', missing.map((r) => r.class_id));
        const roleMap = Object.fromEntries(assistRows.map((r) => [r.class_id, r.role]));
        classes = [
          ...classes,
          ...(extra ?? []).map((c) => toClass(c, roleMap[c.id] ?? 'assistant')),
        ];
      }
    }
  }

  return Response.json({ data: classes });
}
