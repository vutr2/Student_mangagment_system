import { supabaseAdmin } from '@/lib/db';
import { requirePermission } from '@/lib/apiHelpers';

export async function PATCH(request) {
  const { error: authError } = await requirePermission('manage_classes');
  if (authError) return authError;

  const { classId, scheduleDays, scheduleStart, scheduleEnd, scheduleRoom } = await request.json();

  if (!classId) {
    return Response.json({ error: 'classId là bắt buộc' }, { status: 400 });
  }

  // Clear schedule if no days provided
  const clearing = !scheduleDays || scheduleDays.length === 0;

  const updates = {
    schedule_days:  clearing ? null : JSON.stringify(scheduleDays.map(Number)),
    schedule_start: clearing ? null : (scheduleStart || null),
    schedule_end:   clearing ? null : (scheduleEnd   || null),
    schedule_room:  clearing ? null : (scheduleRoom?.trim() || null),
  };

  if (!clearing && (!scheduleStart || !scheduleEnd)) {
    return Response.json({ error: 'scheduleStart và scheduleEnd là bắt buộc' }, { status: 400 });
  }

  if (!clearing && scheduleStart >= scheduleEnd) {
    return Response.json({ error: 'Giờ kết thúc phải sau giờ bắt đầu' }, { status: 400 });
  }

  const { data, error } = await supabaseAdmin
    .from('classes')
    .update(updates)
    .eq('id', classId)
    .select('id, name, schedule_days, schedule_start, schedule_end, schedule_room')
    .single();

  if (error) return Response.json({ error: error.message }, { status: 500 });

  return Response.json({ data });
}
