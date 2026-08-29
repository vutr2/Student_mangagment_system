import { supabaseAdmin } from '@/lib/db';
import { requirePermission } from '@/lib/apiHelpers';

export async function POST(request) {
  const { error: authError } = await requirePermission('manage_classes');
  if (authError) return authError;

  const { name, level, teacher_id, course_type, schedule_text, manager_name, manager_id, total_sessions, max_students } = await request.json();

  if (!name || !level) {
    return Response.json({ error: 'Tên lớp và cấp độ là bắt buộc' }, { status: 400 });
  }

  const { data, error } = await supabaseAdmin
    .from('classes')
    .insert({
      name:           name.trim(),
      level:          level.trim(),
      teacher_id:     teacher_id     || null,
      manager_id:     manager_id     || null,
      course_type:    course_type    || null,
      schedule_text:  schedule_text  || null,
      manager_name:   manager_name   || null,
      total_sessions: total_sessions ? parseInt(total_sessions) : 0,
      max_students:   max_students   ? parseInt(max_students)   : null,
    })
    .select('id, name, level, teacher_id, manager_id, course_type, schedule_text, manager_name, total_sessions, max_students')
    .single();

  if (error) return Response.json({ error: error.message }, { status: 500 });

  return Response.json({ data });
}
