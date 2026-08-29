'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { login } from '@/services/auth.service';
import { useAppStore } from '@/store/useAppStore';

const ROLE_HOME = {
  admin: '/admin',
  sub_admin: '/admin',
  teacher: '/teacher',
  parent: '/parent',
  student: '/student',
};

export default function LoginPage() {
  const [form, setForm] = useState({ slug: '', username: '', password: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const setUser = useAppStore((s) => s.setUser);
  const router = useRouter();

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { user } = await login(form);
      setUser(user);
      // Mark session as active so useSessionGuard knows the tab is live
      sessionStorage.setItem('isLoggedIn', '1');
      localStorage.removeItem('lastClose');
      if (!user.profile_completed) {
        router.push('/complete-profile');
      } else {
        router.push(ROLE_HOME[user.role] ?? '/');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="min-h-screen flex items-center justify-center"
      style={{ background: 'var(--background)' }}
    >
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <p className="text-2xl font-bold" style={{ color: 'var(--blue-primary)' }}>CenterOS</p>
          <p className="text-sm text-gray-400 mt-2">
            Đăng nhập vào tài khoản của bạn
          </p>
        </div>

        <div className="card">
          <div className="card-body">
            <form onSubmit={handleSubmit}>
              <div className="input-group">
                <label htmlFor="slug">Mã trung tâm</label>
                <input
                  id="slug"
                  type="text"
                  value={form.slug}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, slug: e.target.value }))
                  }
                  placeholder="VD: worldlink"
                  autoComplete="organization"
                />
              </div>
              <div className="input-group">
                <label htmlFor="username">Tên đăng nhập</label>
                <input
                  id="username"
                  type="text"
                  value={form.username}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, username: e.target.value }))
                  }
                  placeholder="Nhập tên đăng nhập"
                  required
                  autoFocus
                  autoComplete="username"
                />
              </div>
              <div className="input-group">
                <label htmlFor="password">Mật khẩu</label>
                <input
                  id="password"
                  type="password"
                  value={form.password}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, password: e.target.value }))
                  }
                  placeholder="Nhập mật khẩu"
                  required
                  autoComplete="current-password"
                />
              </div>
              {error && (
                <p className="text-sm mb-3" style={{ color: '#dc2626' }}>
                  {error}
                </p>
              )}
              <button
                type="submit"
                className="btn btn-secondary w-full"
                disabled={loading}
              >
                {loading ? 'Đang đăng nhập...' : 'Đăng nhập'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
