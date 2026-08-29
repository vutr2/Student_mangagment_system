import { supabaseAdmin } from '@/lib/db';
import { getSessionUser } from '@/lib/auth';

const VALID_SKILLS = ['listening', 'speaking', 'reading', 'writing', 'overall'];

const SKILL_LABEL = {
  listening: 'Nghe',
  speaking: 'Nói',
  reading: 'Đọc',
  writing: 'Viết',
  overall: 'Overall',
};

export async function POST(request) {
  const sessionUser = await getSessionUser();
  if (!sessionUser || !['admin', 'teacher'].includes(sessionUser.role)) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { records, feedbacks = {} } = await request.json();

  if (!Array.isArray(records) || records.length === 0) {
    return Response.json({ error: 'records array is required' }, { status: 400 });
  }

  for (const r of records) {
    if (!r.studentId || !r.skill || r.score === undefined) {
      return Response.json({ error: 'Each record needs studentId, skill, score' }, { status: 400 });
    }
    if (!VALID_SKILLS.includes(r.skill)) {
      return Response.json({ error: `Invalid skill: ${r.skill}` }, { status: 400 });
    }
    const s = parseFloat(r.score);
    if (isNaN(s) || s < 0 || s > 9 || (s * 2) % 1 !== 0) {
      return Response.json({ error: 'Điểm IELTS phải từ 0–9, bước 0.5' }, { status: 400 });
    }
  }

  const rows = records.map((r) => ({
    student_id: r.studentId,
    skill: r.skill,
    score: parseFloat(r.score),
  }));

  const { data, error } = await supabaseAdmin
    .from('scores')
    .insert(rows)
    .select();

  if (error) return Response.json({ error: error.message }, { status: 500 });

  // --- Insert score_feedback (status=pending, chờ admin duyệt) ---
  const feedbackRows = [];
  for (const [studentIdStr, fb] of Object.entries(feedbacks)) {
    const feedbackText = fb?.feedback?.trim() || null;
    const solutionText = fb?.solution?.trim() || null;
    if (feedbackText || solutionText) {
      feedbackRows.push({
        student_id:        Number(studentIdStr),
        teacher_id:        sessionUser.id,
        feedback:          feedbackText,
        solution:          solutionText,
        status:            'pending',
        original_feedback: feedbackText,
        original_solution: solutionText,
      });
    }
  }
  if (feedbackRows.length > 0) {
    const { error: fbErr } = await supabaseAdmin.from('score_feedback').insert(feedbackRows);
    if (fbErr) console.error('[score_feedback] insert failed:', fbErr.message);
  }

  // --- Notifications (điểm — không bao gồm feedback, feedback sẽ notify khi được duyệt) ---
  const studentIds = [...new Set(records.map(r => Number(r.studentId)))];

  // Fetch student names and usernames in one query
  const { data: students } = await supabaseAdmin
    .from('users')
    .select('id, name, username')
    .in('id', studentIds)
    .eq('role', 'student');

  const studentMap = new Map((students ?? []).map(s => [s.id, s]));

  // Batch fetch all parents for all affected students in ONE query
  const usernames = [...studentMap.values()].map(s => s.username).filter(Boolean);
  const { data: allParentRows } = usernames.length
    ? await supabaseAdmin
        .from('parent_children')
        .select('parent_id, child_code')
        .in('child_code', usernames)
    : { data: [] };

  // Build Map<child_code, parent_id[]>
  const parentsByCode = new Map();
  for (const row of allParentRows ?? []) {
    if (!parentsByCode.has(row.child_code)) parentsByCode.set(row.child_code, []);
    parentsByCode.get(row.child_code).push(row.parent_id);
  }

  const notifications = [];
  for (const studentId of studentIds) {
    const student = studentMap.get(studentId);
    const skillLabels = records
      .filter(r => Number(r.studentId) === studentId)
      .map(r => SKILL_LABEL[r.skill] ?? r.skill)
      .join(', ');

    notifications.push({
      user_id: studentId,
      type: 'score_update',
      message: `📝 Giáo viên vừa cập nhật điểm của bạn (${skillLabels}).`,
    });

    if (student) {
      for (const parentId of parentsByCode.get(student.username) ?? []) {
        notifications.push({
          user_id: parentId,
          type: 'score_update',
          message: `📝 Giáo viên vừa cập nhật điểm của ${student.name ?? student.username} (${skillLabels}).`,
        });
      }
    }
  }

  if (notifications.length > 0) {
    const { error: notifErr } = await supabaseAdmin.from('notifications').insert(notifications);
    if (notifErr) console.error('[notifications] insert failed:', notifErr.message);
  }

  return Response.json({ data });
}
