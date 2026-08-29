'use client';

import { useState } from 'react';

export default function CreateStudentForm({ onSubmit }) {
  const [form, setForm] = useState({ username: '', password: '', role: 'student' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  function handleChange(e) {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await onSubmit(form);
      setForm({ username: '', password: '', role: 'student' });
    } catch (err) {
      setError(err.message || 'Tạo tài khoản thất bại');
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <div className="input-group">
        <label htmlFor="username">Tài Khoản</label>
        <input
          id="username"
          name="username"
          type="text"
          value={form.username}
          onChange={handleChange}
          placeholder="VD: SV2024001"
          required
          autoComplete="off"
          style={{ textTransform: 'uppercase' }}
        />
        <p style={{ fontSize: '0.75rem', color: '#6b7280', marginTop: '4px' }}>
          Dùng để đăng nhập. Tự động viết hoa.
        </p>
      </div>
      <div className="input-group">
        <label htmlFor="password">Mật khẩu</label>
        <input
          id="password"
          name="password"
          type="password"
          value={form.password}
          onChange={handleChange}
          placeholder="Tối thiểu 6 ký tự"
          required
          minLength={6}
          autoComplete="new-password"
        />
      </div>
      <div className="input-group">
        <label htmlFor="role">Vai trò</label>
        <select id="role" name="role" value={form.role} onChange={handleChange}>
          <option value="student">Học sinh</option>
          <option value="teacher">Giáo viên</option>
          <option value="parent">Phụ huynh</option>
          <option value="sub_admin">Admin phụ</option>
        </select>
      </div>
      {error && <p className="text-sm mb-3" style={{ color: '#dc2626' }}>{error}</p>}
      <button type="submit" className="btn btn-secondary w-full" disabled={loading}>
        {loading ? 'Đang tạo...' : 'Tạo tài khoản'}
      </button>
    </form>
  );
}
