'use client';

import { useState } from 'react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import CreateStudentForm from '@/components/forms/CreateStudentForm';
import { createUser } from '@/services/user.service';
import { useFetch } from '@/hooks/useFetch';

const ALERT_LABELS = {
  missing_timecard:  { label: 'Chưa xác nhận giờ dạy', color: '#92400e', bg: '#fef3c7', border: '#fcd34d' },
  missing_attendance:{ label: 'Chưa điểm danh hôm nay', color: '#b91c1c', bg: '#fff1f2', border: '#fecdd3' },
};

function TeacherAlertsWidget() {
  const { data, mutate } = useFetch('/api/admin/alerts');
  const alerts = data?.data ?? [];
  const counts = data?.counts ?? {};
  const [sending,     setSending]     = useState(null);  // teacher_id being reminded
  const [notifyingAll, setNotifyingAll] = useState(false);
  const [notifyMsg,   setNotifyMsg]   = useState('');

  async function sendReminder(teacherId, teacherName, alertType) {
    setSending(teacherId);
    const msg = alertType === 'missing_timecard'
      ? `⏰ Nhắc nhở: Vui lòng xác nhận giờ dạy còn thiếu.`
      : `📋 Nhắc nhở: Vui lòng điểm danh lớp học hôm nay.`;
    await fetch('/api/admin/alerts', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ teacher_id: teacherId, message: msg }),
    });
    setSending(null);
  }

  async function sendNotifyAll() {
    setNotifyingAll(true); setNotifyMsg('');
    try {
      const res  = await fetch('/api/admin/alerts', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ notifyAll: true }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setNotifyMsg(`✓ Đã gửi ${json.notified} thông báo (giáo viên + admins)`);
      setTimeout(() => setNotifyMsg(''), 5000);
    } catch (e) {
      setNotifyMsg(e.message || 'Gửi thất bại');
    } finally {
      setNotifyingAll(false);
    }
  }

  if (alerts.length === 0 && data) {
    return (
      <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '8px', padding: '0.75rem 1rem', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
        <span style={{ color: '#16a34a', fontWeight: 700 }}>✓</span>
        <span style={{ fontSize: '0.875rem', color: '#166534' }}>Không có cảnh báo nào — tất cả giáo viên đã hoàn thiện.</span>
      </div>
    );
  }

  if (alerts.length === 0) return null;

  return (
    <div className="card" style={{ marginBottom: '1.5rem' }}>
      <div className="card-header" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
        <h3 style={{ margin: 0, color: '#b91c1c' }}>⚠ Cảnh báo giáo viên</h3>
        <span style={{ background: '#fee2e2', color: '#b91c1c', borderRadius: '12px', padding: '2px 10px', fontSize: '0.75rem', fontWeight: 700 }}>
          {counts.total} cảnh báo
        </span>
        <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          {notifyMsg && (
            <span style={{ fontSize: '0.8rem', color: notifyMsg.startsWith('✓') ? '#166534' : '#dc2626' }}>{notifyMsg}</span>
          )}
          <button
            onClick={sendNotifyAll}
            disabled={notifyingAll}
            style={{
              padding: '4px 12px', fontSize: '0.78rem', borderRadius: '6px', cursor: 'pointer', fontWeight: 600,
              border: '1px solid #fcd34d', background: '#fffbeb', color: '#92400e',
            }}
          >
            {notifyingAll ? 'Đang gửi...' : 'Gửi nhắc tất cả'}
          </button>
        </div>
      </div>
      <div className="card-body p-0">
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem' }}>
          <thead>
            <tr style={{ background: '#fef2f2' }}>
              {['Loại cảnh báo', 'Giáo viên', 'Lớp', 'Ngày', ''].map((h) => (
                <th key={h} style={{ padding: '8px 12px', textAlign: 'left', fontWeight: 600, fontSize: '0.75rem', color: '#64748b', borderBottom: '1px solid #fecdd3' }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {alerts.map((a, i) => {
              const info = ALERT_LABELS[a.type] ?? ALERT_LABELS.missing_attendance;
              return (
                <tr key={i} style={{ borderBottom: '1px solid #f1f5f9' }}>
                  <td style={{ padding: '8px 12px' }}>
                    <span style={{ background: info.bg, color: info.color, border: `1px solid ${info.border}`, borderRadius: '4px', padding: '2px 8px', fontSize: '0.75rem', fontWeight: 600 }}>
                      {info.label}
                    </span>
                  </td>
                  <td style={{ padding: '8px 12px', fontWeight: 600 }}>{a.teacher_name}</td>
                  <td style={{ padding: '8px 12px', color: '#475569' }}>{a.class_name}</td>
                  <td style={{ padding: '8px 12px', color: '#64748b' }}>{a.date}</td>
                  <td style={{ padding: '8px 12px' }}>
                    <button
                      onClick={() => sendReminder(a.teacher_id, a.teacher_name, a.type)}
                      disabled={sending === a.teacher_id}
                      style={{ padding: '3px 10px', fontSize: '0.75rem', borderRadius: '4px', border: '1px solid #cbd5e1', background: '#fff', cursor: 'pointer', color: '#374151', fontWeight: 500 }}>
                      {sending === a.teacher_id ? '...' : 'Gửi nhắc'}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function AdminPage() {
  const [successMsg, setSuccessMsg] = useState('');

  async function handleCreate(formData) {
    const result = await createUser(formData);
    setSuccessMsg(`Tài khoản "${result.data.username}" đã được tạo thành công!`);
    setTimeout(() => setSuccessMsg(''), 4000);
  }

  return (
    <DashboardLayout>
      <h1 className="text-2xl font-bold mb-4" style={{ color: 'var(--blue-primary)' }}>
        Dashboard
      </h1>

      <TeacherAlertsWidget />

      {successMsg && (
        <div className="mb-4 px-4 py-3 rounded-md text-sm font-medium"
          style={{ background: '#dcfce7', color: '#166534', border: '1px solid #86efac' }}>
          {successMsg}
        </div>
      )}

      <div className="card">
        <div className="card-header"><h3>Tạo tài khoản mới</h3></div>
        <div className="card-body">
          <CreateStudentForm onSubmit={handleCreate} />
        </div>
      </div>
    </DashboardLayout>
  );
}
