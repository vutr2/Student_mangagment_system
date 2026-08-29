import { supabaseAdmin } from '@/lib/db';
import { requirePermission } from '@/lib/apiHelpers';

export async function PATCH(request) {
  const { error: authError } = await requirePermission('manage_classes');
  if (authError) return authError;

  const { classId, teacher_id } = await request.json();

  if (!classId) {
    return Response.json({ error: 'classId là bắt buộc' }, { status: 400 });
  }

  const { data, error } = await supabaseAdmin
    .from('classes')
    .update({ teacher_id: teacher_id || null })
    .eq('id', classId)
    .select('id, name, level, teacher_id')
    .single();

  if (error) return Response.json({ error: error.message }, { status: 500 });

  return Response.json({ data });
}
