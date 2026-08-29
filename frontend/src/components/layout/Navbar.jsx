'use client';

import { useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import { useAppStore } from '@/store/useAppStore';
import { logout } from '@/services/auth.service';
import NotificationBell from '@/components/features/notifications/NotificationBell';

export default function Navbar({ onToggleSidebar }) {
  const { user } = useAuth();
  const setUser = useAppStore((s) => s.setUser);
  const router = useRouter();

  async function handleLogout() {
    try {
      await logout();
    } catch {
      // ignore — cookie will expire anyway
    }
    setUser(null);
    router.push('/login');
  }

  return (
    <nav
      className="flex items-center justify-between px-3 md:px-6 py-3"
      style={{ background: 'var(--surface)', borderBottom: '1px solid var(--border)' }}>
      <div className="flex items-center gap-3">
        <button
          className="md:hidden"
          style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '4px', display: 'flex', flexDirection: 'column', gap: '4px' }}
          onClick={onToggleSidebar}
          aria-label="Mo menu">
          <span style={{ display: 'block', width: '20px', height: '2px', background: 'var(--foreground)', borderRadius: '1px' }} />
          <span style={{ display: 'block', width: '20px', height: '2px', background: 'var(--foreground)', borderRadius: '1px' }} />
          <span style={{ display: 'block', width: '20px', height: '2px', background: 'var(--foreground)', borderRadius: '1px' }} />
        </button>
        <span className="text-lg font-bold" style={{ color: 'var(--brand)' }}>CenterOS</span>
      </div>
      {user && (
        <div className="flex items-center gap-2 md:gap-4">
          <NotificationBell checkBirthday={['student', 'parent'].includes(user.role)} />
          <span className="text-sm hidden sm:inline" style={{ color: 'var(--muted)' }}>
            <span className="truncate max-w-[100px] inline-block align-bottom">{user.name}</span>
            <span className="ml-2 px-2 py-0.5 rounded-full text-xs font-semibold"
              style={{ background: 'var(--brand-light)', color: 'var(--brand)' }}>
              {user.role}
            </span>
          </span>
          <button
            onClick={handleLogout}
            className="text-sm font-semibold px-3 py-1.5 rounded-lg"
            style={{ background: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--foreground)' }}>
            Logout
          </button>
        </div>
      )}
    </nav>
  );
}
