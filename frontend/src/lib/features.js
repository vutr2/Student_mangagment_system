// Toggleable optional modules. Core modules (students, classes, attendance,
// scores, parent portal) are always on and never appear here — only the
// ones a center can reasonably choose not to use.
export const FEATURE_KEYS = ['fee_tracking', 'timecards', 'banners', 'sub_admins'];

export const FEATURES = {
  fee_tracking: { label: 'Sổ thu học phí', description: 'Ghi nhận học phí theo từng đợt đóng.' },
  timecards:    { label: 'Timecard giáo viên', description: 'Giáo viên chấm công theo buổi dạy.' },
  banners:      { label: 'Banner & thông báo nổi bật', description: 'Hiển thị banner/popup cho học viên, phụ huynh.' },
  sub_admins:   { label: 'Phân quyền sub-admin', description: 'Tạo tài khoản trợ lý quản trị với quyền giới hạn.' },
};

export function isValidFeatureKey(key) {
  return FEATURE_KEYS.includes(key);
}
