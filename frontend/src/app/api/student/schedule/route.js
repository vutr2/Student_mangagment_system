import { supabaseAdmin } from '@/lib/db';
import { requireAuth } from '@/lib/apiHelpers';

export async function GET(request) {
  const { user, error: authError } = await requireAuth(['student']);
  if (authError) return authError;

  // 1. Get student's active class IDs
  const { data: enrollments } = await supabaseAdmin
    .from('enrollments')
    .select('class_id')
    .eq('student_id', user.id)
    .eq('status', 'active');

  const classIds = (enrollments ?? []).map((e) => e.class_id);
  if (classIds.length === 0) return Response.json({ data: [] });

  const { searchParams } = new URL(request.url);
  const today = new Date().toISOString().split('T')[0];
  const startDate = searchParams.get('startDate') ?? today;
  const endDate   = searchParams.get('endDate')   ?? (() => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    return d.toISOString().split('T')[0];
  })();

  // 2. Fetch classes with schedule template
  const { data: classes } = await supabaseAdmin
    .from('classes')
    .select('id, name, level, teacher_id, schedule_days, schedule_start, schedule_end, schedule_room, users(id, name, username)')
    .in('id', classIds)
    .not('schedule_days', 'is', null);

  // 3. Generate virtual sessions for date range
  const virtual = [];
  const start = new Date(startDate);
  const end   = new Date(endDate);

  for (const cls of classes ?? []) {
    let days;
    try { days = JSON.parse(cls.schedule_days); } catch { continue; }
    if (!Array.isArray(days) || days.length === 0) continue;
    if (!cls.schedule_start || !cls.schedule_end) continue;

    const daySet = new Set(days.map(Number));
    const cur = new Date(start);
    while (cur <= end) {
      if (daySet.has(cur.getDay())) {
        virtual.push({
          _virtualKey:   `${cls.id}__${cur.toISOString().split('T')[0]}`,
          id:            null,
          date:          cur.toISOString().split('T')[0],
          start_time:    cls.schedule_start,
          end_time:      cls.schedule_end,
          room:          cls.schedule_room ?? null,
          note:          null,
          class_id:      cls.id,
          class_name:    cls.name,
          class_level:   cls.level,
          teacher_name:  cls.users?.name ?? cls.users?.username ?? '—',
          isTemplate:    true,
          exceptionType: null,
          exceptionId:   null,
        });
      }
      cur.setDate(cur.getDate() + 1);
    }
  }

  // 4. Fetch exceptions for enrolled classes in date range
  const { data: exceptions, error } = await supabaseAdmin
    .from('class_sessions')
    .select('id, class_id, date, type, start_time, end_time, room, note')
    .in('class_id', classIds)
    .gte('date', startDate)
    .lte('date', endDate)
    .order('date')
    .order('start_time');

  if (error) return Response.json({ error: error.message }, { status: 500 });

  // 5. Build exception map and collect extra sessions
  const excMap = new Map();
  const extraSessions = [];

  for (const exc of exceptions ?? []) {
    const key = `${exc.class_id}__${exc.date}`;
    if (exc.type === 'extra') {
      const cls = (classes ?? []).find((c) => c.id === exc.class_id);
      extraSessions.push({
        id:            exc.id,
        date:          exc.date,
        start_time:    exc.start_time,
        end_time:      exc.end_time,
        room:          exc.room,
        note:          exc.note,
        class_id:      exc.class_id,
        class_name:    cls?.name ?? null,
        class_level:   cls?.level ?? null,
        teacher_name:  cls?.users?.name ?? cls?.users?.username ?? '—',
        isTemplate:    false,
        exceptionType: 'extra',
        exceptionId:   exc.id,
      });
    } else {
      excMap.set(key, exc);
    }
  }

  // 6. Merge virtual sessions with exceptions
  const merged = virtual.map((v) => {
    const exc = excMap.get(v._virtualKey);
    if (!exc) return v;
    if (exc.type === 'cancelled') {
      return { ...v, exceptionType: 'cancelled', exceptionId: exc.id };
    }
    if (exc.type === 'override') {
      return {
        ...v,
        start_time:    exc.start_time ?? v.start_time,
        end_time:      exc.end_time   ?? v.end_time,
        room:          exc.room       ?? v.room,
        note:          exc.note       ?? v.note,
        exceptionType: 'override',
        exceptionId:   exc.id,
      };
    }
    return v;
  });

  const result = [...merged, ...extraSessions].map(({ _virtualKey, ...s }) => s);

  result.sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    return (a.start_time ?? '').localeCompare(b.start_time ?? '');
  });

  return Response.json({ data: result });
}
