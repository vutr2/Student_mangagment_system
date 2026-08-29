import { supabaseAdmin } from '@/lib/db';

/**
 * Build a formatted notification message for a session.
 * date: 'YYYY-MM-DD', startTime/endTime: 'HH:MM' or 'HH:MM:SS'
 */
export function buildSessionMessage(prefix, className, date, startTime, endTime, room) {
  const [, m, d] = date.split('-');
  const timeLabel = `${startTime.slice(0, 5)}–${endTime.slice(0, 5)}`;
  const roomLabel = room ? ` · Phòng ${room}` : '';
  return `[${className}] ${prefix}: ${d}/${m} ${timeLabel}${roomLabel}`;
}

/**
 * Insert notifications for the teacher and all active students of a class.
 */
export async function notifySessionRecipients(classId, message) {
  const [{ data: cls }, { data: enrollments }] = await Promise.all([
    supabaseAdmin.from('classes').select('teacher_id').eq('id', classId).single(),
    supabaseAdmin.from('enrollments').select('student_id').eq('class_id', classId).eq('status', 'active'),
  ]);

  const recipients = [
    ...(cls?.teacher_id ? [cls.teacher_id] : []),
    ...(enrollments ?? []).map((e) => e.student_id),
  ];

  if (recipients.length === 0) return;

  await supabaseAdmin.from('notifications').insert(
    recipients.map((uid) => ({ user_id: uid, type: 'announcement', message }))
  );
}
