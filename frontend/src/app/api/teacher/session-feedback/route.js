import { supabaseAdmin } from '@/lib/db';
import { requireAuth } from '@/lib/apiHelpers';

export async function GET(request) {
  const { error: authError } = await requireAuth(['admin', 'sub_admin', 'teacher']);
  if (authError) return authError;

  const { searchParams } = new URL(request.url);
  const classId     = searchParams.get('classId');
  const sessionDate = searchParams.get('date');

  if (!classId || !sessionDate) {
    return Response.json({ error: 'classId và date là bắt buộc' }, { status: 400 });
  }

  const { data, error } = await supabaseAdmin
    .from('session_feedback')
    .select('id, content, created_at, teacher_id, users(name, username)')
    .eq('class_id', parseInt(classId))
    .eq('session_date', sessionDate);

  if (error) return Response.json({ error: error.message }, { status: 500 });

  return Response.json({
    data: (data ?? []).map((r) => ({
      id:           r.id,
      content:      r.content,
      created_at:   r.created_at,
      teacher_id:   r.teacher_id,
      teacher_name: r.users?.name ?? r.users?.username ?? '—',
    })),
  });
}

export async function POST(request) {
  const { user, error: authError } = await requireAuth(['admin', 'teacher']);
  if (authError) return authError;

  const { classId, sessionDate, content } = await request.json();

  if (!classId || !sessionDate || !content?.trim()) {
    return Response.json({ error: 'classId, sessionDate, content là bắt buộc' }, { status: 400 });
  }

  const { data, error } = await supabaseAdmin
    .from('session_feedback')
    .upsert(
      { class_id: classId, session_date: sessionDate, teacher_id: user.id, content: content.trim() },
      { onConflict: 'class_id,session_date,teacher_id' }
    )
    .select('id, content, created_at')
    .single();

  if (error) return Response.json({ error: error.message }, { status: 500 });

  return Response.json({ data });
}
