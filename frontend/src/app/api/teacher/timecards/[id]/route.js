import { supabaseAdmin } from '@/lib/db';
import { requireAuth } from '@/lib/apiHelpers';

export async function PATCH(request, { params }) {
  const { user, error: authError } = await requireAuth(['admin', 'sub_admin']);
  if (authError) return authError;

  // sub_admin needs confirm_timecards permission
  if (user.role === 'sub_admin') {
    const { data: perms } = await supabaseAdmin
      .from('sub_admin_permissions')
      .select('permission')
      .eq('user_id', user.id);
    const permList = (perms ?? []).map((p) => p.permission);
    if (!permList.includes('confirm_timecards')) {
      return Response.json({ error: 'Không có quyền duyệt timecard' }, { status: 403 });
    }
  }

  const { id } = await params;
  const { status } = await request.json();

  if (status !== 'confirmed') {
    return Response.json({ error: 'status phải là confirmed' }, { status: 400 });
  }

  const { data, error } = await supabaseAdmin
    .from('session_timecards')
    .update({
      status:              'confirmed',
      admin_confirmed_at:  new Date().toISOString(),
      admin_confirmed_by:  user.id,
    })
    .eq('id', id)
    .select()
    .single();

  if (error) return Response.json({ error: error.message }, { status: 500 });
  if (!data) return Response.json({ error: 'Không tìm thấy timecard' }, { status: 404 });

  return Response.json({ data });
}
