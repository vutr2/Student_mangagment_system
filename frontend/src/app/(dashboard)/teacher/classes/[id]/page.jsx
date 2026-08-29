'use client';

import { use, useState, useEffect } from 'react';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import DashboardLayout from '@/components/layout/DashboardLayout';
import { useFetch } from '@/hooks/useFetch';
import { useAuth } from '@/hooks/useAuth';
import { markAttendance } from '@/services/attendance.service';

const TODAY = new Date().toISOString().split('T')[0];

const SKILLS = [
  { key: 'listening', label: 'Nghe' },
  { key: 'speaking',  label: 'Nói' },
  { key: 'reading',   label: 'Đọc' },
  { key: 'writing',   label: 'Viết' },
  { key: 'overall',   label: 'Overall' },
];
const emptyRow = () => ({ listening: '', speaking: '', reading: '', writing: '', overall: '', feedback: '', solution: '' });

const ATT_OPTS = [
  { value: 'present', label: 'Có mặt', color: '#16a34a', bg: '#f0fdf4', border: '#bbf7d0' },
  { value: 'absent',  label: 'Vắng',   color: '#dc2626', bg: '#fff1f2', border: '#fecdd3' },
  { value: 'late',    label: 'Đi muộn',color: '#d97706', bg: '#fffbeb', border: '#fde68a' },
  { value: 'excused', label: 'Nghỉ',   color: '#6b7280', bg: '#f9fafb', border: '#e5e7eb' },
];

const LEVEL_COLORS = {
  '0-3.5':   { bg: '#dbeafe', border: '#93c5fd', color: '#1e40af' },
  '3.5-5.0': { bg: '#fef3c7', border: '#fcd34d', color: '#92400e' },
  '5.0-6.5': { bg: '#d1fae5', border: '#6ee7b7', color: '#065f46' },
  '6.5+':    { bg: '#ede9fe', border: '#c4b5fd', color: '#5b21b6' },
};
function lvlStyle(level) {
  for (const [key, val] of Object.entries(LEVEL_COLORS)) {
    if (level?.includes(key)) return val;
  }
  return { bg: '#f1f5f9', border: '#cbd5e1', color: '#475569' };
}

const thStyle = {
  padding: '8px 12px', textAlign: 'left', fontWeight: 600, fontSize: '0.75rem',
  color: '#64748b', background: '#f8fafc', borderBottom: '1px solid #e2e8f0', whiteSpace: 'nowrap',
};
const tdStyle = {
  padding: '8px 12px', fontSize: '0.875rem', borderBottom: '1px solid #f1f5f9', verticalAlign: 'middle',
};

function StatusBadge({ count, type }) {
  if (!count) return <span style={{ color: '#cbd5e1' }}>0</span>;
  const colors = {
    present: { color: '#16a34a', bg: '#f0fdf4' },
    absent:  { color: '#dc2626', bg: '#fff1f2' },
    late:    { color: '#d97706', bg: '#fffbeb' },
    excused: { color: '#6b7280', bg: '#f9fafb' },
  };
  const c = colors[type] ?? colors.present;
  return (
    <span style={{
      display: 'inline-block', background: c.bg, color: c.color,
      borderRadius: '4px', padding: '1px 7px', fontWeight: 600, fontSize: '0.8rem',
    }}>
      {count}
    </span>
  );
}

// ─── Tab: Tổng kết ────────────────────────────────────────────────────────────
function OverviewTab({ students }) {
  const warned = students.filter((s) => s.warned);
  return (
    <>
      {warned.length > 0 && (
        <div style={{
          background: '#fff1f2', border: '1px solid #fecdd3', borderRadius: '8px',
          padding: '0.75rem 1rem', marginBottom: '1.25rem',
          display: 'flex', alignItems: 'center', gap: '0.75rem',
        }}>
          <span style={{ fontSize: '1.1rem' }}>⚠️</span>
          <div>
            <p style={{ fontWeight: 700, color: '#b91c1c', fontSize: '0.875rem', margin: 0 }}>
              {warned.length} học viên cần chú ý (vắng + đi muộn ≥ {warned[0]?.warn_threshold ?? 3} buổi)
            </p>
            <p style={{ fontSize: '0.8rem', color: '#dc2626', margin: '2px 0 0' }}>
              {warned.map((s) => `${s.name ?? s.username} (${s.absent}V + ${s.late}M)`).join(' · ')}
            </p>
          </div>
        </div>
      )}

      <div className="card">
        <div className="card-header"><h3>Danh sách học viên ({students.length})</h3></div>
        <div className="card-body p-0">
          {students.length === 0 ? (
            <p style={{ padding: '1.5rem', color: '#94a3b8', fontSize: '0.875rem' }}>Lớp này chưa có học viên nào.</p>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem' }}>
                <thead>
                  <tr>
                    <th style={thStyle}>#</th>
                    <th style={thStyle}>Tên học viên</th>
                    <th style={thStyle}>Mã HV</th>
                    <th style={thStyle}>Ngày vào lớp</th>
                    <th style={{ ...thStyle, color: '#16a34a' }}>Có mặt</th>
                    <th style={{ ...thStyle, color: '#dc2626' }}>Vắng</th>
                    <th style={{ ...thStyle, color: '#d97706' }}>Đi muộn</th>
                    <th style={{ ...thStyle, color: '#6b7280' }}>Nghỉ phép</th>
                    <th style={thStyle}>Trạng thái</th>
                  </tr>
                </thead>
                <tbody>
                  {students.map((s, idx) => (
                    <tr key={s.id} style={{ background: s.warned ? '#fff1f2' : 'transparent' }}>
                      <td style={{ ...tdStyle, color: '#94a3b8' }}>{idx + 1}</td>
                      <td style={tdStyle}><span style={{ fontWeight: 600 }}>{s.name ?? '—'}</span></td>
                      <td style={{ ...tdStyle, color: '#64748b' }}>{s.username}</td>
                      <td style={{ ...tdStyle, color: '#64748b' }}>
                        {s.start_date ? new Date(s.start_date).toLocaleDateString('vi-VN') : '—'}
                      </td>
                      <td style={tdStyle}><StatusBadge count={s.present} type="present" /></td>
                      <td style={tdStyle}><StatusBadge count={s.absent}  type="absent"  /></td>
                      <td style={tdStyle}><StatusBadge count={s.late}    type="late"    /></td>
                      <td style={tdStyle}><StatusBadge count={s.excused} type="excused" /></td>
                      <td style={tdStyle}>
                        {s.warned
                          ? <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', background: '#fee2e2', color: '#b91c1c', borderRadius: '4px', padding: '2px 8px', fontSize: '0.75rem', fontWeight: 700 }}>⚠ Cảnh báo</span>
                          : <span style={{ color: '#16a34a', fontSize: '0.75rem' }}>Bình thường</span>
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
    </>
  );
}

// ─── Tab: Điểm danh ───────────────────────────────────────────────────────────
function AttendanceTab({ classId, students }) {
  const [date, setDate]                   = useState(TODAY);
  const [attendanceMap, setAttendanceMap] = useState({});
  const [saved, setSaved]                 = useState(false);

  const { data: attData } = useFetch(`/api/attendance/list?classId=${classId}&date=${date}`);

  // Pre-fill from existing attendance when date/data changes
  useEffect(() => {
    const map = {};
    for (const r of attData?.data ?? []) {
      map[r.student_id] = r.status;
    }
    setAttendanceMap(map);
  }, [attData]);

  async function handleSave() {
    if (!students.length) return;
    const records = students.map((s) => ({ studentId: s.id, date, status: attendanceMap[s.id] ?? 'present' }));
    await markAttendance({ records, classId: Number(classId) });
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  }

  const counts = { present: 0, absent: 0, late: 0, excused: 0 };
  students.forEach((s) => { counts[attendanceMap[s.id] ?? 'present']++; });

  return (
    <div className="card">
      <div className="card-header"><h3>Điểm danh học sinh</h3></div>
      <div className="card-body">
        {/* Date picker */}
        <div className="input-group" style={{ maxWidth: '220px', marginBottom: '1rem' }}>
          <label>Ngày buổi học</label>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>

        {students.length === 0 && (
          <p style={{ color: '#94a3b8', fontSize: '0.875rem' }}>Lớp này chưa có học viên nào.</p>
        )}

        {students.length > 0 && (
          <>
            {/* Actions bar */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.625rem', flexWrap: 'wrap', gap: '0.5rem' }}>
              <button
                onClick={() => { const m = {}; students.forEach((s) => { m[s.id] = 'present'; }); setAttendanceMap(m); }}
                style={{ fontSize: '0.78rem', padding: '4px 12px', borderRadius: '6px', border: '1px solid #bbf7d0', background: '#f0fdf4', color: '#166534', cursor: 'pointer', fontWeight: 600 }}
              >
                ✓ Tất cả Có mặt
              </button>
              <span style={{ fontSize: '0.78rem', color: '#64748b' }}>
                <span style={{ color: '#16a34a', fontWeight: 700 }}>{counts.present} có mặt</span>
                {' · '}
                <span style={{ color: '#dc2626', fontWeight: 700 }}>{counts.absent} vắng</span>
                {' · '}
                <span style={{ color: '#d97706', fontWeight: 700 }}>{counts.late} muộn</span>
                {' · '}
                <span style={{ color: '#6b7280', fontWeight: 700 }}>{counts.excused} nghỉ</span>
              </span>
            </div>

            {/* Compact attendance table */}
            <div style={{ overflowX: 'auto', marginBottom: '0.75rem', border: '1px solid #e2e8f0', borderRadius: '8px' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
                <thead>
                  <tr style={{ background: '#f0f6fb' }}>
                    <th style={{ padding: '7px 10px', textAlign: 'left', fontWeight: 600, fontSize: '0.7rem', color: '#94a3b8', borderBottom: '1px solid #e2e8f0', width: '28px' }}>#</th>
                    <th style={{ padding: '7px 10px', textAlign: 'left', fontWeight: 600, fontSize: '0.7rem', color: '#64748b', borderBottom: '1px solid #e2e8f0' }}>HỌC SINH</th>
                    {ATT_OPTS.map((o) => (
                      <th key={o.value} style={{ padding: '7px 6px', textAlign: 'center', fontWeight: 700, fontSize: '0.7rem', color: o.color, borderBottom: '1px solid #e2e8f0', width: '58px' }}>
                        {o.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {students.map((s, idx) => {
                    const status = attendanceMap[s.id] ?? 'present';
                    const cur    = ATT_OPTS.find((o) => o.value === status);
                    return (
                      <tr key={s.id} style={{ background: cur.bg, borderBottom: '1px solid #f1f5f9' }}>
                        <td style={{ padding: '6px 10px', color: '#94a3b8', fontSize: '0.72rem' }}>{idx + 1}</td>
                        <td style={{ padding: '6px 10px', fontWeight: 600, color: '#1e293b', whiteSpace: 'nowrap' }}>{s.name ?? s.username}</td>
                        {ATT_OPTS.map((opt) => (
                          <td key={opt.value} style={{ padding: '4px 4px', textAlign: 'center' }}>
                            <button
                              onClick={() => setAttendanceMap((m) => ({ ...m, [s.id]: opt.value }))}
                              title={opt.label}
                              style={{
                                width: '100%', padding: '5px 2px', borderRadius: '5px', cursor: 'pointer',
                                border: status === opt.value ? `2px solid ${opt.border}` : '1.5px solid #e2e8f0',
                                background: status === opt.value ? opt.border : '#fff',
                                color: status === opt.value ? opt.color : '#d1d5db',
                                fontWeight: 700, fontSize: '0.8rem', lineHeight: 1,
                              }}
                            >
                              {status === opt.value ? '●' : '○'}
                            </button>
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {saved && <p style={{ color: '#166534', fontSize: '0.875rem', marginBottom: '0.5rem' }}>✓ Đã lưu điểm danh!</p>}
            <button className="btn btn-secondary w-full" onClick={handleSave}>
              Lưu điểm danh ({students.length} học sinh)
            </button>
          </>
        )}
      </div>
    </div>
  );
}

// ─── Tab: Nhận xét buổi ───────────────────────────────────────────────────────
function SessionFeedbackTab({ classId }) {
  const { user } = useAuth();
  const [sfDate,    setSfDate]    = useState(TODAY);
  const [sfContent, setSfContent] = useState('');
  const [sfSaving,  setSfSaving]  = useState(false);
  const [sfMsg,     setSfMsg]     = useState('');

  const { data: sfData, mutate: sfMutate } = useFetch(
    sfDate ? `/api/teacher/session-feedback?classId=${classId}&date=${sfDate}` : null
  );
  const existingFeedbacks = sfData?.data ?? [];

  useEffect(() => {
    if (!sfData) return;
    const mine = existingFeedbacks.find((f) => f.teacher_id === user?.id);
    setSfContent(mine?.content ?? '');
  }, [sfData, user?.id]);

  async function handleSave() {
    if (!sfDate || !sfContent.trim()) return;
    setSfSaving(true); setSfMsg('');
    try {
      const res  = await fetch('/api/teacher/session-feedback', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ classId: Number(classId), sessionDate: sfDate, content: sfContent.trim() }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setSfMsg('✓ Đã lưu nhận xét buổi học!');
      sfMutate();
      setTimeout(() => setSfMsg(''), 3000);
    } catch (e) {
      setSfMsg(e.message || 'Lưu thất bại');
    } finally {
      setSfSaving(false);
    }
  }

  const othersFeeback = existingFeedbacks.filter((f) => f.teacher_id !== user?.id);

  return (
    <div className="card">
      <div className="card-header"><h3>Nhận xét buổi học</h3></div>
      <div className="card-body">
        <div className="input-group" style={{ maxWidth: '220px', marginBottom: '1rem' }}>
          <label>Ngày buổi học</label>
          <input type="date" value={sfDate} onChange={(e) => setSfDate(e.target.value)} />
        </div>

        {othersFeeback.length > 0 && (
          <div style={{ background: '#f8fafc', borderRadius: '8px', padding: '0.75rem', marginBottom: '1rem', border: '1px solid #e2e8f0' }}>
            <p style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', marginBottom: '0.5rem' }}>NHẬN XÉT CỦA GV KHÁC</p>
            {othersFeeback.map((f) => (
              <div key={f.id} style={{ marginBottom: '0.5rem' }}>
                <p style={{ fontSize: '0.8rem', fontWeight: 600, color: '#374151' }}>{f.teacher_name}</p>
                <p style={{ fontSize: '0.875rem', color: '#475569', marginTop: '2px' }}>{f.content}</p>
              </div>
            ))}
          </div>
        )}

        <div className="input-group">
          <label>Nhận xét của bạn</label>
          <textarea
            value={sfContent}
            onChange={(e) => setSfContent(e.target.value)}
            placeholder="Mô tả nội dung bài học, tiến độ học viên, các điểm cần lưu ý..."
            rows={5}
            style={{ width: '100%', padding: '0.5rem 0.75rem', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '0.875rem', resize: 'vertical', boxSizing: 'border-box' }}
          />
        </div>
        {sfMsg && <p style={{ fontSize: '0.875rem', marginBottom: '0.5rem', color: sfMsg.startsWith('✓') ? '#166534' : '#dc2626' }}>{sfMsg}</p>}
        <button
          className="btn btn-secondary w-full"
          onClick={handleSave}
          disabled={sfSaving || !sfContent.trim()}
        >
          {sfSaving ? 'Đang lưu...' : 'Lưu nhận xét'}
        </button>
      </div>
    </div>
  );
}

// ─── Tab: Nhập điểm ──────────────────────────────────────────────────────────
function ScoresTab({ students }) {
  const [scoresMap,    setScoresMap]    = useState(() => {
    const m = {};
    students.forEach((s) => { m[s.id] = emptyRow(); });
    return m;
  });
  const [scoreSaving,  setScoreSaving]  = useState(false);
  const [scoreSaveMsg, setScoreSaveMsg] = useState('');

  useEffect(() => {
    const m = {};
    students.forEach((s) => { m[s.id] = emptyRow(); });
    setScoresMap(m);
  }, [students]);

  function updateCell(studentId, field, value) {
    setScoresMap((m) => ({ ...m, [studentId]: { ...m[studentId], [field]: value } }));
  }

  async function handleSaveScores() {
    const records = [];
    const feedbacks = {};
    for (const student of students) {
      const row = scoresMap[student.id] ?? emptyRow();
      for (const skill of SKILLS) {
        const val = row[skill.key];
        if (val === '' || val === null || val === undefined) continue;
        records.push({ studentId: student.id, skill: skill.key, score: val });
      }
      if (row.feedback?.trim() || row.solution?.trim()) {
        feedbacks[student.id] = { feedback: row.feedback || null, solution: row.solution || null };
      }
    }
    if (records.length === 0) {
      setScoreSaveMsg('Chưa có điểm nào để lưu.');
      setTimeout(() => setScoreSaveMsg(''), 3000);
      return;
    }
    setScoreSaving(true);
    try {
      const res = await fetch('/api/scores/batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ records, feedbacks }),
      });
      if (!res.ok) throw new Error();
      setScoreSaveMsg(`✓ Đã lưu ${records.length} bản ghi điểm!`);
      setTimeout(() => setScoreSaveMsg(''), 4000);
    } catch {
      setScoreSaveMsg('Lưu điểm thất bại.');
    } finally {
      setScoreSaving(false);
    }
  }

  const scoreThStyle = {
    padding: '10px 12px', textAlign: 'left', fontWeight: 600, fontSize: '0.8rem',
    color: '#1a5f8e', borderBottom: '2px solid #dbeafe', whiteSpace: 'nowrap',
  };
  const scoreTdStyle = { padding: '8px 12px', borderBottom: '1px solid #f1f5f9', verticalAlign: 'middle' };

  if (students.length === 0) {
    return <div className="card"><div className="card-body"><p style={{ color: '#94a3b8', fontSize: '0.875rem' }}>Lớp này chưa có học viên nào.</p></div></div>;
  }

  return (
    <div className="card">
      <div className="card-header"><h3>Nhập điểm</h3></div>
      <div className="card-body p-0">
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem' }}>
            <thead>
              <tr style={{ background: '#f0f6fb' }}>
                <th style={scoreThStyle}>Học sinh</th>
                {SKILLS.map((s) => <th key={s.key} style={scoreThStyle}>{s.label}</th>)}
              </tr>
            </thead>
            <tbody>
              {students.map((student, idx) => {
                const row = scoresMap[student.id] ?? emptyRow();
                return (
                  <tr key={student.id} style={{ background: idx % 2 === 0 ? '#fff' : '#f8fafc' }}>
                    <td style={scoreTdStyle}><span style={{ fontWeight: 600 }}>{student.name ?? student.username}</span></td>
                    {SKILLS.map((skill) => (
                      <td key={skill.key} style={scoreTdStyle}>
                        <input
                          type="number" min="0" max="9" step="0.5"
                          value={row[skill.key]}
                          onChange={(e) => updateCell(student.id, skill.key, e.target.value)}
                          placeholder="—"
                          style={{ width: '62px', padding: '4px 6px', border: '1px solid #cbd5e1', borderRadius: '5px', fontSize: '0.875rem', textAlign: 'center', outline: 'none' }}
                        />
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Per-student feedback & solution */}
        <div style={{ padding: '1rem', borderTop: '2px solid #e2e8f0', display: 'grid', gap: '1rem' }}>
          <p style={{ fontSize: '0.75rem', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.05em', margin: 0 }}>
            Nhận xét &amp; Giải pháp
          </p>
          {students.map((student) => {
            const row = scoresMap[student.id] ?? emptyRow();
            const hasScores = SKILLS.some((sk) => row[sk.key] !== '' && row[sk.key] !== null && row[sk.key] !== undefined);
            if (!hasScores) return null;
            return (
              <div key={student.id} style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '0.75rem 1rem' }}>
                <p style={{ fontWeight: 600, fontSize: '0.875rem', color: 'var(--blue-primary)', marginBottom: '0.625rem' }}>
                  {student.name ?? student.username}
                </p>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 12px' }}>
                  <div className="input-group" style={{ marginBottom: 0 }}>
                    <label style={{ fontSize: '0.78rem' }}>Nhận xét</label>
                    <textarea rows={3} value={row.feedback}
                      onChange={(e) => updateCell(student.id, 'feedback', e.target.value)}
                      placeholder="Nhận xét chung về học viên..."
                      style={{ width: '100%', padding: '6px 8px', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '0.875rem', resize: 'vertical', outline: 'none' }}
                    />
                  </div>
                  <div className="input-group" style={{ marginBottom: 0 }}>
                    <label style={{ fontSize: '0.78rem' }}>Giải pháp</label>
                    <textarea rows={3} value={row.solution}
                      onChange={(e) => updateCell(student.id, 'solution', e.target.value)}
                      placeholder="Hướng cải thiện, bài tập bổ sung..."
                      style={{ width: '100%', padding: '6px 8px', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '0.875rem', resize: 'vertical', outline: 'none' }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="p-4 flex items-center gap-4">
          <button className="btn btn-secondary" onClick={handleSaveScores} disabled={scoreSaving}>
            {scoreSaving ? 'Đang lưu...' : 'Lưu điểm'}
          </button>
          {scoreSaveMsg && (
            <span style={{ fontSize: '0.875rem', color: scoreSaveMsg.startsWith('✓') ? '#166534' : '#dc2626' }}>
              {scoreSaveMsg}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Tab: Bảng điểm danh (session × student grid) ────────────────────────────
const ATT_SYMBOLS = {
  present: { symbol: 'P', color: '#16a34a', bg: '#dcfce7', title: 'Có mặt' },
  absent:  { symbol: 'V', color: '#dc2626', bg: '#fee2e2', title: 'Vắng' },
  late:    { symbol: 'M', color: '#d97706', bg: '#fef3c7', title: 'Đi muộn' },
  excused: { symbol: 'N', color: '#6b7280', bg: '#f1f5f9', title: 'Nghỉ phép' },
};

function AttendanceGridTab({ classId }) {
  const { data, isLoading } = useFetch(`/api/admin/classes/${classId}/attendance-grid`);
  const sessions = [...(data?.sessions ?? [])].reverse(); // most recent first
  const students = data?.students ?? [];

  function fmtDate(d) {
    if (!d) return '';
    const [, m, day] = d.split('-');
    return `${day}/${m}`;
  }

  if (isLoading) return <div className="card"><div className="card-body"><p style={{ color: '#94a3b8', fontSize: '0.875rem' }}>Đang tải bảng điểm danh...</p></div></div>;

  if (sessions.length === 0) return (
    <div className="card">
      <div className="card-body"><p style={{ color: '#94a3b8', fontSize: '0.875rem' }}>Chưa có buổi học nào được ghi nhận.</p></div>
    </div>
  );

  return (
    <div className="card">
      <div className="card-header">
        <h3>Bảng điểm danh — {sessions.length} buổi</h3>
        <p style={{ fontSize: '0.78rem', color: '#64748b', margin: '2px 0 0' }}>
          P = Có mặt · V = Vắng · M = Đi muộn · N = Nghỉ phép · · = Chưa điểm danh
        </p>
      </div>
      <div className="card-body p-0">
        <div style={{ overflowX: 'auto' }}>
          <table style={{ borderCollapse: 'collapse', fontSize: '0.78rem', minWidth: '100%' }}>
            <thead>
              <tr style={{ background: '#f0f6fb' }}>
                <th style={{ ...thStyle, position: 'sticky', left: 0, zIndex: 2, background: '#f0f6fb', minWidth: '130px' }}>
                  Học viên
                </th>
                {sessions.map((d) => (
                  <th key={d} title={d} style={{ ...thStyle, textAlign: 'center', padding: '6px 4px', minWidth: '38px', fontWeight: 600 }}>
                    {fmtDate(d)}
                  </th>
                ))}
                <th style={{ ...thStyle, textAlign: 'center', color: '#16a34a', minWidth: '44px' }}>Có mặt</th>
                <th style={{ ...thStyle, textAlign: 'center', color: '#dc2626', minWidth: '36px' }}>Vắng</th>
              </tr>
            </thead>
            <tbody>
              {students.map((student, idx) => {
                const att = student.attendance ?? {};
                const presentCount = Object.values(att).filter((v) => v === 'present').length;
                const absentCount  = Object.values(att).filter((v) => v === 'absent').length;
                return (
                  <tr key={student.id} style={{ background: idx % 2 === 0 ? '#fff' : '#f8fafc' }}>
                    <td style={{ ...tdStyle, position: 'sticky', left: 0, zIndex: 1, background: idx % 2 === 0 ? '#fff' : '#f8fafc', fontWeight: 600, whiteSpace: 'nowrap' }}>
                      {student.name}
                    </td>
                    {sessions.map((d) => {
                      const status = att[d];
                      const sym    = status ? ATT_SYMBOLS[status] : null;
                      return (
                        <td key={d} title={sym?.title ?? 'Chưa điểm danh'} style={{ padding: '4px 2px', textAlign: 'center', background: sym?.bg ?? 'transparent' }}>
                          {sym
                            ? <span style={{ color: sym.color, fontWeight: 700, fontSize: '0.72rem' }}>{sym.symbol}</span>
                            : <span style={{ color: '#d1d5db', fontSize: '0.72rem' }}>·</span>
                          }
                        </td>
                      );
                    })}
                    <td style={{ ...tdStyle, textAlign: 'center' }}>
                      <span style={{ color: '#16a34a', fontWeight: 700 }}>{presentCount}</span>
                    </td>
                    <td style={{ ...tdStyle, textAlign: 'center' }}>
                      <span style={{ color: absentCount > 0 ? '#dc2626' : '#94a3b8', fontWeight: absentCount > 0 ? 700 : 400 }}>{absentCount}</span>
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
}

// ─── Main page ────────────────────────────────────────────────────────────────
export default function TeacherClassDetailPage({ params }) {
  const { id }       = use(params);
  const searchParams = useSearchParams();
  const router       = useRouter();
  const activeTab    = searchParams.get('tab') ?? 'overview';

  const { data, isLoading } = useFetch(`/api/admin/classes/${id}/detail`);
  const cls      = data?.data;
  const students = cls?.students ?? [];

  const [cancelDate,    setCancelDate]    = useState(TODAY);
  const [cancelShowing, setCancelShowing] = useState(false);
  const [cancelSaving,  setCancelSaving]  = useState(false);
  const [cancelMsg,     setCancelMsg]     = useState('');

  async function handleCancelSession() {
    setCancelSaving(true); setCancelMsg('');
    try {
      const res  = await fetch('/api/schedule', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ classId: Number(id), date: cancelDate, type: 'cancelled' }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setCancelMsg(`✓ Đã đánh dấu nghỉ ngày ${cancelDate}`);
      setCancelShowing(false);
      setTimeout(() => setCancelMsg(''), 4000);
    } catch (e) {
      setCancelMsg(e.message || 'Thất bại');
    } finally {
      setCancelSaving(false);
    }
  }

  function setTab(t) {
    router.replace(`/teacher/classes/${id}?tab=${t}`);
  }

  if (isLoading) {
    return <DashboardLayout><p style={{ color: '#94a3b8', fontSize: '0.875rem' }}>Đang tải...</p></DashboardLayout>;
  }

  if (!cls) {
    return (
      <DashboardLayout>
        <p style={{ color: '#dc2626' }}>Không tìm thấy lớp.</p>
        <Link href="/teacher" style={{ color: 'var(--blue-primary)', fontSize: '0.875rem' }}>← Quay lại</Link>
      </DashboardLayout>
    );
  }

  const lvl = lvlStyle(cls.level);

  const TABS = [
    { key: 'overview',   label: 'Tổng kết' },
    { key: 'attendance', label: 'Điểm danh' },
    { key: 'grid',       label: 'Bảng ĐD' },
    { key: 'scores',     label: 'Nhập điểm' },
    { key: 'feedback',   label: 'Nhận xét buổi' },
  ];

  return (
    <DashboardLayout>
      {/* Breadcrumb */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem', fontSize: '0.875rem', color: '#64748b' }}>
        <Link href="/teacher" style={{ color: 'var(--blue-primary)' }}>Lớp của tôi</Link>
        <span>›</span>
        <span>{cls.name}</span>
      </div>

      {/* Header card */}
      <div className="card" style={{ marginBottom: '1.25rem' }}>
        <div className="card-body">
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '1rem', flexWrap: 'wrap' }}>
            <div style={{ flex: '1 1 auto' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '0.5rem' }}>
                <h1 className="text-2xl font-bold" style={{ color: 'var(--blue-primary)', margin: 0 }}>{cls.name}</h1>
                {cls.level && (
                  <span style={{
                    display: 'inline-block', background: lvl.bg, color: lvl.color,
                    border: `1px solid ${lvl.border}`, padding: '2px 12px',
                    borderRadius: '999px', fontWeight: 600, fontSize: '0.8rem',
                  }}>
                    {cls.level}
                  </span>
                )}
              </div>
              <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap', fontSize: '0.875rem', color: '#475569' }}>
                {cls.course_type  && <span>Khoá: <strong>{cls.course_type}</strong></span>}
                {cls.schedule_text && <span>Lịch: <strong>{cls.schedule_text}</strong></span>}
              </div>
            </div>
            <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'flex-start' }}>
              {[
                { label: 'Học viên',      value: students.length,            bg: '#dbeafe', color: '#1e40af' },
                { label: 'Buổi kế hoạch', value: cls.total_sessions ?? '—',  bg: '#d1fae5', color: '#065f46' },
              ].map(({ label, value, bg, color }) => (
                <div key={label} style={{ background: bg, borderRadius: '8px', padding: '0.5rem 1rem', minWidth: '100px', textAlign: 'center' }}>
                  <p style={{ fontSize: '0.65rem', color, fontWeight: 700, marginBottom: 2 }}>{label.toUpperCase()}</p>
                  <p style={{ fontSize: '1.25rem', fontWeight: 700, color, margin: 0 }}>{value}</p>
                </div>
              ))}

              {/* Quick: đánh dấu nghỉ buổi */}
              <div style={{ position: 'relative' }}>
                <button
                  onClick={() => setCancelShowing((v) => !v)}
                  style={{
                    padding: '0.5rem 0.875rem', borderRadius: '8px', cursor: 'pointer', fontSize: '0.8rem', fontWeight: 600,
                    border: '1px solid #fcd34d', background: '#fffbeb', color: '#92400e',
                  }}
                >
                  Nghỉ buổi
                </button>
                {cancelShowing && (
                  <div style={{
                    position: 'absolute', right: 0, top: 'calc(100% + 6px)', zIndex: 50,
                    background: '#fff', border: '1px solid #e2e8f0', borderRadius: '10px',
                    padding: '0.875rem 1rem', minWidth: '240px', boxShadow: '0 4px 16px rgba(0,0,0,0.12)',
                  }}>
                    <p style={{ fontWeight: 700, fontSize: '0.85rem', color: '#374151', marginBottom: '0.5rem' }}>Đánh dấu buổi nghỉ</p>
                    <input
                      type="date" value={cancelDate}
                      onChange={(e) => setCancelDate(e.target.value)}
                      style={{ width: '100%', padding: '0.4rem 0.75rem', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '0.875rem', boxSizing: 'border-box', marginBottom: '0.625rem' }}
                    />
                    {cancelMsg && (
                      <p style={{ fontSize: '0.8rem', marginBottom: '0.5rem', color: cancelMsg.startsWith('✓') ? '#166534' : '#dc2626' }}>{cancelMsg}</p>
                    )}
                    <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                      <button onClick={() => setCancelShowing(false)} style={{ padding: '0.35rem 0.75rem', border: '1px solid #e2e8f0', borderRadius: '6px', background: '#fff', cursor: 'pointer', fontSize: '0.8rem' }}>Huỷ</button>
                      <button onClick={handleCancelSession} disabled={cancelSaving} style={{ padding: '0.35rem 0.875rem', border: 'none', borderRadius: '6px', background: '#f59e0b', color: '#fff', cursor: 'pointer', fontWeight: 700, fontSize: '0.8rem' }}>
                        {cancelSaving ? 'Đang lưu...' : 'Xác nhận nghỉ'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Tab navigation */}
      <div className="flex gap-3 mb-6">
        {TABS.map((t) => (
          <button
            key={t.key}
            className="btn"
            style={{
              background: activeTab === t.key ? 'var(--blue-primary)' : '#e2ecf3',
              color:      activeTab === t.key ? '#fff' : '#374151',
            }}
            onClick={() => setTab(t.key)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {activeTab === 'overview'   && <OverviewTab students={students} />}
      {activeTab === 'attendance' && <AttendanceTab classId={id} students={students} />}
      {activeTab === 'grid'       && <AttendanceGridTab classId={id} />}
      {activeTab === 'scores'     && <ScoresTab students={students} />}
      {activeTab === 'feedback'   && <SessionFeedbackTab classId={id} />}
    </DashboardLayout>
  );
}
