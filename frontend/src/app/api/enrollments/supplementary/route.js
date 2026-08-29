import { supabaseAdmin } from '@/lib/db';
import { requirePermission } from '@/lib/apiHelpers';

export async function POST(request) {
  const { error: authError } = await requirePermission('manage_classes');
  if (authError) return authError;

  const { studentId, classId } = await request.json();

  if (!studentId || !classId) {
    return Response.json({ error: 'studentId và classId là bắt buộc' }, { status: 400 });
  }

  // Check not already enrolled in this class
  const { data: existing } = await supabaseAdmin
    .from('enrollments')
    .select('id')
    .eq('student_id', studentId)
    .eq('class_id', classId)
    .eq('status', 'active')
    .single();

  if (existing) {
    return Response.json({ error: 'Học sinh đã đang học trong lớp này' }, { status: 400 });
  }

  const today = new Date().toISOString().split('T')[0];

  const { data, error } = await supabaseAdmin
    .from('enrollments')
    .insert({
      student_id:      studentId,
      class_id:        classId,
      start_date:      today,
      status:          'active',
      enrollment_type: 'supplementary',
    })
    .select()
    .single();

  if (error) return Response.json({ error: error.message }, { status: 500 });

  return Response.json({ data }, { status: 201 });
}
