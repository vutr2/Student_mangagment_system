'use client';

import { useState } from 'react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import AttendanceTable from '@/components/features/attendance/AttendanceTable';
import ScoreTable from '@/components/features/score/ScoreTable';
import BannerBar from '@/components/features/banners/BannerBar';
import PopupBanner from '@/components/features/banners/PopupBanner';
import { useFetch } from '@/hooks/useFetch';
import { useAuth } from '@/hooks/useAuth';

const GOAL_LABEL = {
  university: 'Thi đại học',
  study_abroad: 'Du học',
  other: 'Mục tiêu khác',
};

const GOAL_COLOR = {
  university: { bg: '#dbeafe', color: '#1e40af' },
  study_abroad: { bg: '#d1fae5', color: '#065f46' },
  other: { bg: '#ede9fe', color: '#5b21b6' },
};

function GoalCard({ profile, onUpdated }) {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({
    ielts_target: profile?.ielts_target ?? '',
    ielts_target_date: profile?.ielts_target_date ?? '',
    study_goal: profile?.study_goal ?? '',
  });
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');

  const targetDate = profile?.ielts_target_date
    ? new Date(profile.ielts_target_date)
    : null;
  const daysLeft = targetDate
    ? Math.ceil(
        (targetDate.setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) /
          86400000
      )
    : null;

  async function save() {
    setSaving(true);
    setErr('');
    try {
      const res = await fetch('/api/auth/goals', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setEditing(false);
      onUpdated();
    } catch (e) {
      setErr(e.message);
    } finally {
      setSaving(false);
    }
  }

  const hasGoal =
    profile?.ielts_target || profile?.study_goal || profile?.ielts_target_date;

  return (
    <div
      className="card mb-6"
      style={{ borderLeft: '4px solid var(--blue-primary)' }}
    >
      <div
        className="card-header"
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        <h3 style={{ margin: 0 }}>Mục tiêu học tập</h3>
        <button
          type="button"
          onClick={() => setEditing((e) => !e)}
          style={{
            fontSize: '0.78rem',
            padding: '3px 12px',
            border: '1px solid #cbd5e1',
            borderRadius: '6px',
            cursor: 'pointer',
            background: '#fff',
            color: 'var(--blue-primary)',
          }}
        >
          {editing ? 'Huỷ' : 'Cập nhật'}
        </button>
      </div>
      <div className="card-body">
        {!editing ? (
          hasGoal ? (
            <div
              style={{
                display: 'flex',
                gap: '24px',
                flexWrap: 'wrap',
                alignItems: 'center',
              }}
            >
              {profile.ielts_target != null && (
                <div style={{ textAlign: 'center' }}>
                  <p
                    style={{
                      fontSize: '0.72rem',
                      color: '#94a3b8',
                      marginBottom: '2px',
                    }}
                  >
                    Mục tiêu IELTS
                  </p>
                  <p
                    style={{
                      fontSize: '2.5rem',
                      fontWeight: 800,
                      color: 'var(--blue-primary)',
                      lineHeight: 1,
                    }}
                  >
                    {profile.ielts_target}
                  </p>
                </div>
              )}
              {daysLeft !== null && (
                <div style={{ textAlign: 'center' }}>
                  <p
                    style={{
                      fontSize: '0.72rem',
                      color: '#94a3b8',
                      marginBottom: '2px',
                    }}
                  >
                    Đếm ngược
                  </p>
                  <p
                    style={{
                      fontSize: '2rem',
                      fontWeight: 800,
                      lineHeight: 1,
                      color:
                        daysLeft < 0
                          ? '#dc2626'
                          : daysLeft <= 30
                            ? '#d97706'
                            : '#16a34a',
                    }}
                  >
                    {daysLeft < 0 ? 'Đã qua' : `${daysLeft}`}
                  </p>
                  {daysLeft >= 0 && (
                    <p style={{ fontSize: '0.72rem', color: '#94a3b8' }}>
                      ngày còn lại
                    </p>
                  )}
                </div>
              )}
              {profile.study_goal && (
                <div>
                  <p
                    style={{
                      fontSize: '0.72rem',
                      color: '#94a3b8',
                      marginBottom: '4px',
                    }}
                  >
                    Định hướng
                  </p>
                  <span
                    style={{
                      ...(GOAL_COLOR[profile.study_goal] ?? {
                        bg: '#f1f5f9',
                        color: '#475569',
                      }),
                      padding: '4px 14px',
                      borderRadius: '999px',
                      fontSize: '0.875rem',
                      fontWeight: 600,
                    }}
                  >
                    {GOAL_LABEL[profile.study_goal] ?? profile.study_goal}
                  </span>
                </div>
              )}
            </div>
          ) : (
            <p style={{ color: '#94a3b8', fontSize: '0.875rem' }}>
              Chưa đặt mục tiêu. Nhấn &quot;Cập nhật&quot; để thêm.
            </p>
          )
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '0 16px',
              maxWidth: '480px',
            }}
          >
            <div className="input-group">
              <label>Mục tiêu IELTS band</label>
              <input
                type="number"
                min="0"
                max="9"
                step="0.5"
                value={form.ielts_target}
                onChange={(e) =>
                  setForm((p) => ({ ...p, ielts_target: e.target.value }))
                }
                placeholder="VD: 6.5"
              />
            </div>
            <div className="input-group">
              <label>Dự kiến đạt được vào</label>
              <input
                type="date"
                value={form.ielts_target_date}
                onChange={(e) =>
                  setForm((p) => ({ ...p, ielts_target_date: e.target.value }))
                }
              />
            </div>
            <div className="input-group" style={{ gridColumn: 'span 2' }}>
              <label>Định hướng</label>
              <select
                value={form.study_goal}
                onChange={(e) =>
                  setForm((p) => ({ ...p, study_goal: e.target.value }))
                }
              >
                <option value="">— Chọn định hướng —</option>
                <option value="university">Thi đại học</option>
                <option value="study_abroad">Du học</option>
                <option value="other">Mục tiêu khác</option>
              </select>
            </div>
            {err && (
              <p
                style={{
                  gridColumn: 'span 2',
                  color: '#dc2626',
                  fontSize: '0.875rem',
                }}
              >
                {err}
              </p>
            )}
            <div style={{ gridColumn: 'span 2' }}>
              <button
                type="button"
                onClick={save}
                disabled={saving}
                className="btn btn-secondary"
              >
                {saving ? 'Đang lưu...' : 'Lưu mục tiêu'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

const FEEDBACK_FILTERS = [
  { value: '', label: 'Tất cả' },
  { value: 'this_week', label: 'Tuần này' },
  { value: 'last_week', label: 'Tuần trước' },
];

const SKILLS = [
  { key: 'listening', label: 'Nghe', color: '#1e40af', bg: '#dbeafe' },
  { key: 'speaking', label: 'Nói', color: '#166534', bg: '#dcfce7' },
  { key: 'reading', label: 'Đọc', color: '#854d0e', bg: '#fef9c3' },
  { key: 'writing', label: 'Viết', color: '#9d174d', bg: '#fce7f3' },
  { key: 'overall', label: 'Overall', color: '#5b21b6', bg: '#ede9fe' },
];

const SCORE_COLOR = (s) =>
  s >= 7 ? '#16a34a' : s >= 5.5 ? 'var(--blue-primary)' : '#dc2626';

// ─── Score History Tab ────────────────────────────────────────────────────────
function ScoreHistoryTab({ scores }) {
  // Group by date (YYYY-MM-DD), keeping latest entry per skill per day
  const byDate = {};
  scores.forEach((s) => {
    const day = s.created_at ? s.created_at.split('T')[0] : '__old__';
    if (!byDate[day]) byDate[day] = {};
    if (byDate[day][s.skill] === undefined) byDate[day][s.skill] = s.score;
  });

  // Sort dates DESC, put '__old__' at the end
  const days = Object.keys(byDate).sort((a, b) => {
    if (a === '__old__') return 1;
    if (b === '__old__') return -1;
    return b.localeCompare(a);
  });

  if (days.length === 0) {
    return (
      <p className="text-sm" style={{ color: '#94a3b8' }}>
        Chưa có điểm nào.
      </p>
    );
  }

  function fmtDay(day) {
    if (day === '__old__') return 'Trước đây';
    const [y, m, d] = day.split('-');
    return `${d}/${m}/${y.slice(2)}`;
  }

  const thS = {
    padding: '10px 12px',
    fontWeight: 600,
    fontSize: '0.8rem',
    color: '#1a5f8e',
    borderBottom: '2px solid #dbeafe',
    whiteSpace: 'nowrap',
    textAlign: 'center',
  };
  const tdS = {
    padding: '8px 12px',
    borderBottom: '1px solid #f1f5f9',
    textAlign: 'center',
    fontSize: '0.875rem',
  };

  return (
    <div className="card">
      <div className="card-body p-0">
        <div className="table-wrapper">
          <table className="table" style={{ fontSize: '0.875rem' }}>
            <thead>
              <tr>
                <th style={{ ...thS, textAlign: 'left' }}>Ngày</th>
                {SKILLS.map((sk) => (
                  <th key={sk.key} style={thS}>
                    <span
                      style={{
                        background: sk.bg,
                        color: sk.color,
                        padding: '2px 8px',
                        borderRadius: '999px',
                        fontSize: '0.72rem',
                        fontWeight: 700,
                      }}
                    >
                      {sk.label}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {days.map((day) => (
                <tr key={day}>
                  <td
                    style={{
                      ...tdS,
                      textAlign: 'left',
                      fontWeight: 600,
                      color: '#475569',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {fmtDay(day)}
                  </td>
                  {SKILLS.map((sk) => {
                    const val = byDate[day][sk.key];
                    return (
                      <td key={sk.key} style={tdS}>
                        {val !== undefined ? (
                          <span
                            style={{ fontWeight: 700, color: SCORE_COLOR(val) }}
                          >
                            {val}
                          </span>
                        ) : (
                          <span style={{ color: '#cbd5e1' }}>—</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function formatDate(dateStr) {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('vi-VN');
}

// ─── Feedback Tab ─────────────────────────────────────────────────────────────
function FeedbackTab({ userId }) {
  const { data: classesData } = useFetch(
    userId ? '/api/student/classes' : null
  );
  const { data: feedbackData, mutate } = useFetch(
    userId ? '/api/student-feedback' : null
  );

  const [form, setForm] = useState({
    classId: '',
    message: '',
    show_teacher: false,
  });
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');
  const [success, setSuccess] = useState('');

  const myClasses = classesData?.data ?? [];
  const myFeedback = feedbackData?.data ?? [];

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.classId || !form.message.trim()) {
      setErr('Vui lòng chọn lớp và nhập nội dung.');
      return;
    }
    setSaving(true);
    setErr('');
    setSuccess('');
    try {
      const res = await fetch('/api/student-feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          classId: Number(form.classId),
          message: form.message,
          show_teacher: form.show_teacher,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setForm({ classId: '', message: '', show_teacher: false });
      setSuccess('Đã gửi góp ý!');
      mutate();
      setTimeout(() => setSuccess(''), 3000);
    } catch (e) {
      setErr(e.message || 'Gửi thất bại');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div style={{ display: 'grid', gap: '24px', maxWidth: '680px' }}>
      {/* Form */}
      <div className="card">
        <div className="card-header">
          <h3>Gửi góp ý về lớp học</h3>
        </div>
        <div className="card-body">
          <form onSubmit={handleSubmit}>
            <div className="input-group">
              <label htmlFor="fb-class">Lớp</label>
              <select
                id="fb-class"
                value={form.classId}
                onChange={(e) =>
                  setForm((p) => ({ ...p, classId: e.target.value }))
                }
                required
              >
                <option value="">— Chọn lớp —</option>
                {myClasses.map((c) => (
                  <option key={c.class_id} value={c.class_id}>
                    {c.class_name} — GV: {c.teacher_name}
                  </option>
                ))}
              </select>
            </div>

            <div className="input-group">
              <label htmlFor="fb-message">Nội dung</label>
              <textarea
                id="fb-message"
                rows={4}
                value={form.message}
                onChange={(e) =>
                  setForm((p) => ({ ...p, message: e.target.value }))
                }
                placeholder="Nhập góp ý của bạn..."
                style={{
                  width: '100%',
                  padding: '0.5rem 0.75rem',
                  border: '1px solid #cbd5e1',
                  borderRadius: '6px',
                  fontSize: '0.875rem',
                  resize: 'vertical',
                  outline: 'none',
                }}
                required
              />
            </div>

            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                marginBottom: '1rem',
                cursor: 'pointer',
                fontSize: '0.875rem',
                color: '#374151',
              }}
            >
              <input
                type="checkbox"
                checked={form.show_teacher}
                onChange={(e) =>
                  setForm((p) => ({ ...p, show_teacher: e.target.checked }))
                }
                style={{
                  accentColor: 'var(--blue-primary)',
                  width: 16,
                  height: 16,
                }}
              />
              <span>
                Cho phép giáo viên xem góp ý này
                <span style={{ color: '#94a3b8', marginLeft: '4px' }}>
                  (Admin luôn xem được)
                </span>
              </span>
            </label>

            {err && (
              <p className="text-sm mb-3" style={{ color: '#dc2626' }}>
                {err}
              </p>
            )}
            {success && (
              <p className="text-sm mb-3" style={{ color: '#16a34a' }}>
                {success}
              </p>
            )}
            <button
              type="submit"
              className="btn btn-secondary w-full"
              disabled={saving}
            >
              {saving ? 'Đang gửi...' : 'Gửi góp ý'}
            </button>
          </form>
        </div>
      </div>

      {/* Past feedback list */}
      {myFeedback.length > 0 && (
        <div className="card">
          <div className="card-header">
            <h3>Góp ý đã gửi</h3>
          </div>
          <div className="card-body p-0">
            {myFeedback.map((f) => (
              <div
                key={f.id}
                style={{
                  padding: '1rem 1.25rem',
                  borderBottom: '1px solid #f1f5f9',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: '4px',
                    flexWrap: 'wrap',
                    gap: '4px',
                  }}
                >
                  <span
                    style={{
                      fontWeight: 600,
                      fontSize: '0.875rem',
                      color: '#1e293b',
                    }}
                  >
                    {f.class_name}
                  </span>
                  <div
                    style={{
                      display: 'flex',
                      gap: '8px',
                      alignItems: 'center',
                    }}
                  >
                    <span
                      style={{
                        background: f.show_teacher ? '#d1fae5' : '#f1f5f9',
                        color: f.show_teacher ? '#166534' : '#64748b',
                        padding: '2px 8px',
                        borderRadius: '999px',
                        fontSize: '0.72rem',
                        fontWeight: 600,
                      }}
                    >
                      {f.show_teacher ? 'GV xem được' : 'Chỉ admin'}
                    </span>
                    <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
                      {formatDate(f.created_at)}
                    </span>
                  </div>
                </div>
                <p
                  style={{ fontSize: '0.875rem', color: '#475569', margin: 0 }}
                >
                  {f.message}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function StudentPage() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('overview');
  const [feedbackDateFilter, setFeedbackDateFilter] = useState('');

  const { data: scoresData, isLoading: scoresLoading } = useFetch(
    user ? `/api/scores/list?studentId=${user.id}` : null
  );
  const { data: attendanceData, isLoading: attendanceLoading } = useFetch(
    user ? `/api/attendance/list?studentId=${user.id}` : null
  );
  const { data: profileData, mutate: refreshProfile } = useFetch(
    user ? '/api/auth/profile' : null
  );

  const skillSummary = SKILLS.map((skill) => {
    const entries = (scoresData?.data ?? []).filter(
      (s) => s.skill === skill.key
    );
    const latest = entries[0];
    return { ...skill, score: latest?.score ?? null };
  });

  const detailScores = (scoresData?.data ?? []).filter(
    (s) => s.skill !== 'overall'
  );

  const { data: bannersData } = useFetch('/api/banners');
  const banners = (bannersData?.data ?? []).filter(
    (b) => b.display_type === 'banner'
  );
  const popup =
    (bannersData?.data ?? []).find((b) => b.display_type === 'popup') ?? null;

  const { data: feedbackData } = useFetch(
    user ? `/api/score-feedback?studentId=${user.id}` : null
  );
  const feedbackHistory = feedbackData?.data ?? [];

  const filterIdx = FEEDBACK_FILTERS.findIndex(
    (o) => o.value === feedbackDateFilter
  );
  const filterLabel = FEEDBACK_FILTERS[filterIdx]?.label ?? 'Tất cả';
  function prevFilter() {
    const i =
      (filterIdx - 1 + FEEDBACK_FILTERS.length) % FEEDBACK_FILTERS.length;
    setFeedbackDateFilter(FEEDBACK_FILTERS[i].value);
  }
  function nextFilter() {
    const i = (filterIdx + 1) % FEEDBACK_FILTERS.length;
    setFeedbackDateFilter(FEEDBACK_FILTERS[i].value);
  }

  const filteredFeedback = (() => {
    if (!feedbackDateFilter) return feedbackHistory;
    const now = new Date();
    const today = now.toISOString().split('T')[0];

    if (feedbackDateFilter === 'this_week') {
      const day = now.getDay();
      const diff = day === 0 ? -6 : 1 - day;
      const mon = new Date(now);
      mon.setDate(now.getDate() + diff);
      const monStr = mon.toISOString().split('T')[0];
      return feedbackHistory.filter(
        (e) =>
          e.created_at.split('T')[0] >= monStr &&
          e.created_at.split('T')[0] <= today
      );
    }
    if (feedbackDateFilter === 'last_week') {
      const day = now.getDay();
      const diff = day === 0 ? -6 : 1 - day;
      const thisMon = new Date(now);
      thisMon.setDate(now.getDate() + diff);
      const lastMon = new Date(thisMon);
      lastMon.setDate(thisMon.getDate() - 7);
      const lastSun = new Date(thisMon);
      lastSun.setDate(thisMon.getDate() - 1);
      const a = lastMon.toISOString().split('T')[0];
      const b = lastSun.toISOString().split('T')[0];
      return feedbackHistory.filter((e) => {
        const d = e.created_at.split('T')[0];
        return d >= a && d <= b;
      });
    }
    return feedbackHistory;
  })();

  const TABS = [
    { key: 'overview', label: 'Tổng quan' },
    { key: 'history', label: 'Lịch sử điểm' },
    { key: 'feedback', label: 'Góp ý' },
  ];

  return (
    <DashboardLayout>
      <BannerBar banners={banners} />
      <PopupBanner popup={popup} />
      <h1
        className="text-2xl font-bold mb-2 mt-2"
        style={{ color: 'var(--blue-primary)' }}
      >
        Dashboard của tôi
      </h1>
      {user && (
        <p className="text-sm text-gray-500 mb-4">
          Xin chào, {user.name ?? user.username}
        </p>
      )}

      {/* Tabs */}
      <div className="flex gap-3 mb-6">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            className="btn"
            style={{
              background:
                activeTab === tab.key ? 'var(--blue-primary)' : '#e2ecf3',
              color: activeTab === tab.key ? '#fff' : '#374151',
            }}
            onClick={() => setActiveTab(tab.key)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab: Tổng quan */}
      {activeTab === 'overview' && (
        <>
          <GoalCard profile={profileData?.data} onUpdated={refreshProfile} />

          <div
            className="grid gap-4 mb-6"
            style={{
              gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
            }}
          >
            {skillSummary.map((s) => (
              <div
                key={s.key}
                className="card text-center"
                style={{ padding: '1.25rem 1rem' }}
              >
                <span
                  style={{
                    display: 'inline-block',
                    background: s.bg,
                    color: s.color,
                    borderRadius: '999px',
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    padding: '2px 12px',
                    marginBottom: '0.5rem',
                  }}
                >
                  {s.label}
                </span>
                <p
                  style={{
                    fontSize: '2rem',
                    fontWeight: 800,
                    lineHeight: 1.1,
                    color:
                      s.score !== null
                        ? s.score >= 7
                          ? '#16a34a'
                          : s.score >= 5.5
                            ? 'var(--blue-primary)'
                            : '#dc2626'
                        : '#94a3b8',
                  }}
                >
                  {s.score !== null ? s.score : '—'}
                </p>
                {s.score !== null && (
                  <p
                    style={{
                      fontSize: '0.7rem',
                      color: '#94a3b8',
                      marginTop: 2,
                    }}
                  >
                    /9
                  </p>
                )}
              </div>
            ))}
          </div>

          <div className="grid gap-6">
            <div className="card">
              <div className="card-header">
                <h3>Điểm chi tiết</h3>
              </div>
              <div className="card-body p-0">
                {scoresLoading ? (
                  <p className="p-4 text-sm text-gray-400">Đang tải...</p>
                ) : (
                  <ScoreTable data={detailScores} />
                )}
              </div>
            </div>

            {feedbackHistory.length > 0 && (
              <div className="card">
                <div
                  className="card-header"
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <h3>Nhận xét & Giải pháp</h3>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px',
                    }}
                  >
                    <button
                      type="button"
                      onClick={prevFilter}
                      style={{
                        width: 28,
                        height: 28,
                        borderRadius: '6px',
                        background: 'var(--blue-primary)',
                        color: '#fff',
                        border: 'none',
                        cursor: 'pointer',
                        fontWeight: 700,
                        fontSize: '1rem',
                        lineHeight: 1,
                      }}
                    >
                      ‹
                    </button>
                    <span
                      style={{
                        minWidth: '96px',
                        textAlign: 'center',
                        fontSize: '0.85rem',
                        fontWeight: 600,
                        color: '#374151',
                        padding: '4px 10px',
                        border: '1px solid #cbd5e1',
                        borderRadius: '6px',
                        background: '#fff',
                      }}
                    >
                      {filterLabel}
                    </span>
                    <button
                      type="button"
                      onClick={nextFilter}
                      style={{
                        width: 28,
                        height: 28,
                        borderRadius: '6px',
                        background: 'var(--blue-primary)',
                        color: '#fff',
                        border: 'none',
                        cursor: 'pointer',
                        fontWeight: 700,
                        fontSize: '1rem',
                        lineHeight: 1,
                      }}
                    >
                      ›
                    </button>
                  </div>
                </div>
                <div
                  className="card-body"
                  style={{ display: 'grid', gap: '16px' }}
                >
                  {filteredFeedback.map((entry, idx) => (
                    <div
                      key={entry.id}
                      style={{
                        border: `1px solid ${idx === 0 ? '#bfdbfe' : '#e2e8f0'}`,
                        borderRadius: '10px',
                        overflow: 'hidden',
                        opacity: idx === 0 ? 1 : 0.75,
                      }}
                    >
                      {/* Header row */}
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          padding: '8px 14px',
                          background: idx === 0 ? '#eff6ff' : '#f8fafc',
                          borderBottom: '1px solid #e2e8f0',
                        }}
                      >
                        <span
                          style={{
                            fontSize: '0.78rem',
                            fontWeight: 700,
                            color:
                              idx === 0 ? 'var(--blue-primary)' : '#64748b',
                          }}
                        >
                          {idx === 0
                            ? 'Nhận xét mới nhất'
                            : `Nhận xét #${feedbackHistory.length - idx}`}
                        </span>
                        <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
                          {new Date(entry.created_at).toLocaleDateString(
                            'vi-VN'
                          )}
                          {entry.teacher_name !== '—' &&
                            ` · ${entry.teacher_name}`}
                        </span>
                      </div>
                      {/* Body */}
                      <div
                        style={{
                          display: 'grid',
                          gridTemplateColumns:
                            entry.feedback && entry.solution
                              ? '1fr 1fr'
                              : '1fr',
                          gap: '0',
                        }}
                      >
                        {entry.feedback && (
                          <div
                            style={{
                              padding: '12px 14px',
                              borderRight: entry.solution
                                ? '1px solid #e2e8f0'
                                : 'none',
                            }}
                          >
                            <p
                              style={{
                                fontSize: '0.7rem',
                                fontWeight: 700,
                                color: 'var(--blue-primary)',
                                textTransform: 'uppercase',
                                letterSpacing: '0.05em',
                                marginBottom: '6px',
                              }}
                            >
                              Nhận xét
                            </p>
                            <p
                              style={{
                                fontSize: '0.875rem',
                                color: '#1e293b',
                                margin: 0,
                                whiteSpace: 'pre-wrap',
                              }}
                            >
                              {entry.feedback}
                            </p>
                          </div>
                        )}
                        {entry.solution && (
                          <div
                            style={{
                              padding: '12px 14px',
                              background: '#f0fdf4',
                            }}
                          >
                            <p
                              style={{
                                fontSize: '0.7rem',
                                fontWeight: 700,
                                color: 'var(--blue-primary)',
                                textTransform: 'uppercase',
                                letterSpacing: '0.05em',
                                marginBottom: '6px',
                              }}
                            >
                              Giải pháp
                            </p>
                            <p
                              style={{
                                fontSize: '0.875rem',
                                color: '#1e293b',
                                margin: 0,
                                whiteSpace: 'pre-wrap',
                              }}
                            >
                              {entry.solution}
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="card">
              <div className="card-header">
                <h3>Điểm danh</h3>
              </div>
              <div className="card-body p-0">
                {attendanceLoading ? (
                  <p className="p-4 text-sm text-gray-400">Đang tải...</p>
                ) : (
                  <AttendanceTable data={attendanceData?.data ?? []} />
                )}
              </div>
            </div>
          </div>
        </>
      )}

      {/* Tab: Lịch sử điểm */}
      {activeTab === 'history' &&
        (scoresLoading ? (
          <p className="text-sm text-gray-400">Đang tải...</p>
        ) : (
          <ScoreHistoryTab scores={scoresData?.data ?? []} />
        ))}

      {/* Tab: Góp ý */}
      {activeTab === 'feedback' && <FeedbackTab userId={user?.id} />}

    </DashboardLayout>
  );
}
