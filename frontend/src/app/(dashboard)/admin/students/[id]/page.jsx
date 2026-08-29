'use client';

import { useState, useEffect, use } from 'react';
import { useRouter } from 'next/navigation';
import DashboardLayout from '@/components/layout/DashboardLayout';
import { useAuth } from '@/hooks/useAuth';

const GOAL_LABEL = {
  university:   'Thi đại học',
  study_abroad: 'Du học',
  other:        'Mục tiêu khác',
};

// ─── Helpers ──────────────────────────────────────────────────────────────────
function fmt(dateStr) {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('vi-VN');
}

function SectionCard({ title, badge, children }) {
  return (
    <div className="card" style={{ marginBottom: '24px' }}>
      <div className="card-header" style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
        <h3 style={{ margin: 0 }}>{title}</h3>
        {badge}
      </div>
      <div className="card-body">{children}</div>
    </div>
  );
}
function Field({ label, value }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid #f1f5f9', fontSize: '0.875rem' }}>
      <span style={{ color: '#64748b' }}>{label}</span>
      <span style={{ fontWeight: 500, color: '#1e293b' }}>{value || '—'}</span>
    </div>
  );
}
function SaveBtn({ saving, label = 'Lưu', onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={saving}
      className="btn btn-secondary"
      style={{ marginTop: '12px' }}
    >
      {saving ? 'Đang lưu...' : label}
    </button>
  );
}

// ─── Section 1: Student info ──────────────────────────────────────────────────
function StudentInfoSection({ student, onSaved, isAdmin }) {
  const [editing, setEditing] = useState(false);
  const [form, setForm]       = useState({});
  const [saving, setSaving]   = useState(false);
  const [err, setErr]         = useState('');

  useEffect(() => {
    setForm({
      name:               student.name               ?? '',
      dob:                student.dob                ?? '',
      phone:              student.phone              ?? '',
      cccd:               student.cccd               ?? '',
      cccd_issue_date:    student.cccd_issue_date    ?? '',
      email:              student.email              ?? '',
      address:            student.address            ?? '',
      school_class:       student.school_class       ?? '',
      school_name:        student.school_name        ?? '',
      registered_course:  student.registered_course  ?? '',
      entry_score:        student.entry_score        ?? '',
      entry_test_date:    student.entry_test_date    ?? '',
      expected_end_date:  student.expected_end_date  ?? '',
      counselor:          student.counselor          ?? '',
      registration_notes: student.registration_notes ?? '',
      ielts_target:       student.ielts_target       ?? '',
      ielts_target_date:  student.ielts_target_date  ?? '',
      study_goal:         student.study_goal         ?? '',
    });
  }, [student]);

  function hc(e) { setForm(p => ({ ...p, [e.target.name]: e.target.value })); }

  async function save() {
    setSaving(true); setErr('');
    try {
      const res  = await fetch(`/api/admin/students/${student.username}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setEditing(false);
      onSaved();
    } catch (e) {
      setErr(e.message);
    } finally {
      setSaving(false);
    }
  }

  const readonlyBadge = student.profile_completed ? (
    <span style={{ fontSize: '0.72rem', color: '#64748b', background: '#f1f5f9', padding: '2px 8px', borderRadius: '999px', border: '1px solid #e2e8f0' }}>
      Học viên đã xác nhận
    </span>
  ) : (
    <span style={{ fontSize: '0.72rem', color: '#92400e', background: '#fef3c7', padding: '2px 8px', borderRadius: '999px', border: '1px solid #fde68a' }}>
      Chưa hoàn thiện hồ sơ
    </span>
  );

  const editBtn = isAdmin ? (
    <button
      type="button"
      onClick={() => setEditing(e => !e)}
      style={{ marginLeft: 'auto', fontSize: '0.78rem', padding: '3px 12px', border: '1px solid #cbd5e1', borderRadius: '6px', cursor: 'pointer', background: '#fff', color: 'var(--blue-primary)' }}
    >
      {editing ? 'Huỷ' : 'Sửa'}
    </button>
  ) : null;

  const fields = [
    ['Họ và tên', form.name],
    ['Ngày sinh', fmt(form.dob)],
    ['Số điện thoại', form.phone],
    ['Email', form.email],
    ['Số CCCD', form.cccd],
    ['Ngày cấp CCCD', fmt(form.cccd_issue_date)],
    ['Địa chỉ', form.address],
    ['Lớp trên trường', form.school_class],
    ['Trường đang theo học', form.school_name],
  ];

  const regFields = [
    ['Khoá học đã đăng ký', form.registered_course],
    ['Kết quả đầu vào', form.entry_score],
    ['Ngày test đầu vào', fmt(form.entry_test_date)],
    ['Ngày dự kiến kết thúc', fmt(form.expected_end_date)],
    ['Tư vấn viên', form.counselor],
    ['Ghi chú', form.registration_notes],
  ];

  const goalFields = [
    ['Mục tiêu IELTS', form.ielts_target],
    ['Dự kiến đạt vào', fmt(form.ielts_target_date)],
    ['Định hướng', GOAL_LABEL[form.study_goal] ?? form.study_goal],
  ];

  return (
    <SectionCard
      title="Thông tin học sinh"
      badge={<>{readonlyBadge}{editBtn}</>}
    >
      <p style={{ fontSize: '0.8rem', color: '#94a3b8', marginBottom: '8px' }}>
        Mã học viên: <strong style={{ color: '#475569' }}>{student.username}</strong>
      </p>
      {!editing ? (<>
        {fields.map(([l, v]) => <Field key={l} label={l} value={v} />)}
        <p style={{ fontSize: '0.72rem', fontWeight: 700, color: '#94a3b8', marginTop: '12px', marginBottom: '4px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
          Thông tin đăng ký khoá học
        </p>
        {regFields.map(([l, v]) => <Field key={l} label={l} value={v} />)}
        {(form.ielts_target || form.ielts_target_date || form.study_goal) && (<>
          <p style={{ fontSize: '0.72rem', fontWeight: 700, color: '#94a3b8', marginTop: '12px', marginBottom: '4px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Mục tiêu học tập
          </p>
          {goalFields.filter(([, v]) => v && v !== '—').map(([l, v]) => <Field key={l} label={l} value={v} />)}
        </>)}
      </>) : (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 16px' }}>
          {[
            { name: 'name', label: 'Họ và tên', type: 'text' },
            { name: 'dob', label: 'Ngày sinh', type: 'date' },
            { name: 'phone', label: 'Số điện thoại', type: 'tel' },
            { name: 'email', label: 'Email', type: 'email' },
            { name: 'cccd', label: 'Số CCCD', type: 'text' },
            { name: 'cccd_issue_date', label: 'Ngày cấp CCCD', type: 'date' },
            { name: 'school_class', label: 'Lớp trên trường', type: 'text' },
            { name: 'school_name', label: 'Trường đang theo học', type: 'text' },
            { name: 'address', label: 'Địa chỉ', type: 'text', span: 2 },
          ].map(f => (
            <div key={f.name} className="input-group" style={f.span ? { gridColumn: `span ${f.span}` } : {}}>
              <label>{f.label}</label>
              <input name={f.name} type={f.type} value={form[f.name] ?? ''} onChange={hc} />
            </div>
          ))}
          <p style={{ gridColumn: 'span 2', fontSize: '0.72rem', fontWeight: 700, color: '#94a3b8', marginTop: '8px', marginBottom: '4px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Thông tin đăng ký khoá học
          </p>
          {[
            { name: 'registered_course', label: 'Khoá học đã đăng ký', type: 'text', span: 2 },
            { name: 'entry_score', label: 'Kết quả đầu vào', type: 'number' },
            { name: 'entry_test_date', label: 'Ngày test đầu vào', type: 'date' },
            { name: 'expected_end_date', label: 'Ngày dự kiến kết thúc', type: 'date' },
            { name: 'counselor', label: 'Tư vấn viên', type: 'text' },
            { name: 'registration_notes', label: 'Ghi chú', type: 'text', span: 2 },
          ].map(f => (
            <div key={f.name} className="input-group" style={f.span ? { gridColumn: `span ${f.span}` } : {}}>
              <label>{f.label}</label>
              <input name={f.name} type={f.type} value={form[f.name] ?? ''} onChange={hc}
                {...(f.type === 'number' ? { min: 0, max: 9, step: 0.5 } : {})} />
            </div>
          ))}
          <p style={{ gridColumn: 'span 2', fontSize: '0.72rem', fontWeight: 700, color: '#94a3b8', marginTop: '8px', marginBottom: '4px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Mục tiêu học tập
          </p>
          <div className="input-group">
            <label>Mục tiêu IELTS band</label>
            <input name="ielts_target" type="number" min="0" max="9" step="0.5"
              value={form.ielts_target ?? ''} onChange={hc} placeholder="VD: 6.5" />
          </div>
          <div className="input-group">
            <label>Dự kiến đạt được vào</label>
            <input name="ielts_target_date" type="date" value={form.ielts_target_date ?? ''} onChange={hc} />
          </div>
          <div className="input-group" style={{ gridColumn: 'span 2' }}>
            <label>Định hướng</label>
            <select name="study_goal" value={form.study_goal ?? ''} onChange={hc}>
              <option value="">— Chọn định hướng —</option>
              <option value="university">Thi đại học</option>
              <option value="study_abroad">Du học</option>
              <option value="other">Mục tiêu khác</option>
            </select>
          </div>
          {err && <p style={{ gridColumn: 'span 2', color: '#dc2626', fontSize: '0.875rem' }}>{err}</p>}
          <div style={{ gridColumn: 'span 2' }}>
            <SaveBtn saving={saving} onClick={save} />
          </div>
        </div>
      )}
    </SectionCard>
  );
}

// ─── Section 2: Parents ───────────────────────────────────────────────────────
const RELATIONS = [
  { key: 'father', label: 'Bố' },
  { key: 'mother', label: 'Mẹ' },
  { key: 'guardian', label: 'Người giám hộ' },
];

function ParentsSection({ studentId, parents, onSaved, isAdmin }) {
  const init = () => {
    const map = {};
    RELATIONS.forEach(r => { map[r.key] = { id: null, relation: r.key, name: '', phone: '', cccd: '', cccd_issue_date: '' }; });
    (parents ?? []).forEach(p => {
      if (map[p.relation]) map[p.relation] = { ...map[p.relation], ...p };
    });
    return map;
  };

  const [form, setForm]   = useState(init);
  const [saving, setSaving] = useState(false);
  const [err, setErr]     = useState('');
  const [msg, setMsg]     = useState('');

  useEffect(() => { setForm(init()); }, [parents]);

  function hc(relation, field, value) {
    setForm(p => ({ ...p, [relation]: { ...p[relation], [field]: value } }));
  }

  async function save() {
    setSaving(true); setErr(''); setMsg('');
    try {
      const rows = Object.values(form);
      const res  = await fetch(`/api/admin/students/${studentId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ parents: rows }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setMsg('Đã lưu');
      onSaved();
    } catch (e) {
      setErr(e.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <SectionCard title="Thông tin phụ huynh">
      {RELATIONS.map(({ key, label }) => (
        <div key={key} style={{ marginBottom: '16px', padding: '12px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
          <p style={{ fontWeight: 700, color: 'var(--blue-primary)', fontSize: '0.875rem', marginBottom: '8px' }}>{label}</p>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 16px' }}>
            {[
              { field: 'name', label: 'Họ và tên', type: 'text' },
              { field: 'phone', label: 'Số điện thoại', type: 'tel' },
              { field: 'cccd', label: 'Số CCCD', type: 'text' },
              { field: 'cccd_issue_date', label: 'Ngày cấp CCCD', type: 'date' },
            ].map(f => (
              <div key={f.field} className="input-group">
                <label>{f.label}</label>
                <input
                  type={f.type}
                  value={form[key]?.[f.field] ?? ''}
                  onChange={e => hc(key, f.field, e.target.value)}
                />
              </div>
            ))}
          </div>
        </div>
      ))}
      {err && <p style={{ color: '#dc2626', fontSize: '0.875rem' }}>{err}</p>}
      {msg && <p style={{ color: '#16a34a', fontSize: '0.875rem' }}>{msg}</p>}
      {isAdmin && <SaveBtn saving={saving} label="Lưu phụ huynh" onClick={save} />}
    </SectionCard>
  );
}

// ─── Section 3: Enrollment details ───────────────────────────────────────────
function EnrollmentSection({ enrollment, onSaved, isAdmin }) {
  const [form, setForm]   = useState({
    counselor:         enrollment.counselor          ?? '',
    entry_score:       enrollment.entry_score        ?? '',
    entry_test_date:   enrollment.entry_test_date    ?? '',
    expected_end_date: enrollment.expected_end_date  ?? '',
    notes:             enrollment.notes              ?? '',
  });
  const [saving, setSaving] = useState(false);
  const [err, setErr]     = useState('');
  const [msg, setMsg]     = useState('');

  function hc(e) { setForm(p => ({ ...p, [e.target.name]: e.target.value })); }

  async function save() {
    setSaving(true); setErr(''); setMsg('');
    try {
      const res  = await fetch(`/api/admin/enrollments/${enrollment.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setMsg('Đã lưu');
      onSaved();
    } catch (e) {
      setErr(e.message);
    } finally {
      setSaving(false);
    }
  }

  const cls = enrollment.classes;
  return (
    <div style={{ marginBottom: '20px', padding: '16px', border: '1px solid #e2e8f0', borderRadius: '10px' }}>
      <div style={{ display: 'flex', gap: '16px', marginBottom: '12px', flexWrap: 'wrap' }}>
        <div>
          <p style={{ fontSize: '0.72rem', color: '#94a3b8' }}>Khoá học</p>
          <p style={{ fontWeight: 700, color: 'var(--blue-primary)' }}>{cls?.name ?? '—'}</p>
        </div>
        <div>
          <p style={{ fontSize: '0.72rem', color: '#94a3b8' }}>Level</p>
          <p style={{ fontWeight: 500 }}>{cls?.level ?? '—'}</p>
        </div>
        <div>
          <p style={{ fontSize: '0.72rem', color: '#94a3b8' }}>Ngày bắt đầu</p>
          <p style={{ fontWeight: 500 }}>{fmt(enrollment.start_date)}</p>
        </div>
        <div>
          <p style={{ fontSize: '0.72rem', color: '#94a3b8' }}>Lịch học</p>
          <p style={{ fontWeight: 500 }}>{cls?.schedule_text ?? '—'}</p>
        </div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 16px' }}>
        <div className="input-group">
          <label>Kết quả đầu vào</label>
          <input name="entry_score" type="number" min="0" max="9" step="0.5"
            value={form.entry_score} onChange={hc} placeholder="0.0–9.0" />
        </div>
        <div className="input-group">
          <label>Ngày test đầu vào</label>
          <input name="entry_test_date" type="date" value={form.entry_test_date} onChange={hc} />
        </div>
        <div className="input-group">
          <label>Ngày dự kiến kết thúc</label>
          <input name="expected_end_date" type="date" value={form.expected_end_date} onChange={hc} />
        </div>
        <div className="input-group">
          <label>Tư vấn viên</label>
          <input name="counselor" type="text" value={form.counselor} onChange={hc} />
        </div>
        <div className="input-group" style={{ gridColumn: 'span 2' }}>
          <label>Ghi chú</label>
          <textarea name="notes" rows={2} value={form.notes} onChange={hc}
            style={{ width: '100%', padding: '8px', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '0.875rem', resize: 'vertical' }} />
        </div>
      </div>
      {err && <p style={{ color: '#dc2626', fontSize: '0.875rem' }}>{err}</p>}
      {msg && <p style={{ color: '#16a34a', fontSize: '0.875rem' }}>{msg}</p>}
      {isAdmin && <SaveBtn saving={saving} label="Lưu thông tin đăng ký" onClick={save} />}
    </div>
  );
}

// ─── Reset Password Modal ─────────────────────────────────────────────────────
function ResetPasswordModal({ userId, onClose }) {
  const [pw,     setPw]     = useState('');
  const [saving, setSaving] = useState(false);
  const [msg,    setMsg]    = useState('');

  async function submit(e) {
    e.preventDefault();
    if (pw.length < 6) { setMsg('Mật khẩu phải có ít nhất 6 ký tự'); return; }
    setSaving(true); setMsg('');
    try {
      const res  = await fetch(`/api/admin/users/${userId}/reset-password`, {
        method:  'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ newPassword: pw }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setMsg('✓ Đã đặt lại mật khẩu');
      setTimeout(onClose, 1200);
    } catch (e) {
      setMsg(e.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-overlay">
      <div className="modal-content" style={{ width: 'min(400px, 100%)' }}>
        <div className="modal-header">
          <span>Đặt lại mật khẩu</span>
          <button onClick={onClose}>&#10005;</button>
        </div>
        <div className="modal-body">
          <form onSubmit={submit}>
            <div className="input-group">
              <label>Mật khẩu mới (tối thiểu 6 ký tự)</label>
              <input type="text" value={pw} onChange={(e) => setPw(e.target.value)} autoFocus />
            </div>
            {msg && (
              <p style={{ fontSize: '0.85rem', color: msg.startsWith('✓') ? '#166534' : '#dc2626', marginBottom: '0.75rem' }}>{msg}</p>
            )}
            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
              <button type="button" className="btn btn-primary" onClick={onClose}>Huỷ</button>
              <button type="submit" className="btn btn-secondary" disabled={saving}>
                {saving ? 'Đang lưu...' : 'Xác nhận'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

// ─── Edit Account Modal ───────────────────────────────────────────────────────
const ROLE_LABELS = {
  student:   'Học viên',
  teacher:   'Giáo viên',
  parent:    'Phụ huynh',
  sub_admin: 'Phụ quản trị',
  admin:     'Quản trị viên',
};

function EditAccountModal({ userId, currentUsername, currentRole, onClose, onSuccess }) {
  const [username, setUsername] = useState(currentUsername);
  const [role,     setRole]     = useState(currentRole);
  const [saving,   setSaving]   = useState(false);
  const [msg,      setMsg]      = useState('');

  async function submit(e) {
    e.preventDefault();
    setSaving(true); setMsg('');
    try {
      const res  = await fetch(`/api/admin/users/${userId}/update-account`, {
        method:  'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ username, role }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setMsg('✓ Đã cập nhật tài khoản');
      setTimeout(() => onSuccess(json.data), 900);
    } catch (e) {
      setMsg(e.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-overlay">
      <div className="modal-content" style={{ width: 'min(420px, 100%)' }}>
        <div className="modal-header">
          <span>Sửa thông tin tài khoản</span>
          <button onClick={onClose}>&#10005;</button>
        </div>
        <div className="modal-body">
          <form onSubmit={submit}>
            <div className="input-group">
              <label>Mã tài khoản</label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value.toUpperCase())}
                autoFocus
              />
            </div>
            <div className="input-group">
              <label>Vai trò</label>
              <select value={role} onChange={(e) => setRole(e.target.value)}>
                {Object.entries(ROLE_LABELS).map(([val, label]) => (
                  <option key={val} value={val}>{label}</option>
                ))}
              </select>
            </div>
            {role !== currentRole && (
              <p style={{ fontSize: '0.8rem', color: '#92400e', background: '#fef3c7', padding: '6px 10px', borderRadius: '6px', marginBottom: '12px' }}>
                Lưu ý: Đổi vai trò sẽ ảnh hưởng đến quyền truy cập. Người dùng cần đăng nhập lại để thay đổi có hiệu lực.
              </p>
            )}
            {msg && (
              <p style={{ fontSize: '0.85rem', color: msg.startsWith('✓') ? '#166534' : '#dc2626', marginBottom: '0.75rem' }}>{msg}</p>
            )}
            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
              <button type="button" className="btn btn-primary" onClick={onClose}>Huỷ</button>
              <button type="submit" className="btn btn-secondary" disabled={saving}>
                {saving ? 'Đang lưu...' : 'Xác nhận'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

// ─── Section 4: Fee payments ──────────────────────────────────────────────────
const emptyPayment = () => ({ amount: '', receipt_code: '', method: 'cash', paid_date: new Date().toISOString().slice(0, 10), note: '' });

function FeeSection({ enrollment, onSaved, isAdmin }) {
  const [totalFee, setTotalFee]       = useState(enrollment.total_fee ?? '');
  const [payments, setPayments]       = useState(enrollment.payments ?? []);
  const [newRow, setNewRow]           = useState(emptyPayment());
  const [saving, setSaving]           = useState(false);
  const [savingFee, setSavingFee]     = useState(false);
  const [err, setErr]                 = useState('');
  const [msg, setMsg]                 = useState('');
  const [editingPmt, setEditingPmt]   = useState(null); // { id, amount, receipt_code, method, paid_date, note }
  const [savingPmt, setSavingPmt]     = useState(false);

  useEffect(() => {
    setTotalFee(enrollment.total_fee ?? '');
    setPayments(enrollment.payments ?? []);
  }, [enrollment]);

  const totalPaid = payments.reduce((s, p) => s + Number(p.amount), 0);
  const remaining = totalFee ? Number(totalFee) - totalPaid : null;

  async function saveTotalFee() {
    setSavingFee(true); setErr(''); setMsg('');
    try {
      const res  = await fetch(`/api/admin/enrollments/${enrollment.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ total_fee: totalFee || null }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setMsg('Đã lưu tổng học phí');
      onSaved();
    } catch (e) {
      setErr(e.message);
    } finally {
      setSavingFee(false);
    }
  }

  async function addPayment() {
    if (!newRow.amount || !newRow.method || !newRow.paid_date) {
      setErr('Số tiền, hình thức và ngày đóng là bắt buộc');
      return;
    }
    setSaving(true); setErr(''); setMsg('');
    try {
      const res  = await fetch(`/api/admin/enrollments/${enrollment.id}/payments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newRow),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setPayments(p => [...p, json.data]);
      setNewRow(emptyPayment());
      setMsg('Đã thêm lần đóng');
      onSaved();
    } catch (e) {
      setErr(e.message);
    } finally {
      setSaving(false);
    }
  }

  async function deletePayment(id) {
    if (!confirm('Xoá lần đóng này?')) return;
    try {
      const res  = await fetch(`/api/admin/enrollments/${enrollment.id}/payments/${id}`, { method: 'DELETE' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setPayments(p => p.filter(x => x.id !== id));
      onSaved();
    } catch (e) {
      setErr(e.message);
    }
  }

  async function saveEditPayment() {
    if (!editingPmt.amount || !editingPmt.method || !editingPmt.paid_date) {
      setErr('Số tiền, hình thức và ngày đóng là bắt buộc'); return;
    }
    setSavingPmt(true); setErr(''); setMsg('');
    try {
      const res  = await fetch(`/api/admin/enrollments/${enrollment.id}/payments/${editingPmt.id}`, {
        method:  'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({
          amount:       editingPmt.amount,
          receipt_code: editingPmt.receipt_code,
          method:       editingPmt.method,
          paid_date:    editingPmt.paid_date,
          note:         editingPmt.note,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setPayments(p => p.map(x => x.id === editingPmt.id ? { ...x, ...json.data } : x));
      setEditingPmt(null);
      setMsg('Đã cập nhật lần đóng');
      onSaved();
    } catch (e) {
      setErr(e.message);
    } finally {
      setSavingPmt(false);
    }
  }

  return (
    <div style={{ marginBottom: '20px', padding: '16px', border: '1px solid #e2e8f0', borderRadius: '10px' }}>
      <p style={{ fontWeight: 700, color: 'var(--blue-primary)', marginBottom: '12px' }}>
        Lớp: {enrollment.classes?.name ?? '—'}
      </p>

      {/* Total fee */}
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: '12px', flexWrap: 'wrap', marginBottom: '16px' }}>
        <div className="input-group" style={{ marginBottom: 0, flex: '0 0 200px' }}>
          <label>Tổng học phí (đ)</label>
          <input type="number" value={totalFee} onChange={e => setTotalFee(e.target.value)} placeholder="0" />
        </div>
        {isAdmin && (
          <button type="button" onClick={saveTotalFee} disabled={savingFee}
            style={{ padding: '7px 14px', border: '1px solid #cbd5e1', borderRadius: '6px', background: '#fff', cursor: 'pointer', fontSize: '0.8rem', whiteSpace: 'nowrap' }}>
            {savingFee ? '...' : 'Lưu'}
          </button>
        )}
        <div style={{ fontSize: '0.875rem', color: '#475569' }}>
          Đã đóng: <strong style={{ color: '#16a34a' }}>{Number(totalPaid).toLocaleString('vi-VN')} đ</strong>
        </div>
        {remaining != null && (
          <div style={{ fontSize: '0.875rem', color: '#475569' }}>
            Còn lại: <strong style={{ color: remaining > 0 ? '#dc2626' : '#16a34a' }}>
              {Number(remaining).toLocaleString('vi-VN')} đ
            </strong>
          </div>
        )}
      </div>

      {/* Payments table */}
      {payments.length > 0 && (
        <div className="table-wrapper" style={{ marginBottom: '12px' }}>
          <table className="table" style={{ fontSize: '0.8rem' }}>
            <thead>
              <tr>
                <th>#</th>
                <th>Số tiền</th>
                <th>Mã biên lai</th>
                <th>Hình thức</th>
                <th>Ngày đóng</th>
                <th>Ghi chú</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {payments.map((p) => (
                <tr key={p.id}>
                  {editingPmt?.id === p.id ? (
                    <>
                      <td>{p.sequence}</td>
                      <td><input type="number" value={editingPmt.amount} onChange={(e) => setEditingPmt(x => ({ ...x, amount: e.target.value }))}
                        style={{ width: '100px', padding: '3px 6px', border: '1px solid #cbd5e1', borderRadius: '4px', fontSize: '0.8rem' }} /></td>
                      <td><input type="text" value={editingPmt.receipt_code} onChange={(e) => setEditingPmt(x => ({ ...x, receipt_code: e.target.value }))}
                        style={{ width: '90px', padding: '3px 6px', border: '1px solid #cbd5e1', borderRadius: '4px', fontSize: '0.8rem' }} /></td>
                      <td><select value={editingPmt.method} onChange={(e) => setEditingPmt(x => ({ ...x, method: e.target.value }))}
                        style={{ padding: '3px 6px', border: '1px solid #cbd5e1', borderRadius: '4px', fontSize: '0.8rem' }}>
                        <option value="cash">Tiền mặt</option>
                        <option value="transfer">Chuyển khoản</option>
                      </select></td>
                      <td><input type="date" value={editingPmt.paid_date} onChange={(e) => setEditingPmt(x => ({ ...x, paid_date: e.target.value }))}
                        style={{ padding: '3px 6px', border: '1px solid #cbd5e1', borderRadius: '4px', fontSize: '0.8rem' }} /></td>
                      <td><input type="text" value={editingPmt.note} onChange={(e) => setEditingPmt(x => ({ ...x, note: e.target.value }))}
                        style={{ width: '100px', padding: '3px 6px', border: '1px solid #cbd5e1', borderRadius: '4px', fontSize: '0.8rem' }} /></td>
                      <td>
                        <button type="button" onClick={saveEditPayment} disabled={savingPmt}
                          style={{ color: '#166534', background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.75rem', marginRight: '6px' }}>
                          {savingPmt ? '...' : 'Lưu'}
                        </button>
                        <button type="button" onClick={() => setEditingPmt(null)}
                          style={{ color: '#94a3b8', background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.75rem' }}>
                          Huỷ
                        </button>
                      </td>
                    </>
                  ) : (
                    <>
                      <td>{p.sequence}</td>
                      <td style={{ fontWeight: 600 }}>{Number(p.amount).toLocaleString('vi-VN')} đ</td>
                      <td>{p.receipt_code || '—'}</td>
                      <td>
                        <span style={{
                          padding: '1px 8px', borderRadius: '999px', fontSize: '0.75rem', fontWeight: 600,
                          background: p.method === 'cash' ? '#fef3c7' : '#dbeafe',
                          color:      p.method === 'cash' ? '#92400e' : '#1e40af',
                        }}>
                          {p.method === 'cash' ? 'Tiền mặt' : 'Chuyển khoản'}
                        </span>
                      </td>
                      <td>{fmt(p.paid_date)}</td>
                      <td>{p.note || '—'}</td>
                      <td>
                        {isAdmin && (
                          <div style={{ display: 'flex', gap: '6px' }}>
                            <button type="button"
                              onClick={() => setEditingPmt({ id: p.id, amount: p.amount, receipt_code: p.receipt_code ?? '', method: p.method, paid_date: p.paid_date, note: p.note ?? '' })}
                              style={{ color: 'var(--blue-primary)', background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.75rem' }}>
                              Sửa
                            </button>
                            <button type="button" onClick={() => deletePayment(p.id)}
                              style={{ color: '#dc2626', background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.75rem' }}>
                              Xoá
                            </button>
                          </div>
                        )}
                      </td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Add new payment row — admin only */}
      {isAdmin && <div style={{ background: '#f8fafc', border: '1px dashed #cbd5e1', borderRadius: '8px', padding: '12px' }}>
        <p style={{ fontSize: '0.78rem', fontWeight: 600, color: '#475569', marginBottom: '8px' }}>+ Thêm lần đóng</p>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0 12px', flexWrap: 'wrap' }}>
          <div className="input-group">
            <label>Số tiền (đ) *</label>
            <input type="number" value={newRow.amount}
              onChange={e => setNewRow(p => ({ ...p, amount: e.target.value }))} placeholder="0" />
          </div>
          <div className="input-group">
            <label>Mã biên lai</label>
            <input type="text" value={newRow.receipt_code}
              onChange={e => setNewRow(p => ({ ...p, receipt_code: e.target.value }))} />
          </div>
          <div className="input-group">
            <label>Hình thức *</label>
            <select value={newRow.method} onChange={e => setNewRow(p => ({ ...p, method: e.target.value }))}>
              <option value="cash">Tiền mặt</option>
              <option value="transfer">Chuyển khoản</option>
            </select>
          </div>
          <div className="input-group">
            <label>Ngày đóng *</label>
            <input type="date" value={newRow.paid_date}
              onChange={e => setNewRow(p => ({ ...p, paid_date: e.target.value }))} />
          </div>
          <div className="input-group" style={{ gridColumn: 'span 2' }}>
            <label>Ghi chú</label>
            <input type="text" value={newRow.note}
              onChange={e => setNewRow(p => ({ ...p, note: e.target.value }))} />
          </div>
        </div>
        <button type="button" onClick={addPayment} disabled={saving}
          className="btn btn-secondary" style={{ marginTop: '4px', fontSize: '0.8rem', padding: '6px 14px' }}>
          {saving ? 'Đang lưu...' : '+ Thêm'}
        </button>
      </div>}

      {err && <p style={{ color: '#dc2626', fontSize: '0.875rem', marginTop: '8px' }}>{err}</p>}
      {msg && <p style={{ color: '#16a34a', fontSize: '0.875rem', marginTop: '8px' }}>{msg}</p>}
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function AdminStudentDetailPage({ params }) {
  const { id } = use(params);
  const router = useRouter();
  const { user: sessionUser } = useAuth();
  const isAdmin = sessionUser?.role === 'admin';
  const [student, setStudent]         = useState(null);
  const [loading, setLoading]         = useState(true);
  const [resetPwOpen, setResetPwOpen]   = useState(false);
  const [editAccOpen, setEditAccOpen]   = useState(false);
  const [deleting, setDeleting]         = useState(false);

  async function load() {
    const res  = await fetch(`/api/admin/students/${id}`);
    const json = await res.json();
    if (!res.ok) { setLoading(false); return; }
    setStudent(json.data);
    setLoading(false);
  }

  async function handleDelete() {
    if (!confirm(`Xoá tài khoản "${student.username}"?\nHành động này không thể hoàn tác — toàn bộ dữ liệu học viên (điểm, lịch sử, nhận xét...) sẽ bị xoá vĩnh viễn.`)) return;
    setDeleting(true);
    const res = await fetch(`/api/admin/users/${student.id}/delete`, { method: 'DELETE' });
    if (res.ok) {
      router.push('/admin/students');
    } else {
      const j = await res.json();
      alert('Xoá thất bại: ' + j.error);
      setDeleting(false);
    }
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, [id]);

  if (loading) return <DashboardLayout><p className="text-sm text-gray-400 p-4">Đang tải...</p></DashboardLayout>;
  if (!student) return <DashboardLayout><p className="text-sm text-gray-400 p-4">Không tìm thấy học sinh.</p></DashboardLayout>;

  return (
    <DashboardLayout>
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '24px', flexWrap: 'wrap' }}>
        <button
          type="button"
          onClick={() => router.push('/admin/students')}
          style={{ background: 'none', border: '1px solid #e2e8f0', borderRadius: '6px', padding: '4px 12px', cursor: 'pointer', fontSize: '0.8rem', color: '#64748b' }}
        >
          ← Danh sách
        </button>
        <h1 className="text-2xl font-bold" style={{ color: 'var(--blue-primary)', margin: 0, flex: 1 }}>
          {student.name ?? student.username}
        </h1>
        {isAdmin && (
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button
              type="button"
              onClick={() => setEditAccOpen(true)}
              style={{ background: 'none', border: '1px solid #cbd5e1', borderRadius: '6px', padding: '4px 14px', cursor: 'pointer', fontSize: '0.8rem', color: 'var(--blue-primary)' }}
            >
              Sửa tài khoản
            </button>
            <button
              type="button"
              onClick={() => setResetPwOpen(true)}
              style={{ background: 'none', border: '1px solid #fcd34d', borderRadius: '6px', padding: '4px 14px', cursor: 'pointer', fontSize: '0.8rem', color: '#92400e' }}
            >
              Đổi mật khẩu
            </button>
            <button
              type="button"
              onClick={handleDelete}
              disabled={deleting}
              style={{ background: 'none', border: '1px solid #fca5a5', borderRadius: '6px', padding: '4px 14px', cursor: 'pointer', fontSize: '0.8rem', color: '#dc2626', opacity: deleting ? 0.6 : 1 }}
            >
              {deleting ? 'Đang xoá...' : 'Xoá tài khoản'}
            </button>
          </div>
        )}
      </div>
      {resetPwOpen && <ResetPasswordModal userId={student.id} onClose={() => setResetPwOpen(false)} />}
      {editAccOpen && (
        <EditAccountModal
          userId={student.id}
          currentUsername={student.username}
          currentRole={student.role}
          onClose={() => setEditAccOpen(false)}
          onSuccess={(updated) => {
            setEditAccOpen(false);
            if (updated.username !== student.username) {
              router.push(`/admin/students/${updated.username}`);
            } else {
              load();
            }
          }}
        />
      )}

      {/* Section 1 — Student info */}
      <StudentInfoSection student={student} onSaved={load} isAdmin={isAdmin} />

      {/* Section 2 — Parents */}
      <ParentsSection studentId={id} parents={student.parents} onSaved={load} isAdmin={isAdmin} />

      {/* Section 3 & 4 — Per enrollment */}
      {student.enrollments.length === 0 && (
        <div className="card" style={{ marginBottom: '24px' }}>
          <div className="card-body">
            <p style={{ color: '#94a3b8', fontSize: '0.875rem' }}>Học sinh chưa đăng ký khoá học nào.</p>
          </div>
        </div>
      )}

      {student.enrollments.map((enr) => (
        <div key={enr.id}>
          <SectionCard title={`Thông tin đăng ký — ${enr.classes?.name ?? '#' + enr.id}`}>
            <EnrollmentSection enrollment={enr} onSaved={load} isAdmin={isAdmin} />
          </SectionCard>
          <SectionCard title={`Học phí — ${enr.classes?.name ?? '#' + enr.id}`}>
            <FeeSection enrollment={enr} onSaved={load} isAdmin={isAdmin} />
          </SectionCard>
        </div>
      ))}
    </DashboardLayout>
  );
}
