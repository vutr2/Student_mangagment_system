import { ROLES } from './constants';

export const PERMISSIONS = {
  manageUsers: [ROLES.ADMIN],
  manageClasses: [ROLES.ADMIN],
  transferStudents: [ROLES.ADMIN],
  markAttendance: [ROLES.ADMIN, ROLES.TEACHER],
  createScores: [ROLES.ADMIN, ROLES.TEACHER],
  viewStudents: [ROLES.ADMIN, ROLES.TEACHER],
  viewOwnChild: [ROLES.PARENT],
  viewOwnData: [ROLES.STUDENT],
};

export function hasPermission(role, permission) {
  return PERMISSIONS[permission]?.includes(role) ?? false;
}

// Sub-admin granular permissions
// group: 'feature' = functional permissions, 'student_field' = field-level access for student data
export const PERMISSION_LIST = [
  { key: 'manage_users',         label: 'Quản lý người dùng (tạo, xem tài khoản)',  group: 'feature' },
  { key: 'manage_classes',       label: 'Quản lý lớp học (tạo lớp, phân công GV)',  group: 'feature' },
  { key: 'view_teachers',        label: 'Xem danh sách giáo viên',                   group: 'feature' },
  { key: 'view_students',        label: 'Xem danh sách học viên',                    group: 'feature' },
  { key: 'transfer_students',    label: 'Chuyển lớp học viên',                       group: 'feature' },
  { key: 'view_enrollments',     label: 'Xem lịch sử enrollment',                    group: 'feature' },
  { key: 'send_notifications',   label: 'Gửi thông báo',                             group: 'feature' },
  { key: 'view_schedule',        label: 'Xem thời khóa biểu',                        group: 'feature' },
  { key: 'confirm_timecards',   label: 'Duyệt timecard giáo viên',                   group: 'feature' },
  { key: 'review_feedback',     label: 'Duyệt nhận xét của giáo viên',               group: 'feature' },
  { key: 'import_students',     label: 'Import học viên từ file CSV/Excel',           group: 'feature' },
  // Field-level: only relevant when view_students is granted
  { key: 'view_student_dob',        label: 'Ngày sinh học viên',                            group: 'student_field' },
  { key: 'view_student_cccd',       label: 'CCCD học viên',                                 group: 'student_field' },
  { key: 'view_student_phone',      label: 'Số điện thoại học viên',                        group: 'student_field' },
  { key: 'view_student_address',    label: 'Địa chỉ học viên',                              group: 'student_field' },
  { key: 'view_student_email',      label: 'Email học viên',                                group: 'student_field' },
  { key: 'view_student_school',     label: 'Trường / lớp học học viên',                     group: 'student_field' },
  { key: 'view_parent_info',        label: 'Thông tin phụ huynh (tên, SĐT)',                 group: 'student_field' },
  { key: 'view_parent_cccd',        label: 'CCCD phụ huynh',                                group: 'student_field' },
  { key: 'view_registration_info',  label: 'Thông tin đăng ký khoá học',                    group: 'student_field' },
  { key: 'view_enrollment_info',    label: 'Lịch sử học & enrollment',                      group: 'student_field' },
  { key: 'view_fee_info',           label: 'Học phí & lịch sử đóng tiền',                   group: 'student_field' },
];

// Map: permission key → sidebar link for sub_admin dynamic sidebar
export const PERMISSION_LINKS = {
  manage_users:      { label: 'Create User',  href: '/admin' },
  manage_classes:    { label: 'Classes',       href: '/admin/classes' },
  view_teachers:     { label: 'Teachers',      href: '/admin/teachers' },
  view_students:     { label: 'Students',      href: '/admin/students' },
  transfer_students: { label: 'Transfer',      href: '/admin/transfer' },
  view_enrollments:  { label: 'Enrollments',      href: '/admin/enrollments' },
  view_schedule:       { label: 'Thời khóa biểu',  href: '/admin/schedule' },
  confirm_timecards:   { label: 'Timecard GV',     href: '/admin/timecards' },
  review_feedback:     { label: 'Duyệt nhận xét', href: '/admin/score-feedback' },
  send_notifications:  { label: 'Thông báo',        href: '/admin/notifications' },
  import_students:     { label: 'Import học viên',  href: '/admin/students' },
};
