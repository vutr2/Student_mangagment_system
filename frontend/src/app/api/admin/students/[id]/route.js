import { supabaseAdmin } from '@/lib/db';
import { requireAuth } from '@/lib/apiHelpers';

// Returns only the student fields the caller is permitted to see.
// Admin always gets everything; sub_admin/teacher are filtered by permissions.
function applyFieldPermissions(student, parents, enrollments, role, permissions) {
  if (role === 'admin') {
    return { student, parents, enrollments };
  }

  const perms = permissions ?? [];

  // Base fields always visible
  const filteredStudent = {
    id:                student.id,
    username:          student.username,
    name:              student.name,
    profile_completed: student.profile_completed,
  };

  if (perms.includes('view_student_dob'))      filteredStudent.dob             = student.dob;
  if (perms.includes('view_student_phone'))     filteredStudent.phone           = student.phone;
  if (perms.includes('view_student_email'))     filteredStudent.email           = student.email;
  if (perms.includes('view_student_address'))   filteredStudent.address         = student.address;
  if (perms.includes('view_student_cccd')) {
    filteredStudent.cccd            = student.cccd;
    filteredStudent.cccd_issue_date = student.cccd_issue_date;
  }
  if (perms.includes('view_student_school')) {
    filteredStudent.school_class = student.school_class;
    filteredStudent.school_name  = student.school_name;
  }
  if (perms.includes('view_registration_info')) {
    filteredStudent.registered_course  = student.registered_course;
    filteredStudent.entry_score        = student.entry_score;
    filteredStudent.entry_test_date    = student.entry_test_date;
    filteredStudent.expected_end_date  = student.expected_end_date;
    filteredStudent.counselor          = student.counselor;
    filteredStudent.registration_notes = student.registration_notes;
  }

  // Filter parent records based on permissions
  let filteredParents = [];
  if (perms.includes('view_parent_info')) {
    // name + phone always; cccd only if view_parent_cccd is also granted
    filteredParents = parents.map((p) => {
      const entry = { id: p.id, relation: p.relation, name: p.name, phone: p.phone };
      if (perms.includes('view_parent_cccd')) {
        entry.cccd            = p.cccd;
        entry.cccd_issue_date = p.cccd_issue_date;
      }
      return entry;
    });
  }

  let filteredEnrollments = [];
  if (perms.includes('view_enrollment_info')) {
    filteredEnrollments = enrollments.map((e) => {
      if (perms.includes('view_fee_info')) return e;
      const { total_fee, payments, ...rest } = e;
      return { ...rest, payments: [] };
    });
  }

  return {
    student:     filteredStudent,
    parents:     filteredParents,
    enrollments: filteredEnrollments,
  };
}

export async function GET(request, { params }) {
  const { user, error: authError } = await requireAuth(['admin', 'sub_admin', 'teacher']);
  if (authError) return authError;

  const { id } = await params;

  const { data: student, error } = await supabaseAdmin
    .from('users')
    .select('id, username, role, name, dob, cccd, cccd_issue_date, address, phone, email, school_class, school_name, profile_completed, registered_course, entry_score, entry_test_date, expected_end_date, counselor, registration_notes, ielts_target, ielts_target_date, study_goal')
    .eq('username', id.toUpperCase())
    .eq('role', 'student')
    .single();

  if (error || !student) return Response.json({ error: 'Không tìm thấy học sinh' }, { status: 404 });

  const studentId = student.id;

  const { data: parents } = await supabaseAdmin
    .from('student_parents')
    .select('id, relation, name, phone, cccd, cccd_issue_date')
    .eq('student_id', studentId)
    .order('relation');

  const { data: enrollments } = await supabaseAdmin
    .from('enrollments')
    .select(`
      id, start_date, end_date, status, enrollment_type,
      counselor, entry_score, entry_test_date, expected_end_date, notes, total_fee,
      classes(id, name, level, course_type, schedule_text)
    `)
    .eq('student_id', studentId)
    .order('start_date', { ascending: false });

  const enrollmentIds = (enrollments ?? []).map((e) => e.id);
  let paymentsMap = {};
  if (enrollmentIds.length > 0) {
    const { data: payments } = await supabaseAdmin
      .from('fee_payments')
      .select('id, enrollment_id, sequence, amount, receipt_code, method, paid_date, note')
      .in('enrollment_id', enrollmentIds)
      .order('sequence');
    (payments ?? []).forEach((p) => {
      if (!paymentsMap[p.enrollment_id]) paymentsMap[p.enrollment_id] = [];
      paymentsMap[p.enrollment_id].push(p);
    });
  }

  const enrichedEnrollments = (enrollments ?? []).map((e) => ({
    ...e,
    payments: paymentsMap[e.id] ?? [],
  }));

  const { student: s, parents: p, enrollments: enr } = applyFieldPermissions(
    student,
    parents ?? [],
    enrichedEnrollments,
    user.role,
    user.permissions,
  );

  return Response.json({ data: { ...s, parents: p, enrollments: enr } });
}

export async function PUT(request, { params }) {
  // Only admin can edit student data
  const { user, error: authError } = await requireAuth(['admin']);
  if (authError) return authError;

  const { id } = await params;
  const {
    name, dob, phone, cccd, cccd_issue_date, email, address, school_class, school_name, parents,
    registered_course, entry_score, entry_test_date, expected_end_date, counselor, registration_notes,
  } = await request.json();

  const { data: student } = await supabaseAdmin
    .from('users')
    .select('id')
    .eq('username', id.toUpperCase())
    .eq('role', 'student')
    .single();

  if (!student) return Response.json({ error: 'Không tìm thấy học sinh' }, { status: 404 });
  const studentId = student.id;

  const { error: userError } = await supabaseAdmin
    .from('users')
    .update({
      name:               name?.trim()               || null,
      dob:                dob                        || null,
      phone:              phone?.trim()              || null,
      cccd:               cccd?.trim()               || null,
      cccd_issue_date:    cccd_issue_date            || null,
      email:              email?.trim()              || null,
      address:            address?.trim()            || null,
      school_class:       school_class?.trim()       || null,
      school_name:        school_name?.trim()        || null,
      registered_course:  registered_course?.trim()  || null,
      entry_score:        entry_score != null && entry_score !== '' ? Number(entry_score) : null,
      entry_test_date:    entry_test_date            || null,
      expected_end_date:  expected_end_date          || null,
      counselor:          counselor?.trim()          || null,
      registration_notes: registration_notes?.trim() || null,
    })
    .eq('id', studentId)
    .eq('role', 'student');

  if (userError) return Response.json({ error: userError.message }, { status: 500 });

  if (Array.isArray(parents)) {
    for (const p of parents) {
      if (!p.relation) continue;
      const row = {
        student_id:      studentId,
        relation:        p.relation,
        name:            p.name?.trim()          || null,
        phone:           p.phone?.trim()         || null,
        cccd:            p.cccd?.trim()          || null,
        cccd_issue_date: p.cccd_issue_date       || null,
      };
      if (p.id) {
        await supabaseAdmin.from('student_parents').update(row).eq('id', p.id);
      } else {
        const { data: existing } = await supabaseAdmin
          .from('student_parents')
          .select('id')
          .eq('student_id', studentId)
          .eq('relation', p.relation)
          .single();
        if (existing) {
          await supabaseAdmin.from('student_parents').update(row).eq('id', existing.id);
        } else {
          await supabaseAdmin.from('student_parents').insert(row);
        }
      }
    }
  }

  return Response.json({ success: true });
}
