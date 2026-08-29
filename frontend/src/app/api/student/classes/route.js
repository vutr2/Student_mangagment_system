import { supabaseAdmin } from '@/lib/db';
import { requireAuth } from '@/lib/apiHelpers';

export async function GET() {
  const { user, error: authError } = await requireAuth(['student']);
  if (authError) return authError;

  const { data, error } = await supabaseAdmin
    .from('enrollments')
    .select('class_id, classes(id, name, users(id, name, username))')
    .eq('student_id', user.id)
    .eq('status', 'active');

  if (error) return Response.json({ error: error.message }, { status: 500 });

  const classes = (data ?? []).map((e) => ({
    class_id:     e.classes?.id,
    class_name:   e.classes?.name,
    teacher_name: e.classes?.users?.name ?? e.classes?.users?.username ?? '—',
  }));

  return Response.json({ data: classes });
}
