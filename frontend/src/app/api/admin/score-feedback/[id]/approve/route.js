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

export async function POST(request, { params }) {
  const { user, error: authError } = await requireAuth(['admin', 'sub_admin']);
  if (authError) return authError;
  if (!await checkPermission(user)) return Response.json({ error: 'Không có quyền' }, { status: 403 });

  const { id } = await params;

  // Approve the feedback
  const { data: fb, error } = await supabaseAdmin
    .from('score_feedback')
    .update({ status: 'approved', reviewed_by: user.id, reviewed_at: new Date().toISOString() })
    .eq('id', id)
    .eq('status', 'pending')
    .select('id, student_id, feedback, solution, teacher:users!score_feedback_teacher_id_fkey(name, username)')
    .single();

  if (error) return Response.json({ error: error.message }, { status: 500 });
  if (!fb) return Response.json({ error: 'Không tìm thấy hoặc đã được duyệt' }, { status: 404 });

  // Send notification to student
  const notifications = [
    {
      user_id: fb.student_id,
      type:    'score_update',
      message: `📋 Giáo viên ${fb.teacher?.name ?? fb.teacher?.username ?? ''} có nhận xét mới cho bạn.`,
    },
  ];

  // Send to parents too
  const { data: student } = await supabaseAdmin
    .from('users')
    .select('username')
    .eq('id', fb.student_id)
    .single();

  if (student?.username) {
    const { data: parentRows } = await supabaseAdmin
      .from('parent_children')
      .select('parent_id')
      .eq('child_code', student.username);
    for (const { parent_id } of parentRows ?? []) {
      notifications.push({
        user_id: parent_id,
        type:    'score_update',
        message: `📋 Giáo viên ${fb.teacher?.name ?? fb.teacher?.username ?? ''} có nhận xét mới cho con bạn.`,
      });
    }
  }

  const { error: notifErr } = await supabaseAdmin.from('notifications').insert(notifications);
  if (notifErr) console.error('[approve feedback] notification failed:', notifErr.message);

  await writeAuditLog(supabaseAdmin, {
    changedBy: user.id, action: 'approve_feedback', targetTable: 'score_feedback', targetId: Number(id),
    note: 'Duyệt nhận xét và gửi tới học viên/phụ huynh',
  });

  return Response.json({ ok: true });
}
