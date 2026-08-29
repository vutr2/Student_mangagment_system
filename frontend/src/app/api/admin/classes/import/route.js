import { supabaseAdmin } from '@/lib/db';
import { requirePermission } from '@/lib/apiHelpers';
import { writeAuditLog } from '@/lib/auditLog';

export async function POST(request) {
  const { user, error: authError } = await requirePermission('manage_classes');
  if (authError) return authError;

  const { rows } = await request.json();

  if (!Array.isArray(rows) || rows.length === 0) {
    return Response.json({ error: 'Không có dữ liệu để import' }, { status: 400 });
  }
  if (rows.length > 200) {
    return Response.json({ error: 'Tối đa 200 lớp mỗi lần import' }, { status: 400 });
  }

  // Resolve teacher + manager usernames → ids in one query
  const teacherUsernames = [...new Set(
    rows.map((r) => r.teacher_username?.toString().trim().toUpperCase()).filter(Boolean)
  )];
  const managerUsernames = [...new Set(
    rows.map((r) => r.manager_username?.toString().trim().toUpperCase()).filter(Boolean)
  )];
  const allUsernames = [...new Set([...teacherUsernames, ...managerUsernames])];
  const teacherMap = {};
  const managerMap = {};
  if (allUsernames.length > 0) {
    const { data: users } = await supabaseAdmin
      .from('users')
      .select('id, username, role')
      .in('username', allUsernames);
    for (const u of users ?? []) {
      if (teacherUsernames.includes(u.username)) teacherMap[u.username] = u.id;
      if (managerUsernames.includes(u.username)) managerMap[u.username] = u.id;
    }
  }

  // Check existing class names to detect duplicates
  const incomingNames = rows.map((r) => r.name?.toString().trim()).filter(Boolean);
  const { data: existing } = await supabaseAdmin
    .from('classes')
    .select('name')
    .in('name', incomingNames);
  const existingNames = new Set((existing ?? []).map((c) => c.name));

  const toInsert = [];
  const skipped  = [];
  const errors   = [];

  for (const row of rows) {
    const name  = row.name?.toString().trim();
    const level = row.level?.toString().trim();

    if (!name)  { errors.push({ row, reason: 'Thiếu tên lớp' }); continue; }
    if (!level) { errors.push({ name, reason: 'Thiếu trình độ' }); continue; }

    if (existingNames.has(name)) {
      skipped.push({ name, reason: 'Tên lớp đã tồn tại' });
      continue;
    }

    const teacherUsername = row.teacher_username?.toString().trim().toUpperCase() || null;
    const managerUsername = row.manager_username?.toString().trim().toUpperCase() || null;
    const teacher_id      = teacherUsername ? (teacherMap[teacherUsername] ?? null) : null;
    const manager_id      = managerUsername ? (managerMap[managerUsername] ?? null) : null;

    toInsert.push({
      name,
      level,
      course_type:    row.course_type?.toString().trim()    || null,
      schedule_text:  row.schedule_text?.toString().trim()  || null,
      total_sessions: row.total_sessions ? parseInt(row.total_sessions) || 0 : 0,
      max_students:   row.max_students   ? parseInt(row.max_students)   || null : null,
      manager_name:   row.manager_name?.toString().trim()   || null,
      manager_id,
      teacher_id,
    });
  }

  let imported = 0;
  if (toInsert.length > 0) {
    const { data, error } = await supabaseAdmin
      .from('classes')
      .insert(toInsert)
      .select('id');
    if (error) return Response.json({ error: error.message }, { status: 500 });
    imported = data?.length ?? 0;
  }

  await writeAuditLog(supabaseAdmin, {
    changedBy: user.id,
    action: 'import_classes',
    targetTable: 'classes',
    note: `Import ${imported} lớp từ file`,
  });

  return Response.json({ imported, skipped, errors });
}
