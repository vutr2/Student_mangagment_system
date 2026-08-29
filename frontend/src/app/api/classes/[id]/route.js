import { supabaseAdmin } from '@/lib/db';
import { requirePermission } from '@/lib/apiHelpers';

export async function PATCH(request, { params }) {
  const { error: authError } = await requirePermission('manage_classes');
  if (authError) return authError;

  const { id: rawId } = await params;
  const id = parseInt(rawId);

  const { name, level, course_type, schedule_text, total_sessions, max_students, manager_name, manager_id, teacher_id } = await request.json();

  if (!name || !level) {
    return Response.json({ error: 'Tên lớp và trình độ là bắt buộc' }, { status: 400 });
  }

  const updates = {
    name:           name.trim(),
    level:          level.trim(),
    course_type:    course_type?.trim()    || null,
    schedule_text:  schedule_text?.trim()  || null,
    total_sessions: total_sessions ? parseInt(total_sessions) : 0,
    max_students:   max_students   ? parseInt(max_students)   : null,
    manager_name:   manager_name?.trim()   || null,
    manager_id:     manager_id             || null,
    teacher_id:     teacher_id             || null,
  };

  const { data, error } = await supabaseAdmin
    .from('classes')
    .update(updates)
    .eq('id', id)
    .select('id, name, level, course_type, schedule_text, total_sessions, max_students, manager_name, manager_id, teacher_id')
    .single();

  if (error) return Response.json({ error: error.message }, { status: 500 });

  return Response.json({ data });
}
