import { supabaseAdmin } from '@/lib/db';
import { requireAuth } from '@/lib/apiHelpers';

export async function GET(request, { params }) {
  const { user, error: authError } = await requireAuth(['admin', 'sub_admin', 'teacher']);
  if (authError) return authError;

  const { id: rawId } = await params;
  const classId = parseInt(rawId);

  // 1. Get class info + verify teacher access
  const { data: cls, error: clsErr } = await supabaseAdmin
    .from('classes')
    .select('id, name, schedule_days, schedule_start, schedule_end')
    .eq('id', classId)
    .single();

  if (clsErr || !cls) return Response.json({ error: 'Không tìm thấy lớp' }, { status: 404 });

  if (user.role === 'teacher') {
    const { data: link } = await supabaseAdmin
      .from('classes')
      .select('teacher_id')
      .eq('id', classId)
      .single();
    if (link?.teacher_id !== user.id) {
      const { data: assist } = await supabaseAdmin
        .from('class_teachers')
        .select('id')
        .eq('class_id', classId)
        .eq('teacher_id', user.id)
        .maybeSingle();
      if (!assist) return Response.json({ error: 'Không có quyền' }, { status: 403 });
    }
  }

  // 2. Get enrolled students
  const { data: enrollments } = await supabaseAdmin
    .from('enrollments')
    .select('student_id, users(id, name, username)')
    .eq('class_id', classId)
    .eq('status', 'active');

  const students = (enrollments ?? []).map((e) => ({
    id:       e.users.id,
    name:     e.users.name ?? e.users.username,
    username: e.users.username,
  }));

  if (students.length === 0) return Response.json({ sessions: [], students: [] });

  const studentIds = students.map((s) => s.id);

  // 3. Get actual class sessions (exceptions)
  const { data: classSessions } = await supabaseAdmin
    .from('class_sessions')
    .select('date, type')
    .eq('class_id', classId)
    .order('date');

  const cancelledDates = new Set((classSessions ?? []).filter((s) => s.type === 'cancelled').map((s) => s.date));
  const extraDates     = (classSessions ?? []).filter((s) => s.type === 'extra').map((s) => s.date);

  // 4. Generate virtual session dates from schedule_days (last 120 days)
  const virtualDates = [];
  let scheduleDays = [];
  try { scheduleDays = JSON.parse(cls.schedule_days ?? '[]'); } catch { /* */ }
  scheduleDays = scheduleDays.map(Number);

  if (scheduleDays.length > 0) {
    const today     = new Date();
    const startFrom = new Date();
    startFrom.setDate(startFrom.getDate() - 120);

    const cur = new Date(startFrom);
    while (cur <= today) {
      if (scheduleDays.includes(cur.getDay())) {
        virtualDates.push(cur.toISOString().split('T')[0]);
      }
      cur.setDate(cur.getDate() + 1);
    }
  }

  // 5. Also include dates where attendance was actually recorded (covers classes without schedule_days)
  const { data: attAll } = await supabaseAdmin
    .from('attendance')
    .select('student_id, date, status')
    .in('student_id', studentIds);

  const recordedDates = [...new Set((attAll ?? []).map((a) => a.date))];

  // 6. Build final session date list: virtual (not cancelled) + extra + recorded attendance dates
  const sessionSet = new Set([
    ...virtualDates.filter((d) => !cancelledDates.has(d)),
    ...extraDates,
    ...recordedDates.filter((d) => !cancelledDates.has(d)),
  ]);
  const sessions = [...sessionSet].sort();

  if (sessions.length === 0) return Response.json({ sessions: [], students: students.map((s) => ({ ...s, attendance: {} })) });

  // 7. Build matrix: student → { date → status }
  const attMap = {};
  for (const r of attAll ?? []) {
    if (!attMap[r.student_id]) attMap[r.student_id] = {};
    attMap[r.student_id][r.date] = r.status;
  }

  const studentsWithAtt = students.map((s) => ({
    ...s,
    attendance: attMap[s.id] ?? {},
  }));

  return Response.json({ sessions, students: studentsWithAtt });
}
