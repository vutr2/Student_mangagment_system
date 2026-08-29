'use client';

import { useState, useEffect, Fragment } from 'react';
import Link from 'next/link';
import DashboardLayout from '@/components/layout/DashboardLayout';
import Modal from '@/components/ui/Modal';
import { useFetch } from '@/hooks/useFetch';
import { useAuth } from '@/hooks/useAuth';

const SKILLS = [
  { key: 'listening', label: 'Nghe' },
  { key: 'speaking',  label: 'Nói' },
  { key: 'reading',   label: 'Đọc' },
  { key: 'writing',   label: 'Viết' },
  { key: 'overall',   label: 'Overall' },
];

const SKILL_LABELS = { listening: 'Listening', speaking: 'Speaking', reading: 'Reading', writing: 'Writing', overall: 'Overall' };
const TYPE_LABELS  = { mini: 'Mini Test', full: 'Full Test' };


function formatDate(dateStr) {
  if (!dateStr) return '—';
  const [, m, d] = dateStr.split('-');
  return `${d}/${m}`;
}

function PassBadge({ rate }) {
  if (rate === null) return <span style={{ color: '#94a3b8', fontSize: '0.8rem' }}>Chưa có</span>;
  const color = rate >= 70 ? '#166534' : rate >= 50 ? '#92400e' : '#b91c1c';
  const bg    = rate >= 70 ? '#d1fae5' : rate >= 50 ? '#fef3c7' : '#fee2e2';
  return (
    <span style={{ background: bg, color, padding: '2px 8px', borderRadius: '999px', fontSize: '0.78rem', fontWeight: 700 }}>
      {rate}%
    </span>
  );
}

// ─── Create Test Modal ────────────────────────────────────────────────────────
function CreateTestModal({ isOpen, onClose, classId, onCreated }) {
  const EMPTY = { name: '', type: 'mini', skill: '', date: new Date().toISOString().split('T')[0], pass_score: '5.0' };
  const [form, setForm]     = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [err, setErr]       = useState('');

  useEffect(() => { if (isOpen) { setForm(EMPTY); setErr(''); } }, [isOpen]);

  async function handleSave() {
    if (!form.name || !form.date) { setErr('Vui lòng điền tên và ngày.'); return; }
    setSaving(true); setErr('');
    try {
      const res  = await fetch('/api/tests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          classId: Number(classId),
          name: form.name,
          type: form.type,
          skill: form.skill || null,
          date: form.date,
          pass_score: Number(form.pass_score),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      onCreated();
      onClose();
    } catch (e) {
      setErr(e.message || 'Tạo thất bại');
    } finally {
      setSaving(false);
    }
  }

  const f = (field) => (e) => setForm((p) => ({ ...p, [field]: e.target.value }));

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Tạo bài kiểm tra">
      <div className="input-group">
        <label>Tên bài *</label>
        <input type="text" value={form.name} onChange={f('name')} placeholder="VD: Mini Test Listening 1" />
      </div>
      <div style={{ display: 'flex', gap: '0.75rem' }}>
        <div className="input-group" style={{ flex: 1 }}>
          <label>Loại *</label>
          <select value={form.type} onChange={f('type')}>
            <option value="mini">Mini Test</option>
            <option value="full">Full Test</option>
          </select>
        </div>
        <div className="input-group" style={{ flex: 1 }}>
          <label>Kỹ năng</label>
          <select value={form.skill} onChange={f('skill')}>
            <option value="">— Tổng hợp —</option>
            {SKILLS.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
          </select>
        </div>
      </div>
      <div style={{ display: 'flex', gap: '0.75rem' }}>
        <div className="input-group" style={{ flex: 1 }}>
          <label>Ngày thi *</label>
          <input type="date" value={form.date} onChange={f('date')} />
        </div>
        <div className="input-group" style={{ flex: 1 }}>
          <label>Điểm đạt (0–9)</label>
          <input type="number" min="0" max="9" step="0.5" value={form.pass_score} onChange={f('pass_score')} />
        </div>
      </div>
      {err && <p style={{ color: '#dc2626', fontSize: '0.875rem', marginBottom: '0.5rem' }}>{err}</p>}
      <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
        <button onClick={onClose} style={{ padding: '0.5rem 1rem', border: '1px solid #e2e8f0', borderRadius: '6px', background: '#fff', cursor: 'pointer' }}>Huỷ</button>
        <button className="btn btn-secondary" onClick={handleSave} disabled={saving}>{saving ? 'Đang tạo...' : 'Tạo bài KT'}</button>
      </div>
    </Modal>
  );
}

// ─── Score Entry View ─────────────────────────────────────────────────────────
const SKILL_COMMENT_KEYS = ['listening', 'speaking', 'reading', 'writing'];

function TestScoreEntry({ test, onBack }) {
  const { data, isLoading, mutate } = useFetch(`/api/tests/${test.id}/results`);
  const [localMap,  setLocalMap]  = useState({});
  const [expanded,  setExpanded]  = useState({});
  const [saving,    setSaving]    = useState(false);
  const [msg,       setMsg]       = useState('');

  useEffect(() => {
    if (!data?.students) return;
    const m = {};
    data.students.forEach((s) => {
      m[s.student_id] = {
        score:         s.score ?? '',
        note:          s.note ?? '',
        skillComments: s.skill_comments ?? {},
      };
    });
    setLocalMap(m);
  }, [data]);

  function updateCell(studentId, field, value) {
    setLocalMap((m) => ({ ...m, [studentId]: { ...m[studentId], [field]: value } }));
  }
  function updateSkillComment(studentId, skill, value) {
    setLocalMap((m) => ({
      ...m,
      [studentId]: {
        ...m[studentId],
        skillComments: { ...m[studentId]?.skillComments, [skill]: value },
      },
    }));
  }
  function toggleExpand(studentId) {
    setExpanded((e) => ({ ...e, [studentId]: !e[studentId] }));
  }

  async function handleSave() {
    const students = data?.students ?? [];
    const results  = students.map((s) => ({
      studentId:     s.student_id,
      score:         localMap[s.student_id]?.score !== '' ? localMap[s.student_id]?.score : null,
      note:          localMap[s.student_id]?.note || null,
      skillComments: localMap[s.student_id]?.skillComments || {},
    }));
    setSaving(true); setMsg('');
    try {
      const res  = await fetch(`/api/tests/${test.id}/results`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ results }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setMsg(`✓ Đã lưu ${json.saved} bản ghi`);
      mutate();
      setTimeout(() => setMsg(''), 3000);
    } catch (e) {
      setMsg(e.message || 'Lưu thất bại');
    } finally {
      setSaving(false);
    }
  }

  const students = data?.students ?? [];
  const info     = data?.test;

  return (
    <div className="card">
      <div className="card-header" style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
        <button onClick={onBack} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--blue-primary)', fontWeight: 600, fontSize: '0.9rem', padding: 0 }}>
          ← Quay lại
        </button>
        <div style={{ flex: 1 }}>
          <span style={{ fontWeight: 700, color: 'var(--blue-primary)' }}>{test.name}</span>
          <span style={{ fontSize: '0.8rem', color: '#64748b', marginLeft: '0.5rem' }}>
            · Pass: {test.pass_score} · {formatDate(test.date)}
          </span>
        </div>
        {info && <PassBadge rate={info.pass_rate} />}
      </div>
      <div className="card-body p-0">
        {isLoading && <p style={{ padding: '1rem', color: '#94a3b8' }}>Đang tải...</p>}
        {!isLoading && students.length === 0 && <p style={{ padding: '1rem', color: '#94a3b8', fontSize: '0.875rem' }}>Lớp chưa có học sinh nào.</p>}
        {students.length > 0 && (
          <>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem' }}>
                <thead>
                  <tr style={{ background: '#f0f6fb' }}>
                    <th style={thStyle}>Học sinh</th>
                    <th style={{ ...thStyle, width: '100px' }}>Điểm (0–9)</th>
                    <th style={thStyle}>Ghi chú chung</th>
                    <th style={{ ...thStyle, textAlign: 'center' }}>Đạt?</th>
                    <th style={{ ...thStyle, width: '120px' }}>Nhận xét kỹ năng</th>
                  </tr>
                </thead>
                <tbody>
                  {students.map((s, idx) => {
                    const row    = localMap[s.student_id] ?? { score: '', note: '', skillComments: {} };
                    const score  = row.score !== '' && row.score !== null ? Number(row.score) : null;
                    const passed = score !== null ? score >= Number(test.pass_score) : null;
                    const isExp  = !!expanded[s.student_id];
                    const hasSkillNotes = SKILL_COMMENT_KEYS.some((sk) => row.skillComments?.[sk]?.trim());
                    return (
                      <Fragment key={s.student_id}>
                        <tr style={{ background: isExp ? '#f0f6fb' : idx % 2 === 0 ? '#fff' : '#f8fafc' }}>
                          <td style={tdStyle}><span style={{ fontWeight: 600 }}>{s.student_name}</span></td>
                          <td style={tdStyle}>
                            <input
                              type="number" min="0" max="9" step="0.5"
                              value={row.score ?? ''}
                              onChange={(e) => updateCell(s.student_id, 'score', e.target.value)}
                              placeholder="—"
                              style={{ width: '70px', padding: '4px 6px', border: '1px solid #cbd5e1', borderRadius: '5px', fontSize: '0.875rem', textAlign: 'center' }}
                            />
                          </td>
                          <td style={tdStyle}>
                            <input
                              type="text"
                              value={row.note ?? ''}
                              onChange={(e) => updateCell(s.student_id, 'note', e.target.value)}
                              placeholder="Ghi chú..."
                              style={{ width: '160px', padding: '4px 8px', border: '1px solid #cbd5e1', borderRadius: '5px', fontSize: '0.875rem' }}
                            />
                          </td>
                          <td style={{ ...tdStyle, textAlign: 'center' }}>
                            {passed === null ? <span style={{ color: '#cbd5e1' }}>—</span>
                              : passed
                                ? <span style={{ color: '#166534', fontWeight: 700 }}>✓</span>
                                : <span style={{ color: '#b91c1c', fontWeight: 700 }}>✗</span>}
                          </td>
                          <td style={{ ...tdStyle, textAlign: 'center' }}>
                            <button
                              onClick={() => toggleExpand(s.student_id)}
                              title="Nhận xét từng kỹ năng"
                              style={{
                                padding: '3px 10px', borderRadius: '5px', cursor: 'pointer', fontSize: '0.75rem',
                                border: `1px solid ${hasSkillNotes ? '#a5b4fc' : '#e2e8f0'}`,
                                background: hasSkillNotes ? '#eef2ff' : '#f8fafc',
                                color: hasSkillNotes ? '#4338ca' : '#64748b',
                                fontWeight: hasSkillNotes ? 700 : 400,
                              }}
                            >
                              {isExp ? '▲' : '▼'} {hasSkillNotes ? 'Có nhận xét' : 'Kỹ năng'}
                            </button>
                          </td>
                        </tr>
                        {isExp && (
                          <tr style={{ background: '#f0f6fb' }}>
                            <td colSpan={5} style={{ padding: '0.625rem 1rem 0.875rem', borderBottom: '1px solid #e2e8f0' }}>
                              <p style={{ fontSize: '0.7rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.5rem' }}>
                                Nhận xét từng kỹ năng — {s.student_name}
                              </p>
                              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,1fr)', gap: '0.5rem' }}>
                                {SKILL_COMMENT_KEYS.map((sk) => (
                                  <div key={sk}>
                                    <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 600, color: '#475569', marginBottom: '2px' }}>
                                      {SKILL_LABELS[sk]}
                                    </label>
                                    <input
                                      type="text"
                                      value={row.skillComments?.[sk] ?? ''}
                                      onChange={(e) => updateSkillComment(s.student_id, sk, e.target.value)}
                                      placeholder={`Nhận xét ${SKILL_LABELS[sk]}...`}
                                      style={{ width: '100%', padding: '4px 8px', border: '1px solid #cbd5e1', borderRadius: '5px', fontSize: '0.8rem', boxSizing: 'border-box' }}
                                    />
                                  </div>
                                ))}
                              </div>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div style={{ padding: '1rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
              <button className="btn btn-secondary" onClick={handleSave} disabled={saving}>
                {saving ? 'Đang lưu...' : 'Lưu điểm'}
              </button>
              {msg && <span style={{ fontSize: '0.875rem', color: msg.startsWith('✓') ? '#166534' : '#dc2626' }}>{msg}</span>}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ─── Tests List ───────────────────────────────────────────────────────────────
function TestsTab({ myClasses }) {
  const [testClassId,  setTestClassId]  = useState('');
  const [modalOpen,    setModalOpen]    = useState(false);
  const [selectedTest, setSelectedTest] = useState(null);

  const { data: testsData, isLoading, mutate } = useFetch(testClassId ? `/api/tests?classId=${testClassId}` : null);
  const tests = testsData?.data ?? [];

  function handleCreated() { mutate(); }

  if (selectedTest) {
    return (
      <>
        <TestScoreEntry test={selectedTest} onBack={() => setSelectedTest(null)} />
        <CreateTestModal isOpen={false} onClose={() => {}} classId={testClassId} onCreated={handleCreated} />
      </>
    );
  }

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
        <select
          value={testClassId}
          onChange={(e) => { setTestClassId(e.target.value); setSelectedTest(null); }}
          style={{ padding: '0.4rem 0.75rem', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '0.875rem' }}
        >
          <option value="">Chọn lớp...</option>
          {myClasses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        {testClassId && (
          <button className="btn btn-secondary" style={{ padding: '0.4rem 0.875rem', fontSize: '0.875rem' }} onClick={() => setModalOpen(true)}>
            + Tạo bài KT
          </button>
        )}
      </div>

      {!testClassId && <p style={{ color: '#94a3b8', fontSize: '0.875rem' }}>Chọn lớp để xem danh sách bài kiểm tra.</p>}

      {testClassId && isLoading && <p style={{ color: '#94a3b8' }}>Đang tải...</p>}

      {testClassId && !isLoading && tests.length === 0 && (
        <p style={{ color: '#94a3b8', fontSize: '0.875rem' }}>Chưa có bài kiểm tra nào. Nhấn "+ Tạo bài KT" để bắt đầu.</p>
      )}

      {tests.length > 0 && (
        <div className="card">
          <div className="card-body p-0">
            <div className="table-wrapper">
              <table className="table" style={{ fontSize: '0.85rem' }}>
                <thead>
                  <tr>
                    <th>Bài kiểm tra</th>
                    <th>Loại</th>
                    <th>Kỹ năng</th>
                    <th>Ngày</th>
                    <th style={{ textAlign: 'center' }}>Đã nhập</th>
                    <th style={{ textAlign: 'center' }}>% Đạt</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {tests.map((t) => (
                    <tr key={t.id}>
                      <td style={{ fontWeight: 600 }}>{t.name}</td>
                      <td>
                        <span style={{ background: t.type === 'full' ? '#ede9fe' : '#dbeafe', color: t.type === 'full' ? '#5b21b6' : '#1e40af', padding: '2px 8px', borderRadius: '999px', fontSize: '0.75rem', fontWeight: 600 }}>
                          {TYPE_LABELS[t.type]}
                        </span>
                      </td>
                      <td style={{ color: '#64748b' }}>{t.skill ? SKILL_LABELS[t.skill] : '—'}</td>
                      <td style={{ color: '#475569' }}>{formatDate(t.date)}</td>
                      <td style={{ textAlign: 'center', color: '#64748b', fontSize: '0.8rem' }}>{t.entered}/{t.total}</td>
                      <td style={{ textAlign: 'center' }}><PassBadge rate={t.pass_rate} /></td>
                      <td>
                        <button
                          onClick={() => setSelectedTest(t)}
                          style={{ padding: '3px 10px', border: '1px solid #cbd5e1', borderRadius: '5px', fontSize: '0.75rem', cursor: 'pointer', color: 'var(--blue-primary)', background: '#fff' }}
                        >
                          Nhập điểm
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      <CreateTestModal isOpen={modalOpen} onClose={() => setModalOpen(false)} classId={testClassId} onCreated={handleCreated} />
    </>
  );
}

// ─── My Classes Tab ───────────────────────────────────────────────────────────
function MyClassesTab({ myClasses }) {
  const todayDow = new Date().getDay();

  if (myClasses.length === 0) {
    return <p style={{ color: '#94a3b8', fontSize: '0.875rem' }}>Bạn chưa được phân công lớp nào.</p>;
  }

  return (
    <div className="card">
      <div className="table-wrapper">
        <table className="table" style={{ fontSize: '0.875rem' }}>
          <thead>
            <tr>
              <th style={{ width: 36 }}>#</th>
              <th>Tên lớp</th>
              <th>Trình độ</th>
              <th>Lịch học</th>
              <th>Loại khoá</th>
              <th style={{ textAlign: 'center' }}>Số buổi</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {myClasses.map((c, i) => {
              let isToday = false;
              try { isToday = JSON.parse(c.schedule_days ?? '[]').map(Number).includes(todayDow); } catch {}
              return (
                <tr key={c.id} style={{ background: isToday ? '#f0fdf4' : undefined }}>
                  <td style={{ color: '#94a3b8' }}>{i + 1}</td>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                      <Link
                        href={`/teacher/classes/${c.id}`}
                        style={{ color: 'var(--blue-primary)', fontWeight: 600, textDecoration: 'underline' }}
                      >
                        {c.name}
                      </Link>
                      {c.teacher_role === 'assistant' && (
                        <span style={{ background: '#f3e8ff', color: '#6b21a8', padding: '1px 7px', borderRadius: '999px', fontSize: '0.68rem', fontWeight: 700 }}>
                          GV phụ
                        </span>
                      )}
                      {isToday && (
                        <span style={{ background: '#dcfce7', color: '#166534', padding: '1px 7px', borderRadius: '999px', fontSize: '0.68rem', fontWeight: 700 }}>
                          Hôm nay
                        </span>
                      )}
                    </div>
                  </td>
                  <td>
                    {c.level
                      ? <span style={{ background: '#dbeafe', color: '#1e40af', padding: '1px 8px', borderRadius: '999px', fontSize: '0.72rem', fontWeight: 600 }}>{c.level}</span>
                      : <span style={{ color: '#cbd5e1' }}>—</span>}
                  </td>
                  <td style={{ color: '#64748b' }}>{c.schedule_text ?? '—'}</td>
                  <td style={{ color: '#64748b' }}>{c.course_type ?? '—'}</td>
                  <td style={{ textAlign: 'center', color: '#475569' }}>{c.total_sessions ?? '—'}</td>
                  <td>
                    {isToday && (
                      <Link
                        href={`/teacher/classes/${c.id}?tab=attendance`}
                        style={{ display: 'inline-block', padding: '0.25rem 0.65rem', border: '1px solid #bbf7d0', borderRadius: '6px', fontSize: '0.75rem', color: '#166534', background: '#f0fdf4', fontWeight: 600, whiteSpace: 'nowrap', textDecoration: 'none' }}
                      >
                        Điểm danh →
                      </Link>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ─── Teacher Feedback Tab ────────────────────────────────────────────────────
function TeacherFeedbackTab({ myClasses }) {
  const [fbClassId, setFbClassId] = useState('');

  const url = fbClassId
    ? `/api/student-feedback?classId=${fbClassId}`
    : '/api/student-feedback';

  const { data: feedbackData, isLoading } = useFetch(url);
  const feedback = feedbackData?.data ?? [];

  function fmtDate(str) {
    if (!str) return '—';
    const [date] = str.split('T');
    const [, m, d] = date.split('-');
    return `${d}/${m}`;
  }

  return (
    <>
      <div style={{ marginBottom: '1rem' }}>
        <select
          value={fbClassId}
          onChange={(e) => setFbClassId(e.target.value)}
          style={{ padding: '0.4rem 0.75rem', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '0.875rem' }}
        >
          <option value="">Tất cả lớp của tôi</option>
          {myClasses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>

      {isLoading && <p style={{ color: '#94a3b8', fontSize: '0.875rem' }}>Đang tải...</p>}

      {!isLoading && feedback.length === 0 && (
        <p style={{ color: '#94a3b8', fontSize: '0.875rem' }}>Chưa có phản hồi nào từ học viên.</p>
      )}

      {feedback.length > 0 && (
        <div className="card">
          <div className="card-body p-0">
            {feedback.map((f) => (
              <div key={f.id} style={{ padding: '0.875rem 1.25rem', borderBottom: '1px solid #f1f5f9' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px', flexWrap: 'wrap', gap: '4px' }}>
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    <span style={{ fontWeight: 600, fontSize: '0.875rem', color: '#1e293b' }}>{f.student_name}</span>
                    <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>{f.class_name}</span>
                  </div>
                  <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>{fmtDate(f.created_at)}</span>
                </div>
                <p style={{ fontSize: '0.875rem', color: '#475569', margin: 0 }}>{f.message}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      <p style={{ marginTop: '0.75rem', fontSize: '0.75rem', color: '#94a3b8' }}>
        Chỉ hiện phản hồi học viên đã cho phép giáo viên xem.
      </p>
    </>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function TeacherPage() {
  const { user } = useAuth();
  const [activeSection, setActiveSection] = useState('classes');

  const { data: classesData } = useFetch(user ? `/api/classes/list?teacherId=${user.id}` : null);
  const myClasses = classesData?.data ?? [];

  // Hours summary (current month)
  const currentMonth = new Date().toISOString().slice(0, 7); // YYYY-MM
  const { data: timecardData } = useFetch(user ? `/api/teacher/timecards?month=${currentMonth}` : null);
  const timecardSummary = timecardData?.summary ?? null;


  const TABS = [
    { key: 'classes',  label: 'Lớp của tôi' },
    { key: 'tests',    label: 'Bài kiểm tra' },
    { key: 'feedback', label: 'Phản hồi' },
  ];

  return (
    <DashboardLayout>
      <h1 className="text-2xl font-bold mb-1" style={{ color: 'var(--blue-primary)' }}>
        Teacher Dashboard
      </h1>
      {user && (
        <p className="text-sm text-gray-500 mb-4">
          {user.name ?? user.username} &mdash; {myClasses.length} lớp đang dạy
        </p>
      )}

      {/* Hours summary widget */}
      {timecardSummary && (
        <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '1.5rem', flexWrap: 'wrap' }}>
          {[
            { label: 'Giờ đã duyệt tháng này', value: `${timecardSummary.totalConfirmedHours}h`, color: '#065f46', bg: '#d1fae5' },
            { label: 'Giờ chờ duyệt', value: `${timecardSummary.totalSubmittedHours}h`, color: '#92400e', bg: '#fef3c7' },
            { label: 'Buổi đã xác nhận', value: timecardSummary.count, color: '#1e40af', bg: '#dbeafe' },
          ].map(({ label, value, color, bg }) => (
            <div key={label} style={{ background: bg, borderRadius: '8px', padding: '0.625rem 1rem', minWidth: '140px' }}>
              <p style={{ fontSize: '0.7rem', color, fontWeight: 700, marginBottom: 2 }}>{label.toUpperCase()}</p>
              <p style={{ fontSize: '1.25rem', fontWeight: 700, color, margin: 0 }}>{value}</p>
            </div>
          ))}
        </div>
      )}

      {myClasses.length === 0 && (
        <div className="card max-w-md">
          <div className="card-body">
            <p className="text-sm text-gray-500">Bạn chưa được phân công lớp nào.</p>
          </div>
        </div>
      )}

      {myClasses.length > 0 && (
        <>
          {/* Tabs */}
          <div className="flex gap-3 mb-6">
            {TABS.map((tab) => (
              <button
                key={tab.key}
                className="btn"
                style={{
                  background: activeSection === tab.key ? 'var(--blue-primary)' : '#e2ecf3',
                  color: activeSection === tab.key ? '#fff' : '#374151',
                }}
                onClick={() => setActiveSection(tab.key)}>
                {tab.label}
              </button>
            ))}
          </div>

          {activeSection === 'classes'    && <MyClassesTab myClasses={myClasses} />}
          {activeSection === 'tests'      && <TestsTab myClasses={myClasses} />}

          {/* Feedback */}
          {activeSection === 'feedback' && <TeacherFeedbackTab myClasses={myClasses} />}
        </>
      )}
    </DashboardLayout>
  );
}

const thStyle = {
  padding: '10px 12px',
  textAlign: 'left',
  fontWeight: 600,
  fontSize: '0.8rem',
  color: '#1a5f8e',
  borderBottom: '2px solid #dbeafe',
  whiteSpace: 'nowrap',
};

const tdStyle = {
  padding: '8px 12px',
  borderBottom: '1px solid #f1f5f9',
  verticalAlign: 'middle',
};
