'use client';

import { useState, useMemo } from 'react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import { useFetch } from '@/hooks/useFetch';

function formatDate(str) {
  if (!str) return '—';
  const [, m, d] = str.split('-');
  return `${d}/${m}`;
}

function formatDateTime(str) {
  if (!str) return '—';
  const d = new Date(str);
  return `${d.getDate().toString().padStart(2, '0')}/${(d.getMonth() + 1).toString().padStart(2, '0')} ${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;
}

function StatusBadge({ status }) {
  if (status === 'confirmed') {
    return (
      <span style={{ background: '#d1fae5', color: '#065f46', padding: '2px 10px', borderRadius: '999px', fontSize: '0.75rem', fontWeight: 700 }}>
        Đã duyệt
      </span>
    );
  }
  return (
    <span style={{ background: '#fef3c7', color: '#92400e', padding: '2px 10px', borderRadius: '999px', fontSize: '0.75rem', fontWeight: 700 }}>
      Chờ duyệt
    </span>
  );
}

export default function AdminTimecardsPage() {
  const now = new Date();
  const [month, setMonth]           = useState(now.toISOString().slice(0, 7));
  const [teacherId, setTeacherId]   = useState('');
  const [confirming, setConfirming] = useState(new Set());
  const [confirmed, setConfirmed]   = useState(new Set()); // local confirmed ids

  const { data: teachersData } = useFetch('/api/users/teachers');
  const teachers = teachersData?.data ?? [];

  const url = teacherId
    ? `/api/teacher/timecards?month=${month}&teacherId=${teacherId}`
    : `/api/teacher/timecards?month=${month}`;
  const { data, mutate } = useFetch(url);
  const rows    = data?.data ?? [];
  const summary = data?.summary ?? null;

  // Merge local confirmed status
  const displayRows = rows.map((r) => confirmed.has(r.id) ? { ...r, status: 'confirmed' } : r);

  // Group by teacher for summary view
  const byTeacher = useMemo(() => {
    const map = {};
    displayRows.forEach((r) => {
      if (!map[r.teacher_id]) map[r.teacher_id] = { name: r.teacher_name, rows: [], confirmedHours: 0, pendingHours: 0 };
      map[r.teacher_id].rows.push(r);
      if (r.status === 'confirmed') map[r.teacher_id].confirmedHours += r.hours;
      else map[r.teacher_id].pendingHours += r.hours;
    });
    return Object.values(map);
  }, [displayRows]);

  const pendingRows = displayRows.filter((r) => r.status === 'submitted');

  async function handleConfirm(id) {
    setConfirming((s) => new Set(s).add(id));
    try {
      const res = await fetch(`/api/teacher/timecards/${id}`, {
        method:  'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ status: 'confirmed' }),
      });
      if (res.ok) {
        setConfirmed((s) => new Set(s).add(id));
        mutate();
      }
    } finally {
      setConfirming((s) => { const n = new Set(s); n.delete(id); return n; });
    }
  }

  async function handleBulkConfirm() {
    await Promise.all(pendingRows.map((r) => handleConfirm(r.id)));
  }

  return (
    <DashboardLayout>
      <h1 className="text-2xl font-bold mb-1" style={{ color: 'var(--blue-primary)' }}>
        Timecard Giáo viên
      </h1>
      <p className="text-sm text-gray-500 mb-6">Xem xét và duyệt xác nhận giờ dạy của giáo viên</p>

      {/* Filters */}
      <div className="card mb-6">
        <div className="card-body" style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <div className="input-group" style={{ margin: 0, minWidth: '160px' }}>
            <label style={{ fontSize: '0.8rem' }}>Tháng</label>
            <input
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              style={{ padding: '0.375rem 0.625rem', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '0.875rem' }}
            />
          </div>
          <div className="input-group" style={{ margin: 0, minWidth: '200px' }}>
            <label style={{ fontSize: '0.8rem' }}>Giáo viên</label>
            <select
              value={teacherId}
              onChange={(e) => setTeacherId(e.target.value)}
              style={{ padding: '0.375rem 0.625rem', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '0.875rem', background: '#fff' }}
            >
              <option value="">Tất cả giáo viên</option>
              {teachers.map((t) => <option key={t.id} value={t.id}>{t.name ?? t.username}</option>)}
            </select>
          </div>
          {pendingRows.length > 0 && (
            <button
              className="btn btn-secondary"
              style={{ marginTop: 'auto', padding: '0.4rem 1rem', fontSize: '0.875rem' }}
              onClick={handleBulkConfirm}
            >
              Duyệt tất cả ({pendingRows.length})
            </button>
          )}
        </div>
      </div>

      {/* Summary cards per teacher */}
      {byTeacher.length > 0 && (
        <div style={{ display: 'grid', gap: '0.625rem', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', marginBottom: '1.5rem' }}>
          {byTeacher.map(({ name, confirmedHours, pendingHours, rows: tRows }) => (
            <div key={name} style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '0.75rem 1rem' }}>
              <p style={{ fontWeight: 700, color: '#1e293b', marginBottom: '6px', fontSize: '0.9rem' }}>{name}</p>
              <div style={{ display: 'flex', gap: '1rem' }}>
                <div>
                  <p style={{ fontSize: '0.68rem', color: '#94a3b8', fontWeight: 700 }}>ĐÃ DUYỆT</p>
                  <p style={{ fontWeight: 700, color: '#065f46', fontSize: '1.1rem' }}>{confirmedHours.toFixed(1)}h</p>
                </div>
                {pendingHours > 0 && (
                  <div>
                    <p style={{ fontSize: '0.68rem', color: '#94a3b8', fontWeight: 700 }}>CHỜ DUYỆT</p>
                    <p style={{ fontWeight: 700, color: '#92400e', fontSize: '1.1rem' }}>{pendingHours.toFixed(1)}h</p>
                  </div>
                )}
                <div>
                  <p style={{ fontSize: '0.68rem', color: '#94a3b8', fontWeight: 700 }}>BUỔI</p>
                  <p style={{ fontWeight: 700, color: '#1e40af', fontSize: '1.1rem' }}>{tRows.length}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Detail table */}
      {displayRows.length === 0 ? (
        <div className="card">
          <div className="card-body">
            <p style={{ color: '#94a3b8', fontSize: '0.875rem' }}>
              Không có timecard nào trong tháng {month}.
            </p>
          </div>
        </div>
      ) : (
        <div className="card">
          <div className="card-body p-0">
            <div className="table-wrapper">
              <table className="table" style={{ fontSize: '0.85rem' }}>
                <thead>
                  <tr>
                    <th>Giáo viên</th>
                    <th>Lớp</th>
                    <th>Ngày</th>
                    <th>Giờ dạy</th>
                    <th style={{ textAlign: 'center' }}>Số giờ</th>
                    <th>GV xác nhận</th>
                    <th>Ghi chú GV</th>
                    <th>Trạng thái</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {displayRows.map((r) => (
                    <tr key={r.id}>
                      <td style={{ fontWeight: 600 }}>{r.teacher_name}</td>
                      <td>
                        <span style={{ fontWeight: 500 }}>{r.class_name}</span>
                        {r.class_level && (
                          <span style={{ marginLeft: '6px', background: '#dbeafe', color: '#1e40af', borderRadius: '999px', fontSize: '0.7rem', padding: '1px 6px', fontWeight: 600 }}>
                            {r.class_level}
                          </span>
                        )}
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>{formatDate(r.date)}</td>
                      <td style={{ whiteSpace: 'nowrap', color: '#475569' }}>
                        {r.start_time?.slice(0, 5)} – {r.end_time?.slice(0, 5)}
                      </td>
                      <td style={{ textAlign: 'center', fontWeight: 700, color: '#1e40af' }}>{r.hours}h</td>
                      <td style={{ color: '#64748b', fontSize: '0.8rem', whiteSpace: 'nowrap' }}>
                        {formatDateTime(r.teacher_submitted_at)}
                      </td>
                      <td style={{ color: '#64748b', maxWidth: '180px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {r.teacher_note ?? '—'}
                      </td>
                      <td><StatusBadge status={r.status} /></td>
                      <td>
                        {r.status === 'submitted' && (
                          <button
                            onClick={() => handleConfirm(r.id)}
                            disabled={confirming.has(r.id)}
                            style={{
                              padding: '3px 10px', border: 'none', borderRadius: '5px',
                              fontSize: '0.75rem', cursor: 'pointer', fontWeight: 600,
                              background: '#065f46', color: '#fff', opacity: confirming.has(r.id) ? 0.6 : 1,
                            }}
                          >
                            {confirming.has(r.id) ? '...' : 'Duyệt'}
                          </button>
                        )}
                        {r.status === 'confirmed' && (
                          <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
                            {r.confirmed_by_name ? `bởi ${r.confirmed_by_name}` : '✓'}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
