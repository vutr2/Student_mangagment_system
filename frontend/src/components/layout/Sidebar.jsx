'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { PERMISSION_LINKS } from '@/lib/permissions';

const ROLE_LINKS = {
  admin: [
    { label: 'Create User', href: '/admin' },
    { label: 'Classes', href: '/admin/classes' },
    { label: 'Teachers', href: '/admin/teachers' },
    { label: 'Students', href: '/admin/students' },
    { label: 'Transfer', href: '/admin/transfer' },
    { label: 'Enrollments', href: '/admin/enrollments' },
    { label: 'Thời khóa biểu', href: '/admin/schedule' },
    { label: 'Timecard GV', href: '/admin/timecards' },
    { label: 'Thông báo', href: '/admin/notifications' },
    { label: 'Banners', href: '/admin/banners' },
    { label: 'Sub Admins', href: '/admin/sub-admins' },
    { label: 'Duyệt nhận xét', href: '/admin/score-feedback' },
    { label: 'Nhật ký HĐ', href: '/admin/audit-logs' },
    { label: 'Gói dịch vụ', href: '/admin/billing' },
    { label: 'Cài đặt trung tâm', href: '/admin/settings' },
  ],
  teacher: [
    { label: 'Nhập điểm', href: '/teacher' },
    { label: 'Thời khóa biểu', href: '/teacher/schedule' },
    { label: 'Lịch sử Enrollment', href: '/teacher/enrollments' },
    { label: 'Hồ sơ', href: '/teacher/profile' },
  ],
  parent: [
    { label: 'Thông tin con em', href: '/parent' },
    { label: 'Hồ sơ', href: '/parent/profile' },
  ],
  student: [
    { label: 'Kết quả học tập', href: '/student' },
    { label: 'Lịch học', href: '/student/schedule' },
    { label: 'Hồ sơ', href: '/student/profile' },
  ],
};

export default function Sidebar({ role, user, isOpen, onClose }) {
  const pathname = usePathname();

  let links;
  if (role === 'sub_admin') {
    links = (user?.permissions ?? [])
      .filter((p) => PERMISSION_LINKS[p])
      .map((p) => PERMISSION_LINKS[p]);
  } else {
    links = ROLE_LINKS[role] ?? [];
  }

  return (
    <aside
      className={`fixed top-0 bottom-0 left-0 z-40 w-56 flex-shrink-0 py-4
        transform transition-transform duration-200 ease-in-out
        md:static md:z-auto md:min-h-screen
        ${isOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}`}
      style={{ background: 'var(--surface)', borderRight: '1px solid var(--border)' }}>
      <button
        className="md:hidden absolute top-3 right-3"
        style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--muted)', fontSize: '1rem', padding: '4px 8px' }}
        onClick={onClose}
        aria-label="Dong menu">
        &#10005;
      </button>
      <p className="px-4 mb-2 text-xs font-semibold uppercase tracking-widest"
        style={{ color: 'var(--muted-light)' }}>
        {role ?? 'Menu'}
      </p>
      <ul className="px-2">
        {links.map((link) => {
          const isActive = pathname === link.href;
          return (
            <li key={link.href} className="mb-0.5">
              <Link
                href={link.href}
                onClick={onClose}
                className="block px-3 py-2 text-sm font-medium rounded-lg transition-colors"
                style={{
                  color: isActive ? 'var(--brand)' : '#475569',
                  background: isActive ? 'var(--brand-light)' : 'transparent',
                }}>
                {link.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </aside>
  );
}
