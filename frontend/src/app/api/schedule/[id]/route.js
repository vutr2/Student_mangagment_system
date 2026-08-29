import { supabaseAdmin } from '@/lib/db';
import { requirePermission, requireAuth } from '@/lib/apiHelpers';

export async function PUT(request, { params }) {
  const { error: authError } = await requirePermission('manage_classes');
  if (authError) return authError;

  const { id: rawId } = await params;
  const id = parseInt(rawId);
  const { type, date, startTime, endTime, room, note } = await request.json();

  if (startTime && endTime && startTime >= endTime) {
    return Response.json({ error: 'Giờ kết thúc phải sau giờ bắt đầu' }, { status: 400 });
  }

  const updates = {};
  if (type      !== undefined) updates.type       = type;
  if (date      !== undefined) updates.date        = date;
  if (startTime !== undefined) updates.start_time  = startTime || null;
  if (endTime   !== undefined) updates.end_time    = endTime   || null;
  if (room      !== undefined) updates.room        = room      || null;
  if (note      !== undefined) updates.note        = note      || null;

  const { data, error } = await supabaseAdmin
    .from('class_sessions')
    .update(updates)
    .eq('id', id)
    .select('id, date, type, start_time, end_time, room, note, class_id')
    .single();

  if (error) return Response.json({ error: error.message }, { status: 500 });

  return Response.json({ data });
}

export async function DELETE(request, { params }) {
  const { user, error: authError } = await requireAuth(['admin', 'sub_admin', 'teacher']);
  if (authError) return authError;

  const { id: rawId } = await params;
  const id = parseInt(rawId);

  // Teachers can only restore (delete) cancelled exceptions for their own classes
  if (user.role === 'teacher') {
    const { data: exc } = await supabaseAdmin
      .from('class_sessions')
      .select('type, class_id, classes(teacher_id)')
      .eq('id', id)
      .single();
    if (!exc || exc.type !== 'cancelled' || exc.classes?.teacher_id !== user.id) {
      return Response.json({ error: 'Không có quyền' }, { status: 403 });
    }
  } else if (user.role === 'sub_admin') {
    if (!(user.permissions ?? []).includes('manage_classes')) {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }
  }

  const { error } = await supabaseAdmin.from('class_sessions').delete().eq('id', id);
  if (error) return Response.json({ error: error.message }, { status: 500 });

  return Response.json({ ok: true });
}
