'use client';

import { useState, useEffect, useCallback } from 'react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import Modal from '@/components/ui/Modal';
import { useFetch } from '@/hooks/useFetch';
import { useAppStore } from '@/store/useAppStore';

// ─── Constants ───────────────────────────────────────────────────────────────
const HOUR_PX    = 64;
const START_HOUR = 7;
const END_HOUR   = 22;
const HOURS      = Array.from({ length: END_HOUR - START_HOUR }, (_, i) => START_HOUR + i);
const DAYS_VN    = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'CN'];
const WEEKDAYS   = [
  { label: 'T2', dow: 1 }, { label: 'T3', dow: 2 }, { label: 'T4', dow: 3 },
  { label: 'T5', dow: 4 }, { label: 'T6', dow: 5 }, { label: 'T7', dow: 6 },
  { label: 'CN', dow: 0 },
];

const PALETTE = [
  { bg: '#dbeafe', border: '#93c5fd', text: '#1e40af' },
  { bg: '#dcfce7', border: '#86efac', text: '#166534' },
  { bg: '#fef3c7', border: '#fcd34d', text: '#92400e' },
  { bg: '#fce7f3', border: '#f9a8d4', text: '#9d174d' },
  { bg: '#ede9fe', border: '#c4b5fd', text: '#5b21b6' },
  { bg: '#ffedd5', border: '#fdba74', text: '#9a3412' },
  { bg: '#cffafe', border: '#67e8f9', text: '#164e63' },
  { bg: '#d1fae5', border: '#6ee7b7', text: '#065f46' },
];
const teacherColor = (tid) => PALETTE[(tid ?? 0) % PALETTE.length];

// ─── Helpers ─────────────────────────────────────────────────────────────────
function getWeekDates(baseDate) {
  const d = new Date(baseDate);
  const day = d.getDay();
  const monday = new Date(d);
  monday.setDate(d.getDate() - (day === 0 ? 6 : day - 1));
  return Array.from({ length: 7 }, (_, i) => {
    const date = new Date(monday);
    date.setDate(monday.getDate() + i);
    return date;
  });
}
function toISODate(d) { return d.toISOString().split('T')[0]; }
function timeToMinutes(t) { if (!t) return 0; const [h, m] = t.split(':').map(Number); return h * 60 + m; }
function minutesToTime(m) {
  const h = Math.floor(m / 60).toString().padStart(2, '0');
  return `${h}:${(m % 60).toString().padStart(2, '0')}`;
}
function roundTo30(m) { return Math.round(m / 30) * 30; }

// ─── Lane assignment for overlapping sessions ─────────────────────────────────
function assignLanes(sessions) {
  const sorted = [...sessions].sort((a, b) => timeToMinutes(a.start_time) - timeToMinutes(b.start_time));
  const laneEnd = []; // laneEnd[i] = end time (minutes) of latest session in lane i
  const withLane = sorted.map((s) => {
    const start = timeToMinutes(s.start_time);
    const end   = timeToMinutes(s.end_time);
    let lane = laneEnd.findIndex((e) => e < start);
    if (lane === -1) lane = laneEnd.length;
    laneEnd[lane] = end;
    return { ...s, _lane: lane };
  });
  // Per-session _totalLanes = lanes needed only within its own overlap window,
  // so sessions in different time slots don't shrink each other's width.
  return withLane.map((s) => {
    const start = timeToMinutes(s.start_time);
    const end   = timeToMinutes(s.end_time);
    const concurrentLanes = withLane
      .filter((o) => timeToMinutes(o.start_time) < end && timeToMinutes(o.end_time) > start)
      .reduce((max, o) => Math.max(max, o._lane + 1), 1);
    return { ...s, _totalLanes: concurrentLanes };
  });
}

// ─── Session Block ────────────────────────────────────────────────────────────
function SessionBlock({ session, canEdit, onClick }) {
  const startMin = timeToMinutes(session.start_time);
  const endMin   = timeToMinutes(session.end_time);
  const top    = (startMin - START_HOUR * 60) / 60 * HOUR_PX;
  const height = Math.max((endMin - startMin) / 60 * HOUR_PX, 24);
  const color  = teacherColor(session.teacher_id);
  const isCancelled = session.exceptionType === 'cancelled';

  const lane       = session._lane       ?? 0;
  const totalLanes = session._totalLanes ?? 1;
  const laneW  = 100 / totalLanes;
  const left   = `calc(${lane * laneW}% + 3px)`;
  const right  = `calc(${(totalLanes - lane - 1) * laneW}% + 3px)`;

  return (
    <div
      onClick={(e) => { e.stopPropagation(); if (canEdit) onClick(session); }}
      style={{
        position: 'absolute',
        top:    `${top}px`,
        height: `${height}px`,
        left, right,
        background: isCancelled ? '#f1f5f9' : color.bg,
        border: `1.5px solid ${isCancelled ? '#cbd5e1' : color.border}`,
        borderRadius: '6px',
        padding: '3px 6px',
        overflow: 'hidden',
        cursor: canEdit ? 'pointer' : 'default',
        zIndex: 1,
        boxSizing: 'border-box',
        opacity: isCancelled ? 0.55 : 1,
      }}
    >
      <p style={{
        fontWeight: 700, fontSize: '0.75rem',
        color: isCancelled ? '#94a3b8' : color.text,
        lineHeight: 1.2,
        textDecoration: isCancelled ? 'line-through' : 'none',
      }}>
        {session.class_name}
      </p>
      {height > 36 && !isCancelled && (
        <p style={{ fontSize: '0.7rem', color: color.text, opacity: 0.85, lineHeight: 1.2 }}>
          {session.teacher_name}
        </p>
      )}
      {/* Exception badge */}
      {session.exceptionType === 'override' && (
        <span style={{ position: 'absolute', top: 3, right: 4, fontSize: '0.6rem', background: '#fef3c7', color: '#92400e', borderRadius: '3px', padding: '1px 4px', fontWeight: 700 }}>Đổi</span>
      )}
      {session.exceptionType === 'extra' && (
        <span style={{ position: 'absolute', top: 3, right: 4, fontSize: '0.6rem', background: '#d1fae5', color: '#065f46', borderRadius: '3px', padding: '1px 4px', fontWeight: 700 }}>+</span>
      )}
      {isCancelled && height > 24 && (
        <p style={{ fontSize: '0.65rem', color: '#94a3b8', lineHeight: 1.2 }}>Nghỉ</p>
      )}
    </div>
  );
}

// ─── Session Action Modal ─────────────────────────────────────────────────────
// Handles: template session (no exception), override, extra, cancelled
function SessionModal({ isOpen, onClose, session, prefill, classes, onSave, onDelete, onCancel, onRestore }) {
  const isEdit     = !!session?.exceptionId;
  const isCancelled = session?.exceptionType === 'cancelled';
  const isTemplate  = session?.isTemplate && !session?.exceptionType;
  const isExtra     = session?.exceptionType === 'extra' || (!session?.isTemplate && !session?.exceptionType);

  const [view, setView] = useState('default'); // 'default' | 'override_form'
  const [form, setForm] = useState({ classId: '', date: '', startTime: '', endTime: '', room: '', note: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError]   = useState('');

  useEffect(() => {
    if (!isOpen) { setView('default'); setError(''); return; }
    if (session) {
      setForm({
        classId:   String(session.class_id),
        date:      session.date,
        startTime: session.start_time?.slice(0, 5) ?? '',
        endTime:   session.end_time?.slice(0, 5) ?? '',
        room:      session.room ?? '',
        note:      session.note ?? '',
      });
    } else {
      setForm({ classId: '', date: prefill?.date ?? '', startTime: prefill?.startTime ?? '', endTime: prefill?.endTime ?? '', room: '', note: '' });
    }
  }, [isOpen, session, prefill]);

  async function handleSave(type) {
    if (!form.classId || !form.date || !form.startTime || !form.endTime) {
      setError('Vui lòng điền đầy đủ thông tin.'); return;
    }
    if (form.startTime >= form.endTime) { setError('Giờ kết thúc phải sau giờ bắt đầu.'); return; }
    setSaving(true); setError('');
    try {
      await onSave({ classId: Number(form.classId), date: form.date, type, startTime: form.startTime, endTime: form.endTime, room: form.room, note: form.note });
      onClose();
    } catch (e) { setError(e.message || 'Lưu thất bại'); }
    finally { setSaving(false); }
  }

  async function handleDelete() {
    if (!confirm('Xoá ngoại lệ này?')) return;
    setSaving(true);
    try { await onDelete(session.exceptionId); onClose(); }
    catch (e) { setError(e.message || 'Xoá thất bại'); }
    finally { setSaving(false); }
  }

  async function handleCancel() {
    setSaving(true); setError('');
    try { await onCancel({ classId: session.class_id, date: session.date }); onClose(); }
    catch (e) { setError(e.message || 'Thất bại'); }
    finally { setSaving(false); }
  }

  async function handleRestore() {
    setSaving(true);
    try { await onRestore(session.exceptionId); onClose(); }
    catch (e) { setError(e.message || 'Thất bại'); }
    finally { setSaving(false); }
  }

  const btnStyle = (color = '#1e40af', bg = '#dbeafe') => ({
    padding: '0.5rem 1rem', borderRadius: '6px', border: 'none',
    background: bg, color, cursor: 'pointer', fontWeight: 600, fontSize: '0.875rem',
  });

  // ── Cancelled session ──
  if (isCancelled) {
    return (
      <Modal isOpen={isOpen} onClose={onClose} title={`Buổi nghỉ — ${session?.class_name}`}>
        <p style={{ fontSize: '0.875rem', color: '#64748b', marginBottom: '1rem' }}>
          Buổi học ngày <strong>{session?.date}</strong> đã được đánh dấu nghỉ.
        </p>
        {error && <p style={{ color: '#dc2626', fontSize: '0.875rem', marginBottom: '0.75rem' }}>{error}</p>}
        <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
          <button onClick={onClose} style={btnStyle('#64748b', '#f1f5f9')}>Đóng</button>
          <button onClick={handleRestore} disabled={saving} style={btnStyle('#166534', '#d1fae5')}>
            {saving ? '...' : 'Khôi phục buổi học'}
          </button>
          <button onClick={handleDelete} disabled={saving} style={btnStyle('#b91c1c', '#fee2e2')}>
            {saving ? '...' : 'Xoá ngoại lệ'}
          </button>
        </div>
      </Modal>
    );
  }

  // ── Template session (no exception yet) — show action choices ──
  if (isTemplate && view === 'default') {
    return (
      <Modal isOpen={isOpen} onClose={onClose} title={`${session?.class_name} — ${session?.date}`}>
        <p style={{ fontSize: '0.875rem', color: '#64748b', marginBottom: '1rem' }}>
          {session?.start_time?.slice(0,5)}–{session?.end_time?.slice(0,5)}{session?.room ? ` · ${session.room}` : ''}
        </p>
        <div style={{ display: 'grid', gap: '0.5rem' }}>
          <button onClick={handleCancel} disabled={saving} style={{ ...btnStyle('#b91c1c', '#fee2e2'), textAlign: 'left' }}>
            🚫 Nghỉ buổi này
          </button>
          <button onClick={() => setView('override_form')} style={{ ...btnStyle('#92400e', '#fef3c7'), textAlign: 'left' }}>
            ✏️ Đổi giờ / phòng buổi này
          </button>
        </div>
        {error && <p style={{ color: '#dc2626', fontSize: '0.875rem', marginTop: '0.75rem' }}>{error}</p>}
      </Modal>
    );
  }

  // ── Override form or Extra/new session form ──
  const title = view === 'override_form' ? `Đổi giờ/phòng — ${session?.class_name}`
    : isExtra ? (isEdit ? 'Sửa buổi học thêm' : 'Thêm buổi học')
    : 'Sửa buổi học';

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title}>
      {!isEdit && !session && (
        <div className="input-group">
          <label>Lớp học *</label>
          <select value={form.classId} onChange={(e) => setForm((p) => ({ ...p, classId: e.target.value }))}>
            <option value="">— Chọn lớp —</option>
            {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
      )}
      <div className="input-group">
        <label>Ngày *</label>
        <input type="date" value={form.date} onChange={(e) => setForm((p) => ({ ...p, date: e.target.value }))}
          readOnly={view === 'override_form'} />
      </div>
      <div style={{ display: 'flex', gap: '0.75rem' }}>
        <div className="input-group" style={{ flex: 1 }}>
          <label>Giờ bắt đầu *</label>
          <input type="time" value={form.startTime} onChange={(e) => setForm((p) => ({ ...p, startTime: e.target.value }))} />
        </div>
        <div className="input-group" style={{ flex: 1 }}>
          <label>Giờ kết thúc *</label>
          <input type="time" value={form.endTime} onChange={(e) => setForm((p) => ({ ...p, endTime: e.target.value }))} />
        </div>
      </div>
      <div className="input-group">
        <label>Phòng học</label>
        <input type="text" placeholder="VD: P.101" value={form.room} onChange={(e) => setForm((p) => ({ ...p, room: e.target.value }))} />
      </div>
      <div className="input-group">
        <label>Ghi chú</label>
        <input type="text" value={form.note} onChange={(e) => setForm((p) => ({ ...p, note: e.target.value }))} />
      </div>
      {error && <p style={{ color: '#dc2626', fontSize: '0.875rem', marginBottom: '0.75rem' }}>{error}</p>}
      <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
        {isEdit && (
          <button onClick={handleDelete} disabled={saving} style={btnStyle('#b91c1c', '#fee2e2')}>Xoá</button>
        )}
        <button onClick={onClose} style={{ padding: '0.5rem 1rem', borderRadius: '6px', border: '1px solid #e2e8f0', background: '#fff', cursor: 'pointer' }}>Huỷ</button>
        <button className="btn btn-secondary" onClick={() => handleSave(view === 'override_form' ? 'override' : (session?.exceptionType ?? 'extra'))} disabled={saving}>
          {saving ? 'Đang lưu...' : 'Lưu'}
        </button>
      </div>
    </Modal>
  );
}

// ─── Set Schedule Modal ───────────────────────────────────────────────────────
function SetScheduleModal({ isOpen, onClose, classes, onDone }) {
  const [form, setForm] = useState({ classId: '', days: [], startTime: '08:00', endTime: '10:00', room: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError]   = useState('');

  useEffect(() => { if (!isOpen) setError(''); }, [isOpen]);

  // Pre-fill when class selected
  useEffect(() => {
    if (!form.classId) return;
    const cls = classes.find((c) => String(c.id) === form.classId);
    if (!cls) return;
    let days = [];
    try { days = cls.schedule_days ? JSON.parse(cls.schedule_days) : []; } catch {}
    setForm((p) => ({
      ...p,
      days,
      startTime: cls.schedule_start?.slice(0, 5) ?? '08:00',
      endTime:   cls.schedule_end?.slice(0, 5)   ?? '10:00',
      room:      cls.schedule_room ?? '',
    }));
  }, [form.classId]);

  function toggleDay(dow) {
    setForm((p) => ({ ...p, days: p.days.includes(dow) ? p.days.filter((d) => d !== dow) : [...p.days, dow] }));
  }

  async function handleSave() {
    if (!form.classId) { setError('Vui lòng chọn lớp.'); return; }
    if (form.days.length > 0 && (!form.startTime || !form.endTime)) { setError('Vui lòng nhập giờ.'); return; }
    if (form.startTime >= form.endTime) { setError('Giờ kết thúc phải sau giờ bắt đầu.'); return; }
    setSaving(true); setError('');
    try {
      const res = await fetch('/api/classes/set-schedule', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ classId: Number(form.classId), scheduleDays: form.days, scheduleStart: form.startTime, scheduleEnd: form.endTime, scheduleRoom: form.room }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      onDone();
      onClose();
    } catch (e) { setError(e.message || 'Lưu thất bại'); }
    finally { setSaving(false); }
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Cài lịch cố định cho lớp">
      <div className="input-group">
        <label>Lớp học *</label>
        <select value={form.classId} onChange={(e) => setForm((p) => ({ ...p, classId: e.target.value }))}>
          <option value="">— Chọn lớp —</option>
          {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>
      <div className="input-group">
        <label>Ngày học trong tuần</label>
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          {WEEKDAYS.map(({ label, dow }) => {
            const active = form.days.includes(dow);
            return (
              <button key={dow} type="button" onClick={() => toggleDay(dow)} style={{
                padding: '4px 12px', borderRadius: '6px', fontSize: '0.85rem', fontWeight: 600, cursor: 'pointer',
                border: `1.5px solid ${active ? 'var(--blue-primary)' : '#cbd5e1'}`,
                background: active ? 'var(--blue-primary)' : '#fff',
                color: active ? '#fff' : '#374151',
              }}>
                {label}
              </button>
            );
          })}
        </div>
        {form.days.length === 0 && <p style={{ fontSize: '0.78rem', color: '#94a3b8', marginTop: '4px' }}>Không chọn ngày = xoá lịch cố định</p>}
      </div>
      {form.days.length > 0 && (
        <>
          <div style={{ display: 'flex', gap: '0.75rem' }}>
            <div className="input-group" style={{ flex: 1 }}>
              <label>Giờ bắt đầu *</label>
              <input type="time" value={form.startTime} onChange={(e) => setForm((p) => ({ ...p, startTime: e.target.value }))} />
            </div>
            <div className="input-group" style={{ flex: 1 }}>
              <label>Giờ kết thúc *</label>
              <input type="time" value={form.endTime} onChange={(e) => setForm((p) => ({ ...p, endTime: e.target.value }))} />
            </div>
          </div>
          <div className="input-group">
            <label>Phòng học</label>
            <input type="text" placeholder="VD: P.101" value={form.room} onChange={(e) => setForm((p) => ({ ...p, room: e.target.value }))} />
          </div>
        </>
      )}
      {error && <p style={{ color: '#dc2626', fontSize: '0.875rem', marginBottom: '0.75rem' }}>{error}</p>}
      <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
        <button onClick={onClose} style={{ padding: '0.5rem 1rem', borderRadius: '6px', border: '1px solid #e2e8f0', background: '#fff', cursor: 'pointer' }}>Huỷ</button>
        <button className="btn btn-secondary" onClick={handleSave} disabled={saving}>
          {saving ? 'Đang lưu...' : 'Lưu lịch cố định'}
        </button>
      </div>
    </Modal>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function SchedulePage() {
  const user    = useAppStore((s) => s.user);
  const canEdit = user?.role === 'admin' || (user?.permissions ?? []).includes('manage_classes');

  const [weekBase, setWeekBase] = useState(() => new Date());
  const weekDates = getWeekDates(weekBase);
  const startDate = toISODate(weekDates[0]);
  const endDate   = toISODate(weekDates[6]);

  const [filterTeacher, setFilterTeacher] = useState('');
  const [filterClass,   setFilterClass]   = useState('');
  const [modalOpen,    setModalOpen]    = useState(false);
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [editSession,  setEditSession]  = useState(null);
  const [prefill,      setPrefill]      = useState(null);
  const [sessions,     setSessions]     = useState([]);
  const [loading,      setLoading]      = useState(false);

  const { data: classesData,  mutate: refreshClasses } = useFetch('/api/classes/list');
  const { data: teachersData }  = useFetch('/api/users/teachers');
  const classes  = classesData?.data  ?? [];
  const teachers = teachersData?.data ?? [];

  const fetchSessions = useCallback(async () => {
    setLoading(true);
    try {
      let url = `/api/schedule?startDate=${startDate}&endDate=${endDate}`;
      if (filterTeacher) url += `&teacherId=${filterTeacher}`;
      if (filterClass)   url += `&classId=${filterClass}`;
      const res  = await fetch(url);
      const json = await res.json();
      setSessions(json.data ?? []);
    } finally { setLoading(false); }
  }, [startDate, endDate, filterTeacher, filterClass]);

  useEffect(() => { fetchSessions(); }, [fetchSessions]);

  function prevWeek() { const d = new Date(weekBase); d.setDate(d.getDate() - 7); setWeekBase(d); }
  function nextWeek() { const d = new Date(weekBase); d.setDate(d.getDate() + 7); setWeekBase(d); }
  function thisWeek() { setWeekBase(new Date()); }

  function handleColumnClick(e, dateStr) {
    if (!canEdit) return;
    const rect    = e.currentTarget.getBoundingClientRect();
    const offsetY = e.clientY - rect.top;
    const rawMin  = offsetY / HOUR_PX * 60 + START_HOUR * 60;
    const startMin = Math.min(Math.max(roundTo30(rawMin), START_HOUR * 60), (END_HOUR - 1) * 60);
    const endMin   = Math.min(startMin + 90, END_HOUR * 60);
    setPrefill({ date: dateStr, startTime: minutesToTime(startMin), endTime: minutesToTime(endMin) });
    setEditSession(null);
    setModalOpen(true);
  }

  function handleSessionClick(session) {
    setEditSession(session);
    setPrefill(null);
    setModalOpen(true);
  }

  // Save (create exception or update)
  async function handleSave({ classId, date, type, startTime, endTime, room, note }) {
    if (editSession?.exceptionId) {
      // Update existing exception
      const res = await fetch(`/api/schedule/${editSession.exceptionId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type, date, startTime, endTime, room, note }),
      });
      if (!res.ok) { const j = await res.json(); throw new Error(j.error); }
    } else {
      // Create new exception
      const res = await fetch('/api/schedule', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ classId, date, type, startTime, endTime, room, note }),
      });
      if (!res.ok) { const j = await res.json(); throw new Error(j.error); }
    }
    await fetchSessions();
  }

  // Cancel template session → create 'cancelled' exception
  async function handleCancel({ classId, date }) {
    const res = await fetch('/api/schedule', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ classId, date, type: 'cancelled' }),
    });
    if (!res.ok) { const j = await res.json(); throw new Error(j.error); }
    await fetchSessions();
  }

  // Restore template session → delete exception
  async function handleRestore(exceptionId) {
    const res = await fetch(`/api/schedule/${exceptionId}`, { method: 'DELETE' });
    if (!res.ok) { const j = await res.json(); throw new Error(j.error); }
    await fetchSessions();
  }

  // Delete exception
  async function handleDelete(exceptionId) {
    const res = await fetch(`/api/schedule/${exceptionId}`, { method: 'DELETE' });
    if (!res.ok) { const j = await res.json(); throw new Error(j.error); }
    await fetchSessions();
  }

  // Group sessions by date
  const byDate = {};
  sessions.forEach((s) => {
    if (!byDate[s.date]) byDate[s.date] = [];
    byDate[s.date].push(s);
  });

  const gridHeight = (END_HOUR - START_HOUR) * HOUR_PX;

  return (
    <DashboardLayout>
      <div style={{ marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
        <h1 className="text-2xl font-bold" style={{ color: 'var(--blue-primary)', flex: '1 1 auto' }}>
          Thời khóa biểu
        </h1>

        <select value={filterTeacher} onChange={(e) => setFilterTeacher(e.target.value)}
          style={{ padding: '0.4rem 0.75rem', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '0.875rem' }}>
          <option value="">Tất cả giáo viên</option>
          {teachers.map((t) => <option key={t.id} value={t.id}>{t.name ?? t.username}</option>)}
        </select>

        <select value={filterClass} onChange={(e) => setFilterClass(e.target.value)}
          style={{ padding: '0.4rem 0.75rem', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '0.875rem' }}>
          <option value="">Tất cả lớp</option>
          {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
          <button onClick={prevWeek} className="btn btn-primary" style={{ padding: '0.35rem 0.75rem', fontSize: '0.875rem' }}>‹</button>
          <button onClick={thisWeek} style={{ padding: '0.35rem 0.75rem', fontSize: '0.875rem', border: '1px solid #cbd5e1', borderRadius: '6px', background: '#fff', cursor: 'pointer' }}>
            Tuần này
          </button>
          <button onClick={nextWeek} className="btn btn-primary" style={{ padding: '0.35rem 0.75rem', fontSize: '0.875rem' }}>›</button>
        </div>

        {canEdit && (
          <button onClick={() => setScheduleOpen(true)} className="btn btn-secondary" style={{ fontSize: '0.875rem', whiteSpace: 'nowrap' }}>
            ⚙ Cài lịch cố định
          </button>
        )}
      </div>

      {/* Legend */}
      <div style={{ display: 'flex', gap: '12px', marginBottom: '0.75rem', flexWrap: 'wrap' }}>
        {[
          { color: '#1e40af', bg: '#dbeafe', label: 'Lịch cố định' },
          { color: '#92400e', bg: '#fef3c7', label: 'Đổi giờ/phòng' },
          { color: '#065f46', bg: '#d1fae5', label: 'Buổi thêm' },
          { color: '#94a3b8', bg: '#f1f5f9', label: 'Nghỉ' },
        ].map(({ color, bg, label }) => (
          <span key={label} style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '0.78rem', color: '#64748b' }}>
            <span style={{ width: 12, height: 12, borderRadius: 3, background: bg, border: `1.5px solid ${color}`, display: 'inline-block' }} />
            {label}
          </span>
        ))}
      </div>

      {/* Timetable grid */}
      <div className="card" style={{ overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          <div style={{ minWidth: '720px' }}>
            {/* Header */}
            <div style={{ display: 'grid', gridTemplateColumns: '52px repeat(7, 1fr)', borderBottom: '1px solid #e2e8f0' }}>
              <div style={{ background: 'var(--blue-light)' }} />
              {weekDates.map((d, i) => {
                const isToday = toISODate(d) === toISODate(new Date());
                return (
                  <div key={i} style={{ background: 'var(--blue-light)', textAlign: 'center', padding: '0.5rem 0.25rem', borderLeft: '1px solid #e2e8f0' }}>
                    <p style={{ fontSize: '0.75rem', fontWeight: 600, color: isToday ? 'var(--blue-primary)' : '#64748b' }}>{DAYS_VN[i]}</p>
                    <p style={{
                      fontSize: '0.875rem', fontWeight: 700,
                      color: isToday ? '#fff' : 'var(--blue-primary)',
                      background: isToday ? 'var(--blue-primary)' : 'transparent',
                      borderRadius: isToday ? '50%' : '0',
                      width: isToday ? '28px' : 'auto', height: isToday ? '28px' : 'auto',
                      display: 'inline-flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto',
                    }}>
                      {d.getDate()}
                    </p>
                  </div>
                );
              })}
            </div>

            {/* Body */}
            <div style={{ display: 'grid', gridTemplateColumns: '52px repeat(7, 1fr)', height: `${gridHeight}px`, position: 'relative' }}>
              {/* Time labels */}
              <div style={{ position: 'relative', borderRight: '1px solid #e2e8f0' }}>
                {HOURS.map((h) => (
                  <div key={h} style={{ position: 'absolute', top: `${(h - START_HOUR) * HOUR_PX}px`, right: '6px', fontSize: '0.68rem', color: '#94a3b8', transform: 'translateY(-50%)', whiteSpace: 'nowrap' }}>
                    {h}:00
                  </div>
                ))}
              </div>

              {/* Day columns */}
              {weekDates.map((d, i) => {
                const dateStr    = toISODate(d);
                const daySessions = assignLanes(byDate[dateStr] ?? []);
                return (
                  <div key={i} onClick={(e) => handleColumnClick(e, dateStr)}
                    style={{ position: 'relative', borderLeft: '1px solid #e2e8f0', cursor: canEdit ? 'crosshair' : 'default' }}>
                    {HOURS.map((h) => (
                      <div key={h} style={{ position: 'absolute', top: `${(h - START_HOUR) * HOUR_PX}px`, left: 0, right: 0, borderTop: '1px solid #f1f5f9' }} />
                    ))}
                    {daySessions.map((s, si) => (
                      <SessionBlock key={s.exceptionId ?? `${s.class_id}-${s.date}-${si}`} session={s} canEdit={canEdit} onClick={handleSessionClick} />
                    ))}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
        {loading && (
          <div style={{ textAlign: 'center', padding: '0.75rem', borderTop: '1px solid #e2e8f0', color: '#94a3b8', fontSize: '0.875rem' }}>Đang tải...</div>
        )}
      </div>

      {canEdit && (
        <p style={{ fontSize: '0.8rem', color: '#94a3b8', marginTop: '0.5rem' }}>
          Click vào ô trống để thêm buổi học đặc biệt · Click vào buổi học để chỉnh sửa
        </p>
      )}

      <SessionModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        session={editSession}
        prefill={prefill}
        classes={classes}
        onSave={handleSave}
        onDelete={handleDelete}
        onCancel={handleCancel}
        onRestore={handleRestore}
      />

      <SetScheduleModal
        isOpen={scheduleOpen}
        onClose={() => setScheduleOpen(false)}
        classes={classes}
        onDone={() => { refreshClasses(); fetchSessions(); }}
      />
    </DashboardLayout>
  );
}
