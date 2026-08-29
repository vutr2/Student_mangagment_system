'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';

const ROLE_HOME = {
  admin:     '/admin',
  sub_admin: '/admin',
  teacher:   '/teacher',
  parent:    '/parent',
  student:   '/student',
};

const emptyChild = () => ({
  name: '', dob: '', code: '',
  counselor: '', notes: '', total_fee: '',
  payments: [],
});

const emptyPayment = () => ({
  amount: '', receipt_code: '', method: 'cash',
  paid_date: new Date().toISOString().slice(0, 10),
});

export default function CompleteProfilePage() {
  const { user, setUser } = useAuth();
  const router = useRouter();
  const [form, setForm] = useState({
    name: '', dob: '', cccd: '', cccd_issue_date: '', address: '', phone: '',
    email: '', school_class: '', school_name: '',
    // parent (student fills one parent)
    parent_relation: 'father', parent_name: '', parent_phone: '',
    // registration intent
    registered_course: '', entry_score: '', entry_test_date: '',
    expected_end_date: '', counselor: '', registration_notes: '',
    // learning goals
    ielts_target: '', ielts_target_date: '', study_goal: '',
  });
  const [children, setChildren] = useState([emptyChild()]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (user && user.profile_completed) {
      router.replace(ROLE_HOME[user.role] ?? '/');
    }
  }, [user, router]);

  function handleChange(e) {
    setForm((p) => ({ ...p, [e.target.name]: e.target.value }));
  }

  function updateChild(idx, field, value) {
    setChildren((prev) => prev.map((c, i) => i === idx ? { ...c, [field]: value } : c));
  }
  function addChild() { setChildren((prev) => [...prev, emptyChild()]); }
  function removeChild(idx) { setChildren((prev) => prev.filter((_, i) => i !== idx)); }

  function addPayment(childIdx) {
    setChildren((prev) => prev.map((c, i) =>
      i === childIdx ? { ...c, payments: [...c.payments, emptyPayment()] } : c
    ));
  }
  function updatePayment(childIdx, payIdx, field, value) {
    setChildren((prev) => prev.map((c, i) =>
      i === childIdx
        ? { ...c, payments: c.payments.map((p, j) => j === payIdx ? { ...p, [field]: value } : p) }
        : c
    ));
  }
  function removePayment(childIdx, payIdx) {
    setChildren((prev) => prev.map((c, i) =>
      i === childIdx ? { ...c, payments: c.payments.filter((_, j) => j !== payIdx) } : c
    ));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const body = { ...form };
      if (user?.role === 'parent') body.children = children;

      const res = await fetch('/api/auth/complete-profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Lỗi không xác định');
      setUser(json.user);
      router.push(ROLE_HOME[json.user.role] ?? '/');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  const isParent  = user?.role === 'parent';
  const isTeacher = user?.role === 'teacher';
  const isStudent = user?.role === 'student';
  const isSimple  = isTeacher || user?.role === 'sub_admin';

  return (
    <div className="min-h-screen flex items-center justify-center py-8" style={{ background: 'var(--background)' }}>
      <div className="w-full" style={{ maxWidth: (isStudent || isParent) ? '560px' : '400px' }}>
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full mb-3"
            style={{ background: 'var(--blue-primary)' }}>
            <span className="text-white text-3xl">📋</span>
          </div>
          <h1 className="text-2xl font-bold" style={{ color: 'var(--blue-primary)' }}>Hoàn thiện hồ sơ</h1>
          <p className="text-sm text-gray-500 mt-1">Vui lòng điền đầy đủ thông tin trước khi sử dụng hệ thống</p>
        </div>

        <form onSubmit={handleSubmit}>
          {/* ── Section 1: Personal info ── */}
          <div className="card mb-4">
            <div className="card-header"><h3>Thông tin cá nhân</h3></div>
            <div className="card-body">
              <div className="input-group">
                <label htmlFor="name">Họ và tên <span style={{ color: '#dc2626' }}>*</span></label>
                <input id="name" name="name" type="text" value={form.name}
                  onChange={handleChange} placeholder="Nguyễn Văn A" required autoFocus />
              </div>
              <div className="input-group">
                <label htmlFor="dob">Ngày sinh</label>
                <input id="dob" name="dob" type="date" value={form.dob} onChange={handleChange} />
              </div>
              <div className="input-group">
                <label htmlFor="phone">Số điện thoại</label>
                <input id="phone" name="phone" type="tel" value={form.phone}
                  onChange={handleChange} placeholder="0901234567" />
              </div>
              {!isSimple && (
                <div className="input-group">
                  <label htmlFor="cccd">Số CCCD / CMND</label>
                  <input id="cccd" name="cccd" type="text" value={form.cccd}
                    onChange={handleChange} placeholder="012345678901" />
                </div>
              )}
              {isStudent && (
                <div className="input-group">
                  <label htmlFor="cccd_issue_date">Ngày cấp CCCD</label>
                  <input id="cccd_issue_date" name="cccd_issue_date" type="date"
                    value={form.cccd_issue_date} onChange={handleChange} />
                </div>
              )}
              {isParent && (
                <div className="input-group">
                  <label htmlFor="cccd_issue_date">Ngày cấp CCCD</label>
                  <input id="cccd_issue_date" name="cccd_issue_date" type="date"
                    value={form.cccd_issue_date} onChange={handleChange} />
                </div>
              )}
              {!isSimple && (
                <div className="input-group">
                  <label htmlFor="address">Địa chỉ</label>
                  <input id="address" name="address" type="text" value={form.address}
                    onChange={handleChange} placeholder="123 Đường ABC, Quận 1, TP.HCM" />
                </div>
              )}
              {isStudent && (<>
                <div className="input-group">
                  <label htmlFor="school_class">Lớp trên trường</label>
                  <input id="school_class" name="school_class" type="text" value={form.school_class}
                    onChange={handleChange} placeholder="10A1" />
                </div>
                <div className="input-group">
                  <label htmlFor="school_name">Trường đang theo học</label>
                  <input id="school_name" name="school_name" type="text" value={form.school_name}
                    onChange={handleChange} placeholder="THPT Nguyễn Trãi" />
                </div>
              </>)}
            </div>
          </div>

          {/* ── Section 2: Parent info (students only) ── */}
          {isStudent && (
            <div className="card mb-4">
              <div className="card-header"><h3>Thông tin phụ huynh</h3></div>
              <div className="card-body">
                <div className="input-group">
                  <label htmlFor="parent_relation">Quan hệ</label>
                  <select id="parent_relation" name="parent_relation" value={form.parent_relation} onChange={handleChange}>
                    <option value="father">Bố</option>
                    <option value="mother">Mẹ</option>
                    <option value="guardian">Người giám hộ</option>
                  </select>
                </div>
                <div className="input-group">
                  <label htmlFor="parent_name">Họ và tên</label>
                  <input id="parent_name" name="parent_name" type="text" value={form.parent_name}
                    onChange={handleChange} placeholder="Nguyễn Văn B" />
                </div>
                <div className="input-group">
                  <label htmlFor="parent_phone">Số điện thoại</label>
                  <input id="parent_phone" name="parent_phone" type="tel" value={form.parent_phone}
                    onChange={handleChange} placeholder="0901234567" />
                </div>
              </div>
            </div>
          )}

          {/* ── Section 3: Registration info (students only) ── */}
          {isStudent && (
            <div className="card mb-4">
              <div className="card-header"><h3>Thông tin đăng ký khoá học</h3></div>
              <div className="card-body">
                <div className="input-group">
                  <label htmlFor="registered_course">Khoá học đã đăng ký</label>
                  <input id="registered_course" name="registered_course" type="text"
                    value={form.registered_course} onChange={handleChange}
                    placeholder="VD: Pre 0-3.5, Junior 4-6..." />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 12px' }}>
                  <div className="input-group">
                    <label htmlFor="entry_score">Kết quả đầu vào</label>
                    <input id="entry_score" name="entry_score" type="number"
                      min="0" max="9" step="0.5" value={form.entry_score}
                      onChange={handleChange} placeholder="0.0 – 9.0" />
                  </div>
                  <div className="input-group">
                    <label htmlFor="entry_test_date">Ngày test đầu vào</label>
                    <input id="entry_test_date" name="entry_test_date" type="date"
                      value={form.entry_test_date} onChange={handleChange} />
                  </div>
                  <div className="input-group">
                    <label htmlFor="expected_end_date">Ngày dự kiến kết thúc</label>
                    <input id="expected_end_date" name="expected_end_date" type="date"
                      value={form.expected_end_date} onChange={handleChange} />
                  </div>
                  <div className="input-group">
                    <label htmlFor="counselor">Tư vấn viên</label>
                    <input id="counselor" name="counselor" type="text"
                      value={form.counselor} onChange={handleChange} placeholder="Họ tên tư vấn viên" />
                  </div>
                </div>
                <div className="input-group">
                  <label htmlFor="registration_notes">Ghi chú</label>
                  <textarea id="registration_notes" name="registration_notes" rows={2}
                    value={form.registration_notes} onChange={handleChange}
                    style={{ width: '100%', padding: '8px', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '0.875rem', resize: 'vertical' }} />
                </div>
              </div>
            </div>
          )}

          {/* ── Section 4: Learning goals (students only) ── */}
          {isStudent && (
            <div className="card mb-4">
              <div className="card-header"><h3>Mục tiêu học tập</h3></div>
              <div className="card-body">
                <p style={{ fontSize: '0.8rem', color: '#64748b', marginBottom: '12px' }}>
                  Bạn có thể cập nhật lại những thông tin này bất cứ lúc nào sau khi đăng nhập.
                </p>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 12px' }}>
                  <div className="input-group">
                    <label htmlFor="ielts_target">Mục tiêu IELTS band</label>
                    <input id="ielts_target" name="ielts_target" type="number"
                      min="0" max="9" step="0.5" value={form.ielts_target}
                      onChange={handleChange} placeholder="VD: 6.5" />
                  </div>
                  <div className="input-group">
                    <label htmlFor="ielts_target_date">Dự kiến đạt được vào</label>
                    <input id="ielts_target_date" name="ielts_target_date" type="date"
                      value={form.ielts_target_date} onChange={handleChange} />
                  </div>
                </div>
                <div className="input-group">
                  <label htmlFor="study_goal">Định hướng</label>
                  <select id="study_goal" name="study_goal" value={form.study_goal} onChange={handleChange}>
                    <option value="">— Chọn định hướng —</option>
                    <option value="university">Thi đại học</option>
                    <option value="study_abroad">Du học</option>
                    <option value="other">Mục tiêu khác</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* ── Children section (parents only) ── */}
          {isParent && (
            <div className="card mb-4">
              <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 style={{ margin: 0 }}>Con của bạn <span style={{ color: '#dc2626' }}>*</span></h3>
                <button type="button" onClick={addChild}
                  style={{ background: 'var(--blue-primary)', color: '#fff', border: 'none', borderRadius: '6px', padding: '4px 12px', fontSize: '0.8rem', cursor: 'pointer', fontWeight: 600 }}>
                  + Thêm con
                </button>
              </div>
              <div className="card-body" style={{ paddingTop: '0.5rem' }}>
                {children.map((child, idx) => (
                  <div key={idx} style={{ border: '1px solid #e2e8f0', borderRadius: '10px', padding: '1rem', marginBottom: '1rem', background: '#f8fafc' }}>
                    {/* Child header */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                      <span style={{ fontSize: '0.875rem', fontWeight: 700, color: 'var(--blue-primary)' }}>Con {idx + 1}</span>
                      {children.length > 1 && (
                        <button type="button" onClick={() => removeChild(idx)}
                          style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8', fontSize: '1rem' }}>✕</button>
                      )}
                    </div>

                    {/* Child basic info */}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 12px' }}>
                      <div className="input-group" style={{ gridColumn: 'span 2' }}>
                        <label>Họ tên con <span style={{ color: '#dc2626' }}>*</span></label>
                        <input type="text" value={child.name}
                          onChange={(e) => updateChild(idx, 'name', e.target.value)}
                          placeholder="Nguyễn Văn B" required />
                      </div>
                      <div className="input-group">
                        <label>Ngày sinh <span style={{ color: '#dc2626' }}>*</span></label>
                        <input type="date" value={child.dob}
                          onChange={(e) => updateChild(idx, 'dob', e.target.value)} required />
                      </div>
                      <div className="input-group">
                        <label>Mã học viên <span style={{ color: '#dc2626' }}>*</span></label>
                        <input type="text" value={child.code}
                          onChange={(e) => updateChild(idx, 'code', e.target.value.toUpperCase())}
                          placeholder="SV2024001" required style={{ textTransform: 'uppercase' }} />
                      </div>
                    </div>

                    {/* Enrollment info */}
                    <p style={{ fontSize: '0.75rem', fontWeight: 700, color: '#475569', margin: '8px 0 4px', borderTop: '1px solid #e2e8f0', paddingTop: '8px' }}>Thông tin đăng ký & học phí</p>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 12px' }}>
                      <div className="input-group">
                        <label>Tư vấn viên</label>
                        <input type="text" value={child.counselor}
                          onChange={(e) => updateChild(idx, 'counselor', e.target.value)} />
                      </div>
                      <div className="input-group">
                        <label>Tổng học phí (đ)</label>
                        <input type="number" value={child.total_fee}
                          onChange={(e) => updateChild(idx, 'total_fee', e.target.value)} placeholder="0" />
                      </div>
                      <div className="input-group" style={{ gridColumn: 'span 2' }}>
                        <label>Ghi chú</label>
                        <input type="text" value={child.notes}
                          onChange={(e) => updateChild(idx, 'notes', e.target.value)} />
                      </div>
                    </div>

                    {/* Fee payments */}
                    <p style={{ fontSize: '0.75rem', fontWeight: 700, color: '#475569', margin: '8px 0 6px' }}>Các lần đóng học phí</p>
                    {child.payments.map((pay, payIdx) => (
                      <div key={payIdx} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr auto', gap: '0 8px', alignItems: 'end', marginBottom: '6px', background: '#fff', border: '1px solid #e2e8f0', borderRadius: '6px', padding: '8px' }}>
                        <div className="input-group" style={{ marginBottom: 0 }}>
                          <label style={{ fontSize: '0.72rem' }}>Lần {payIdx + 1} — Số tiền (đ)</label>
                          <input type="number" value={pay.amount}
                            onChange={(e) => updatePayment(idx, payIdx, 'amount', e.target.value)} placeholder="0" />
                        </div>
                        <div className="input-group" style={{ marginBottom: 0 }}>
                          <label style={{ fontSize: '0.72rem' }}>Mã biên lai</label>
                          <input type="text" value={pay.receipt_code}
                            onChange={(e) => updatePayment(idx, payIdx, 'receipt_code', e.target.value)} />
                        </div>
                        <div className="input-group" style={{ marginBottom: 0 }}>
                          <label style={{ fontSize: '0.72rem' }}>Hình thức</label>
                          <select value={pay.method}
                            onChange={(e) => updatePayment(idx, payIdx, 'method', e.target.value)}>
                            <option value="cash">Tiền mặt</option>
                            <option value="transfer">Chuyển khoản</option>
                          </select>
                        </div>
                        <button type="button" onClick={() => removePayment(idx, payIdx)}
                          style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#dc2626', fontSize: '0.875rem', paddingBottom: '8px' }}>✕</button>
                        <div className="input-group" style={{ marginBottom: 0, gridColumn: 'span 3' }}>
                          <label style={{ fontSize: '0.72rem' }}>Ngày đóng</label>
                          <input type="date" value={pay.paid_date}
                            onChange={(e) => updatePayment(idx, payIdx, 'paid_date', e.target.value)} />
                        </div>
                      </div>
                    ))}
                    <button type="button" onClick={() => addPayment(idx)}
                      style={{ fontSize: '0.78rem', padding: '4px 12px', border: '1px dashed #cbd5e1', borderRadius: '6px', background: '#fff', cursor: 'pointer', color: 'var(--blue-primary)', marginTop: '4px' }}>
                      + Thêm lần đóng
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {error && <p className="text-sm mb-3" style={{ color: '#dc2626' }}>{error}</p>}
          <button type="submit" className="btn btn-secondary w-full" disabled={loading}>
            {loading ? 'Đang lưu...' : 'Hoàn thiện hồ sơ'}
          </button>
        </form>
      </div>
    </div>
  );
}
