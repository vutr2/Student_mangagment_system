'use client';

import { useState, useEffect, useCallback } from 'react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import Modal from '@/components/ui/Modal';
import { useAppStore } from '@/store/useAppStore';

// ─── Constants ───────────────────────────────────────────────────────────────
const HOUR_PX    = 64;
const START_HOUR = 7;
const END_HOUR   = 22;
const HOURS      = Array.from({ length: END_HOUR - START_HOUR }, (_, i) => START_HOUR + i);
const DAYS_VN    = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'CN'];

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
const classColor = (classId) => PALETTE[(classId ?? 0) % PALETTE.length];

// ─── Helpers ─────────────────────────────────────────────────────────────────
function getWeekDates(baseDate) {
  const d   = new Date(baseDate);
  const day = d.getDay();
  const monday = new Date(d);
  monday.setDate(d.getDate() - (day === 0 ? 6 : day - 1));
  return Array.from({ length: 7 }, (_, i) => {
    const date = new Date(monday);
    date.setDate(monday.getDate() + i);
    return date;
  });
}

function toISODate(d) {
  return d.toISOString().split('T')[0];
}

function timeToMinutes(t) {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
}

function formatDate(dateStr) {
  if (!dateStr) return '';
  const [, m, d] = dateStr.split('-');
  return `${d}/${m}`;
}

// ─── Timecard status badge ────────────────────────────────────────────────────
function TimecardBadge({ status }) {
  if (status === 'confirmed') {
    return (
      <span style={{
        display: 'inline-block', background: '#d1fae5', color: '#065f46',
        borderRadius: '4px', fontSize: '0.6rem', fontWeight: 700,
        padding: '1px 4px', lineHeight: 1.4,
      }}>✓ Đã duyệt</span>
    );
  }
  if (status === 'submitted') {
    return (
      <span style={{
        display: 'inline-block', background: '#fef3c7', color: '#92400e',
        borderRadius: '4px', fontSize: '0.6rem', fontWeight: 700,
        padding: '1px 4px', lineHeight: 1.4,
      }}>Chờ duyệt</span>
    );
  }
  return null;
}

// ─── Session Block ────────────────────────────────────────────────────────────
function SessionBlock({ session, timecardStatus, isPast, onClick }) {
  const startMin = timeToMinutes(session.start_time);
  const endMin   = timeToMinutes(session.end_time);
  const top    = (startMin - START_HOUR * 60) / 60 * HOUR_PX;
  const height = Math.max((endMin - startMin) / 60 * HOUR_PX, 24);
  const color  = classColor(session.class_id);

  const isCancelled = session.exceptionType === 'cancelled';
  const isMuted     = isCancelled || (isPast && !timecardStatus);
  const bgColor     = isCancelled ? '#f1f5f9' : (isMuted ? '#f1f5f9' : color.bg);
  const borderColor = isCancelled ? '#cbd5e1' : (isMuted ? '#cbd5e1' : color.border);
  const textColor   = isMuted ? '#94a3b8' : color.text;

  return (
    <div
      onClick={onClick}
      style={{
        position: 'absolute',
        top:    `${top}px`,
        height: `${height}px`,
        left:   '3px',
        right:  '3px',
        background:   bgColor,
        border:       `1.5px solid ${borderColor}`,
        borderRadius: '6px',
        padding:      '3px 6px',
        overflow:     'hidden',
        zIndex: 1,
        boxSizing: 'border-box',
        cursor: 'pointer',
        opacity: isCancelled ? 0.55 : 1,
        transition: 'opacity 0.15s',
      }}
    >
      <p style={{ fontWeight: 700, fontSize: '0.75rem', color: textColor, lineHeight: 1.2,
        textDecoration: isCancelled ? 'line-through' : 'none' }}>
        {session.class_name}
      </p>
      {height > 36 && !isCancelled && (
        <p style={{ fontSize: '0.7rem', color: textColor, opacity: 0.8, lineHeight: 1.2 }}>
          {session.start_time.slice(0, 5)} – {session.end_time.slice(0, 5)}
        </p>
      )}
      {isCancelled && height > 24 && (
        <p style={{ fontSize: '0.65rem', color: '#94a3b8', lineHeight: 1.2 }}>Nghỉ</p>
      )}
      {height > 52 && session.room && !isCancelled && (
        <p style={{ fontSize: '0.68rem', color: textColor, opacity: 0.7, lineHeight: 1.2 }}>
          {session.room}
        </p>
      )}
      {height > 60 && isPast && !isCancelled && (
        <div style={{ marginTop: '2px' }}>
          <TimecardBadge status={timecardStatus} />
          {!timecardStatus && (
            <span style={{
              display: 'inline-block', background: '#e2e8f0', color: '#64748b',
              borderRadius: '4px', fontSize: '0.6rem', fontWeight: 600,
              padding: '1px 4px', lineHeight: 1.4,
            }}>Chưa xác nhận</span>
          )}
        </div>
      )}
      {height > 80 && session.note && !isCancelled && (
        <p style={{ fontSize: '0.68rem', color: textColor, opacity: 0.65, lineHeight: 1.2, marginTop: '2px' }}>
          {session.note}
        </p>
      )}
    </div>
  );
}

// ─── Session Confirm Modal ────────────────────────────────────────────────────
function SessionConfirmModal({ session, timecardStatus, isPast, onClose, onSaved, onRefresh }) {
  const [note, setNote]     = useState('');
  const [saving, setSaving] = useState(false);
  const [err, setErr]       = useState('');

  useEffect(() => {
    if (session) setNote('');
    setErr('');
  }, [session]);

  const isCancelled = session?.exceptionType === 'cancelled';
  const already     = timecardStatus === 'submitted' || timecardStatus === 'confirmed';

  async function handleSubmit() {
    setSaving(true); setErr('');
    try {
      const res = await fetch('/api/teacher/timecards', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify(
          session.id
            ? { sessionId: session.id, note }
            : { classId: session.class_id, date: session.date, startTime: session.start_time, endTime: session.end_time, note }
        ),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      onSaved(session.isTemplate ? null : session.id);
      onClose();
    } catch (e) {
      setErr(e.message || 'Xác nhận thất bại');
    } finally {
      setSaving(false);
    }
  }

  async function handleCancel() {
    if (!confirm('Đánh dấu buổi học này là nghỉ?')) return;
    setSaving(true); setErr('');
    try {
      const res = await fetch('/api/schedule', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ classId: session.class_id, date: session.date, type: 'cancelled' }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      onRefresh();
      onClose();
    } catch (e) {
      setErr(e.message || 'Thất bại');
    } finally {
      setSaving(false);
    }
  }

  async function handleRestore() {
    if (!session.exceptionId) return;
    setSaving(true); setErr('');
    try {
      const res = await fetch(`/api/schedule/${session.exceptionId}`, { method: 'DELETE' });
      if (!res.ok) { const j = await res.json(); throw new Error(j.error); }
      onRefresh();
      onClose();
    } catch (e) {
      setErr(e.message || 'Thất bại');
    } finally {
      setSaving(false);
    }
  }

  const btnStyle = (color, bg) => ({
    padding: '0.5rem 1rem', borderRadius: '6px', border: 'none',
    background: bg, color, cursor: 'pointer', fontWeight: 600, fontSize: '0.875rem',
  });

  return (
    <Modal isOpen={!!session} onClose={onClose} title={isCancelled ? `Buổi nghỉ — ${session?.class_name}` : 'Chi tiết buổi học'}>
      {session && (
        <>
          {/* Session info */}
          <div style={{
            background: isCancelled ? '#f8fafc' : '#f0f9ff',
            border: `1px solid ${isCancelled ? '#cbd5e1' : '#bae6fd'}`,
            borderRadius: '8px', padding: '0.75rem 1rem', marginBottom: '1rem',
          }}>
            <p style={{ fontWeight: 700, color: isCancelled ? '#94a3b8' : 'var(--blue-primary)', marginBottom: '4px',
              textDecoration: isCancelled ? 'line-through' : 'none' }}>
              {session.class_name}
            </p>
            <p style={{ fontSize: '0.875rem', color: '#475569' }}>
              {formatDate(session.date)} &nbsp;·&nbsp;
              {session.start_time?.slice(0, 5)} – {session.end_time?.slice(0, 5)}
              {session.room ? ` · Phòng ${session.room}` : ''}
            </p>
            {isCancelled && (
              <p style={{ fontSize: '0.8rem', color: '#94a3b8', marginTop: '4px' }}>Buổi học đã được đánh dấu nghỉ.</p>
            )}
            {timecardStatus && !isCancelled && (
              <div style={{ marginTop: '6px' }}>
                <TimecardBadge status={timecardStatus} />
              </div>
            )}
          </div>

          {/* Cancelled: show restore button */}
          {isCancelled ? (
            <>
              {err && <p style={{ color: '#dc2626', fontSize: '0.875rem', marginBottom: '0.75rem' }}>{err}</p>}
              <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                <button onClick={onClose} style={btnStyle('#64748b', '#f1f5f9')}>Đóng</button>
                <button onClick={handleRestore} disabled={saving} style={btnStyle('#166534', '#d1fae5')}>
                  {saving ? '...' : 'Khôi phục buổi học'}
                </button>
              </div>
            </>
          ) : (
            <>
              {/* Timecard section (past sessions only) */}
              {isPast && (
                already ? (
                  <p style={{ fontSize: '0.875rem', color: '#64748b', marginBottom: '1rem' }}>
                    {timecardStatus === 'confirmed'
                      ? 'Buổi này đã được admin duyệt.'
                      : 'Buổi này đã được xác nhận, đang chờ admin duyệt.'}
                  </p>
                ) : (
                  <>
                    <div className="input-group">
                      <label>Ghi chú buổi dạy (tuỳ chọn)</label>
                      <textarea value={note} onChange={(e) => setNote(e.target.value)}
                        placeholder="Nội dung bài dạy, ghi chú thêm..." rows={3}
                        style={{ width: '100%', padding: '0.5rem 0.75rem', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '0.875rem', resize: 'vertical' }}
                      />
                    </div>
                  </>
                )
              )}
              {err && <p style={{ color: '#dc2626', fontSize: '0.875rem', marginBottom: '0.5rem' }}>{err}</p>}
              <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                <button onClick={onClose}
                  style={{ padding: '0.5rem 1rem', border: '1px solid #e2e8f0', borderRadius: '6px', background: '#fff', cursor: 'pointer' }}>
                  {already ? 'Đóng' : 'Huỷ'}
                </button>
                <button onClick={handleCancel} disabled={saving} style={btnStyle('#b91c1c', '#fee2e2')}>
                  {saving ? '...' : '🚫 Nghỉ buổi này'}
                </button>
                {isPast && !already && (
                  <button className="btn btn-secondary" onClick={handleSubmit} disabled={saving}>
                    {saving ? 'Đang lưu...' : 'Xác nhận đã dạy'}
                  </button>
                )}
              </div>
            </>
          )}
        </>
      )}
    </Modal>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function TeacherSchedulePage() {
  const user    = useAppStore((s) => s.user);
  const [weekBase, setWeekBase] = useState(() => new Date());
  const weekDates = getWeekDates(weekBase);
  const startDate = toISODate(weekDates[0]);
  const endDate   = toISODate(weekDates[6]);

  const [sessions, setSessions]     = useState([]);
  const [loading, setLoading]       = useState(false);
  const [timecards, setTimecards]   = useState({}); // { [session_id]: status }
  const [modalSession, setModalSession] = useState(null);

  const today = toISODate(new Date());

  const fetchSessions = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    try {
      const res  = await fetch(`/api/schedule?startDate=${startDate}&endDate=${endDate}&teacherId=${user.id}`);
      const json = await res.json();
      const data = json.data ?? [];
      setSessions(data);

      // Fetch timecards for sessions in this week
      const ids = data.map((s) => s.id).join(',');
      if (ids) {
        const tcRes  = await fetch(`/api/teacher/timecards?week=${startDate}`);
        const tcJson = await tcRes.json();
        const map = {};
        (tcJson.data ?? []).forEach((t) => { map[t.session_id] = t.status; });
        setTimecards(map);
      } else {
        setTimecards({});
      }
    } finally {
      setLoading(false);
    }
  }, [user?.id, startDate, endDate]);

  useEffect(() => { fetchSessions(); }, [fetchSessions]);

  function prevWeek() { const d = new Date(weekBase); d.setDate(d.getDate() - 7); setWeekBase(d); }
  function nextWeek() { const d = new Date(weekBase); d.setDate(d.getDate() + 7); setWeekBase(d); }
  function thisWeek() { setWeekBase(new Date()); }

  function handleSaved(sessionId) {
    if (sessionId === null) {
      // Template session: refetch to get the materialized session_id and updated timecards
      fetchSessions();
    } else {
      setTimecards((m) => ({ ...m, [sessionId]: 'submitted' }));
    }
  }

  // Compute weekly stats
  const totalMins     = sessions.reduce((a, s) => a + timeToMinutes(s.end_time) - timeToMinutes(s.start_time), 0);
  const confirmedMins = sessions
    .filter((s) => timecards[s.id] === 'confirmed')
    .reduce((a, s) => a + timeToMinutes(s.end_time) - timeToMinutes(s.start_time), 0);
  const pendingCount = sessions.filter((s) => {
    const isPast = s.date < today;
    return isPast && timecards[s.id] === 'submitted';
  }).length;
  const unconfirmedCount = sessions.filter((s) => {
    const isPast = s.date < today;
    return isPast && !timecards[s.id];
  }).length;

  // Group by date
  const byDate = {};
  sessions.forEach((s) => {
    if (!byDate[s.date]) byDate[s.date] = [];
    byDate[s.date].push(s);
  });

  const gridHeight = (END_HOUR - START_HOUR) * HOUR_PX;

  return (
    <DashboardLayout>
      <div style={{ marginBottom: '1.25rem', display: 'flex', alignItems: 'flex-start', gap: '0.75rem', flexWrap: 'wrap' }}>
        <div style={{ flex: '1 1 auto' }}>
          <h1 className="text-2xl font-bold" style={{ color: 'var(--blue-primary)' }}>
            Lịch dạy của tôi
          </h1>
          {!loading && sessions.length > 0 && (
            <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', marginTop: '4px' }}>
              <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
                {sessions.length} buổi · {+(totalMins / 60).toFixed(1)} giờ
              </span>
              {confirmedMins > 0 && (
                <span style={{ fontSize: '0.8rem', color: '#065f46', fontWeight: 600 }}>
                  ✓ {+(confirmedMins / 60).toFixed(1)} giờ đã duyệt
                </span>
              )}
              {pendingCount > 0 && (
                <span style={{ fontSize: '0.8rem', color: '#92400e' }}>
                  {pendingCount} buổi chờ duyệt
                </span>
              )}
              {unconfirmedCount > 0 && (
                <span style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
                  {unconfirmedCount} buổi chưa xác nhận
                </span>
              )}
            </div>
          )}
        </div>

        {/* Week navigation */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
          <button onClick={prevWeek} className="btn btn-primary" style={{ padding: '0.35rem 0.75rem', fontSize: '0.875rem' }}>‹</button>
          <button onClick={thisWeek} style={{ padding: '0.35rem 0.75rem', fontSize: '0.875rem', border: '1px solid #cbd5e1', borderRadius: '6px', background: '#fff', cursor: 'pointer' }}>
            Tuần này
          </button>
          <button onClick={nextWeek} className="btn btn-primary" style={{ padding: '0.35rem 0.75rem', fontSize: '0.875rem' }}>›</button>
        </div>
      </div>

      {/* Legend */}
      <div style={{ display: 'flex', gap: '1rem', marginBottom: '0.75rem', flexWrap: 'wrap' }}>
        {[
          { color: '#e2e8f0', label: 'Chưa xác nhận' },
          { color: '#fef3c7', label: 'Chờ duyệt' },
          { color: '#d1fae5', label: 'Đã duyệt' },
        ].map(({ color, label }) => (
          <span key={label} style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.75rem', color: '#64748b' }}>
            <span style={{ width: 12, height: 12, borderRadius: 3, background: color, display: 'inline-block', border: '1px solid #cbd5e1' }} />
            {label}
          </span>
        ))}
        <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>· Click vào buổi để xem chi tiết hoặc đánh dấu nghỉ</span>
      </div>

      <div className="card" style={{ overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          <div style={{ minWidth: '720px' }}>
            {/* Header */}
            <div style={{ display: 'grid', gridTemplateColumns: '52px repeat(7, 1fr)', borderBottom: '1px solid #e2e8f0' }}>
              <div style={{ background: 'var(--blue-light)' }} />
              {weekDates.map((d, i) => {
                const isToday    = toISODate(d) === toISODate(new Date());
                const hasSessions = (byDate[toISODate(d)] ?? []).length > 0;
                return (
                  <div key={i} style={{
                    background: hasSessions ? '#f0f9ff' : 'var(--blue-light)',
                    textAlign: 'center',
                    padding: '0.5rem 0.25rem',
                    borderLeft: '1px solid #e2e8f0',
                  }}>
                    <p style={{ fontSize: '0.75rem', fontWeight: 600, color: isToday ? 'var(--blue-primary)' : '#64748b' }}>
                      {DAYS_VN[i]}
                    </p>
                    <p style={{
                      fontSize: '0.875rem',
                      fontWeight: 700,
                      color: isToday ? '#fff' : 'var(--blue-primary)',
                      background: isToday ? 'var(--blue-primary)' : 'transparent',
                      borderRadius: isToday ? '50%' : '0',
                      width: isToday ? '28px' : 'auto',
                      height: isToday ? '28px' : 'auto',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      margin: '0 auto',
                    }}>
                      {d.getDate()}
                    </p>
                    {hasSessions && (
                      <p style={{ fontSize: '0.65rem', color: 'var(--blue-primary)', fontWeight: 600 }}>
                        {(byDate[toISODate(d)] ?? []).length} buổi
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Grid body */}
            <div style={{ display: 'grid', gridTemplateColumns: '52px repeat(7, 1fr)', height: `${gridHeight}px`, position: 'relative' }}>
              {/* Time labels */}
              <div style={{ position: 'relative', borderRight: '1px solid #e2e8f0' }}>
                {HOURS.map((h) => (
                  <div key={h} style={{
                    position: 'absolute',
                    top: `${(h - START_HOUR) * HOUR_PX}px`,
                    right: '6px',
                    fontSize: '0.68rem',
                    color: '#94a3b8',
                    transform: 'translateY(-50%)',
                    whiteSpace: 'nowrap',
                  }}>
                    {h}:00
                  </div>
                ))}
              </div>

              {/* Day columns */}
              {weekDates.map((d, i) => {
                const dateStr    = toISODate(d);
                const daySessions = byDate[dateStr] ?? [];
                return (
                  <div key={i} style={{ position: 'relative', borderLeft: '1px solid #e2e8f0' }}>
                    {HOURS.map((h) => (
                      <div key={h} style={{
                        position: 'absolute',
                        top:   `${(h - START_HOUR) * HOUR_PX}px`,
                        left:  0, right: 0,
                        borderTop: '1px solid #f1f5f9',
                      }} />
                    ))}
                    {daySessions.map((s) => {
                      const isPast = s.date < today;
                      const tcStatus = timecards[s.id] ?? null;
                      return (
                        <SessionBlock
                          key={s.id}
                          session={s}
                          timecardStatus={tcStatus}
                          isPast={isPast}
                          onClick={() => setModalSession(s)}
                        />
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {loading && (
          <div style={{ textAlign: 'center', padding: '0.75rem', borderTop: '1px solid #e2e8f0', color: '#94a3b8', fontSize: '0.875rem' }}>
            Đang tải...
          </div>
        )}
        {!loading && sessions.length === 0 && (
          <div style={{ textAlign: 'center', padding: '2rem', color: '#94a3b8', fontSize: '0.875rem' }}>
            Chưa có lịch dạy nào trong tuần này.
          </div>
        )}
      </div>

      <SessionConfirmModal
        session={modalSession}
        timecardStatus={modalSession ? (timecards[modalSession.id] ?? null) : null}
        isPast={modalSession ? modalSession.date < today : false}
        onClose={() => setModalSession(null)}
        onSaved={handleSaved}
        onRefresh={fetchSessions}
      />
    </DashboardLayout>
  );
}
