import { supabaseAdmin } from '@/lib/db';
import { requireAuth } from '@/lib/apiHelpers';

export async function GET() {
  const { user, error: authError } = await requireAuth(['teacher']);
  if (authError) return authError;

  const today    = new Date().toISOString().split('T')[0];
  const todayDow = new Date().getDay();

  // 1. Get ALL of teacher's classes (with AND without schedule_days)
  const [mainRes, assistRes] = await Promise.all([
    supabaseAdmin.from('classes').select('id, name, schedule_days').eq('teacher_id', user.id),
    supabaseAdmin.from('class_teachers').select('class_id').eq('teacher_id', user.id),
  ]);

  const assistClassIds = (assistRes.data ?? []).map((r) => r.class_id);
  let classes = mainRes.data ?? [];

  if (assistClassIds.length > 0) {
    const existingIds = new Set(classes.map((c) => c.id));
    const missingIds  = assistClassIds.filter((id) => !existingIds.has(id));
    if (missingIds.length > 0) {
      const { data: extra } = await supabaseAdmin
        .from('classes').select('id, name, schedule_days').in('id', missingIds);
      classes = [...classes, ...(extra ?? [])];
    }
  }

  if (classes.length === 0) return Response.json({ pending: [], hasSession: false });

  const allClassIds = classes.map((c) => c.id);

  // 2a. Template sessions: classes with schedule_days that include today's day-of-week
  const templateTodayIds = new Set(
    classes
      .filter((c) => {
        if (!c.schedule_days) return false;
        try {
          const days = JSON.parse(c.schedule_days);
          return Array.isArray(days) && days.map(Number).includes(todayDow);
        } catch { return false; }
      })
      .map((c) => c.id)
  );

  // 2b. Extra/override class_sessions for today (catches classes without schedule_days)
  const { data: todaySessions } = await supabaseAdmin
    .from('class_sessions')
    .select('class_id, type')
    .in('class_id', allClassIds)
    .eq('date', today);

  const cancelledToday  = new Set((todaySessions ?? []).filter((s) => s.type === 'cancelled').map((s) => s.class_id));
  const extraTodayIds   = new Set((todaySessions ?? []).filter((s) => s.type === 'extra' || s.type === 'override').map((s) => s.class_id));

  // 3. Build activeToday = (template sessions NOT cancelled) + extra/override sessions
  const activeTodayIds = new Set([
    ...[...templateTodayIds].filter((id) => !cancelledToday.has(id)),
    ...extraTodayIds,
  ]);

  if (activeTodayIds.size === 0) return Response.json({ pending: [], hasSession: false });

  const activeToday = classes.filter((c) => activeTodayIds.has(c.id));

  // 4. Check which active classes already have attendance marked today
  const { data: enrollments } = await supabaseAdmin
    .from('enrollments')
    .select('student_id, class_id')
    .in('class_id', [...activeTodayIds])
    .eq('status', 'active');

  const studentIds = [...new Set((enrollments ?? []).map((e) => e.student_id))];

  const { data: attToday } = studentIds.length > 0
    ? await supabaseAdmin.from('attendance').select('student_id').eq('date', today).in('student_id', studentIds)
    : { data: [] };

  const presentStudents = new Set((attToday ?? []).map((a) => a.student_id));

  const classesWithAtt = new Set();
  for (const e of enrollments ?? []) {
    if (presentStudents.has(e.student_id)) classesWithAtt.add(e.class_id);
  }

  const pending = activeToday.filter((c) => !classesWithAtt.has(c.id));

  // 5. Classes that have been taught today (attendance done) but missing session feedback
  const { data: todayFeedback } = await supabaseAdmin
    .from('session_feedback')
    .select('class_id')
    .eq('session_date', today)
    .eq('teacher_id', user.id)
    .in('class_id', [...activeTodayIds]);

  const classesWithFeedback = new Set((todayFeedback ?? []).map((f) => f.class_id));
  // Only remind about feedback for classes that already have attendance marked (class happened)
  const pendingFeedback = activeToday.filter(
    (c) => classesWithAtt.has(c.id) && !classesWithFeedback.has(c.id),
  );

  // 6. Auto-push to notification bell (once per day, deduped)
  const notifyJobs = [];

  if (pending.length > 0) {
    notifyJobs.push(
      supabaseAdmin
        .from('notifications')
        .select('id')
        .eq('user_id', user.id)
        .eq('type', 'announcement')
        .ilike('message', `%Chưa điểm danh%${today}%`)
        .maybeSingle()
        .then(({ data: existing }) => {
          if (!existing) {
            const names = pending.map((c) => c.name).join(', ');
            return supabaseAdmin.from('notifications').insert({
              user_id: user.id,
              type:    'announcement',
              message: `⚠️ Chưa điểm danh hôm nay (${today}): ${names}`,
            });
          }
        }),
    );
  }

  if (pendingFeedback.length > 0) {
    notifyJobs.push(
      supabaseAdmin
        .from('notifications')
        .select('id')
        .eq('user_id', user.id)
        .eq('type', 'announcement')
        .ilike('message', `%Chưa gửi nhận xét%${today}%`)
        .maybeSingle()
        .then(({ data: existing }) => {
          if (!existing) {
            const names = pendingFeedback.map((c) => c.name).join(', ');
            return supabaseAdmin.from('notifications').insert({
              user_id: user.id,
              type:    'announcement',
              message: `📝 Chưa gửi nhận xét buổi học hôm nay (${today}): ${names}`,
            });
          }
        }),
    );
  }

  await Promise.all(notifyJobs);

  return Response.json({ pending, pendingFeedback, hasSession: activeTodayIds.size > 0 });
}
