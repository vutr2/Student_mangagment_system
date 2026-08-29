'use client';

import { useState } from 'react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import { useFetch } from '@/hooks/useFetch';
import { useAppStore } from '@/store/useAppStore';

const ACTION_OPTIONS = [
  { value: '',                 label: 'Tất cả hành động' },
  { value: 'approve_feedback', label: 'Duyệt nhận xét' },
  { value: 'edit_feedback',    label: 'Sửa nhận xét' },
  { value: 'import_students',  label: 'Import học viên' },
  { value: 'import_classes',   label: 'Import lớp học' },
  { value: 'update_account',   label: 'Sửa tài khoản' },
  { value: 'update_student',   label: 'Sửa thông tin học viên' },
  { value: 'delete_accounts',  label: 'Xoá tài khoản' },
  { value: 'delete_classes',   label: 'Xoá lớp học' },
];

function fmt(d) {
  if (!d) return '—';
  return new Date(d).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' });
}

function buildUrl({ action, from, to, page }) {
  const p = new URLSearchParams();
  if (action) p.set('action', action);
  if (from)   p.set('from', from);
  if (to)     p.set('to', to);
  p.set('page', String(page));
  return `/api/admin/audit-logs?${p.toString()}`;
}

const ACTION_BADGE_COLORS = {
  approve_feedback: { bg: '#dcfce7', color: '#166534' },
  edit_feedback:    { bg: '#fef9c3', color: '#854d0e' },
  import_students:  { bg: '#dbeafe', color: '#1e40af' },
  import_classes:   { bg: '#e0f2fe', color: '#0369a1' },
  update_account:   { bg: '#fce7f3', color: '#9d174d' },
  update_student:   { bg: '#ede9fe', color: '#5b21b6' },
  delete_accounts:  { bg: '#fee2e2', color: '#991b1b' },
  delete_classes:   { bg: '#fef3c7', color: '#92400e' },
};

function ActionBadge({ action, label }) {
  const style = ACTION_BADGE_COLORS[action] ?? { bg: '#f1f5f9', color: '#475569' };
  return (
    <span style={{
      padding: '2px 10px', borderRadius: '999px', fontSize: '0.75rem', fontWeight: 600,
      background: style.bg, color: style.color,
    }}>
      {label}
    </span>
  );
}

export default function AuditLogsPage() {
  const user    = useAppStore((s) => s.user);
  const isAdmin = user?.role === 'admin';

  const [action, setAction] = useState('');
  const [from,   setFrom]   = useState('');
  const [to,     setTo]     = useState('');
  const [page,   setPage]   = useState(1);

  const url = buildUrl({ action, from, to, page });
  const { data, isLoading, mutate } = useFetch(url);

  const rows     = data?.data     ?? [];
  const total    = data?.total    ?? 0;
  const pageSize = data?.pageSize ?? 50;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  // Bulk selection
  const [selected,  setSelected]  = useState(new Set());
  const [deleting,  setDeleting]  = useState(false);

  const allIds      = rows.map((r) => r.id);
  const allSelected = allIds.length > 0 && allIds.every((id) => selected.has(id));
  const someSelected = selected.size > 0;

  function toggleOne(id) {
    setSelected((prev) => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
  }
  function toggleAll() {
    setSelected(allSelected ? new Set() : new Set(allIds));
  }

  async function handleBulkDelete() {
    if (!confirm(`Xoá ${selected.size} bản ghi nhật ký đã chọn?\nHành động này không thể hoàn tác.`)) return;
    setDeleting(true);
    try {
      const res  = await fetch('/api/admin/audit-logs/bulk-delete', {
        method:  'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ ids: [...selected] }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setSelected(new Set());
      mutate();
    } catch (e) {
      alert('Xoá thất bại: ' + e.message);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <DashboardLayout>
      <h1 className="text-2xl font-bold mb-6" style={{ color: 'var(--blue-primary)' }}>
        Nhật ký hoạt động
      </h1>

      {/* Filters */}
      <div className="card mb-4">
        <div className="card-body" style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <div className="input-group" style={{ margin: 0, minWidth: '200px' }}>
            <label style={{ fontSize: '0.8rem', marginBottom: '4px' }}>Hành động</label>
            <select
              value={action}
              onChange={(e) => { setAction(e.target.value); setPage(1); }}
              style={{ padding: '0.4rem 0.6rem', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '0.875rem' }}
            >
              {ACTION_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </div>

          <div className="input-group" style={{ margin: 0 }}>
            <label style={{ fontSize: '0.8rem', marginBottom: '4px' }}>Từ ngày</label>
            <input
              type="date"
              value={from}
              onChange={(e) => { setFrom(e.target.value); setPage(1); }}
              style={{ padding: '0.4rem 0.6rem', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '0.875rem' }}
            />
          </div>

          <div className="input-group" style={{ margin: 0 }}>
            <label style={{ fontSize: '0.8rem', marginBottom: '4px' }}>Đến ngày</label>
            <input
              type="date"
              value={to}
              onChange={(e) => { setTo(e.target.value); setPage(1); }}
              style={{ padding: '0.4rem 0.6rem', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '0.875rem' }}
            />
          </div>

          {(action || from || to) && (
            <button
              onClick={() => { setAction(''); setFrom(''); setTo(''); setPage(1); }}
              style={{ padding: '0.4rem 0.9rem', border: '1px solid #e2e8f0', borderRadius: '6px', fontSize: '0.875rem', cursor: 'pointer', background: '#fff', color: '#64748b' }}
            >
              Xoá bộ lọc
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="card">
        {isAdmin && someSelected && (
          <div style={{ padding: '10px 16px', borderBottom: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <span style={{ fontSize: '0.875rem', color: '#64748b' }}>Đã chọn {selected.size} bản ghi</span>
            <button
              onClick={handleBulkDelete}
              disabled={deleting}
              style={{ padding: '4px 14px', border: '1px solid #fca5a5', borderRadius: '6px', fontSize: '0.875rem', cursor: 'pointer', color: '#dc2626', background: '#fff', fontWeight: 600, opacity: deleting ? 0.6 : 1 }}
            >
              {deleting ? 'Đang xoá...' : `Xoá ${selected.size} bản ghi`}
            </button>
          </div>
        )}

        <div className="card-body p-0">
          {isLoading && <p className="p-4 text-sm" style={{ color: '#94a3b8' }}>Đang tải...</p>}

          {!isLoading && rows.length === 0 && (
            <p className="p-4 text-sm" style={{ color: '#94a3b8' }}>Không có dữ liệu.</p>
          )}

          {!isLoading && rows.length > 0 && (
            <table className="table">
              <thead>
                <tr>
                  {isAdmin && (
                    <th style={{ width: '36px', textAlign: 'center' }}>
                      <input type="checkbox" checked={allSelected} onChange={toggleAll} style={{ cursor: 'pointer' }} />
                    </th>
                  )}
                  <th>Thời gian</th>
                  <th>Tài khoản</th>
                  <th>Hành động</th>
                  <th>Đối tượng</th>
                  <th>Ghi chú</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} style={{ background: selected.has(r.id) ? '#fef2f2' : undefined }}>
                    {isAdmin && (
                      <td style={{ textAlign: 'center' }}>
                        <input type="checkbox" checked={selected.has(r.id)} onChange={() => toggleOne(r.id)} style={{ cursor: 'pointer' }} />
                      </td>
                    )}
                    <td style={{ fontSize: '0.8rem', color: '#64748b', whiteSpace: 'nowrap' }}>
                      {fmt(r.changed_at)}
                    </td>
                    <td>
                      <p style={{ fontWeight: 600, color: '#1e293b', fontSize: '0.875rem' }}>{r.account}</p>
                      {r.account_code && (
                        <p style={{ fontSize: '0.75rem', color: '#94a3b8' }}>{r.account_code}</p>
                      )}
                    </td>
                    <td>
                      <ActionBadge action={r.action} label={r.action_label} />
                    </td>
                    <td style={{ fontSize: '0.8rem', color: '#64748b' }}>
                      {r.target_table ? (
                        <span>
                          {r.target_table}
                          {r.target_id ? <span style={{ color: '#94a3b8' }}> #{r.target_id}</span> : null}
                        </span>
                      ) : '—'}
                    </td>
                    <td style={{ fontSize: '0.85rem', color: '#475569', maxWidth: '300px' }}>
                      {r.note ?? '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'center', marginTop: '1rem', alignItems: 'center' }}>
          <button
            onClick={() => { setPage((p) => Math.max(1, p - 1)); setSelected(new Set()); }}
            disabled={page <= 1}
            style={{ padding: '0.35rem 0.75rem', border: '1px solid #e2e8f0', borderRadius: '6px', cursor: page <= 1 ? 'not-allowed' : 'pointer', background: '#fff', color: '#475569', opacity: page <= 1 ? 0.4 : 1 }}
          >
            ← Trước
          </button>
          <span style={{ fontSize: '0.875rem', color: '#64748b' }}>
            Trang {page} / {totalPages} &nbsp;·&nbsp; {total} bản ghi
          </span>
          <button
            onClick={() => { setPage((p) => Math.min(totalPages, p + 1)); setSelected(new Set()); }}
            disabled={page >= totalPages}
            style={{ padding: '0.35rem 0.75rem', border: '1px solid #e2e8f0', borderRadius: '6px', cursor: page >= totalPages ? 'not-allowed' : 'pointer', background: '#fff', color: '#475569', opacity: page >= totalPages ? 0.4 : 1 }}
          >
            Sau →
          </button>
        </div>
      )}
    </DashboardLayout>
  );
}
