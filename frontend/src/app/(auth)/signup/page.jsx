'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { signup } from '@/services/auth.service';
import { useAppStore } from '@/store/useAppStore';
import { slugify } from '@/lib/slugify';

const EMPTY_FORM = {
  center_name: '',
  slug: '',
  admin_name: '',
  username: '',
  password: '',
  confirm_password: '',
};

export default function SignupPage() {
  const [form, setForm] = useState(EMPTY_FORM);
  const [slugTouched, setSlugTouched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const setUser = useAppStore((s) => s.setUser);
  const router = useRouter();

  function handleCenterNameChange(value) {
    setForm((p) => ({
      ...p,
      center_name: value,
      slug: slugTouched ? p.slug : slugify(value),
    }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (form.password !== form.confirm_password) {
      setError('Mật khẩu xác nhận không khớp.');
      return;
    }

    setLoading(true);
    try {
      const { user } = await signup({
        center_name: form.center_name,
        slug: form.slug,
        admin_name: form.admin_name,
        username: form.username,
        password: form.password,
      });
      setUser(user);
      sessionStorage.setItem('isLoggedIn', '1');
      localStorage.removeItem('lastClose');
      router.push('/admin');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center py-10" style={{ background: 'var(--background)' }}>
      <div className="w-full max-w-md">
        <div className="text-center mb-6">
          <p className="text-xl font-bold" style={{ color: 'var(--blue-primary)' }}>CenterOS</p>
          <p className="text-sm text-gray-400 mt-2">Tạo workspace cho trung tâm của bạn — dùng thử miễn phí 14 ngày</p>
        </div>

        <div className="card">
          <div className="card-body">
            <form onSubmit={handleSubmit}>
              <div className="input-group">
                <label htmlFor="center_name">Tên trung tâm</label>
                <input
                  id="center_name"
                  type="text"
                  value={form.center_name}
                  onChange={(e) => handleCenterNameChange(e.target.value)}
                  placeholder="VD: Trung tâm Anh ngữ ABC"
                  required
                  autoFocus
                />
              </div>
              <div className="input-group">
                <label htmlFor="slug">Địa chỉ truy cập (slug)</label>
                <input
                  id="slug"
                  type="text"
                  value={form.slug}
                  onChange={(e) => { setSlugTouched(true); setForm((p) => ({ ...p, slug: slugify(e.target.value) })); }}
                  placeholder="VD: abc-english"
                  required
                />
              </div>
              <div className="input-group">
                <label htmlFor="admin_name">Họ tên người quản trị (tuỳ chọn)</label>
                <input
                  id="admin_name"
                  type="text"
                  value={form.admin_name}
                  onChange={(e) => setForm((p) => ({ ...p, admin_name: e.target.value }))}
                  placeholder="VD: Nguyễn Văn A"
                />
              </div>
              <div className="input-group">
                <label htmlFor="username">Tên đăng nhập admin</label>
                <input
                  id="username"
                  type="text"
                  value={form.username}
                  onChange={(e) => setForm((p) => ({ ...p, username: e.target.value }))}
                  placeholder="VD: ADMIN"
                  required
                  autoComplete="username"
                />
              </div>
              <div className="input-group">
                <label htmlFor="password">Mật khẩu</label>
                <input
                  id="password"
                  type="password"
                  value={form.password}
                  onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
                  placeholder="Tối thiểu 6 ký tự"
                  required
                  autoComplete="new-password"
                />
              </div>
              <div className="input-group">
                <label htmlFor="confirm_password">Xác nhận mật khẩu</label>
                <input
                  id="confirm_password"
                  type="password"
                  value={form.confirm_password}
                  onChange={(e) => setForm((p) => ({ ...p, confirm_password: e.target.value }))}
                  required
                  autoComplete="new-password"
                />
              </div>

              {error && <p className="text-sm mb-3" style={{ color: '#dc2626' }}>{error}</p>}

              <button type="submit" className="btn btn-secondary w-full" disabled={loading}>
                {loading ? 'Đang tạo workspace...' : 'Tạo trung tâm & dùng thử miễn phí'}
              </button>
            </form>
          </div>
        </div>

        <p className="text-center text-sm text-gray-400 mt-4">
          Đã có tài khoản? <Link href="/login" style={{ color: 'var(--blue-primary)', fontWeight: 600 }}>Đăng nhập</Link>
        </p>
      </div>
    </div>
  );
}
