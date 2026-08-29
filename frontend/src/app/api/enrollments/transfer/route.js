import { supabaseAdmin } from '@/lib/db';
import { requirePermission } from '@/lib/apiHelpers';

export async function POST(request) {
  const { error: authError } = await requirePermission('transfer_students');
  if (authError) return authError;

  const { studentId, enrollmentId, newClassId, reason } = await request.json();

  if (!studentId || !newClassId) {
    return Response.json({ error: 'studentId and newClassId are required' }, { status: 400 });
  }

  const today = new Date().toISOString().split('T')[0];

  // 1. Mark the specified enrollment (or all active if none specified) as transferred
  let updateQuery = supabaseAdmin
    .from('enrollments')
    .update({ status: 'transferred', end_date: today, transfer_reason: reason || null });

  updateQuery = enrollmentId
    ? updateQuery.eq('id', enrollmentId)
    : updateQuery.eq('student_id', studentId).eq('status', 'active');

  const { error: updateError } = await updateQuery;

  if (updateError) {
    return Response.json({ error: updateError.message }, { status: 500 });
  }

  // 2. Insert new active enrollment
  const { data, error: insertError } = await supabaseAdmin
    .from('enrollments')
    .insert({
      student_id: studentId,
      class_id: newClassId,
      start_date: today,
      status: 'active',
    })
    .select()
    .single();

  if (insertError) {
    return Response.json({ error: insertError.message }, { status: 500 });
  }

  return Response.json({ data });
}
