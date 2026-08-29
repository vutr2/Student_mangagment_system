'use client';

import { useState, useEffect } from 'react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import ScoreTable from '@/components/features/score/ScoreTable';
import BannerBar from '@/components/features/banners/BannerBar';
import PopupBanner from '@/components/features/banners/PopupBanner';
import { useFetch } from '@/hooks/useFetch';

// ─── Helpers ─────────────────────────────────────────────────────────────────
function formatDate(dateStr) {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('vi-VN');
}

function fmtDate(str) {
  if (!str) return '—';
  const [, m, d] = str.split('-');
  return `${d}/${m}`;
}

function scoreColor(s) {
  if (s === null || s === undefined) return '#94a3b8';
  if (s >= 7) return '#16a34a';
  if (s >= 5.5) return 'var(--blue-primary)';
  return '#dc2626';
}

function getCurrentMonth() {
  const n = new Date();
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}`;
}

function getLast6Months() {
  const months = [];
  const now = new Date();
  for (let i = 0; i < 6; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  }
  return months;
}

function monthLabel(m) {
  const [y, mo] = m.split('-');
  return `T${parseInt(mo, 10)}/${y}`;
}

// ─── Tab: Tổng quan ───────────────────────────────────────────────────────────
function OverviewTab({ child }) {
  const currentMonth = getCurrentMonth();
  const { data: attData } = useFetch(`/api/parent/attendance?studentId=${child.id}&month=${currentMonth}`);
  const { data: scoresData } = useFetch(`/api/scores/list?studentId=${child.id}`);

  const summary      = attData?.summary ?? null;
  const scores       = scoresData?.data ?? [];
  const latestBySkill = {};
  scores.forEach((s) => {
    if (!(s.skill in latestBySkill)) latestBySkill[s.skill] = s.score;
  });

  const SKILLS = [
    { key: 'listening', label: 'Nghe' },
    { key: 'speaking',  label: 'Nói' },
    { key: 'reading',   label: 'Đọc' },
    { key: 'writing',   label: 'Viết' },
    { key: 'overall',   label: 'Overall' },
  ];

  const attendPct = summary && summary.total > 0
    ? Math.round((summary.present_count / summary.total) * 100)
    : null;

  return (
    <div style={{ display: 'grid', gap: '1rem' }}>
      {/* Child info card */}
      <div className="card">
        <div className="card-header"><h3>Thông tin học sinh</h3></div>
        <div className="card-body">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '1rem', fontSize: '0.875rem' }}>
            {[
              { label: 'Họ tên',      value: child.name },
              { label: 'Ngày sinh',   value: formatDate(child.dob) },
              { label: 'Mã học viên', value: child.child_code },
              { label: 'Lớp',         value: child.class_name !== '—' ? child.class_name : 'Chưa có lớp' },
              child.class_level   ? { label: 'Trình độ',  value: child.class_level }   : null,
              child.teacher_name  ? { label: 'Giáo viên', value: child.teacher_name }  : null,
              child.schedule_text ? { label: 'Lịch học',  value: child.schedule_text } : null,
            ].filter(Boolean).map(({ label, value }) => (
              <div key={label}>
                <p style={{ fontSize: '0.72rem', color: '#94a3b8', fontWeight: 700, marginBottom: 2 }}>{label.toUpperCase()}</p>
                <p style={{ color: '#1e293b', fontWeight: label === 'Họ tên' ? 600 : 400 }}>{value}</p>
              </div>
            ))}
          </div>

          {child.goal && (
            <div style={{ marginTop: '1rem', padding: '0.625rem 0.875rem', background: '#f0f9ff', borderRadius: '8px', borderLeft: '3px solid var(--blue-primary)' }}>
              <p style={{ fontSize: '0.72rem', color: '#94a3b8', fontWeight: 700, marginBottom: 2 }}>MỤC TIÊU</p>
              <p style={{ fontSize: '0.875rem', color: '#1e293b' }}>{child.goal}</p>
            </div>
          )}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
        {/* Attendance card */}
        <div className="card">
          <div className="card-header"><h3>Điểm danh tháng {monthLabel(currentMonth)}</h3></div>
          <div className="card-body">
            {!summary ? (
              <p style={{ color: '#94a3b8', fontSize: '0.875rem' }}>Chưa có dữ liệu.</p>
            ) : summary.total === 0 ? (
              <p style={{ color: '#94a3b8', fontSize: '0.875rem' }}>Chưa có buổi nào tháng này.</p>
            ) : (
              <>
                <p style={{ fontSize: '1.5rem', fontWeight: 700, color: attendPct >= 80 ? '#16a34a' : '#92400e' }}>
                  {summary.present_count}/{summary.total}
                  <span style={{ fontSize: '0.875rem', fontWeight: 400, color: '#64748b', marginLeft: '6px' }}>buổi có mặt</span>
                </p>
                <div style={{ background: '#e2e8f0', borderRadius: '999px', height: '8px', marginTop: '0.75rem' }}>
                  <div style={{ background: attendPct >= 80 ? '#16a34a' : '#f59e0b', borderRadius: '999px', height: '8px', width: `${attendPct}%`, transition: 'width 0.3s' }} />
                </div>
                <p style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '4px' }}>{attendPct}% tỷ lệ tham dự</p>
                {summary.absent_count > 0 && (
                  <p style={{ fontSize: '0.75rem', color: '#dc2626', marginTop: '2px' }}>Vắng {summary.absent_count} buổi</p>
                )}
              </>
            )}
          </div>
        </div>

        {/* Latest scores card */}
        <div className="card">
          <div className="card-header"><h3>Điểm hiện tại</h3></div>
          <div className="card-body">
            {scores.length === 0 ? (
              <p style={{ color: '#94a3b8', fontSize: '0.875rem' }}>Chưa có điểm.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {SKILLS.map(({ key, label }) => {
                  const score = latestBySkill[key] ?? null;
                  return (
                    <div key={key} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.8rem', color: '#64748b' }}>{label}</span>
                      <span style={{ fontWeight: 700, fontSize: '0.9rem', color: scoreColor(score) }}>
                        {score !== null ? score : '—'}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Tab: Kết quả học tập ─────────────────────────────────────────────────────
function AcademicsTab({ child }) {
  const [attMonth, setAttMonth] = useState(getCurrentMonth());

  const { data: scoresData }  = useFetch(`/api/scores/list?studentId=${child.id}`);
  const { data: testsData }   = useFetch(`/api/parent/tests?studentId=${child.id}`);
  const { data: attData }     = useFetch(`/api/parent/attendance?studentId=${child.id}&month=${attMonth}`);

  const tests      = testsData?.data ?? [];
  const attRecords = attData?.data ?? [];
  const attSummary = attData?.summary ?? null;

  const TYPE_LABELS = { mini: 'Mini Test', full: 'Full Test' };

  return (
    <div style={{ display: 'grid', gap: '1.25rem' }}>
      {/* Scores */}
      <div className="card">
        <div className="card-header"><h3>Bảng điểm</h3></div>
        <div className="card-body p-0">
          {scoresData?.data?.length > 0 ? (
            <ScoreTable data={scoresData.data} />
          ) : (
            <p className="p-4 text-sm" style={{ color: '#94a3b8' }}>Chưa có điểm.</p>
          )}
        </div>
      </div>

      {/* Tests */}
      <div className="card">
        <div className="card-header"><h3>Kết quả kiểm tra</h3></div>
        <div className="card-body p-0">
          {tests.length === 0 ? (
            <p className="p-4 text-sm" style={{ color: '#94a3b8' }}>Chưa có bài kiểm tra.</p>
          ) : (
            <div className="table-wrapper">
              <table className="table" style={{ fontSize: '0.875rem' }}>
                <thead>
                  <tr>
                    <th>Bài kiểm tra</th>
                    <th>Loại</th>
                    <th>Kỹ năng</th>
                    <th>Ngày thi</th>
                    <th style={{ textAlign: 'center' }}>Điểm đạt</th>
                    <th style={{ textAlign: 'center' }}>Kết quả</th>
                  </tr>
                </thead>
                <tbody>
                  {tests.map((t) => {
                    const passed = t.my_score !== null && t.my_score >= t.pass_score;
                    return (
                      <tr key={t.id}>
                        <td style={{ fontWeight: 500 }}>{t.name}</td>
                        <td>
                          <span style={{ background: t.type === 'full' ? '#ede9fe' : '#dbeafe', color: t.type === 'full' ? '#5b21b6' : '#1e40af', padding: '2px 8px', borderRadius: '999px', fontSize: '0.75rem', fontWeight: 600 }}>
                            {TYPE_LABELS[t.type]}
                          </span>
                        </td>
                        <td style={{ color: '#64748b' }}>{t.skill_label}</td>
                        <td style={{ color: '#475569' }}>{fmtDate(t.date)}</td>
                        <td style={{ textAlign: 'center', color: '#64748b' }}>{t.pass_score}</td>
                        <td style={{ textAlign: 'center' }}>
                          {!t.has_result ? (
                            <span style={{ color: '#94a3b8', fontSize: '0.8rem' }}>Chưa có</span>
                          ) : (
                            <span style={{ fontWeight: 700, color: scoreColor(t.my_score) }}>
                              {t.my_score} {passed ? '✓' : '✗'}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Attendance detail */}
      <div className="card">
        <div className="card-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap' }}>
          <h3 style={{ margin: 0 }}>Điểm danh chi tiết</h3>
          <input
            type="month"
            value={attMonth}
            onChange={(e) => setAttMonth(e.target.value)}
            style={{ padding: '0.3rem 0.625rem', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '0.8rem' }}
          />
        </div>
        <div className="card-body">
          {attSummary && (
            <p style={{ fontSize: '0.8rem', color: '#64748b', marginBottom: '0.75rem' }}>
              Có mặt: <strong style={{ color: '#16a34a' }}>{attSummary.present_count}</strong> ·
              Vắng: <strong style={{ color: '#dc2626' }}>{attSummary.absent_count}</strong> /
              Tổng {attSummary.total} buổi
            </p>
          )}
          {attRecords.length === 0 ? (
            <p style={{ color: '#94a3b8', fontSize: '0.875rem' }}>Không có dữ liệu tháng này.</p>
          ) : (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {attRecords.map((r) => (
                <div key={r.date} style={{
                  padding: '4px 10px', borderRadius: '6px', fontSize: '0.8rem', fontWeight: 600,
                  background: r.present ? '#d1fae5' : '#fee2e2',
                  color: r.present ? '#065f46' : '#b91c1c',
                }}>
                  {fmtDate(r.date)}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Tab: Nhật ký tháng ───────────────────────────────────────────────────────
const STUDY_HOURS_OPTS = ['< 30 phút', '30–60 phút', '1–2 giờ', '> 2 giờ'];
const ATTITUDE_OPTS    = ['Rất tích cực', 'Bình thường', 'Cần nhắc nhở'];
const DIFFICULTY_OPTS  = ['Không có', 'Từ vựng', 'Ngữ pháp', 'Luyện nghe', 'Phát âm'];

function MonthlyFeedbackTab({ child }) {
  const [month, setMonth]     = useState(getCurrentMonth());
  const [editing, setEditing] = useState(false);
  const [form, setForm]       = useState({ study_hours: '', attitude: '', difficulties: '', extra_note: '' });
  const [saving, setSaving]   = useState(false);
  const [saved, setSaved]     = useState(false);

  const { data, mutate } = useFetch(`/api/parent/monthly-feedback?studentId=${child.id}&month=${month}`);
  const existing = data?.data ?? null;

  // When existing data loads, pre-fill form
  useEffect(() => {
    if (existing) {
      setForm({
        study_hours:  existing.study_hours  ?? '',
        attitude:     existing.attitude     ?? '',
        difficulties: existing.difficulties ?? '',
        extra_note:   existing.extra_note   ?? '',
      });
      setEditing(false);
    } else {
      setForm({ study_hours: '', attitude: '', difficulties: '', extra_note: '' });
      setEditing(true);
    }
  }, [existing, month]);

  async function handleSave() {
    setSaving(true); setSaved(false);
    try {
      const res = await fetch('/api/parent/monthly-feedback', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ studentId: child.id, month, ...form }),
      });
      if (!res.ok) throw new Error((await res.json()).error);
      mutate();
      setEditing(false);
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } finally {
      setSaving(false);
    }
  }

  function toggleDifficulty(opt) {
    const current = form.difficulties ? form.difficulties.split(', ') : [];
    const updated = current.includes(opt) ? current.filter((x) => x !== opt) : [...current, opt];
    setForm((f) => ({ ...f, difficulties: updated.join(', ') }));
  }

  const selectedDifficulties = form.difficulties ? form.difficulties.split(', ') : [];
  const last6 = getLast6Months();

  const radioStyle = (selected) => ({
    display: 'inline-flex', alignItems: 'center', gap: '6px',
    padding: '6px 12px', borderRadius: '999px', cursor: 'pointer', fontSize: '0.875rem',
    border: `1.5px solid ${selected ? 'var(--blue-primary)' : '#e2e8f0'}`,
    background: selected ? '#dbeafe' : '#fff',
    color: selected ? 'var(--blue-primary)' : '#475569',
    fontWeight: selected ? 600 : 400,
    userSelect: 'none',
  });

  return (
    <div style={{ display: 'grid', gap: '1rem' }}>
      {/* Month selector */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
        <input
          type="month"
          value={month}
          onChange={(e) => { setMonth(e.target.value); setEditing(false); }}
          style={{ padding: '0.4rem 0.75rem', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '0.875rem' }}
        />
        <h2 style={{ fontWeight: 700, color: 'var(--blue-primary)', margin: 0 }}>
          Nhật ký {monthLabel(month)}
        </h2>
      </div>

      {/* Form or summary */}
      <div className="card">
        <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 style={{ margin: 0 }}>
            {existing ? (editing ? 'Cập nhật nhật ký' : 'Đã điền') : 'Điền nhật ký'}
          </h3>
          {existing && !editing && (
            <button
              onClick={() => setEditing(true)}
              style={{ padding: '4px 12px', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '0.8rem', cursor: 'pointer', background: '#fff', color: 'var(--blue-primary)' }}
            >
              Cập nhật
            </button>
          )}
        </div>
        <div className="card-body">
          {!editing && existing ? (
            /* Read-only summary */
            <div style={{ display: 'grid', gap: '0.75rem', fontSize: '0.875rem' }}>
              {existing.study_hours  && <div><span style={{ color: '#94a3b8', fontWeight: 600 }}>Thời gian học: </span>{existing.study_hours}</div>}
              {existing.attitude     && <div><span style={{ color: '#94a3b8', fontWeight: 600 }}>Thái độ: </span>{existing.attitude}</div>}
              {existing.difficulties && <div><span style={{ color: '#94a3b8', fontWeight: 600 }}>Khó khăn: </span>{existing.difficulties}</div>}
              {existing.extra_note   && <div><span style={{ color: '#94a3b8', fontWeight: 600 }}>Ghi chú: </span>{existing.extra_note}</div>}
            </div>
          ) : (
            /* Editable form */
            <div style={{ display: 'grid', gap: '1.25rem' }}>
              {/* Study hours */}
              <div>
                <p style={{ fontWeight: 600, fontSize: '0.875rem', marginBottom: '0.5rem' }}>
                  Thời gian tự học ở nhà mỗi ngày
                </p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                  {STUDY_HOURS_OPTS.map((opt) => (
                    <label key={opt} style={radioStyle(form.study_hours === opt)}>
                      <input
                        type="radio" name="study_hours" value={opt}
                        checked={form.study_hours === opt}
                        onChange={() => setForm((f) => ({ ...f, study_hours: opt }))}
                        style={{ display: 'none' }}
                      />
                      {opt}
                    </label>
                  ))}
                </div>
              </div>

              {/* Attitude */}
              <div>
                <p style={{ fontWeight: 600, fontSize: '0.875rem', marginBottom: '0.5rem' }}>
                  Thái độ học của con
                </p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                  {ATTITUDE_OPTS.map((opt) => (
                    <label key={opt} style={radioStyle(form.attitude === opt)}>
                      <input
                        type="radio" name="attitude" value={opt}
                        checked={form.attitude === opt}
                        onChange={() => setForm((f) => ({ ...f, attitude: opt }))}
                        style={{ display: 'none' }}
                      />
                      {opt}
                    </label>
                  ))}
                </div>
              </div>

              {/* Difficulties (multi-select) */}
              <div>
                <p style={{ fontWeight: 600, fontSize: '0.875rem', marginBottom: '0.5rem' }}>
                  Khó khăn con gặp phải
                </p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                  {DIFFICULTY_OPTS.map((opt) => (
                    <label key={opt} style={radioStyle(selectedDifficulties.includes(opt))}>
                      <input
                        type="checkbox"
                        checked={selectedDifficulties.includes(opt)}
                        onChange={() => toggleDifficulty(opt)}
                        style={{ display: 'none' }}
                      />
                      {opt}
                    </label>
                  ))}
                </div>
              </div>

              {/* Extra note */}
              <div>
                <p style={{ fontWeight: 600, fontSize: '0.875rem', marginBottom: '0.5rem' }}>
                  Ghi chú thêm
                </p>
                <textarea
                  value={form.extra_note}
                  onChange={(e) => setForm((f) => ({ ...f, extra_note: e.target.value }))}
                  placeholder="Chia sẻ thêm về tình hình học của con tại nhà..."
                  rows={3}
                  style={{ width: '100%', padding: '0.5rem 0.75rem', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '0.875rem', resize: 'vertical', boxSizing: 'border-box' }}
                />
              </div>

              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                <button
                  className="btn btn-secondary"
                  onClick={handleSave}
                  disabled={saving}
                >
                  {saving ? 'Đang lưu...' : 'Lưu nhật ký'}
                </button>
                {existing && (
                  <button
                    onClick={() => setEditing(false)}
                    style={{ padding: '0.5rem 1rem', border: '1px solid #e2e8f0', borderRadius: '6px', background: '#fff', cursor: 'pointer', fontSize: '0.875rem' }}
                  >
                    Huỷ
                  </button>
                )}
                {saved && <span style={{ color: '#16a34a', fontSize: '0.875rem' }}>✓ Đã lưu!</span>}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 6-month history */}
      <div>
        <p style={{ fontWeight: 600, color: '#64748b', fontSize: '0.8rem', marginBottom: '0.5rem' }}>LỊCH SỬ 6 THÁNG</p>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {last6.map((m) => (
            <button
              key={m}
              onClick={() => setMonth(m)}
              style={{
                padding: '5px 14px', borderRadius: '999px', fontSize: '0.8rem', cursor: 'pointer',
                border: `1.5px solid ${m === month ? 'var(--blue-primary)' : '#e2e8f0'}`,
                background: m === month ? 'var(--blue-primary)' : '#fff',
                color: m === month ? '#fff' : '#475569',
                fontWeight: m === month ? 600 : 400,
              }}
            >
              {monthLabel(m)}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
const CHILD_TABS = [
  { key: 'overview',  label: 'Tổng quan' },
  { key: 'academics', label: 'Kết quả học tập' },
  { key: 'journal',   label: 'Nhật ký tháng' },
];

export default function ParentPage() {
  const [selectedIdx, setSelectedIdx]   = useState(0);
  const [activeTab, setActiveTab]       = useState('overview');

  const { data: bannersData } = useFetch('/api/banners');
  const banners = (bannersData?.data ?? []).filter((b) => b.display_type === 'banner');
  const popup   = (bannersData?.data ?? []).find((b) => b.display_type === 'popup') ?? null;

  const { data: childrenData, isLoading } = useFetch('/api/parent/children');
  const children = childrenData?.data ?? [];

  // Reset to overview tab when switching child
  function selectChild(idx) {
    setSelectedIdx(idx);
    setActiveTab('overview');
  }

  const selected = children[selectedIdx] ?? null;

  return (
    <DashboardLayout>
      <BannerBar banners={banners} />
      <PopupBanner popup={popup} />
      <h1 className="text-2xl font-bold mb-4 mt-2" style={{ color: 'var(--blue-primary)' }}>
        Thông tin con em
      </h1>

      {isLoading && <p className="text-sm text-gray-400">Đang tải...</p>}

      {!isLoading && children.length === 0 && (
        <div className="text-center py-16" style={{ color: '#94a3b8' }}>
          <p className="text-sm">Bạn chưa khai báo con em. Vui lòng cập nhật hồ sơ.</p>
        </div>
      )}

      {!isLoading && children.length > 0 && (
        <>
          {/* Child selector */}
          {children.length > 1 && (
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '1rem' }}>
              {children.map((child, idx) => (
                <button
                  key={idx}
                  onClick={() => selectChild(idx)}
                  style={{
                    padding: '6px 16px', borderRadius: '999px', border: '2px solid',
                    borderColor: selectedIdx === idx ? 'var(--blue-primary)' : '#e2e8f0',
                    background: selectedIdx === idx ? 'var(--blue-primary)' : '#fff',
                    color: selectedIdx === idx ? '#fff' : '#475569',
                    fontWeight: 600, fontSize: '0.875rem', cursor: 'pointer',
                  }}
                >
                  {child.matched ? child.name : child.child_name}
                </button>
              ))}
            </div>
          )}

          {selected && !selected.matched && (
            <div className="card max-w-md">
              <div className="card-body">
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', padding: '12px 16px', borderRadius: '8px', background: '#fef9c3', color: '#854d0e' }}>
                  <div>
                    <p style={{ fontWeight: 600, fontSize: '0.875rem' }}>Chưa tìm thấy hồ sơ học sinh</p>
                    <p style={{ fontSize: '0.75rem', marginTop: '2px' }}>
                      Ngày sinh: {formatDate(selected.child_dob)} · Mã: {selected.child_code}
                    </p>
                    <p style={{ fontSize: '0.75rem', marginTop: '2px', color: '#92400e' }}>
                      Học sinh chưa hoàn thiện hồ sơ hoặc mã học viên chưa khớp.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {selected && selected.matched && (
            <>
              {/* Tab bar */}
              <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.25rem', flexWrap: 'wrap' }}>
                {CHILD_TABS.map((tab) => (
                  <button
                    key={tab.key}
                    className="btn"
                    style={{
                      background: activeTab === tab.key ? 'var(--blue-primary)' : '#e2ecf3',
                      color:      activeTab === tab.key ? '#fff' : '#374151',
                    }}
                    onClick={() => setActiveTab(tab.key)}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {activeTab === 'overview'  && <OverviewTab  child={selected} />}
              {activeTab === 'academics' && <AcademicsTab child={selected} />}
              {activeTab === 'journal'   && <MonthlyFeedbackTab child={selected} />}
            </>
          )}
        </>
      )}
    </DashboardLayout>
  );
}
