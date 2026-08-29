import { supabaseAdmin } from '@/lib/db';
import { requireAuth } from '@/lib/apiHelpers';

const ACTION_LABELS = {
  approve_feedback: 'Duyệt nhận xét',
  edit_feedback:    'Sửa nhận xét',
  import_students:  'Import học viên',
  update_account:   'Sửa tài khoản',
  update_student:   'Sửa thông tin học viên',
  delete_accounts:  'Xoá tài khoản',
  import_classes:   'Import lớp học',
  delete_classes:   'Xoá lớp học',
};

export async function GET(request) {
  const { error: authError } = await requireAuth(['admin']);
  if (authError) return authError;

  const { searchParams } = new URL(request.url);
  const action    = searchParams.get('action');
  const dateFrom  = searchParams.get('from');
  const dateTo    = searchParams.get('to');
  const page      = Math.max(1, parseInt(searchParams.get('page') ?? '1'));
  const pageSize  = 50;

  let query = supabaseAdmin
    .from('audit_logs')
    .select('id, action, target_table, target_id, note, changed_at, users!audit_logs_changed_by_fkey(id, name, username)', { count: 'exact' })
    .order('changed_at', { ascending: false })
    .range((page - 1) * pageSize, page * pageSize - 1);

  if (action) query = query.eq('action', action);
  if (dateFrom) query = query.gte('changed_at', dateFrom);
  if (dateTo)   query = query.lte('changed_at', dateTo + 'T23:59:59');

  const { data, count, error } = await query;
  if (error) return Response.json({ error: error.message }, { status: 500 });

  const rows = (data ?? []).map((r) => ({
    id:           r.id,
    action:       r.action,
    action_label: ACTION_LABELS[r.action] ?? r.action,
    target_table: r.target_table,
    target_id:    r.target_id,
    note:         r.note,
    changed_at:   r.changed_at,
    account:      r.users?.name ?? r.users?.username ?? '—',
    account_code: r.users?.username,
  }));

  return Response.json({ data: rows, total: count ?? 0, page, pageSize });
}
