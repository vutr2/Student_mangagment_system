import { supabaseAdmin } from '@/lib/db';
import { requireAuth } from '@/lib/apiHelpers';

// Called on page load for student/parent.
// Creates a birthday notification if the user (or their child) has a birthday this month
// and no notification has been created yet this year.
export async function POST() {
  const { user: sessionUser, error: authError } = await requireAuth(['student', 'parent']);
  if (authError) return Response.json({ ok: true }); // silently ignore for non-student/parent

  const now = new Date();
  const currentMonth = now.getMonth() + 1; // 1-12
  const currentYear = now.getFullYear();
  const yearStart = `${currentYear}-01-01`;
  const yearEnd   = `${currentYear}-12-31`;

  // Fetch full user profile
  const { data: user } = await supabaseAdmin
    .from('users')
    .select('id, name, dob, role')
    .eq('id', sessionUser.id)
    .single();

  if (!user) return Response.json({ ok: true });

  const toCreate = []; // { user_id, message }

  // Check own birthday
  if (user.dob) {
    const birthMonth = new Date(user.dob).getMonth() + 1;
    if (birthMonth === currentMonth) {
      // Check if already notified this year
      const { data: existing } = await supabaseAdmin
        .from('notifications')
        .select('id')
        .eq('user_id', user.id)
        .eq('type', 'birthday')
        .gte('created_at', yearStart)
        .lte('created_at', yearEnd)
        .limit(1);

      if (!existing || existing.length === 0) {
        toCreate.push({
          user_id: user.id,
          type: 'birthday',
          message: `🎂 Chúc mừng sinh nhật ${user.name ?? ''}! Chúc bạn một ngày sinh nhật thật vui vẻ và tràn đầy hạnh phúc!`,
        });
      }
    }
  }

  // For parents: also check each declared child's birthday
  if (user.role === 'parent') {
    const { data: children } = await supabaseAdmin
      .from('parent_children')
      .select('child_name, child_dob, child_code')
      .eq('parent_id', user.id);

    for (const child of children ?? []) {
      if (!child.child_dob) continue;
      const childBirthMonth = new Date(child.child_dob).getMonth() + 1;
      if (childBirthMonth !== currentMonth) continue;

      // Check if already notified this year for this child (message contains child code)
      const { data: existing } = await supabaseAdmin
        .from('notifications')
        .select('id')
        .eq('user_id', user.id)
        .eq('type', 'birthday')
        .ilike('message', `%${child.child_code}%`)
        .gte('created_at', yearStart)
        .lte('created_at', yearEnd)
        .limit(1);

      if (!existing || existing.length === 0) {
        toCreate.push({
          user_id: user.id,
          type: 'birthday',
          message: `🎂 Tháng này là sinh nhật của ${child.child_name} (${child.child_code})! Chúc bé một sinh nhật thật vui!`,
        });
      }
    }
  }

  if (toCreate.length > 0) {
    await supabaseAdmin.from('notifications').insert(toCreate);
  }

  return Response.json({ ok: true, created: toCreate.length });
}
