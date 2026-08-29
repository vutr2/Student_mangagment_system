'use client';

import { use, useState } from 'react';
import Link from 'next/link';
import DashboardLayout from '@/components/layout/DashboardLayout';
import { useFetch } from '@/hooks/useFetch';

const LEVEL_COLORS = {
  '0-3.5':   { bg: '#dbeafe', border: '#93c5fd', color: '#1e40af' },
  '3.5-5.0': { bg: '#fef3c7', border: '#fcd34d', color: '#92400e' },
  '5.0-6.5': { bg: '#d1fae5', border: '#6ee7b7', color: '#065f46' },
  '6.5+':    { bg: '#ede9fe', border: '#c4b5fd', color: '#5b21b6' },
};
function lvlStyle(level) {
  for (const [key, val] of Object.entries(LEVEL_COLORS)) {
    if (level?.includes(key)) return val;
  }
  return { bg: '#f1f5f9', border: '#cbd5e1', color: '#475569' };
}

const thStyle = {
  padding: '8px 12px',
  textAlign: 'left',
  fontWeight: 600,
  fontSize: '0.75rem',
  color: '#64748b',
  background: '#f8fafc',
  borderBottom: '1px solid #e2e8f0',
  whiteSpace: 'nowrap',
};
const tdStyle = {
  padding: '8px 12px',
  fontSize: '0.875rem',
  borderBottom: '1px solid #f1f5f9',
  verticalAlign: 'middle',
};

function StatusBadge({ count, type }) {
  if (!count) return <span style={{ color: '#cbd5e1' }}>0</span>;
  const colors = {
    present:  { color: '#16a34a', bg: '#f0fdf4' },
    absent:   { color: '#dc2626', bg: '#fff1f2' },
    late:     { color: '#d97706', bg: '#fffbeb' },
    excused:  { color: '#6b7280', bg: '#f9fafb' },
  };
  const c = colors[type] ?? colors.present;
  return (
    <span style={{
      display: 'inline-block', background: c.bg, color: c.color,
      borderRadius: '4px', padding: '1px 7px', fontWeight: 600, fontSize: '0.8rem',
    }}>
      {count}
    </span>
  );
}

function TeachersPanel({ classId }) {
  const { data, mutate } = useFetch(`/api/admin/classes/${classId}/teachers`);
  const teachers = data?.data ?? [];
  const [newTeacherId, setNewTeacherId] = useState('');
  const [newRole,      setNewRole]      = useState('assistant');
  const [saving,       setSaving]       = useState(false);
  const [err,          setErr]          = useState('');
  const { data: allTeachersData } = useFetch('/api/users/teachers');
  const allTeachers = allTeachersData?.data ?? [];

  async function handleAdd() {
    if (!newTeacherId) return;
    setSaving(true); setErr('');
    try {
      const res  = await fetch(`/api/admin/classes/${classId}/teachers`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ teacher_id: parseInt(newTeacherId), role: newRole }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setNewTeacherId(''); mutate();
    } catch (e) { setErr(e.message); }
    finally { setSaving(false); }
  }

  async function handleRemove(entryId) {
    if (!confirm('Xoá giáo viên này khỏi lớp?')) return;
    await fetch(`/api/admin/classes/${classId}/teachers?entryId=${entryId}`, { method: 'DELETE' });
    mutate();
  }

  const roleLabel = { main: 'GV chính', assistant: 'GV phụ' };

  return (
    <div className="card" style={{ marginBottom: '1.25rem' }}>
      <div className="card-header"><h3>Giáo viên phụ trách</h3></div>
      <div className="card-body">
        {teachers.length === 0 && <p style={{ fontSize: '0.875rem', color: '#94a3b8', marginBottom: '0.75rem' }}>Chưa có giáo viên phụ.</p>}
        {teachers.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.75rem' }}>
            {teachers.map((t) => (
              <div key={t.id} style={{
                display: 'flex', alignItems: 'center', gap: '6px',
                background: t.role === 'main' ? '#dbeafe' : '#f0f9ff',
                border: `1px solid ${t.role === 'main' ? '#93c5fd' : '#bae6fd'}`,
                borderRadius: '20px', padding: '4px 12px', fontSize: '0.8rem',
              }}>
                <span style={{ fontWeight: 600, color: '#1e40af' }}>{t.teacher_name}</span>
                <span style={{ color: '#64748b' }}>({roleLabel[t.role]})</span>
                <button onClick={() => handleRemove(t.id)}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8', fontSize: '0.75rem', padding: 0 }}>
                  ✕
                </button>
              </div>
            ))}
          </div>
        )}
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <select value={newTeacherId} onChange={(e) => setNewTeacherId(e.target.value)}
            style={{ padding: '0.375rem 0.625rem', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '0.875rem' }}>
            <option value="">— Chọn giáo viên —</option>
            {allTeachers.map((t) => <option key={t.id} value={t.id}>{t.name ?? t.username}</option>)}
          </select>
          <select value={newRole} onChange={(e) => setNewRole(e.target.value)}
            style={{ padding: '0.375rem 0.625rem', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '0.875rem' }}>
            <option value="assistant">GV phụ</option>
            <option value="main">GV chính</option>
          </select>
          <button onClick={handleAdd} disabled={!newTeacherId || saving}
            style={{ padding: '0.375rem 0.875rem', background: 'var(--blue-primary)', color: '#fff', border: 'none', borderRadius: '6px', cursor: 'pointer', fontSize: '0.875rem', fontWeight: 600 }}>
            {saving ? '...' : '+ Thêm'}
          </button>
        </div>
        {err && <p style={{ color: '#dc2626', fontSize: '0.8rem', marginTop: '0.5rem' }}>{err}</p>}
      </div>
    </div>
  );
}

export default function ClassDetailPage({ params }) {
  const { id } = use(params);
  const { data, isLoading } = useFetch(`/api/admin/classes/${id}/detail`);
  const cls      = data?.data;
  const students = cls?.students ?? [];
  const warned   = students.filter((s) => s.warned);

  if (isLoading) {
    return (
      <DashboardLayout>
        <p style={{ color: '#94a3b8', fontSize: '0.875rem' }}>Đang tải...</p>
      </DashboardLayout>
    );
  }

  if (!cls) {
    return (
      <DashboardLayout>
        <p style={{ color: '#dc2626' }}>Không tìm thấy lớp.</p>
        <Link href="/admin/classes" style={{ color: 'var(--blue-primary)', fontSize: '0.875rem' }}>← Quay lại</Link>
      </DashboardLayout>
    );
  }

  const lvl = lvlStyle(cls.level);

  return (
    <DashboardLayout>
      {/* Breadcrumb */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem', fontSize: '0.875rem', color: '#64748b' }}>
        <Link href="/admin/classes" style={{ color: 'var(--blue-primary)' }}>Quản lý lớp</Link>
        <span>›</span>
        <span>{cls.name}</span>
      </div>

      {/* Header card */}
      <div className="card" style={{ marginBottom: '1.25rem' }}>
        <div className="card-body">
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '1rem', flexWrap: 'wrap' }}>
            <div style={{ flex: '1 1 auto' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '0.5rem' }}>
                <h1 className="text-2xl font-bold" style={{ color: 'var(--blue-primary)', margin: 0 }}>{cls.name}</h1>
                <span style={{
                  display: 'inline-block', background: lvl.bg, color: lvl.color,
                  border: `1px solid ${lvl.border}`, padding: '2px 12px',
                  borderRadius: '999px', fontWeight: 600, fontSize: '0.8rem',
                }}>
                  {cls.level}
                </span>
              </div>
              <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap', fontSize: '0.875rem', color: '#475569' }}>
                {cls.teacher_name !== '—' && (
                  <span>GV: <strong>{cls.teacher_name}</strong></span>
                )}
                {cls.manager_name && (
                  <span>QLHV: <strong>{cls.manager_name}</strong></span>
                )}
                {cls.course_type && (
                  <span>Khoá: <strong>{cls.course_type}</strong></span>
                )}
                {cls.schedule_text && (
                  <span>Lịch: <strong>{cls.schedule_text}</strong></span>
                )}
              </div>
            </div>

            {/* Summary chips */}
            <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
              {[
                { label: 'Học viên', value: students.length, bg: '#dbeafe', color: '#1e40af' },
                { label: 'Buổi kế hoạch', value: cls.total_sessions, bg: '#d1fae5', color: '#065f46' },
                { label: 'Sĩ số tối đa', value: cls.max_students ?? '—', bg: '#fef3c7', color: '#92400e' },
              ].map(({ label, value, bg, color }) => (
                <div key={label} style={{ background: bg, borderRadius: '8px', padding: '0.5rem 1rem', minWidth: '100px', textAlign: 'center' }}>
                  <p style={{ fontSize: '0.65rem', color, fontWeight: 700, marginBottom: 2 }}>{label.toUpperCase()}</p>
                  <p style={{ fontSize: '1.25rem', fontWeight: 700, color, margin: 0 }}>{value}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Warning banner */}
      {warned.length > 0 && (
        <div style={{
          background: '#fff1f2', border: '1px solid #fecdd3', borderRadius: '8px',
          padding: '0.75rem 1rem', marginBottom: '1.25rem',
          display: 'flex', alignItems: 'center', gap: '0.75rem',
        }}>
          <span style={{ fontSize: '1.1rem' }}>⚠️</span>
          <div>
            <p style={{ fontWeight: 700, color: '#b91c1c', fontSize: '0.875rem', margin: 0 }}>
              {warned.length} học viên có nguy cơ (vắng + đi muộn ≥ 3 buổi)
            </p>
            <p style={{ fontSize: '0.8rem', color: '#dc2626', margin: 0 }}>
              {warned.map((s) => s.name ?? s.username).join(', ')}
            </p>
          </div>
        </div>
      )}

      {/* Teachers panel */}
      <TeachersPanel classId={id} />

      {/* Students table */}
      <div className="card">
        <div className="card-header">
          <h3>Danh sách học viên ({students.length})</h3>
        </div>
        <div className="card-body p-0">
          {students.length === 0 ? (
            <p style={{ padding: '1.5rem', color: '#94a3b8', fontSize: '0.875rem' }}>
              Lớp này chưa có học viên nào.
            </p>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem' }}>
                <thead>
                  <tr>
                    <th style={thStyle}>#</th>
                    <th style={thStyle}>Tên học viên</th>
                    <th style={thStyle}>Mã HV</th>
                    <th style={thStyle}>Ngày vào lớp</th>
                    <th style={{ ...thStyle, color: '#16a34a' }}>Có mặt</th>
                    <th style={{ ...thStyle, color: '#dc2626' }}>Vắng</th>
                    <th style={{ ...thStyle, color: '#d97706' }}>Đi muộn</th>
                    <th style={{ ...thStyle, color: '#6b7280' }}>Nghỉ phép</th>
                    <th style={thStyle}>Trạng thái</th>
                  </tr>
                </thead>
                <tbody>
                  {students.map((s, idx) => (
                    <tr key={s.id} style={{ background: s.warned ? '#fff1f2' : 'transparent' }}>
                      <td style={{ ...tdStyle, color: '#94a3b8' }}>{idx + 1}</td>
                      <td style={tdStyle}>
                        <span style={{ fontWeight: 600 }}>{s.name ?? '—'}</span>
                      </td>
                      <td style={{ ...tdStyle, color: '#64748b' }}>{s.username}</td>
                      <td style={{ ...tdStyle, color: '#64748b' }}>
                        {s.start_date ? new Date(s.start_date).toLocaleDateString('vi-VN') : '—'}
                      </td>
                      <td style={tdStyle}><StatusBadge count={s.present} type="present" /></td>
                      <td style={tdStyle}><StatusBadge count={s.absent}  type="absent"  /></td>
                      <td style={tdStyle}><StatusBadge count={s.late}    type="late"    /></td>
                      <td style={tdStyle}><StatusBadge count={s.excused} type="excused" /></td>
                      <td style={tdStyle}>
                        {s.warned ? (
                          <span style={{
                            display: 'inline-flex', alignItems: 'center', gap: '4px',
                            background: '#fee2e2', color: '#b91c1c',
                            borderRadius: '4px', padding: '2px 8px', fontSize: '0.75rem', fontWeight: 700,
                          }}>
                            ⚠ Cảnh báo
                          </span>
                        ) : (
                          <span style={{ color: '#16a34a', fontSize: '0.75rem' }}>Bình thường</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
