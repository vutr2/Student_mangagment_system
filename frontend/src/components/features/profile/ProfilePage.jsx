'use client';

import { useState, useEffect } from 'react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import { useAuth } from '@/hooks/useAuth';

const emptyChild = () => ({ name: '', dob: '', code: '' });

export default function ProfilePage() {
  const { setUser } = useAuth();

  const [profile, setProfile] = useState(null);
  const [form, setForm] = useState({ name: '', dob: '', cccd: '', cccd_issue_date: '', address: '', phone: '', email: '', school_class: '', school_name: '' });
  const [children, setChildren] = useState([emptyChild()]);
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState('');
  const [saveError, setSaveError] = useState('');

  const [goalForm, setGoalForm]   = useState({ ielts_target: '', ielts_target_date: '', study_goal: '' });
  const [goalSaving, setGoalSaving] = useState(false);
  const [goalMsg, setGoalMsg]     = useState('');
  const [goalError, setGoalError] = useState('');

  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [pwSaving, setPwSaving] = useState(false);
  const [pwMsg, setPwMsg] = useState('');
  const [pwError, setPwError] = useState('');

  useEffect(() => {
    fetch('/api/auth/profile')
      .then(r => r.json())
      .then(json => {
        if (!json.data) return;
        const d = json.data;
        setProfile(d);
        setForm({
          name: d.name ?? '',
          dob: d.dob ?? '',
          cccd: d.cccd ?? '',
          cccd_issue_date: d.cccd_issue_date ?? '',
          address: d.address ?? '',
          phone: d.phone ?? '',
          email: d.email ?? '',
          school_class: d.school_class ?? '',
          school_name: d.school_name ?? '',
        });
        if (d.role === 'student') {
          setGoalForm({
            ielts_target:      d.ielts_target      ?? '',
            ielts_target_date: d.ielts_target_date ?? '',
            study_goal:        d.study_goal        ?? '',
          });
        }
        if (d.role === 'parent' && d.children?.length > 0) {
          setChildren(d.children);
        }
      });
  }, []);

  function handleChange(e) {
    setForm(p => ({ ...p, [e.target.name]: e.target.value }));
  }

  function updateChild(idx, field, value) {
    setChildren(prev => prev.map((c, i) => i === idx ? { ...c, [field]: value } : c));
  }
  function addChild() { setChildren(prev => [...prev, emptyChild()]); }
  function removeChild(idx) { setChildren(prev => prev.filter((_, i) => i !== idx)); }

  async function handleSave(e) {
    e.preventDefault();
    setSaveError('');
    setSaveMsg('');
    setSaving(true);
    try {
      const body = { ...form };
      if (profile?.role === 'parent') body.children = children;
      const res = await fetch('/api/auth/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Lỗi không xác định');
      setUser(json.user);
      setSaveMsg('Cập nhật thành công!');
    } catch (err) {
      setSaveError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleGoalSave(e) {
    e.preventDefault();
    setGoalError(''); setGoalMsg('');
    setGoalSaving(true);
    try {
      const res  = await fetch('/api/auth/goals', {
        method:  'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify(goalForm),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Lỗi không xác định');
      setGoalMsg('Đã cập nhật mục tiêu!');
    } catch (err) {
      setGoalError(err.message);
    } finally {
      setGoalSaving(false);
    }
  }

  function handlePwChange(e) {
    setPwForm(p => ({ ...p, [e.target.name]: e.target.value }));
  }

  async function handlePasswordChange(e) {
    e.preventDefault();
    setPwError('');
    setPwMsg('');
    if (pwForm.newPassword !== pwForm.confirmPassword) {
      setPwError('Mật khẩu xác nhận không khớp');
      return;
    }
    setPwSaving(true);
    try {
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentPassword: pwForm.currentPassword,
          newPassword: pwForm.newPassword,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Lỗi không xác định');
      setPwMsg('Đổi mật khẩu thành công!');
      setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      setPwError(err.message);
    } finally {
      setPwSaving(false);
    }
  }

  const isParent   = profile?.role === 'parent';
  const isTeacher  = profile?.role === 'teacher';
  const isStudent  = profile?.role === 'student';
  const isReadOnly = isStudent && profile?.profile_completed;

  return (
    <DashboardLayout>
      <h1 className="text-2xl font-bold mb-6" style={{ color: 'var(--blue-primary)' }}>
        Hồ sơ cá nhân
      </h1>

      {!profile && <p className="text-sm text-gray-400">Đang tải...</p>}

      {profile && (
        <div style={{ display: 'grid', gap: '24px', maxWidth: '600px' }}>
          {/* Account info (read-only) */}
          <div className="card">
            <div className="card-header"><h3>Thông tin tài khoản</h3></div>
            <div className="card-body">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <p style={{ fontSize: '0.72rem', color: '#94a3b8', marginBottom: '2px' }}>Tên đăng nhập</p>
                  <p style={{ fontWeight: 600, color: '#1e293b' }}>{profile.username}</p>
                </div>
                <div>
                  <p style={{ fontSize: '0.72rem', color: '#94a3b8', marginBottom: '2px' }}>Vai trò</p>
                  <p style={{ fontWeight: 600, color: '#1e293b', textTransform: 'capitalize' }}>
                    {{ admin: 'Quản trị', teacher: 'Giáo viên', parent: 'Phụ huynh', student: 'Học viên' }[profile.role] ?? profile.role}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Personal info form */}
          <form onSubmit={handleSave}>
            <div className="card mb-4">
              <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 style={{ margin: 0 }}>Thông tin cá nhân</h3>
                {isReadOnly && (
                  <span style={{ fontSize: '0.75rem', color: '#64748b', background: '#f1f5f9', padding: '2px 10px', borderRadius: '999px', border: '1px solid #e2e8f0' }}>
                    Đã xác nhận · chỉ đọc
                  </span>
                )}
              </div>
              {isReadOnly ? (
                <div className="card-body">
                  {[
                    ['Họ và tên', form.name],
                    ['Ngày sinh', form.dob ? new Date(form.dob).toLocaleDateString('vi-VN') : '—'],
                    ['Số CCCD / CMND', form.cccd || '—'],
                    ['Ngày cấp CCCD', form.cccd_issue_date ? new Date(form.cccd_issue_date).toLocaleDateString('vi-VN') : '—'],
                    ['Số điện thoại', form.phone || '—'],
                    ['Email', form.email || '—'],
                    ['Địa chỉ', form.address || '—'],
                    ['Lớp trên trường', form.school_class || '—'],
                    ['Trường đang theo học', form.school_name || '—'],
                  ].map(([label, value]) => (
                    <div key={label} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid #f1f5f9', fontSize: '0.875rem' }}>
                      <span style={{ color: '#64748b' }}>{label}</span>
                      <span style={{ fontWeight: 500, color: '#1e293b' }}>{value}</span>
                    </div>
                  ))}
                  {/* Registration intent — read-only */}
                  {(profile.registered_course || profile.entry_score || profile.counselor) && (
                    <>
                      <p style={{ fontSize: '0.72rem', fontWeight: 700, color: '#94a3b8', marginTop: '12px', marginBottom: '4px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                        Thông tin đăng ký khoá học
                      </p>
                      {[
                        ['Khoá học đã đăng ký', profile.registered_course],
                        ['Kết quả đầu vào', profile.entry_score],
                        ['Ngày test đầu vào', profile.entry_test_date ? new Date(profile.entry_test_date).toLocaleDateString('vi-VN') : null],
                        ['Ngày dự kiến kết thúc', profile.expected_end_date ? new Date(profile.expected_end_date).toLocaleDateString('vi-VN') : null],
                        ['Tư vấn viên', profile.counselor],
                        ['Ghi chú', profile.registration_notes],
                      ].filter(([, v]) => v).map(([label, value]) => (
                        <div key={label} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid #f1f5f9', fontSize: '0.875rem' }}>
                          <span style={{ color: '#64748b' }}>{label}</span>
                          <span style={{ fontWeight: 500, color: '#1e293b' }}>{value}</span>
                        </div>
                      ))}
                    </>
                  )}
                </div>
              ) : (
                <div className="card-body">
                  <div className="input-group">
                    <label htmlFor="name">Họ và tên <span style={{ color: '#dc2626' }}>*</span></label>
                    <input id="name" name="name" type="text" value={form.name}
                      onChange={handleChange} required />
                  </div>
                  <div className="input-group">
                    <label htmlFor="dob">Ngày sinh</label>
                    <input id="dob" name="dob" type="date" value={form.dob} onChange={handleChange} />
                  </div>
                  {!isTeacher && (
                    <div className="input-group">
                      <label htmlFor="cccd">Số CCCD / CMND</label>
                      <input id="cccd" name="cccd" type="text" value={form.cccd} onChange={handleChange} />
                    </div>
                  )}
                  {isStudent && (
                    <div className="input-group">
                      <label htmlFor="cccd_issue_date">Ngày cấp CCCD</label>
                      <input id="cccd_issue_date" name="cccd_issue_date" type="date"
                        value={form.cccd_issue_date} onChange={handleChange} />
                    </div>
                  )}
                  <div className="input-group">
                    <label htmlFor="phone">Số điện thoại</label>
                    <input id="phone" name="phone" type="tel" value={form.phone} onChange={handleChange} />
                  </div>
                  {isStudent && (
                    <div className="input-group">
                      <label htmlFor="email">Email</label>
                      <input id="email" name="email" type="email" value={form.email} onChange={handleChange} />
                    </div>
                  )}
                  {!isTeacher && (
                    <div className="input-group">
                      <label htmlFor="address">Địa chỉ</label>
                      <input id="address" name="address" type="text" value={form.address} onChange={handleChange} />
                    </div>
                  )}
                  {isStudent && (<>
                    <div className="input-group">
                      <label htmlFor="school_class">Lớp trên trường</label>
                      <input id="school_class" name="school_class" type="text" value={form.school_class} onChange={handleChange} />
                    </div>
                    <div className="input-group">
                      <label htmlFor="school_name">Trường đang theo học</label>
                      <input id="school_name" name="school_name" type="text" value={form.school_name} onChange={handleChange} />
                    </div>
                  </>)}
                </div>
              )}
            </div>

            {isParent && (
              <div className="card mb-4">
                <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <h3 style={{ margin: 0 }}>Con của bạn <span style={{ color: '#dc2626' }}>*</span></h3>
                  <button type="button" onClick={addChild}
                    style={{
                      background: 'var(--blue-primary)', color: '#fff',
                      border: 'none', borderRadius: '6px',
                      padding: '4px 12px', fontSize: '0.8rem', cursor: 'pointer', fontWeight: 600,
                    }}>
                    + Thêm con
                  </button>
                </div>
                <div className="card-body" style={{ paddingTop: '0.5rem' }}>
                  {children.map((child, idx) => (
                    <div key={idx} style={{
                      border: '1px solid #e2e8f0', borderRadius: '8px',
                      padding: '0.75rem 1rem', marginBottom: '0.75rem', background: '#f8fafc',
                    }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                        <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--blue-primary)' }}>Con {idx + 1}</span>
                        {children.length > 1 && (
                          <button type="button" onClick={() => removeChild(idx)}
                            style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8', fontSize: '1rem' }}>
                            ✕
                          </button>
                        )}
                      </div>
                      <div className="input-group">
                        <label>Họ tên con <span style={{ color: '#dc2626' }}>*</span></label>
                        <input type="text" value={child.name}
                          onChange={e => updateChild(idx, 'name', e.target.value)} required />
                      </div>
                      <div className="input-group">
                        <label>Ngày sinh <span style={{ color: '#dc2626' }}>*</span></label>
                        <input type="date" value={child.dob}
                          onChange={e => updateChild(idx, 'dob', e.target.value)} required />
                      </div>
                      <div className="input-group" style={{ marginBottom: 0 }}>
                        <label>Mã học viên <span style={{ color: '#dc2626' }}>*</span></label>
                        <input type="text" value={child.code}
                          onChange={e => updateChild(idx, 'code', e.target.value.toUpperCase())}
                          required style={{ textTransform: 'uppercase' }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {!isReadOnly && (<>
              {saveError && <p className="text-sm mb-3" style={{ color: '#dc2626' }}>{saveError}</p>}
              {saveMsg && <p className="text-sm mb-3" style={{ color: '#16a34a' }}>{saveMsg}</p>}
              <button type="submit" className="btn btn-secondary w-full" disabled={saving}>
                {saving ? 'Đang lưu...' : 'Lưu thay đổi'}
              </button>
            </>)}
          </form>

          {/* Learning goals — students only, always editable */}
          {isStudent && (
            <form onSubmit={handleGoalSave}>
              <div className="card mb-4">
                <div className="card-header"><h3>Mục tiêu học tập</h3></div>
                <div className="card-body">
                  <p style={{ fontSize: '0.8rem', color: '#64748b', marginBottom: '12px' }}>
                    Bạn có thể cập nhật mục tiêu này bất cứ lúc nào.
                  </p>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 16px' }}>
                    <div className="input-group">
                      <label htmlFor="ielts_target">Mục tiêu IELTS band</label>
                      <input id="ielts_target" type="number" min="0" max="9" step="0.5"
                        value={goalForm.ielts_target}
                        onChange={e => setGoalForm(p => ({ ...p, ielts_target: e.target.value }))}
                        placeholder="VD: 6.5" />
                    </div>
                    <div className="input-group">
                      <label htmlFor="ielts_target_date">Dự kiến đạt được vào</label>
                      <input id="ielts_target_date" type="date"
                        value={goalForm.ielts_target_date}
                        onChange={e => setGoalForm(p => ({ ...p, ielts_target_date: e.target.value }))} />
                    </div>
                    <div className="input-group" style={{ gridColumn: 'span 2' }}>
                      <label htmlFor="study_goal">Định hướng</label>
                      <select id="study_goal" value={goalForm.study_goal}
                        onChange={e => setGoalForm(p => ({ ...p, study_goal: e.target.value }))}>
                        <option value="">— Chọn định hướng —</option>
                        <option value="university">Thi đại học</option>
                        <option value="study_abroad">Du học</option>
                        <option value="other">Mục tiêu khác</option>
                      </select>
                    </div>
                  </div>
                </div>
              </div>
              {goalError && <p className="text-sm mb-3" style={{ color: '#dc2626' }}>{goalError}</p>}
              {goalMsg   && <p className="text-sm mb-3" style={{ color: '#16a34a' }}>{goalMsg}</p>}
              <button type="submit" className="btn btn-secondary w-full" disabled={goalSaving}>
                {goalSaving ? 'Đang lưu...' : 'Lưu mục tiêu'}
              </button>
            </form>
          )}

          {/* Change password */}
          <form onSubmit={handlePasswordChange}>
            <div className="card mb-4">
              <div className="card-header"><h3>Đổi mật khẩu</h3></div>
              <div className="card-body">
                <div className="input-group">
                  <label htmlFor="currentPassword">Mật khẩu hiện tại <span style={{ color: '#dc2626' }}>*</span></label>
                  <input id="currentPassword" name="currentPassword" type="password"
                    value={pwForm.currentPassword} onChange={handlePwChange} required />
                </div>
                <div className="input-group">
                  <label htmlFor="newPassword">Mật khẩu mới <span style={{ color: '#dc2626' }}>*</span></label>
                  <input id="newPassword" name="newPassword" type="password"
                    value={pwForm.newPassword} onChange={handlePwChange} required />
                </div>
                <div className="input-group">
                  <label htmlFor="confirmPassword">Xác nhận mật khẩu mới <span style={{ color: '#dc2626' }}>*</span></label>
                  <input id="confirmPassword" name="confirmPassword" type="password"
                    value={pwForm.confirmPassword} onChange={handlePwChange} required />
                </div>
              </div>
            </div>
            {pwError && <p className="text-sm mb-3" style={{ color: '#dc2626' }}>{pwError}</p>}
            {pwMsg && <p className="text-sm mb-3" style={{ color: '#16a34a' }}>{pwMsg}</p>}
            <button type="submit" className="btn btn-secondary w-full" disabled={pwSaving}>
              {pwSaving ? 'Đang xử lý...' : 'Đổi mật khẩu'}
            </button>
          </form>
        </div>
      )}
    </DashboardLayout>
  );
}
