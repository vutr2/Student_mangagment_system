import { supabaseAdmin } from '@/lib/db';
import { requireAuth, requirePermission } from '@/lib/apiHelpers';
import { notifySessionRecipients } from '@/lib/notifySession';

// ─── GET: merge template sessions + exceptions ────────────────────────────────
export async function GET(request) {
  const { error: authError } = await requireAuth();
  if (authError) return authError;

  const { searchParams } = new URL(request.url);
  const startDate = searchParams.get('startDate');
  const endDate   = searchParams.get('endDate');
  if (!startDate || !endDate) {
    return Response.json({ error: 'startDate and endDate are required' }, { status: 400 });
  }

  const teacherId = searchParams.get('teacherId');
  const classIdFilter = searchParams.get('classId');

  // 1. Fetch classes with schedule template
  let classQuery = supabaseAdmin
    .from('classes')
    .select('id, name, level, teacher_id, schedule_days, schedule_start, schedule_end, schedule_room, users!teacher_id(id, name, username)')
    .not('schedule_days', 'is', null);

  if (teacherId) classQuery = classQuery.eq('teacher_id', parseInt(teacherId));
  if (classIdFilter) classQuery = classQuery.eq('id', parseInt(classIdFilter));

  let { data: classes } = await classQuery;
  classes = classes ?? [];

  // Also include classes where teacher is an assistant (class_teachers table)
  if (teacherId && !classIdFilter) {
    const { data: assistLinks } = await supabaseAdmin
      .from('class_teachers')
      .select('class_id')
      .eq('teacher_id', parseInt(teacherId));

    const assistClassIds = (assistLinks ?? []).map((r) => r.class_id);
    const existingIds    = new Set(classes.map((c) => c.id));
    const missingIds     = assistClassIds.filter((id) => !existingIds.has(id));

    if (missingIds.length > 0) {
      const { data: extra } = await supabaseAdmin
        .from('classes')
        .select('id, name, level, teacher_id, schedule_days, schedule_start, schedule_end, schedule_room, users!teacher_id(id, name, username)')
        .in('id', missingIds)
        .not('schedule_days', 'is', null);
      classes = [...classes, ...(extra ?? [])];
    }
  }

  // 2. Generate virtual sessions for date range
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
          _virtualKey: `${cls.id}__${cur.toISOString().split('T')[0]}`,
          id:           null,
          date:         cur.toISOString().split('T')[0],
          start_time:   cls.schedule_start,
          end_time:     cls.schedule_end,
          room:         cls.schedule_room ?? null,
          note:         null,
          class_id:     cls.id,
          class_name:   cls.name,
          class_level:  cls.level,
          teacher_id:   cls.teacher_id,
          teacher_name: cls.users?.name ?? cls.users?.username ?? '—',
          isTemplate:   true,
          exceptionType: null,
          exceptionId:   null,
        });
      }
      cur.setDate(cur.getDate() + 1);
    }
  }

  // 3. Fetch exceptions (class_sessions) in date range
  let excQuery = supabaseAdmin
    .from('class_sessions')
    .select('id, class_id, date, type, start_time, end_time, room, note, classes(id, name, level, teacher_id, users!teacher_id(id, name, username))')
    .gte('date', startDate)
    .lte('date', endDate)
    .order('date')
    .order('start_time');

  if (teacherId) {
    // Include classes where teacher is main or assistant
    const tid = parseInt(teacherId);
    const [mainRes, assistRes] = await Promise.all([
      supabaseAdmin.from('classes').select('id').eq('teacher_id', tid),
      supabaseAdmin.from('class_teachers').select('class_id').eq('teacher_id', tid),
    ]);
    const ids = [...new Set([
      ...(mainRes.data ?? []).map((c) => c.id),
      ...(assistRes.data ?? []).map((r) => r.class_id),
    ])];
    if (ids.length === 0) excQuery = excQuery.in('class_id', [-1]);
    else excQuery = excQuery.in('class_id', ids);
  }
  if (classIdFilter) excQuery = excQuery.eq('class_id', parseInt(classIdFilter));

  const { data: exceptions, error } = await excQuery;
  if (error) return Response.json({ error: error.message }, { status: 500 });

  // 4. Build exception lookup: class_id__date → exception
  const excMap = new Map();
  const extraSessions = [];

  for (const exc of exceptions ?? []) {
    const key = `${exc.class_id}__${exc.date}`;
    if (exc.type === 'extra') {
      extraSessions.push({
        id:           exc.id,
        date:         exc.date,
        start_time:   exc.start_time,
        end_time:     exc.end_time,
        room:         exc.room,
        note:         exc.note,
        class_id:     exc.classes?.id,
        class_name:   exc.classes?.name,
        class_level:  exc.classes?.level,
        teacher_id:   exc.classes?.teacher_id,
        teacher_name: exc.classes?.users?.name ?? exc.classes?.users?.username ?? '—',
        isTemplate:   false,
        exceptionType: 'extra',
        exceptionId:   exc.id,
      });
    } else {
      excMap.set(key, exc);
    }
  }

  // 5. Merge virtual + exceptions
  const merged = virtual.map((v) => {
    const exc = excMap.get(v._virtualKey);
    if (!exc) return v; // No exception → show as-is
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

  // Clean up internal key
  const result = [...merged, ...extraSessions].map(({ _virtualKey, ...s }) => s);

  // Sort by date then start_time
  result.sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    return (a.start_time ?? '').localeCompare(b.start_time ?? '');
  });

  return Response.json({ data: result });
}

// ─── POST: create exception ───────────────────────────────────────────────────
export async function POST(request) {
  const { user, error: authError } = await requireAuth(['admin', 'sub_admin', 'teacher']);
  if (authError) return authError;

  const { classId, date, type = 'extra', startTime, endTime, room, note } = await request.json();

  // Teachers can only create cancelled exceptions for their own classes
  if (user.role === 'teacher') {
    if (type !== 'cancelled') {
      return Response.json({ error: 'Giáo viên chỉ có thể đánh dấu buổi nghỉ' }, { status: 403 });
    }
    const { data: cls } = await supabaseAdmin.from('classes').select('teacher_id').eq('id', classId).single();
    if (!cls || cls.teacher_id !== user.id) {
      return Response.json({ error: 'Không có quyền' }, { status: 403 });
    }
  } else if (user.role === 'sub_admin') {
    if (!(user.permissions ?? []).includes('manage_classes')) {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }
  }

  if (!classId || !date || !type) {
    return Response.json({ error: 'classId, date, type là bắt buộc' }, { status: 400 });
  }

  if (type !== 'cancelled' && (!startTime || !endTime)) {
    return Response.json({ error: 'startTime và endTime là bắt buộc với type override/extra' }, { status: 400 });
  }

  if (startTime && endTime && startTime >= endTime) {
    return Response.json({ error: 'Giờ kết thúc phải sau giờ bắt đầu' }, { status: 400 });
  }

  const { data, error } = await supabaseAdmin
    .from('class_sessions')
    .insert({
      class_id:   classId,
      date,
      type,
      start_time: type === 'cancelled' ? null : startTime,
      end_time:   type === 'cancelled' ? null : endTime,
      room:       room || null,
      note:       note || null,
    })
    .select('id, date, start_time, end_time, room, note, class_id, type')
    .single();

  if (error) return Response.json({ error: error.message }, { status: 500 });

  // Notify on override/extra (not cancelled — teacher/student will see the session disappear)
  if (type !== 'cancelled') {
    try {
      const { data: cls } = await supabaseAdmin.from('classes').select('name').eq('id', classId).single();
      if (cls) {
        const label = type === 'override' ? 'Lịch học thay đổi' : 'Buổi học bổ sung';
        const msg = `📅 ${label}: ${cls.name} — ${date} ${startTime}–${endTime}${room ? ` (${room})` : ''}`;
        await notifySessionRecipients(classId, msg);
      }
    } catch (e) {
      console.error('[schedule POST] notification failed:', e.message);
    }
  }

  return Response.json({ data }, { status: 201 });
}
