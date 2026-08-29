import { supabaseAdmin } from '@/lib/db';
import { requireAuth } from '@/lib/apiHelpers';

function sessionMins(s) {
  const [sh, sm] = s.start_time.split(':').map(Number);
  const [eh, em] = s.end_time.split(':').map(Number);
  return (eh * 60 + em) - (sh * 60 + sm);
}

export async function GET(request) {
  const { user, error: authError } = await requireAuth(['teacher', 'admin', 'sub_admin']);
  if (authError) return authError;

  const { searchParams } = new URL(request.url);
  const month     = searchParams.get('month');   // YYYY-MM
  const week      = searchParams.get('week');    // YYYY-MM-DD (Monday)
  const teacherId = searchParams.get('teacherId'); // admin/sub_admin only

  // sub_admin needs confirm_timecards to view all teachers
  if (user.role === 'sub_admin') {
    const { data: perms } = await supabaseAdmin
      .from('sub_admin_permissions')
      .select('permission')
      .eq('user_id', user.id);
    const permList = (perms ?? []).map((p) => p.permission);
    if (!permList.includes('confirm_timecards')) {
      return Response.json({ error: 'Không có quyền' }, { status: 403 });
    }
  }

  // Determine which teacher(s) to query
  const filterTeacherId = user.role === 'teacher' ? user.id : (teacherId ? Number(teacherId) : null);

  let query = supabaseAdmin
    .from('session_timecards')
    .select(`
      id, status, teacher_id, teacher_note, teacher_submitted_at, admin_confirmed_at,
      admin_confirmed_by,
      session_id,
      class_sessions(id, date, start_time, end_time, room, class_id,
        classes(id, name, level))
    `)
    .order('teacher_submitted_at', { ascending: false });

  if (filterTeacherId) query = query.eq('teacher_id', filterTeacherId);

  // Date range filter — filter by teacher_submitted_at to avoid nested join issues
  if (month) {
    const [yr, mo] = month.split('-').map(Number);
    const nextMo = mo === 12 ? `${yr + 1}-01` : `${yr}-${String(mo + 1).padStart(2, '0')}`;
    query = query
      .gte('teacher_submitted_at', `${month}-01T00:00:00.000Z`)
      .lt('teacher_submitted_at',  `${nextMo}-01T00:00:00.000Z`);
  } else if (week) {
    const endDate = new Date(week);
    endDate.setDate(endDate.getDate() + 7);
    query = query
      .gte('teacher_submitted_at', `${week}T00:00:00.000Z`)
      .lt('teacher_submitted_at',  endDate.toISOString().split('T')[0] + 'T00:00:00.000Z');
  }

  const { data, error } = await query;
  if (error) return Response.json({ error: error.message }, { status: 500 });

  // Resolve user names without FK-hint joins
  const allUserIds = [...new Set([
    ...(data ?? []).map((t) => t.teacher_id).filter(Boolean),
    ...(data ?? []).map((t) => t.admin_confirmed_by).filter(Boolean),
  ])];
  const { data: usersList } = allUserIds.length > 0
    ? await supabaseAdmin.from('users').select('id, name, username').in('id', allUserIds)
    : { data: [] };
  const usersMap = Object.fromEntries((usersList ?? []).map((u) => [u.id, u]));

  const rows = (data ?? []).map((t) => {
    const s = t.class_sessions;
    const mins = s ? sessionMins(s) : 0;
    return {
      id:                    t.id,
      session_id:            t.session_id,
      status:                t.status,
      teacher_note:          t.teacher_note,
      teacher_submitted_at:  t.teacher_submitted_at,
      admin_confirmed_at:    t.admin_confirmed_at,
      confirmed_by_name:     t.admin_confirmed_by ? (usersMap[t.admin_confirmed_by]?.name ?? null) : null,
      teacher_id:            t.teacher_id,
      teacher_name:          usersMap[t.teacher_id]?.name ?? usersMap[t.teacher_id]?.username ?? '—',
      date:                  s?.date,
      start_time:            s?.start_time,
      end_time:              s?.end_time,
      room:                  s?.room,
      class_id:              s?.class_id,
      class_name:            s?.classes?.name ?? '—',
      class_level:           s?.classes?.level ?? null,
      hours:                 +(mins / 60).toFixed(2),
    };
  });

  // Totals
  const submitted  = rows.filter((r) => r.status === 'submitted');
  const confirmed  = rows.filter((r) => r.status === 'confirmed');
  const totalSubmittedHours = +submitted.reduce((a, r) => a + r.hours, 0).toFixed(2);
  const totalConfirmedHours = +confirmed.reduce((a, r) => a + r.hours, 0).toFixed(2);

  return Response.json({
    data: rows,
    summary: { totalSubmittedHours, totalConfirmedHours, count: rows.length },
  });
}

export async function POST(request) {
  const { user, error: authError } = await requireAuth(['teacher']);
  if (authError) return authError;

  const { sessionId, classId, date, startTime, endTime, note } = await request.json();

  const today = new Date().toISOString().split('T')[0];
  let resolvedSessionId = sessionId;

  if (sessionId) {
    // Exception session — verify it belongs to teacher's class
    const { data: session } = await supabaseAdmin
      .from('class_sessions')
      .select('id, date, classes(teacher_id)')
      .eq('id', sessionId)
      .single();

    if (!session) return Response.json({ error: 'Không tìm thấy buổi học' }, { status: 404 });
    if (session.classes?.teacher_id !== user.id) {
      return Response.json({ error: 'Bạn không phụ trách buổi học này' }, { status: 403 });
    }
    if (session.date >= today) {
      return Response.json({ error: 'Chỉ có thể xác nhận buổi đã qua' }, { status: 400 });
    }
  } else if (classId && date) {
    // Virtual template session — materialize it
    if (!startTime || !endTime) {
      return Response.json({ error: 'startTime và endTime là bắt buộc' }, { status: 400 });
    }
    if (date >= today) {
      return Response.json({ error: 'Chỉ có thể xác nhận buổi đã qua' }, { status: 400 });
    }

    // Verify class belongs to this teacher
    const { data: cls } = await supabaseAdmin
      .from('classes')
      .select('id, teacher_id')
      .eq('id', classId)
      .single();

    if (!cls) return Response.json({ error: 'Không tìm thấy lớp học' }, { status: 404 });
    if (cls.teacher_id !== user.id) {
      return Response.json({ error: 'Bạn không phụ trách lớp học này' }, { status: 403 });
    }

    // Find existing class_sessions record for this class+date
    const { data: existing } = await supabaseAdmin
      .from('class_sessions')
      .select('id, type')
      .eq('class_id', classId)
      .eq('date', date)
      .maybeSingle();

    if (existing?.type === 'cancelled') {
      return Response.json({ error: 'Buổi này đã bị hủy, không thể xác nhận' }, { status: 400 });
    }

    if (existing) {
      resolvedSessionId = existing.id;
    } else {
      // Materialize the virtual session as a class_sessions record
      const { data: created, error: createErr } = await supabaseAdmin
        .from('class_sessions')
        .insert({ class_id: classId, date, type: 'extra', start_time: startTime, end_time: endTime })
        .select('id')
        .single();
      if (createErr) return Response.json({ error: createErr.message }, { status: 500 });
      resolvedSessionId = created.id;
    }
  } else {
    return Response.json({ error: 'Cần cung cấp sessionId hoặc classId + date' }, { status: 400 });
  }

  // Upsert timecard
  const { data, error } = await supabaseAdmin
    .from('session_timecards')
    .upsert(
      {
        session_id:           resolvedSessionId,
        teacher_id:           user.id,
        teacher_note:         note?.trim() || null,
        teacher_submitted_at: new Date().toISOString(),
        status:               'submitted',
      },
      { onConflict: 'session_id' }
    )
    .select()
    .single();

  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json({ data }, { status: 201 });
}
