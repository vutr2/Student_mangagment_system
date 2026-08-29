import { supabaseAdmin } from '@/lib/db';
import { requireAuth } from '@/lib/apiHelpers';

const VALID_SKILLS = ['listening', 'speaking', 'reading', 'writing', 'overall'];

export async function POST(request) {
  const { error: authError } = await requireAuth(['admin', 'teacher']);
  if (authError) return authError;

  const { studentId, skill, score, feedback, solution } = await request.json();

  if (!studentId || !skill || score === undefined) {
    return Response.json({ error: 'studentId, skill và score là bắt buộc' }, { status: 400 });
  }

  if (!VALID_SKILLS.includes(skill)) {
    return Response.json({ error: 'Kỹ năng không hợp lệ' }, { status: 400 });
  }

  const { data, error } = await supabaseAdmin
    .from('scores')
    .insert({ student_id: studentId, skill, score: parseFloat(score), feedback: feedback || null, solution: solution || null })
    .select()
    .single();

  if (error) return Response.json({ error: error.message }, { status: 500 });

  return Response.json({ data });
}
