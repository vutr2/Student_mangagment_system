import bcrypt from 'bcryptjs';
import { supabaseAdmin } from '@/lib/db';
import { requireAuth } from '@/lib/apiHelpers';
import { writeAuditLog } from '@/lib/auditLog';

async function checkPermission(user) {
  if (user.role === 'admin') return true;
  if (user.role === 'sub_admin') {
    const { data: perms } = await supabaseAdmin
      .from('sub_admin_permissions')
      .select('permission')
      .eq('user_id', user.id);
    return (perms ?? []).map((p) => p.permission).includes('import_students');
  }
  return false;
}

export async function POST(request) {
  const { user, error: authError } = await requireAuth(['admin', 'sub_admin']);
  if (authError) return authError;
  if (!await checkPermission(user)) return Response.json({ error: 'Không có quyền' }, { status: 403 });

  const { rows, classId } = await request.json();

  if (!Array.isArray(rows) || rows.length === 0) {
    return Response.json({ error: 'Không có dữ liệu để import' }, { status: 400 });
  }

  if (rows.length > 500) {
    return Response.json({ error: 'Tối đa 500 học viên mỗi lần import' }, { status: 400 });
  }

  const imported = [];
  const skipped  = [];
  const errors   = [];

  for (const row of rows) {
    const username = row.username?.toString().trim().toUpperCase();
    const password = row.password?.toString().trim();
    const name     = row.name?.toString().trim() || null;
    const registered_course = row.registered_course?.toString().trim() || null;

    if (!username) { errors.push({ row, reason: 'Thiếu username' }); continue; }
    if (!password || password.length < 6) { errors.push({ username, reason: 'Mật khẩu phải có ít nhất 6 ký tự' }); continue; }

    try {
      const password_hash = await bcrypt.hash(password, 10);
      const { data, error } = await supabaseAdmin
        .from('users')
        .insert({ username, password_hash, role: 'student', profile_completed: false, name, registered_course })
        .select('id, username')
        .single();

      if (error) {
        if (error.code === '23505') {
          skipped.push({ username, reason: 'Mã đã tồn tại' });
        } else {
          errors.push({ username, reason: error.message });
        }
      } else {
        imported.push(data.username);
      }
    } catch (e) {
      errors.push({ username, reason: e.message });
    }
  }

  // Enroll imported students into a class if classId provided
  let enrolled = 0;
  if (classId && imported.length > 0) {
    const { data: newUsers } = await supabaseAdmin
      .from('users')
      .select('id')
      .in('username', imported);

    if (newUsers?.length > 0) {
      const enrollmentRows = newUsers.map((u) => ({
        student_id:      u.id,
        class_id:        classId,
        start_date:      new Date().toISOString().split('T')[0],
        status:          'active',
        enrollment_type: 'main',
      }));
      const { data: enrolledData, error: enrollErr } = await supabaseAdmin
        .from('enrollments')
        .insert(enrollmentRows)
        .select('id');
      if (!enrollErr) enrolled = enrolledData?.length ?? 0;
    }
  }

  await writeAuditLog(supabaseAdmin, {
    changedBy: user.id,
    action: 'import_students',
    targetTable: 'users',
    note: `Import ${imported.length} học viên từ file${classId ? `, xếp vào lớp ID ${classId}` : ''}`,
  });

  return Response.json({ imported: imported.length, importedList: imported, skipped, errors, enrolled });
}
