import { supabaseAdmin } from '@/lib/db';
import { requirePermission } from '@/lib/apiHelpers';

export async function PATCH(request) {
  const { error: authError } = await requirePermission('manage_classes');
  if (authError) return authError;

  const { classIds, teacher_id } = await request.json();

  if (!Array.isArray(classIds) || classIds.length === 0) {
    return Response.json({ error: 'Chưa chọn lớp nào' }, { status: 400 });
  }

  const { error } = await supabaseAdmin
    .from('classes')
    .update({ teacher_id: teacher_id || null })
    .in('id', classIds);

  if (error) return Response.json({ error: error.message }, { status: 500 });

  return Response.json({ ok: true, updated: classIds.length });
}
