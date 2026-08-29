import { supabaseAdmin } from '@/lib/db';
import { requireAuth } from '@/lib/apiHelpers';

export async function GET() {
  const { error: authError } = await requireAuth(['admin', 'sub_admin']);
  if (authError) return authError;

  const today     = new Date().toISOString().split('T')[0];
  const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];

  // 1. Sessions that happened today or yesterday (type != cancelled)
  const { data: recentSessions } = await supabaseAdmin
    .from('class_sessions')
    .select('id, class_id, date, type, classes(name, teacher_id, users!teacher_id(id, name, username))')
    .in('date', [today, yesterday])
    .neq('type', 'cancelled');

  // 2. Find which sessions have timecards
  const sessionIds = (recentSessions ?? []).map((s) => s.id);
  const { data: timecards } = sessionIds.length > 0
    ? await supabaseAdmin.from('session_timecards').select('session_id').in('session_id', sessionIds)
    : { data: [] };
  const timecardSet = new Set((timecards ?? []).map((t) => t.session_id));

  const missingTimecards = (recentSessions ?? [])
    .filter((s) => !timecardSet.has(s.id))
    .map((s) => ({
      type:         'missing_timecard',
      session_id:   s.id,
      class_id:     s.class_id,
      class_name:   s.classes?.name ?? '—',
      date:         s.date,
      teacher_id:   s.classes?.teacher_id,
      teacher_name: s.classes?.users?.name ?? s.classes?.users?.username ?? '—',
    }));

  // 3. Classes with schedule today that have no attendance records
  const { data: classesWithSchedule } = await supabaseAdmin
    .from('classes')
    .select('id, name, teacher_id, schedule_days, users!teacher_id(id, name, username)')
    .not('schedule_days', 'is', null)
    .not('teacher_id', 'is', null);

  const classIds = (classesWithSchedule ?? [])
    .filter((c) => {
      try {
        const days = JSON.parse(c.schedule_days);
        const todayDow = new Date().getDay();
        return Array.isArray(days) && days.map(Number).includes(todayDow);
      } catch { return false; }
    })
    .map((c) => c.id);

  // Step 1: enrolled (student_id, class_id) for today's classes
  const { data: enrolledToday } = classIds.length > 0
    ? await supabaseAdmin
        .from('enrollments')
        .select('student_id, class_id')
        .in('class_id', classIds)
        .eq('status', 'active')
    : { data: [] };

  const enrolledStudentIds = [...new Set((enrolledToday ?? []).map((e) => e.student_id))];

  // Step 2: which of those students have attendance today?
  const { data: attendanceToday } = enrolledStudentIds.length > 0
    ? await supabaseAdmin
        .from('attendance')
        .select('student_id')
        .eq('date', today)
        .in('student_id', enrolledStudentIds)
    : { data: [] };

  const studentsPresent = new Set((attendanceToday ?? []).map((a) => a.student_id));

  // Step 3: map students → class_ids
  const classesWithAttendance = new Set();
  for (const e of enrolledToday ?? []) {
    if (studentsPresent.has(e.student_id)) classesWithAttendance.add(e.class_id);
  }

  const missingAttendance = (classesWithSchedule ?? [])
    .filter((c) => classIds.includes(c.id) && !classesWithAttendance.has(c.id))
    .map((c) => ({
      type:         'missing_attendance',
      class_id:     c.id,
      class_name:   c.name,
      date:         today,
      teacher_id:   c.teacher_id,
      teacher_name: c.users?.name ?? c.users?.username ?? '—',
    }));

  return Response.json({
    data: [...missingTimecards, ...missingAttendance],
    counts: {
      missing_timecards:  missingTimecards.length,
      missing_attendance: missingAttendance.length,
      total:              missingTimecards.length + missingAttendance.length,
    },
  });
}

// POST: send reminder notification
// Body option A: { teacher_id, message }         → notify one teacher
// Body option B: { notifyAll: true }             → auto-notify all missing teachers + all admins
export async function POST(request) {
  const { user, error: authError } = await requireAuth(['admin', 'sub_admin']);
  if (authError) return authError;

  const body = await request.json();

  // ── Option B: notify all ──────────────────────────────────────────────────
  if (body.notifyAll) {
    const today     = new Date().toISOString().split('T')[0];
    const todayDow  = new Date().getDay();

    // Replicate the GET logic to find missing attendance classes
    const { data: classesWithSchedule } = await supabaseAdmin
      .from('classes')
      .select('id, name, teacher_id, schedule_days, users!teacher_id(id, name)')
      .not('schedule_days', 'is', null)
      .not('teacher_id', 'is', null);

    const todayClassIds = (classesWithSchedule ?? [])
      .filter((c) => {
        try {
          const days = JSON.parse(c.schedule_days);
          return Array.isArray(days) && days.map(Number).includes(todayDow);
        } catch { return false; }
      })
      .map((c) => c.id);

    // Check cancelled sessions today
    const { data: cancelledToday } = todayClassIds.length > 0
      ? await supabaseAdmin.from('class_sessions').select('class_id').in('class_id', todayClassIds).eq('date', today).eq('type', 'cancelled')
      : { data: [] };
    const cancelledSet = new Set((cancelledToday ?? []).map((s) => s.class_id));

    const activeIds = todayClassIds.filter((id) => !cancelledSet.has(id));
    if (activeIds.length === 0) return Response.json({ ok: true, notified: 0 });

    const { data: enrollments } = await supabaseAdmin
      .from('enrollments').select('student_id, class_id').in('class_id', activeIds).eq('status', 'active');

    const studentIds = [...new Set((enrollments ?? []).map((e) => e.student_id))];
    const { data: attToday } = studentIds.length > 0
      ? await supabaseAdmin.from('attendance').select('student_id').eq('date', today).in('student_id', studentIds)
      : { data: [] };

    const presentStudents = new Set((attToday ?? []).map((a) => a.student_id));
    const classesWithAtt  = new Set();
    for (const e of enrollments ?? []) {
      if (presentStudents.has(e.student_id)) classesWithAtt.add(e.class_id);
    }

    const missingClasses = (classesWithSchedule ?? []).filter(
      (c) => activeIds.includes(c.id) && !classesWithAtt.has(c.id)
    );

    if (missingClasses.length === 0) return Response.json({ ok: true, notified: 0 });

    // Collect notifications to insert
    const notifications = [];

    // 1. Notify each teacher with missing classes
    const teacherNotified = new Set();
    for (const cls of missingClasses) {
      if (!cls.teacher_id || teacherNotified.has(cls.teacher_id)) continue;
      const classNames = missingClasses.filter((c) => c.teacher_id === cls.teacher_id).map((c) => c.name).join(', ');
      notifications.push({
        user_id: cls.teacher_id,
        type:    'announcement',
        message: `⚠️ Nhắc nhở: Bạn chưa điểm danh hôm nay (${today}) cho lớp: ${classNames}. Vui lòng điểm danh sớm.`,
      });
      teacherNotified.add(cls.teacher_id);
    }

    // 2. Notify all admin + sub_admin users
    const { data: admins } = await supabaseAdmin
      .from('users')
      .select('id')
      .in('role', ['admin', 'sub_admin']);

    const summary = missingClasses.map((c) => `${c.name} (GV: ${c.users?.name ?? '—'})`).join(', ');
    for (const admin of admins ?? []) {
      notifications.push({
        user_id: admin.id,
        type:    'announcement',
        message: `📋 Cảnh báo điểm danh ${today}: ${missingClasses.length} lớp chưa điểm danh — ${summary}`,
      });
    }

    const { error: notifErr } = await supabaseAdmin.from('notifications').insert(notifications);
    if (notifErr) return Response.json({ error: notifErr.message }, { status: 500 });

    return Response.json({ ok: true, notified: notifications.length });
  }

  // ── Option A: notify one teacher ──────────────────────────────────────────
  const { teacher_id, message } = body;
  if (!teacher_id || !message) {
    return Response.json({ error: 'teacher_id và message là bắt buộc' }, { status: 400 });
  }

  const { error } = await supabaseAdmin
    .from('notifications')
    .insert({ user_id: teacher_id, type: 'announcement', message });

  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json({ ok: true });
}
