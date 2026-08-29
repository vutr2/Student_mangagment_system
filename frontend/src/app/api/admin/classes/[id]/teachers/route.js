import { supabaseAdmin } from '@/lib/db';
import { requirePermission } from '@/lib/apiHelpers';

export async function GET(request, { params }) {
  const { error: authError } = await requirePermission('manage_classes');
  if (authError) return authError;

  const { id: rawId } = await params;
  const classId = parseInt(rawId, 10);

  const { data, error } = await supabaseAdmin
    .from('class_teachers')
    .select('id, teacher_id, role, users(name, username)')
    .eq('class_id', classId);

  if (error) return Response.json({ error: error.message }, { status: 500 });

  return Response.json({
    data: (data ?? []).map((r) => ({
      id:           r.id,
      teacher_id:   r.teacher_id,
      role:         r.role,
      teacher_name: r.users?.name ?? r.users?.username ?? '—',
    })),
  });
}

export async function POST(request, { params }) {
  const { error: authError } = await requirePermission('manage_classes');
  if (authError) return authError;

  const { id: rawId } = await params;
  const classId = parseInt(rawId, 10);
  const { teacher_id, role = 'assistant' } = await request.json();

  if (!teacher_id) return Response.json({ error: 'teacher_id là bắt buộc' }, { status: 400 });

  const { data, error } = await supabaseAdmin
    .from('class_teachers')
    .insert({ class_id: classId, teacher_id, role })
    .select('id, teacher_id, role, users(name, username)')
    .single();

  if (error) {
    if (error.code === '23505') return Response.json({ error: 'Giáo viên đã có trong lớp này' }, { status: 409 });
    return Response.json({ error: error.message }, { status: 500 });
  }

  return Response.json({
    data: {
      id:           data.id,
      teacher_id:   data.teacher_id,
      role:         data.role,
      teacher_name: data.users?.name ?? data.users?.username ?? '—',
    },
  }, { status: 201 });
}

export async function DELETE(request, { params }) {
  const { error: authError } = await requirePermission('manage_classes');
  if (authError) return authError;

  const { id: rawId } = await params;
  const classId = parseInt(rawId, 10);
  const { searchParams } = new URL(request.url);
  const entryId = parseInt(searchParams.get('entryId'), 10);

  if (!entryId) return Response.json({ error: 'entryId là bắt buộc' }, { status: 400 });

  const { error } = await supabaseAdmin
    .from('class_teachers')
    .delete()
    .eq('id', entryId)
    .eq('class_id', classId);

  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json({ ok: true });
}
