import { supabaseAdmin } from '@/lib/db';
import { requireAuth, requirePermission } from '@/lib/apiHelpers';

// GET — list pending feedbacks for admin/QLHV
export async function GET(request) {
  const { user, error: authError } = await requireAuth(['admin', 'sub_admin']);
  if (authError) return authError;

  // sub_admin needs review_feedback permission
  if (user.role === 'sub_admin') {
    const { data: perms } = await supabaseAdmin
      .from('sub_admin_permissions')
      .select('permission')
      .eq('user_id', user.id);
    if (!(perms ?? []).map((p) => p.permission).includes('review_feedback')) {
      return Response.json({ error: 'Không có quyền duyệt nhận xét' }, { status: 403 });
    }
  }

  const { searchParams } = new URL(request.url);
  const statusFilter = searchParams.get('status') ?? 'pending';

  const { data, error } = await supabaseAdmin
    .from('score_feedback')
    .select(`
      id, feedback, solution, original_feedback, original_solution,
      status, created_at, reviewed_at,
      student:users!score_feedback_student_id_fkey(id, name, username),
      teacher:users!score_feedback_teacher_id_fkey(id, name, username),
      reviewer:users!score_feedback_reviewed_by_fkey(id, name, username)
    `)
    .eq('status', statusFilter)
    .order('created_at', { ascending: false });

  if (error) return Response.json({ error: error.message }, { status: 500 });

  return Response.json({ data: data ?? [] });
}
