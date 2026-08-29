import { supabaseAdmin } from '@/lib/db';
import { requireAuth } from '@/lib/apiHelpers';

export async function GET() {
  const { user: sessionUser, error: authError } = await requireAuth(['parent']);
  if (authError) return authError;

  // Get declared children
  const { data: declared, error: declaredErr } = await supabaseAdmin
    .from('parent_children')
    .select('child_name, child_dob, child_code')
    .eq('parent_id', sessionUser.id);

  if (declaredErr) return Response.json({ error: declaredErr.message }, { status: 500 });
  if (!declared || declared.length === 0) return Response.json({ data: [] });

  const codes = declared.map(d => d.child_code);

  // Find matching students by username (child_code)
  const { data: students, error: stuErr } = await supabaseAdmin
    .from('users')
    .select(`id, username, name, dob,
      enrollments(status, goal, classes(name, level, schedule_text,
        users(name, username)))`)
    .in('username', codes)
    .eq('role', 'student');

  if (stuErr) return Response.json({ error: stuErr.message }, { status: 500 });

  const studentMap = new Map((students ?? []).map(s => [s.username, s]));

  const result = declared.map(d => {
    const student = studentMap.get(d.child_code);
    if (!student) {
      return {
        matched: false,
        child_name: d.child_name,
        child_dob: d.child_dob,
        child_code: d.child_code,
      };
    }
    const activeEnrollment = (student.enrollments ?? []).find(e => e.status === 'active');
    const cls = activeEnrollment?.classes;
    const profileReady = !!student.name;
    return {
      matched: true,
      profile_ready: profileReady,
      id: student.id,
      name: student.name ?? d.child_name,
      dob: student.dob ?? d.child_dob,
      child_code: d.child_code,
      class_name:    cls?.name ?? '—',
      class_level:   cls?.level ?? null,
      schedule_text: cls?.schedule_text ?? null,
      teacher_name:  cls?.users?.name ?? cls?.users?.username ?? null,
      goal:          activeEnrollment?.goal ?? null,
    };
  });

  return Response.json({ data: result });
}
