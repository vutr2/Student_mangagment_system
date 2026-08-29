import { supabaseAdmin } from '@/lib/db';
import { requireAuth } from '@/lib/apiHelpers';

export async function GET(request, { params }) {
  const { user, error: authError } = await requireAuth(['admin', 'sub_admin', 'teacher']);
  if (authError) return authError;

  const { id: rawId } = await params;
  const classId = parseInt(rawId, 10);

  // Warning threshold: absent + late sessions before alert fires
  // Can be tuned per level; currently a single configurable value
  const WARN_THRESHOLD = 3;

  // Fetch class info
  const { data: cls, error: clsError } = await supabaseAdmin
    .from('classes')
    .select('id, name, level, course_type, schedule_text, schedule_days, manager_name, manager_id, total_sessions, max_students, teacher_id, users!teacher_id(name, username)')
    .eq('id', classId)
    .single();

  if (clsError || !cls) return Response.json({ error: 'Không tìm thấy lớp' }, { status: 404 });

  // Sub-admin can only view classes they manage
  if (user.role === 'sub_admin' && cls.manager_id !== user.id) {
    return Response.json({ error: 'Không có quyền' }, { status: 403 });
  }

  // Teacher can only view classes they are assigned to
  if (user.role === 'teacher') {
    if (cls.teacher_id !== user.id) {
      const { data: link } = await supabaseAdmin
        .from('class_teachers')
        .select('id')
        .eq('class_id', classId)
        .eq('teacher_id', user.id)
        .maybeSingle();
      if (!link) return Response.json({ error: 'Không có quyền' }, { status: 403 });
    }
  }

  // Fetch students with attendance stats
  const { data: enrollments } = await supabaseAdmin
    .from('enrollments')
    .select('student_id, start_date, users(id, name, username)')
    .eq('class_id', classId)
    .eq('status', 'active');

  const studentIds = (enrollments ?? []).map((e) => e.student_id);

  // Compute session dates for this class so attendance is filtered to THIS class only
  // (attendance table has no class_id, so we filter by matching dates)
  let sessionDates = null; // null = no filter (fallback)
  if (cls.schedule_days) {
    try {
      const days = JSON.parse(cls.schedule_days).map(Number);
      if (days.length > 0) {
        const dates = [];
        const today     = new Date();
        const startFrom = new Date();
        startFrom.setDate(startFrom.getDate() - 365); // up to 1 year back
        const cur = new Date(startFrom);
        while (cur <= today) {
          if (days.includes(cur.getDay())) dates.push(cur.toISOString().split('T')[0]);
          cur.setDate(cur.getDate() + 1);
        }
        // Also include extra sessions, exclude cancelled
        const { data: exceptions } = await supabaseAdmin
          .from('class_sessions').select('date, type').eq('class_id', classId);
        const cancelledSet = new Set((exceptions ?? []).filter((s) => s.type === 'cancelled').map((s) => s.date));
        const extraDates   = (exceptions ?? []).filter((s) => s.type === 'extra').map((s) => s.date);
        sessionDates = [...new Set([...dates.filter((d) => !cancelledSet.has(d)), ...extraDates])];
      }
    } catch { /* keep sessionDates = null */ }
  }

  let attendanceStats = {};
  if (studentIds.length > 0) {
    let attQuery = supabaseAdmin
      .from('attendance')
      .select('student_id, status')
      .in('student_id', studentIds);

    // Filter to class-specific session dates when available
    if (sessionDates && sessionDates.length > 0) {
      attQuery = attQuery.in('date', sessionDates);
    }

    const { data: attRows } = await attQuery;
    for (const row of attRows ?? []) {
      if (!attendanceStats[row.student_id]) {
        attendanceStats[row.student_id] = { present: 0, absent: 0, late: 0, excused: 0 };
      }
      attendanceStats[row.student_id][row.status] = (attendanceStats[row.student_id][row.status] ?? 0) + 1;
    }
  }

  const students = (enrollments ?? []).map((e) => {
    const stats  = attendanceStats[e.student_id] ?? { present: 0, absent: 0, late: 0, excused: 0 };
    const warned = (stats.absent + stats.late) >= WARN_THRESHOLD;
    return {
      id:         e.users.id,
      name:       e.users.name,
      username:   e.users.username,
      start_date: e.start_date,
      ...stats,
      warned,
      warn_threshold: WARN_THRESHOLD,
    };
  });

  return Response.json({
    data: {
      id:             cls.id,
      name:           cls.name,
      level:          cls.level,
      course_type:    cls.course_type,
      schedule_text:  cls.schedule_text,
      manager_name:   cls.manager_name,
      manager_id:     cls.manager_id,
      total_sessions: cls.total_sessions,
      max_students:   cls.max_students,
      teacher_id:     cls.teacher_id,
      teacher_name:   cls.users?.name ?? cls.users?.username ?? '—',
      students,
    },
  });
}
