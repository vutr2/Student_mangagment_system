'use client';

import { useState, useEffect } from 'react';

export default function TransferForm({ onSubmit, students = [], classes = [] }) {
  const [form, setForm] = useState({ studentId: '', enrollmentId: '', newClassId: '', reason: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState('');

  // Active classes of the selected student
  const selectedStudent = students.find((s) => String(s.id) === form.studentId);
  const activeClasses   = selectedStudent?.classes ?? [];

  // Reset enrollmentId when student changes
  useEffect(() => {
    setForm((f) => ({ ...f, enrollmentId: activeClasses.length === 1 ? String(activeClasses[0].enrollment_id) : '' }));
  }, [form.studentId]);

  function handleChange(e) {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.studentId || !form.newClassId) {
      setError('Vui lòng chọn học sinh và lớp mới');
      return;
    }
    if (activeClasses.length > 1 && !form.enrollmentId) {
      setError('Học sinh đang học 2 lớp — hãy chọn lớp cần transfer');
      return;
    }
    setError('');
    setLoading(true);
    try {
      await onSubmit({
        studentId:    form.studentId,
        enrollmentId: form.enrollmentId || null,
        newClassId:   form.newClassId,
        reason:       form.reason,
      });
      setForm({ studentId: '', enrollmentId: '', newClassId: '', reason: '' });
    } catch (err) {
      setError(err.message || 'Transfer thất bại');
    } finally {
      setLoading(false);
    }
  }

  const TYPE_LABEL = { main: 'Lớp chính', supplementary: 'Lớp bổ trợ' };

  return (
    <form onSubmit={handleSubmit}>
      <div className="input-group">
        <label htmlFor="studentId">Học sinh</label>
        <select id="studentId" name="studentId" value={form.studentId} onChange={handleChange} required>
          <option value="">Chọn học sinh...</option>
          {students.map((s) => (
            <option key={s.id} value={s.id}>{s.name ?? s.username}</option>
          ))}
        </select>
      </div>

      {/* Show when student has 2+ active enrollments */}
      {activeClasses.length > 1 && (
        <div className="input-group">
          <label htmlFor="enrollmentId">Lớp cần transfer</label>
          <select id="enrollmentId" name="enrollmentId" value={form.enrollmentId} onChange={handleChange} required>
            <option value="">Chọn lớp...</option>
            {activeClasses.map((c) => (
              <option key={c.enrollment_id} value={c.enrollment_id}>
                {c.class_name} ({TYPE_LABEL[c.enrollment_type] ?? c.enrollment_type})
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="input-group">
        <label htmlFor="newClassId">Lớp mới</label>
        <select id="newClassId" name="newClassId" value={form.newClassId} onChange={handleChange} required>
          <option value="">Chọn lớp...</option>
          {classes.map((c) => (
            <option key={c.id} value={c.id}>{c.name} (Level {c.level})</option>
          ))}
        </select>
      </div>

      <div className="input-group">
        <label htmlFor="reason">Lý do chuyển lớp</label>
        <input
          id="reason" name="reason" type="text"
          value={form.reason} onChange={handleChange}
          placeholder="VD: Lịch trùng, lên level..."
        />
      </div>

      {error && <p className="text-sm mb-3" style={{ color: '#dc2626' }}>{error}</p>}
      <button type="submit" className="btn btn-secondary w-full" disabled={loading}>
        {loading ? 'Đang chuyển...' : 'Transfer học sinh'}
      </button>
    </form>
  );
}
