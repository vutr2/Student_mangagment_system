import { supabaseAdmin } from '@/lib/db';
import { requireAuth } from '@/lib/apiHelpers';
import { writeAuditLog } from '@/lib/auditLog';

async function checkPermission(user) {
  if (user.role === 'admin') return true;
  if (user.role === 'sub_admin') {
    const { data: perms } = await supabaseAdmin
      .from('sub_admin_permissions')
      .select('permission')
      .eq('user_id', user.id);
    return (perms ?? []).map((p) => p.permission).includes('review_feedback');
  }
  return false;
}

// PATCH — edit feedback content before approving
export async function PATCH(request, { params }) {
  const { user, error: authError } = await requireAuth(['admin', 'sub_admin']);
  if (authError) return authError;
  if (!await checkPermission(user)) return Response.json({ error: 'Không có quyền' }, { status: 403 });

  const { id } = await params;
  const { feedback, solution } = await request.json();

  const { data, error } = await supabaseAdmin
    .from('score_feedback')
    .update({ feedback: feedback?.trim() || null, solution: solution?.trim() || null })
    .eq('id', id)
    .eq('status', 'pending')
    .select('id, feedback, solution')
    .single();

  if (error) return Response.json({ error: error.message }, { status: 500 });
  if (!data) return Response.json({ error: 'Không tìm thấy hoặc đã được duyệt' }, { status: 404 });

  await writeAuditLog(supabaseAdmin, {
    changedBy: user.id, action: 'edit_feedback', targetTable: 'score_feedback', targetId: Number(id),
    note: 'Sửa nội dung nhận xét trước khi duyệt',
  });

  return Response.json({ data });
}
