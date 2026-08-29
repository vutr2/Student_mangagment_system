import { supabaseAdmin } from '@/lib/db';
import { requireAuth } from '@/lib/apiHelpers';

const SKILL_LABEL = {
  listening: 'Listening',
  speaking:  'Speaking',
  reading:   'Reading',
  writing:   'Writing',
  overall:   'Overall',
};

export async function GET(request) {
  const { error: authError } = await requireAuth();
  if (authError) return authError;

  const { searchParams } = new URL(request.url);
  const studentId = searchParams.get('studentId');

  if (!studentId) {
    return Response.json({ error: 'studentId is required' }, { status: 400 });
  }

  const { data, error } = await supabaseAdmin
    .from('scores')
    .select('id, student_id, skill, score, created_at, users(name, username)')
    .eq('student_id', studentId)
    .order('created_at', { ascending: false })
    .order('id', { ascending: false });

  if (error) return Response.json({ error: error.message }, { status: 500 });

  const scores = data.map((s) => ({
    id: s.id,
    student_id: s.student_id,
    student_name: s.users?.name ?? s.users?.username ?? '—',
    skill: s.skill,
    skill_label: SKILL_LABEL[s.skill] ?? s.skill,
    score: s.score,
    created_at: s.created_at,
  }));

  return Response.json({ data: scores });
}
