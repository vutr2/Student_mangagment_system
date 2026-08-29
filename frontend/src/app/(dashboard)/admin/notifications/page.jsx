'use client';

import { useState } from 'react';
import DashboardLayout from '@/components/layout/DashboardLayout';

const RECIPIENT_GROUPS = [
  { role: 'teacher',   label: 'Giáo viên',   color: '#dbeafe', text: '#1e40af' },
  { role: 'parent',    label: 'Phụ huynh',   color: '#dcfce7', text: '#166534' },
  { role: 'student',   label: 'Học sinh',    color: '#fef3c7', text: '#92400e' },
  { role: 'sub_admin', label: 'Admin phụ',   color: '#ede9fe', text: '#5b21b6' },
  { role: 'admin',     label: 'Admin',       color: '#fee2e2', text: '#991b1b' },
];

function timeAgo(dateStr) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Vừa xong';
  if (mins < 60) return `${mins} phút trước`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} giờ trước`;
  return `${Math.floor(hrs / 24)} ngày trước`;
}

export default function AdminNotificationsPage() {
  const [message,  setMessage]  = useState('');
  const [selected, setSelected] = useState([]);
  const [sending,  setSending]  = useState(false);
  const [result,   setResult]   = useState(null); // { ok, sent, error }
  const [history,  setHistory]  = useState([]);   // local sent log

  function toggleGroup(role) {
    setSelected((prev) =>
      prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role]
    );
  }

  async function handleSend() {
    if (!message.trim()) { setResult({ error: 'Nhập nội dung thông báo trước.' }); return; }
    if (selected.length === 0) { setResult({ error: 'Chọn ít nhất một nhóm người nhận.' }); return; }

    setSending(true);
    setResult(null);
    try {
      const res  = await fetch('/api/notifications/send', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ message: message.trim(), roles: selected }),
      });
      const json = await res.json();
      if (!res.ok) {
        setResult({ error: json.error });
      } else {
        setResult({ ok: true, sent: json.sent });
        setHistory((prev) => [{
          message: message.trim(),
          roles:   [...selected],
          sent:    json.sent,
          at:      new Date().toISOString(),
        }, ...prev.slice(0, 19)]);
        setMessage('');
        setSelected([]);
      }
    } catch {
      setResult({ error: 'Gửi thất bại. Vui lòng thử lại.' });
    } finally {
      setSending(false);
    }
  }

  return (
    <DashboardLayout>
      <h1 className="text-2xl font-bold mb-6" style={{ color: 'var(--blue-primary)' }}>
        Gửi thông báo
      </h1>

      <div style={{ display: 'flex', gap: '1.5rem', alignItems: 'flex-start', flexWrap: 'wrap' }}>

        {/* Compose card */}
        <div className="card" style={{ flex: '1 1 380px', minWidth: 0 }}>
          <div className="card-header">
            <span style={{ fontWeight: 600, color: 'var(--blue-primary)' }}>Soạn thông báo</span>
          </div>
          <div className="card-body">
            {/* Message */}
            <div className="input-group">
              <label>Nội dung thông báo *</label>
              <textarea
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Nhập nội dung thông báo..."
                style={{
                  width: '100%',
                  padding: '0.5rem 0.75rem',
                  border: '1px solid #cbd5e1',
                  borderRadius: '6px',
                  fontSize: '0.875rem',
                  resize: 'vertical',
                  fontFamily: 'inherit',
                  boxSizing: 'border-box',
                }}
              />
              <p style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: '2px' }}>
                {message.length} ký tự
              </p>
            </div>

            {/* Recipient groups */}
            <div className="input-group">
              <label>Gửi đến *</label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginTop: '4px' }}>
                {RECIPIENT_GROUPS.map(({ role, label, color, text }) => {
                  const active = selected.includes(role);
                  return (
                    <button
                      key={role}
                      onClick={() => toggleGroup(role)}
                      style={{
                        padding: '0.375rem 0.875rem',
                        borderRadius: '999px',
                        border: `2px solid ${active ? text : '#e2e8f0'}`,
                        background: active ? color : '#fff',
                        color: active ? text : '#64748b',
                        fontWeight: active ? 600 : 400,
                        fontSize: '0.875rem',
                        cursor: 'pointer',
                        transition: 'all 0.15s',
                      }}
                    >
                      {active ? '✓ ' : ''}{label}
                    </button>
                  );
                })}
              </div>
              <button
                onClick={() => setSelected(RECIPIENT_GROUPS.map((g) => g.role))}
                style={{ marginTop: '6px', fontSize: '0.75rem', color: 'var(--blue-primary)', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
              >
                Chọn tất cả
              </button>
            </div>

            {/* Result */}
            {result && (
              <div style={{
                padding: '0.75rem',
                borderRadius: '6px',
                marginBottom: '0.75rem',
                background: result.ok ? '#f0fdf4' : '#fef2f2',
                border: `1px solid ${result.ok ? '#86efac' : '#fca5a5'}`,
                color: result.ok ? '#166534' : '#b91c1c',
                fontSize: '0.875rem',
              }}>
                {result.ok
                  ? `Đã gửi thành công đến ${result.sent} người.`
                  : result.error}
              </div>
            )}

            <button
              className="btn btn-secondary w-full"
              onClick={handleSend}
              disabled={sending}
            >
              {sending ? 'Đang gửi...' : `Gửi thông báo${selected.length > 0 ? ` → ${selected.map(r => RECIPIENT_GROUPS.find(g => g.role === r)?.label).join(', ')}` : ''}`}
            </button>
          </div>
        </div>

        {/* Sent history */}
        {history.length > 0 && (
          <div className="card" style={{ flex: '0 0 300px', minWidth: 0 }}>
            <div className="card-header">
              <span style={{ fontWeight: 600, color: 'var(--blue-primary)' }}>Đã gửi trong phiên này</span>
            </div>
            <div className="card-body" style={{ padding: 0 }}>
              {history.map((h, i) => (
                <div key={i} style={{ padding: '0.75rem 1rem', borderBottom: '1px solid #f1f5f9' }}>
                  <p style={{ fontSize: '0.875rem', color: '#1e293b', marginBottom: '4px', lineHeight: 1.4 }}>
                    {h.message.length > 80 ? h.message.slice(0, 80) + '…' : h.message}
                  </p>
                  <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap', marginBottom: '4px' }}>
                    {h.roles.map((r) => {
                      const g = RECIPIENT_GROUPS.find((x) => x.role === r);
                      return (
                        <span key={r} style={{ fontSize: '0.7rem', padding: '1px 8px', borderRadius: '999px', background: g?.color, color: g?.text, fontWeight: 600 }}>
                          {g?.label}
                        </span>
                      );
                    })}
                  </div>
                  <p style={{ fontSize: '0.7rem', color: '#94a3b8' }}>
                    {h.sent} người · {timeAgo(h.at)}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
