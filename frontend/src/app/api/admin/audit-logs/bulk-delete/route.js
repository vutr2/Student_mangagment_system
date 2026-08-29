import { supabaseAdmin } from '@/lib/db';
import { requireAuth } from '@/lib/apiHelpers';

export async function DELETE(request) {
  const { error: authError } = await requireAuth(['admin']);
  if (authError) return authError;

  const { ids } = await request.json();

  if (!Array.isArray(ids) || ids.length === 0) {
    return Response.json({ error: 'Chưa chọn bản ghi nào' }, { status: 400 });
  }

  const { error } = await supabaseAdmin
    .from('audit_logs')
    .delete()
    .in('id', ids);

  if (error) return Response.json({ error: error.message }, { status: 500 });

  return Response.json({ ok: true, deleted: ids.length });
}
