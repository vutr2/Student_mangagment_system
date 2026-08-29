import { supabaseAdmin } from '@/lib/db';
import { requireAuth } from '@/lib/apiHelpers';

export async function GET(request) {
  const { user, error: authError } = await requireAuth(['parent']);
  if (authError) return authError;

  const { searchParams } = new URL(request.url);
  const studentId = parseInt(searchParams.get('studentId'), 10);
  const month     = searchParams.get('month'); // YYYY-MM

  if (!studentId) return Response.json({ error: 'studentId là bắt buộc' }, { status: 400 });

  const { data: student } = await supabaseAdmin
    .from('users')
    .select('id, username')
    .eq('id', studentId)
    .single();

  if (!student) return Response.json({ error: 'Không tìm thấy học sinh' }, { status: 404 });

  const { data: link } = await supabaseAdmin
    .from('parent_children')
    .select('id')
    .eq('parent_id', user.id)
    .eq('child_code', student.username)
    .single();

  if (!link) return Response.json({ error: 'Không có quyền truy cập' }, { status: 403 });

  const now = new Date();
  const targetMonth = month ?? `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const [yr, mo] = targetMonth.split('-').map(Number);
  const startDate = `${targetMonth}-01`;
  const lastDay   = new Date(yr, mo, 0).getDate();
  const endDate   = `${targetMonth}-${String(lastDay).padStart(2, '0')}`;

  const { data: records, error } = await supabaseAdmin
    .from('attendance')
    .select('date, status')
    .eq('student_id', studentId)
    .gte('date', startDate)
    .lte('date', endDate)
    .order('date');

  if (error) return Response.json({ error: error.message }, { status: 500 });

  const rows = records ?? [];
  return Response.json({
    data: rows,
    summary: {
      month,
      total:          rows.length,
      present_count:  rows.filter((r) => r.status === 'present').length,
      absent_count:   rows.filter((r) => r.status === 'absent').length,
      late_count:     rows.filter((r) => r.status === 'late').length,
      excused_count:  rows.filter((r) => r.status === 'excused').length,
    },
  });
}
