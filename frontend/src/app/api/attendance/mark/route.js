import { supabaseAdmin } from '@/lib/db';
import { requireAuth } from '@/lib/apiHelpers';

const NOTIFY_STATUSES = ['absent', 'late'];

export async function POST(request) {
  const { error: authError } = await requireAuth(['admin', 'teacher']);
  if (authError) return authError;

  const { records, classId } = await request.json();

  if (!Array.isArray(records) || records.length === 0) {
    return Response.json({ error: 'records array is required' }, { status: 400 });
  }

  const rows = records.map((r) => ({
    student_id: r.studentId,
    date:       r.date,
    status:     r.status ?? 'present',
  }));

  const { error } = await supabaseAdmin
    .from('attendance')
    .upsert(rows, { onConflict: 'student_id,date' });

  if (error) return Response.json({ error: error.message }, { status: 500 });

  // Notify absent/late students + their parents
  const notifyRecords = records.filter((r) => NOTIFY_STATUSES.includes(r.status));
  if (classId && notifyRecords.length > 0) {
    const { data: cls } = await supabaseAdmin
      .from('classes')
      .select('name')
      .eq('id', classId)
      .single();

    const className = cls?.name ?? 'Lớp';
    const dateStr   = notifyRecords[0].date;
    const [, m, d]  = dateStr.split('-');
    const dateLabel = `${d}/${m}`;

    const notifyIds = notifyRecords.map((r) => r.studentId);

    const { data: students } = await supabaseAdmin
      .from('users')
      .select('id, username')
      .in('id', notifyIds);

    const usernames = (students ?? []).map((s) => s.username);

    const { data: parentLinks } = usernames.length
      ? await supabaseAdmin
          .from('parent_children')
          .select('parent_id')
          .in('child_code', usernames)
      : { data: [] };

    const parentIds    = [...new Set((parentLinks ?? []).map((p) => p.parent_id))];
    const allRecipients = [...notifyIds, ...parentIds];

    if (allRecipients.length > 0) {
      const notifications = allRecipients.map((uid) => {
        const isAbsent = notifyRecords.some((r) => r.studentId === uid && r.status === 'absent');
        const label    = isAbsent ? 'vắng mặt' : 'đi muộn';
        return { user_id: uid, type: 'announcement', message: `[${className}] Học viên ${label} ngày ${dateLabel}` };
      });
      await supabaseAdmin.from('notifications').insert(notifications);
    }
  }

  return Response.json({ ok: true, count: records.length });
}
