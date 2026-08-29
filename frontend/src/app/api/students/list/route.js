import { supabaseAdmin } from '@/lib/db';
import { requireAuth } from '@/lib/apiHelpers';

const WARN_THRESHOLD = 3;

function maskFields(students, user) {
  if (user.role !== 'sub_admin') return students;
  const fp = user.permissions ?? [];
  return students.map(({ dob, cccd, phone, address, ...rest }) => ({
    ...rest,
    ...(fp.includes('view_student_dob')     ? { dob }     : {}),
    ...(fp.includes('view_student_cccd')    ? { cccd }    : {}),
    ...(fp.includes('view_student_phone')   ? { phone }   : {}),
    ...(fp.includes('view_student_address') ? { address } : {}),
  }));
}

export async function GET(request) {
  const { user, error: authError } = await requireAuth();
  if (authError) return authError;

  const { searchParams } = new URL(request.url);
  const classId  = searchParams.get('classId');
  const classIds = searchParams.get('classIds');
  const search   = searchParams.get('search')?.trim() ?? '';

  if (classId || classIds) {
    const ids = classIds ? classIds.split(',').map(Number) : [Number(classId)];

    let query = supabaseAdmin
      .from('enrollments')
      .select('id, status, users(id, name, username, dob, cccd, phone, address), classes(id, name)')
      .eq('status', 'active');

    query = ids.length === 1 ? query.eq('class_id', ids[0]) : query.in('class_id', ids);

    const { data, error } = await query;
    if (error) return Response.json({ error: error.message }, { status: 500 });

    let students = data.map((e) => ({
      id: e.users?.id,
      name: e.users?.name ?? e.users?.username,
      username: e.users?.username,
      dob: e.users?.dob,
      cccd: e.users?.cccd,
      phone: e.users?.phone,
      address: e.users?.address,
      class_id: e.classes?.id,
      class_name: e.classes?.name,
      status: e.status,
    }));

    // Client-side text filter when class filter is active (small dataset)
    if (search) {
      const q = search.toLowerCase();
      students = students.filter(
        (s) =>
          s.name?.toLowerCase().includes(q) ||
          s.username?.toLowerCase().includes(q) ||
          s.class_name?.toLowerCase().includes(q),
      );
    }

    return Response.json({ data: maskFields(students, user) });
  }

  // All students — server-side search + paginated
  const page           = Math.max(0, parseInt(searchParams.get('page')  ?? '0', 10));
  const limit          = Math.min(100, parseInt(searchParams.get('limit') ?? '50', 10));
  const includeProgress = searchParams.get('includeProgress') === '1';

  // Sub-admin auto-filter: only show students in managed classes
  let studentIdFilter = null;
  let managedIdSet    = null;

  if (user.role === 'sub_admin') {
    const { data: managedClasses } = await supabaseAdmin
      .from('classes').select('id').eq('manager_id', user.id);
    const managedIds = (managedClasses ?? []).map((c) => c.id);
    managedIdSet = new Set(managedIds);

    if (managedIds.length === 0) {
      return Response.json({ data: [], page, limit, hasMore: false });
    }

    const { data: managedEnrollments } = await supabaseAdmin
      .from('enrollments').select('student_id').in('class_id', managedIds).eq('status', 'active');
    studentIdFilter = [...new Set((managedEnrollments ?? []).map((e) => e.student_id))];

    if (studentIdFilter.length === 0) {
      return Response.json({ data: [], page, limit, hasMore: false });
    }
  }

  let query = supabaseAdmin
    .from('users')
    .select('id, name, username, dob, cccd, phone, address, enrollments(id, status, enrollment_type, classes(id, name))')
    .eq('role', 'student')
    .order('name')
    .range(page * limit, (page + 1) * limit - 1);

  if (studentIdFilter) {
    query = query.in('id', studentIdFilter);
  }

  if (search) {
    query = query.or(`name.ilike.%${search}%,username.ilike.%${search}%`);
  }

  const { data, error } = await query;
  if (error) return Response.json({ error: error.message }, { status: 500 });

  let students = data.map((u) => {
    let active = (u.enrollments ?? []).filter((e) => e.status === 'active');
    // Sub-admin: only expose enrollments for their managed classes
    if (managedIdSet) {
      active = active.filter((e) => managedIdSet.has(e.classes?.id));
    }
    return {
      id: u.id,
      name: u.name ?? u.username,
      username: u.username,
      dob: u.dob,
      cccd: u.cccd,
      phone: u.phone,
      address: u.address,
      classes: active.map((e) => ({
        enrollment_id:   e.id,
        class_id:        e.classes?.id,
        class_name:      e.classes?.name ?? '—',
        enrollment_type: e.enrollment_type,
      })),
    };
  });

  // Compute per-class attendance progress when requested
  if (includeProgress && students.length > 0) {
    const allClassIds = [...new Set(students.flatMap((s) => s.classes.map((c) => c.class_id)).filter(Boolean))];

    if (allClassIds.length > 0) {
      const [{ data: classData }, { data: exceptions }] = await Promise.all([
        supabaseAdmin.from('classes').select('id, schedule_days').in('id', allClassIds),
        supabaseAdmin.from('class_sessions').select('class_id, date, type').in('class_id', allClassIds),
      ]);

      const todayDate = new Date();
      const cutoff    = new Date(todayDate);
      cutoff.setDate(cutoff.getDate() - 120);

      // Build session date sets per class (last 120 days)
      const classSessionDates = {};
      for (const cls of classData ?? []) {
        const dates    = new Set();
        const exc      = (exceptions ?? []).filter((e) => e.class_id === cls.id);
        const cancelled = new Set(exc.filter((e) => e.type === 'cancelled').map((e) => e.date));
        const extra    = exc.filter((e) => e.type === 'extra' || e.type === 'override').map((e) => e.date);

        if (cls.schedule_days) {
          try {
            const days = JSON.parse(cls.schedule_days).map(Number);
            const cur  = new Date(cutoff);
            while (cur <= todayDate) {
              if (days.includes(cur.getDay())) {
                const d = cur.toISOString().split('T')[0];
                if (!cancelled.has(d)) dates.add(d);
              }
              cur.setDate(cur.getDate() + 1);
            }
          } catch {}
        }

        for (const d of extra) {
          if (!cancelled.has(d)) dates.add(d);
        }

        classSessionDates[cls.id] = dates;
      }

      const allDates      = [...new Set(Object.values(classSessionDates).flatMap((s) => [...s]))];
      const allStudentIds = students.map((s) => s.id);

      let attQuery = supabaseAdmin
        .from('attendance').select('student_id, date, status')
        .in('student_id', allStudentIds);
      if (allDates.length > 0) attQuery = attQuery.in('date', allDates);
      const { data: attData } = await attQuery;

      const attMap = {};
      for (const a of attData ?? []) {
        if (!attMap[a.student_id]) attMap[a.student_id] = {};
        attMap[a.student_id][a.date] = a.status;
      }

      for (const s of students) {
        s.classes = s.classes.map((c) => {
          const dates      = classSessionDates[c.class_id] ?? new Set();
          const studentAtt = attMap[s.id] ?? {};
          let present = 0, absent = 0, late = 0, excused = 0;
          for (const d of dates) {
            const status = studentAtt[d];
            if (status === 'present')      present++;
            else if (status === 'absent')  absent++;
            else if (status === 'late')    late++;
            else if (status === 'excused') excused++;
          }
          return {
            ...c,
            progress: { present, absent, late, excused, warned: absent + late >= WARN_THRESHOLD },
          };
        });
      }
    }
  }

  return Response.json({ data: maskFields(students, user), page, limit, hasMore: data.length === limit });
}
