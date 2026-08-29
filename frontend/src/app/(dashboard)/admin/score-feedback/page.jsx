'use client';

import { useState } from 'react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import { useFetch } from '@/hooks/useFetch';
import Modal from '@/components/ui/Modal';

function fmt(d) {
  if (!d) return '—';
  return new Date(d).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' });
}

function StatusBadge({ status }) {
  const isPending = status === 'pending';
  return (
    <span style={{
      padding: '2px 10px', borderRadius: '999px', fontSize: '0.75rem', fontWeight: 600,
      background: isPending ? '#fef9c3' : '#dcfce7',
      color:      isPending ? '#854d0e' : '#166534',
    }}>
      {isPending ? 'Chờ duyệt' : 'Đã duyệt'}
    </span>
  );
}

function ReviewModal({ fb, onClose, onDone }) {
  const [editFeedback, setEditFeedback] = useState(fb?.feedback ?? '');
  const [editSolution, setEditSolution] = useState(fb?.solution ?? '');
  const [saving, setSaving]             = useState(false);
  const [msg, setMsg]                   = useState('');

  if (!fb) return null;

  const isEdited = editFeedback !== (fb.feedback ?? '') || editSolution !== (fb.solution ?? '');

  async function handleApprove() {
    setSaving(true); setMsg('');
    try {
      // Save edits first if changed
      if (isEdited) {
        const patchRes = await fetch(`/api/admin/score-feedback/${fb.id}`, {
          method:  'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body:    JSON.stringify({ feedback: editFeedback, solution: editSolution }),
        });
        if (!patchRes.ok) { const j = await patchRes.json(); throw new Error(j.error); }
      }
      // Approve
      const res  = await fetch(`/api/admin/score-feedback/${fb.id}/approve`, { method: 'POST' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setMsg('✓ Đã duyệt và gửi tới học viên/phụ huynh');
      setTimeout(() => { onDone(); onClose(); }, 1000);
    } catch (e) {
      setMsg(e.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal isOpen={!!fb} onClose={onClose} title="Duyệt nhận xét">
      <div style={{ marginBottom: '1rem', padding: '10px 14px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '0.875rem' }}>
        <p><strong>Học viên:</strong> {fb.student?.name ?? fb.student?.username} <span style={{ color: '#94a3b8' }}>({fb.student?.username})</span></p>
        <p style={{ marginTop: '4px' }}><strong>Giáo viên:</strong> {fb.teacher?.name ?? fb.teacher?.username}</p>
        <p style={{ marginTop: '4px', color: '#64748b' }}>{fmt(fb.created_at)}</p>
      </div>

      {(fb.original_feedback !== fb.feedback || fb.original_solution !== fb.solution) && (
        <div style={{ marginBottom: '1rem', padding: '8px 12px', background: '#fef3c7', borderRadius: '6px', border: '1px solid #fde68a', fontSize: '0.8rem', color: '#92400e' }}>
          Nội dung đã được sửa so với bản gốc của giáo viên.
        </div>
      )}

      <div className="input-group">
        <label>Nhận xét <span style={{ color: '#94a3b8', fontWeight: 400 }}>(có thể chỉnh sửa trước khi duyệt)</span></label>
        <textarea rows={4} value={editFeedback} onChange={(e) => setEditFeedback(e.target.value)}
          style={{ width: '100%', padding: '0.5rem 0.75rem', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '0.875rem', resize: 'vertical' }} />
      </div>
      <div className="input-group">
        <label>Giải pháp</label>
        <textarea rows={3} value={editSolution} onChange={(e) => setEditSolution(e.target.value)}
          style={{ width: '100%', padding: '0.5rem 0.75rem', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '0.875rem', resize: 'vertical' }} />
      </div>

      {msg && <p style={{ fontSize: '0.85rem', color: msg.startsWith('✓') ? '#166534' : '#dc2626', marginBottom: '0.75rem' }}>{msg}</p>}

      <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
        <button onClick={onClose} style={{ padding: '0.5rem 1rem', border: '1px solid #e2e8f0', borderRadius: '6px', background: '#fff', cursor: 'pointer' }}>Huỷ</button>
        <button className="btn btn-secondary" onClick={handleApprove} disabled={saving}>
          {saving ? 'Đang duyệt...' : isEdited ? 'Lưu & Duyệt' : 'Duyệt'}
        </button>
      </div>
    </Modal>
  );
}

export default function ScoreFeedbackPage() {
  const [statusTab, setStatusTab]     = useState('pending');
  const { data, isLoading, mutate }   = useFetch(`/api/admin/score-feedback?status=${statusTab}`);
  const [selected, setSelected]       = useState(null);

  const feedbacks = data?.data ?? [];

  return (
    <DashboardLayout>
      <h1 className="text-2xl font-bold mb-6" style={{ color: 'var(--blue-primary)' }}>
        Duyệt nhận xét giáo viên
      </h1>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.25rem' }}>
        {[['pending', 'Chờ duyệt'], ['approved', 'Đã duyệt']].map(([val, label]) => (
          <button
            key={val}
            onClick={() => setStatusTab(val)}
            style={{
              padding: '0.4rem 1rem', borderRadius: '999px', fontSize: '0.875rem', fontWeight: 600, cursor: 'pointer',
              border: '1.5px solid',
              borderColor: statusTab === val ? 'var(--blue-primary)' : '#e2e8f0',
              background:  statusTab === val ? 'var(--blue-primary)' : '#fff',
              color:       statusTab === val ? '#fff' : '#475569',
            }}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="card">
        <div className="card-body p-0">
          {isLoading && <p className="p-4 text-sm" style={{ color: '#94a3b8' }}>Đang tải...</p>}
          {!isLoading && feedbacks.length === 0 && (
            <p className="p-4 text-sm" style={{ color: '#94a3b8' }}>
              {statusTab === 'pending' ? 'Không có nhận xét nào chờ duyệt.' : 'Chưa có nhận xét nào được duyệt.'}
            </p>
          )}
          {!isLoading && feedbacks.length > 0 && (
            <table className="table">
              <thead>
                <tr>
                  <th>Học viên</th>
                  <th>Giáo viên</th>
                  <th>Nhận xét</th>
                  <th>Trạng thái</th>
                  <th>Thời gian</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {feedbacks.map((fb) => (
                  <tr key={fb.id}>
                    <td>
                      <p style={{ fontWeight: 600, color: '#1e293b' }}>{fb.student?.name ?? fb.student?.username}</p>
                      <p style={{ fontSize: '0.75rem', color: '#94a3b8' }}>{fb.student?.username}</p>
                    </td>
                    <td style={{ color: '#475569', fontSize: '0.875rem' }}>
                      {fb.teacher?.name ?? fb.teacher?.username}
                    </td>
                    <td style={{ maxWidth: '260px' }}>
                      <p style={{ fontSize: '0.85rem', color: '#475569', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {fb.feedback ?? '—'}
                      </p>
                    </td>
                    <td><StatusBadge status={fb.status} /></td>
                    <td style={{ fontSize: '0.8rem', color: '#64748b', whiteSpace: 'nowrap' }}>
                      {fmt(fb.status === 'approved' ? fb.reviewed_at : fb.created_at)}
                    </td>
                    <td>
                      <button
                        onClick={() => setSelected(fb)}
                        style={{ padding: '3px 10px', border: '1px solid #cbd5e1', borderRadius: '5px', fontSize: '0.75rem', cursor: 'pointer', color: 'var(--blue-primary)', background: '#fff' }}
                      >
                        {fb.status === 'pending' ? 'Xem & Duyệt' : 'Xem'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <ReviewModal
        fb={selected}
        onClose={() => setSelected(null)}
        onDone={() => mutate()}
      />
    </DashboardLayout>
  );
}
