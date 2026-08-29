import { supabaseAdmin } from '@/lib/db';
import { requireAuth } from '@/lib/apiHelpers';

async function verifyParentOwnsStudent(parentId, studentId) {
  const { data: student } = await supabaseAdmin
    .from('users')
    .select('username')
    .eq('id', studentId)
    .single();
  if (!student) return false;

  const { data: link } = await supabaseAdmin
    .from('parent_children')
    .select('id')
    .eq('parent_id', parentId)
    .eq('child_code', student.username)
    .single();
  return !!link;
}

export async function GET(request) {
  const { user, error: authError } = await requireAuth(['parent']);
  if (authError) return authError;

  const { searchParams } = new URL(request.url);
  const studentId = parseInt(searchParams.get('studentId'), 10);
  const month     = searchParams.get('month'); // YYYY-MM

  if (!studentId || !month) {
    return Response.json({ error: 'studentId và month là bắt buộc' }, { status: 400 });
  }

  const allowed = await verifyParentOwnsStudent(user.id, studentId);
  if (!allowed) return Response.json({ error: 'Không có quyền truy cập' }, { status: 403 });

  const { data } = await supabaseAdmin
    .from('parent_monthly_feedback')
    .select('*')
    .eq('student_id', studentId)
    .eq('month', month)
    .single();

  return Response.json({ data: data ?? null });
}

export async function POST(request) {
  const { user, error: authError } = await requireAuth(['parent']);
  if (authError) return authError;

  const { studentId, month, study_hours, attitude, difficulties, extra_note } = await request.json();

  if (!studentId || !month) {
    return Response.json({ error: 'studentId và month là bắt buộc' }, { status: 400 });
  }

  const allowed = await verifyParentOwnsStudent(user.id, studentId);
  if (!allowed) return Response.json({ error: 'Không có quyền truy cập' }, { status: 403 });

  const { data, error } = await supabaseAdmin
    .from('parent_monthly_feedback')
    .upsert(
      {
        student_id:  studentId,
        parent_id:   user.id,
        month,
        study_hours:  study_hours  ?? null,
        attitude:     attitude     ?? null,
        difficulties: difficulties ?? null,
        extra_note:   extra_note   ?? null,
        created_at:   new Date().toISOString(),
      },
      { onConflict: 'student_id,month' }
    )
    .select()
    .single();

  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json({ data }, { status: 201 });
}
