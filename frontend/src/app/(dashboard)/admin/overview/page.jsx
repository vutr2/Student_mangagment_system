'use client';

import { useMemo, useState } from 'react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import { useFetch } from '@/hooks/useFetch';

// ─── Level color mapping ──────────────────────────────────────────────────────

const LEVEL_STYLE = {
  'Pre-0':   { bg: '#f3f4f6', color: '#374151', border: '#d1d5db' },
  '0-3.5':   { bg: '#d1fae5', color: '#065f46', border: '#6ee7b7' },
  '3.5-4.5': { bg: '#dbeafe', color: '#1e40af', border: '#93c5fd' },
  '4.5-5.5': { bg: '#fef3c7', color: '#92400e', border: '#fcd34d' },
  '5.5-6.5': { bg: '#fee2e2', color: '#991b1b', border: '#fca5a5' },
};
const defaultLevelStyle = { bg: '#ede9fe', color: '#5b21b6', border: '#c4b5fd' };
const getLevelStyle = (level) => {
  if (!level) return defaultLevelStyle;
  const key = Object.keys(LEVEL_STYLE).find((k) => level.includes(k));
  return key ? LEVEL_STYLE[key] : defaultLevelStyle;
};

// ─── Progress bar ─────────────────────────────────────────────────────────────
function ProgressBar({ completed, total }) {
  if (!total) return <span style={{ color: '#94a3b8', fontSize: '0.8rem' }}>—</span>;
  const pct     = Math.min((completed / total) * 100, 100);
  const over    = completed > total;
  const done    = completed >= total && !over;
  const barColor = over ? '#ef4444' : done ? '#22c55e' : 'var(--blue-primary)';
  return (
    <div style={{ minWidth: '80px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '3px' }}>
        <span style={{
          fontSize: '0.8rem',
          fontWeight: 600,
          color: over ? '#b91c1c' : done ? '#166534' : '#1e293b',
        }}>
          {completed}/{total}
        </span>
        <span style={{ fontSize: '0.72rem', color: '#94a3b8' }}>
          {Math.round((completed / total) * 100)}%
        </span>
      </div>
      <div style={{ height: '5px', borderRadius: '999px', background: '#e2e8f0', overflow: 'hidden' }}>
        <div style={{ height: '100%', width: `${pct}%`, background: barColor, borderRadius: '999px', transition: 'width 0.3s' }} />
      </div>
    </div>
  );
}

// ─── Student count badge ──────────────────────────────────────────────────────
function SiSo({ count, max }) {
  const isFull = max && count >= max;
  return (
    <span style={{
      fontWeight: 700,
      fontSize: '0.9rem',
      color: isFull ? '#166534' : '#1e293b',
    }}>
      {count}{max ? `/${max}` : ''}
    </span>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function OverviewPage() {
  const { data, isLoading, error } = useFetch('/api/classes/overview');

  const [search,       setSearch]       = useState('');
  const [filterType,   setFilterType]   = useState('');
  const [filterLevel,  setFilterLevel]  = useState('');
  const [filterTeacher,setFilterTeacher]= useState('');

  const classes = data?.data ?? [];

  // Collect unique values for filter dropdowns
  const courseTypes = useMemo(() => [...new Set(classes.map((c) => c.course_type).filter(Boolean))].sort(), [classes]);
  const levels      = useMemo(() => [...new Set(classes.map((c) => c.level).filter(Boolean))].sort(), [classes]);
  const teachers    = useMemo(() => [...new Set(classes.map((c) => c.teacher_name).filter((t) => t !== '—'))].sort(), [classes]);

  // Filter
  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return classes.filter((c) => {
      if (search && !c.name.toLowerCase().includes(q) && !c.teacher_name.toLowerCase().includes(q) && !c.manager_name?.toLowerCase().includes(q)) return false;
      if (filterType    && c.course_type   !== filterType)    return false;
      if (filterLevel   && c.level         !== filterLevel)   return false;
      if (filterTeacher && c.teacher_name  !== filterTeacher) return false;
      return true;
    });
  }, [classes, search, filterType, filterLevel, filterTeacher]);

  // Group by course_type (preserve original order from API)
  const grouped = useMemo(() => {
    const map = new Map();
    filtered.forEach((c) => {
      const key = c.course_type || 'Khác';
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(c);
    });
    return [...map.entries()]; // [[course_type, [classes]], ...]
  }, [filtered]);

  // Stats
  const totalStudents   = filtered.reduce((a, c) => a + c.student_count, 0);
  const totalClasses    = filtered.length;
  const classesOnTrack  = filtered.filter((c) => c.total_sessions > 0 && c.sessions_completed <= c.total_sessions).length;

  if (isLoading) return <DashboardLayout><p style={{ color: 'var(--blue-primary)', padding: '1rem' }}>Đang tải...</p></DashboardLayout>;
  if (error)     return <DashboardLayout><p style={{ color: '#dc2626', padding: '1rem' }}>Lỗi: {error}</p></DashboardLayout>;

  return (
    <DashboardLayout>
      {/* Header */}
      <div style={{ marginBottom: '1.25rem' }}>
        <h1 className="text-2xl font-bold" style={{ color: 'var(--blue-primary)' }}>
          Tổng hợp lớp học
        </h1>
        <p style={{ fontSize: '0.875rem', color: '#64748b', marginTop: '2px' }}>
          {totalClasses} lớp · {totalStudents} học sinh · {classesOnTrack} lớp đúng tiến độ
        </p>
      </div>

      {/* Filter bar */}
      <div className="card mb-4">
        <div className="card-body" style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <div style={{ flex: '1 1 180px' }}>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: '#374151', marginBottom: '4px' }}>Tìm kiếm</label>
            <input
              type="text"
              placeholder="Tên lớp, GV, QLHV..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ width: '100%', padding: '0.4rem 0.75rem', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '0.875rem', boxSizing: 'border-box' }}
            />
          </div>
          {[
            { label: 'Khoá',     value: filterType,    setter: setFilterType,    opts: courseTypes },
            { label: 'Trình độ', value: filterLevel,   setter: setFilterLevel,   opts: levels },
            { label: 'Giáo viên',value: filterTeacher, setter: setFilterTeacher, opts: teachers },
          ].map(({ label, value, setter, opts }) => (
            <div key={label} style={{ flex: '0 0 160px' }}>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: '#374151', marginBottom: '4px' }}>{label}</label>
              <select
                value={value}
                onChange={(e) => setter(e.target.value)}
                style={{ width: '100%', padding: '0.4rem 0.75rem', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '0.875rem', background: '#fff' }}
              >
                <option value="">Tất cả</option>
                {opts.map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
            </div>
          ))}
          {(search || filterType || filterLevel || filterTeacher) && (
            <button
              onClick={() => { setSearch(''); setFilterType(''); setFilterLevel(''); setFilterTeacher(''); }}
              style={{ padding: '0.4rem 0.875rem', border: '1px solid #e2e8f0', borderRadius: '6px', background: '#fff', cursor: 'pointer', fontSize: '0.875rem', color: '#64748b', alignSelf: 'flex-end' }}
            >
              Xóa bộ lọc
            </button>
          )}
        </div>
      </div>

      {/* Tables grouped by course_type */}
      {grouped.length === 0 && (
        <div className="card">
          <div className="card-body" style={{ textAlign: 'center', color: '#94a3b8', padding: '2rem' }}>
            Không tìm thấy lớp nào.
          </div>
        </div>
      )}

      {grouped.map(([courseType, groupClasses]) => {
        const groupStudents = groupClasses.reduce((a, c) => a + c.student_count, 0);
        return (
          <div key={courseType} className="card" style={{ marginBottom: '1.25rem' }}>
            {/* Group header */}
            <div className="card-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--blue-primary)' }}>
                {courseType}
              </span>
              <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
                {groupClasses.length} lớp · {groupStudents} học sinh
              </span>
            </div>

            {/* Table */}
            <div className="card-body p-0">
              <div className="table-wrapper">
                <table className="table" style={{ fontSize: '0.82rem' }}>
                  <thead>
                    <tr>
                      <th style={{ minWidth: '90px' }}>Lớp</th>
                      <th style={{ minWidth: '60px' }}>Sĩ số</th>
                      <th style={{ minWidth: '160px' }}>Thời gian</th>
                      <th style={{ minWidth: '90px' }}>Trình độ</th>
                      <th style={{ minWidth: '110px' }}>Giáo viên</th>
                      <th style={{ minWidth: '90px' }}>QLHV</th>
                      <th style={{ minWidth: '120px' }}>Tiến độ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {groupClasses.map((cls) => {
                      const lvlStyle = getLevelStyle(cls.level);
                      return (
                        <tr key={cls.id}>
                          {/* Lớp */}
                          <td>
                            <span style={{ fontWeight: 700, color: '#1e293b' }}>{cls.name}</span>
                          </td>

                          {/* Sĩ số */}
                          <td style={{ textAlign: 'center' }}>
                            <SiSo count={cls.student_count} max={cls.max_students} />
                          </td>

                          {/* Thời gian */}
                          <td style={{ color: '#475569', whiteSpace: 'pre-line' }}>
                            {cls.schedule_text || <span style={{ color: '#cbd5e1' }}>—</span>}
                          </td>

                          {/* Trình độ */}
                          <td>
                            {cls.level ? (
                              <span style={{
                                display: 'inline-block',
                                background: lvlStyle.bg,
                                color:      lvlStyle.color,
                                border:     `1px solid ${lvlStyle.border}`,
                                padding:    '2px 10px',
                                borderRadius: '999px',
                                fontWeight: 600,
                                fontSize:   '0.75rem',
                                whiteSpace: 'nowrap',
                              }}>
                                {cls.level}
                              </span>
                            ) : <span style={{ color: '#cbd5e1' }}>—</span>}
                          </td>

                          {/* Giáo viên */}
                          <td style={{ color: cls.teacher_name === '—' ? '#94a3b8' : '#1e293b', fontWeight: cls.teacher_name !== '—' ? 500 : 400 }}>
                            {cls.teacher_name}
                          </td>

                          {/* QLHV */}
                          <td style={{ color: cls.manager_name ? '#1e293b' : '#cbd5e1' }}>
                            {cls.manager_name || '—'}
                          </td>

                          {/* Tiến độ */}
                          <td>
                            <ProgressBar completed={cls.sessions_completed} total={cls.total_sessions} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        );
      })}
    </DashboardLayout>
  );
}
