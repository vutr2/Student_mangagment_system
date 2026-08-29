'use client';

import { useState, useEffect, useCallback } from 'react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import { useFetch } from '@/hooks/useFetch';

// ─── Calendar constants (same as teacher schedule) ────────────────────────────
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

function toISODate(d) { return d.toISOString().split('T')[0]; }
function timeToMinutes(t) { const [h, m] = t.split(':').map(Number); return h * 60 + m; }

// ─── Session Block ────────────────────────────────────────────────────────────
function SessionBlock({ session }) {
  const startMin = timeToMinutes(session.start_time);
  const endMin   = timeToMinutes(session.end_time);
  const top    = (startMin - START_HOUR * 60) / 60 * HOUR_PX;
  const height = Math.max((endMin - startMin) / 60 * HOUR_PX, 24);
  const color  = classColor(session.class_id);

  return (
    <div style={{
      position: 'absolute',
      top: `${top}px`, height: `${height}px`,
      left: '3px', right: '3px',
      background: color.bg, border: `1.5px solid ${color.border}`,
      borderRadius: '6px', padding: '3px 6px',
      overflow: 'hidden', zIndex: 1, boxSizing: 'border-box',
    }}>
      <p style={{ fontWeight: 700, fontSize: '0.75rem', color: color.text, lineHeight: 1.2 }}>
        {session.class_name}
      </p>
      {height > 36 && (
        <p style={{ fontSize: '0.7rem', color: color.text, opacity: 0.8, lineHeight: 1.2 }}>
          {session.start_time.slice(0, 5)} – {session.end_time.slice(0, 5)}
        </p>
      )}
      {height > 52 && session.room && (
        <p style={{ fontSize: '0.68rem', color: color.text, opacity: 0.7, lineHeight: 1.2 }}>
          {session.room}
        </p>
      )}
    </div>
  );
}

// ─── Timetable Tab ────────────────────────────────────────────────────────────
function TimetableTab() {
  const [weekBase, setWeekBase] = useState(() => new Date());
  const weekDates = getWeekDates(weekBase);
  const startDate = toISODate(weekDates[0]);
  const endDate   = toISODate(weekDates[6]);

  const [sessions, setSessions] = useState([]);
  const [loading,  setLoading]  = useState(false);

  const fetchSessions = useCallback(async () => {
    setLoading(true);
    try {
      const res  = await fetch(`/api/student/schedule?startDate=${startDate}&endDate=${endDate}`);
      const json = await res.json();
      setSessions(json.data ?? []);
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate]);

  useEffect(() => { fetchSessions(); }, [fetchSessions]);

  function prevWeek() { const d = new Date(weekBase); d.setDate(d.getDate() - 7); setWeekBase(d); }
  function nextWeek() { const d = new Date(weekBase); d.setDate(d.getDate() + 7); setWeekBase(d); }
  function thisWeek() { setWeekBase(new Date()); }

  const byDate = {};
  sessions.forEach((s) => {
    if (!byDate[s.date]) byDate[s.date] = [];
    byDate[s.date].push(s);
  });

  const gridHeight = (END_HOUR - START_HOUR) * HOUR_PX;

  return (
    <>
      {/* Week navigation */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', marginBottom: '1rem' }}>
        <button onClick={prevWeek} className="btn btn-primary" style={{ padding: '0.35rem 0.75rem', fontSize: '0.875rem' }}>‹</button>
        <button onClick={thisWeek} style={{ padding: '0.35rem 0.75rem', fontSize: '0.875rem', border: '1px solid #cbd5e1', borderRadius: '6px', background: '#fff', cursor: 'pointer' }}>
          Tuần này
        </button>
        <button onClick={nextWeek} className="btn btn-primary" style={{ padding: '0.35rem 0.75rem', fontSize: '0.875rem' }}>›</button>
      </div>

      <div className="card" style={{ overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          <div style={{ minWidth: '720px' }}>
            {/* Header */}
            <div style={{ display: 'grid', gridTemplateColumns: '52px repeat(7, 1fr)', borderBottom: '1px solid #e2e8f0' }}>
              <div style={{ background: 'var(--blue-light)' }} />
              {weekDates.map((d, i) => {
                const isToday     = toISODate(d) === toISODate(new Date());
                const hasSessions = (byDate[toISODate(d)] ?? []).length > 0;
                return (
                  <div key={i} style={{
                    background: hasSessions ? '#f0f9ff' : 'var(--blue-light)',
                    textAlign: 'center', padding: '0.5rem 0.25rem',
                    borderLeft: '1px solid #e2e8f0',
                  }}>
                    <p style={{ fontSize: '0.75rem', fontWeight: 600, color: isToday ? 'var(--blue-primary)' : '#64748b' }}>
                      {DAYS_VN[i]}
                    </p>
                    <p style={{
                      fontSize: '0.875rem', fontWeight: 700,
                      color: isToday ? '#fff' : 'var(--blue-primary)',
                      background: isToday ? 'var(--blue-primary)' : 'transparent',
                      borderRadius: isToday ? '50%' : '0',
                      width: isToday ? '28px' : 'auto', height: isToday ? '28px' : 'auto',
                      display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                      margin: '0 auto',
                    }}>
                      {d.getDate()}
                    </p>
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
                    position: 'absolute', top: `${(h - START_HOUR) * HOUR_PX}px`,
                    right: '6px', fontSize: '0.68rem', color: '#94a3b8',
                    transform: 'translateY(-50%)', whiteSpace: 'nowrap',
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
                        position: 'absolute', top: `${(h - START_HOUR) * HOUR_PX}px`,
                        left: 0, right: 0, borderTop: '1px solid #f1f5f9',
                      }} />
                    ))}
                    {daySessions.map((s) => <SessionBlock key={s.id} session={s} />)}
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
            Không có buổi học nào trong tuần này.
          </div>
        )}
      </div>
    </>
  );
}

// ─── Tests Tab ────────────────────────────────────────────────────────────────
const TYPE_LABELS = { mini: 'Mini', full: 'Full Test' };
const SKILL_BG    = { listening: '#dbeafe', speaking: '#dcfce7', reading: '#fef9c3', writing: '#fce7f3', overall: '#ede9fe' };
const SKILL_COLOR = { listening: '#1e40af', speaking: '#166534', reading: '#854d0e', writing: '#9d174d', overall: '#5b21b6' };
const DAYS_VI     = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

function fmtDate(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr + 'T00:00:00');
  const [, m, dd] = dateStr.split('-');
  return `${DAYS_VI[d.getDay()]} ${dd}/${m}`;
}

function TestsTab() {
  const { data: testsData, isLoading } = useFetch('/api/student/tests');
  const tests = testsData?.data ?? [];

  return (
    <div className="card">
      <div className="card-body p-0">
        {isLoading && <p className="p-4 text-sm text-gray-400">Đang tải...</p>}
        {!isLoading && tests.length === 0 && (
          <p className="p-4 text-sm text-gray-400">Không có bài kiểm tra nào sắp tới.</p>
        )}
        {tests.length > 0 && (
          <div className="table-wrapper">
            <table className="table" style={{ fontSize: '0.875rem' }}>
              <thead>
                <tr>
                  <th>Bài kiểm tra</th>
                  <th>Loại</th>
                  <th>Kỹ năng</th>
                  <th>Lớp</th>
                  <th>Ngày thi</th>
                  <th>Điểm đạt</th>
                  <th>Kết quả</th>
                </tr>
              </thead>
              <tbody>
                {tests.map((t) => (
                  <tr key={t.id}>
                    <td style={{ fontWeight: 600 }}>{t.name}</td>
                    <td>
                      <span style={{ background: t.type === 'full' ? '#ede9fe' : '#dbeafe', color: t.type === 'full' ? '#5b21b6' : '#1e40af', padding: '2px 8px', borderRadius: '999px', fontSize: '0.72rem', fontWeight: 600 }}>
                        {TYPE_LABELS[t.type]}
                      </span>
                    </td>
                    <td>
                      {t.skill
                        ? <span style={{ background: SKILL_BG[t.skill], color: SKILL_COLOR[t.skill], padding: '2px 8px', borderRadius: '999px', fontSize: '0.72rem', fontWeight: 600 }}>{t.skill_label}</span>
                        : <span style={{ color: '#94a3b8' }}>—</span>
                      }
                    </td>
                    <td style={{ color: '#475569' }}>{t.class_name}</td>
                    <td style={{ color: '#374151', fontWeight: 500 }}>{fmtDate(t.date)}</td>
                    <td style={{ color: '#64748b' }}>{t.pass_score}</td>
                    <td>
                      {t.has_result
                        ? <span style={{ fontWeight: 700, color: Number(t.my_score) >= Number(t.pass_score) ? '#16a34a' : '#dc2626' }}>
                            {t.my_score ?? '—'}
                          </span>
                        : <span style={{ color: '#94a3b8', fontSize: '0.8rem' }}>Chưa có</span>
                      }
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function StudentSchedulePage() {
  const [tab, setTab] = useState('timetable');

  return (
    <DashboardLayout>
      <h1 className="text-2xl font-bold mb-4" style={{ color: 'var(--blue-primary)' }}>
        Lịch học
      </h1>

      <div className="flex gap-3 mb-6">
        {[
          { key: 'timetable', label: 'Thời khóa biểu' },
          { key: 'tests',     label: 'Lịch kiểm tra' },
        ].map((t) => (
          <button
            key={t.key}
            className="btn"
            style={{
              background: tab === t.key ? 'var(--blue-primary)' : '#e2ecf3',
              color: tab === t.key ? '#fff' : '#374151',
            }}
            onClick={() => setTab(t.key)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'timetable' && <TimetableTab />}
      {tab === 'tests'     && <TestsTab />}
    </DashboardLayout>
  );
}
