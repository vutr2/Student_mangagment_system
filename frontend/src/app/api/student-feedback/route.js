import { supabaseAdmin } from '@/lib/db';
import { requireAuth } from '@/lib/apiHelpers';

export async function POST(request) {
  const { user, error: authError } = await requireAuth(['student']);
  if (authError) return authError;

  const { classId, message, show_teacher } = await request.json();

  if (!classId || !message?.trim()) {
    return Response.json({ error: 'classId và message là bắt buộc' }, { status: 400 });
  }

  // Validate student is actually enrolled in this class
  const { data: enrollment } = await supabaseAdmin
    .from('enrollments')
    .select('id')
    .eq('student_id', user.id)
    .eq('class_id', classId)
    .eq('status', 'active')
    .single();

  if (!enrollment) {
    return Response.json({ error: 'Bạn không thuộc lớp này' }, { status: 403 });
  }

  const { data, error } = await supabaseAdmin
    .from('student_feedback')
    .insert({
      student_id:   user.id,
      class_id:     classId,
      message:      message.trim(),
      show_teacher: show_teacher === true,
    })
    .select()
    .single();

  if (error) return Response.json({ error: error.message }, { status: 500 });

  return Response.json({ data }, { status: 201 });
}

export async function GET(request) {
  const { user, error: authError } = await requireAuth();
  if (authError) return authError;

  const { searchParams } = new URL(request.url);
  const classId = searchParams.get('classId');

  let query = supabaseAdmin
    .from('student_feedback')
    .select(`
      id, message, show_teacher, created_at,
      class_id, classes(id, name, teacher_id, users!teacher_id(id, name, username)),
      student_id
    `)
    .order('created_at', { ascending: false });

  if (user.role === 'student') {
    // Students see only their own feedback
    query = query.eq('student_id', user.id);
  } else if (user.role === 'teacher') {
    // Teachers see only show_teacher=true feedback for their classes
    const { data: teacherClasses } = await supabaseAdmin
      .from('classes')
      .select('id')
      .eq('teacher_id', user.id);
    const classIds = (teacherClasses ?? []).map((c) => c.id);
    if (classIds.length === 0) return Response.json({ data: [] });
    query = query.in('class_id', classIds).eq('show_teacher', true);
    if (classId) query = query.eq('class_id', parseInt(classId));
  } else if (user.role === 'admin' || user.role === 'sub_admin') {
    // Admin sees everything
    if (classId) query = query.eq('class_id', parseInt(classId));
  } else {
    return Response.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { data, error } = await query;
  if (error) return Response.json({ error: error.message }, { status: 500 });

  // Resolve student names separately to avoid FK-hint issues
  const studentIds = [...new Set((data ?? []).map((f) => f.student_id).filter(Boolean))];
  const { data: studentsList } = studentIds.length > 0
    ? await supabaseAdmin.from('users').select('id, name, username').in('id', studentIds)
    : { data: [] };
  const studentsMap = Object.fromEntries((studentsList ?? []).map((u) => [u.id, u]));

  const feedback = (data ?? []).map((f) => ({
    id:           f.id,
    message:      f.message,
    show_teacher: f.show_teacher,
    created_at:   f.created_at,
    class_id:     f.class_id,
    class_name:   f.classes?.name,
    teacher_id:   f.classes?.teacher_id,
    teacher_name: f.classes?.users?.name ?? f.classes?.users?.username ?? '—',
    student_id:   f.student_id,
    student_name: studentsMap[f.student_id]?.name ?? studentsMap[f.student_id]?.username ?? '—',
  }));

  return Response.json({ data: feedback });
}
