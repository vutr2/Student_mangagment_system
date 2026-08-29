import { supabaseAdmin } from '@/lib/db';
import { requireAuth } from '@/lib/apiHelpers';

// Students can update their learning goals at any time (not gated by profile_completed)
export async function PATCH(request) {
  const { user: sessionUser, error: authError } = await requireAuth(['student']);
  if (authError) return authError;

  const { ielts_target, ielts_target_date, study_goal } = await request.json();

  const { error } = await supabaseAdmin
    .from('users')
    .update({
      ielts_target:      ielts_target != null && ielts_target !== '' ? Number(ielts_target) : null,
      ielts_target_date: ielts_target_date || null,
      study_goal:        study_goal?.trim() || null,
    })
    .eq('id', sessionUser.id);

  if (error) return Response.json({ error: error.message }, { status: 500 });

  return Response.json({ ok: true });
}
