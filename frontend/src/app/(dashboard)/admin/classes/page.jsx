'use client';

import { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import DashboardLayout from '@/components/layout/DashboardLayout';
import { useFetch } from '@/hooks/useFetch';
import Modal from '@/components/ui/Modal';

// ─── Test Results Tab ─────────────────────────────────────────────────────────
const TYPE_LABELS = { mini: 'Mini Test', full: 'Full Test' };
const SKILL_LABELS = { listening: 'Listening', speaking: 'Speaking', reading: 'Reading', writing: 'Writing', overall: 'Overall' };

function PassRate({ rate, entered, total }) {
  if (rate === null) return <span style={{ color: '#94a3b8', fontSize: '0.8rem' }}>{entered > 0 ? `${entered}/${total}` : 'Chưa nhập'}</span>;
  const color = rate >= 70 ? '#166534' : rate >= 50 ? '#92400e' : '#b91c1c';
  const bg    = rate >= 70 ? '#d1fae5' : rate >= 50 ? '#fef3c7' : '#fee2e2';
  const icon  = rate >= 70 ? '✓' : '⚠';
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
      <span style={{ background: bg, color, padding: '2px 8px', borderRadius: '999px', fontSize: '0.78rem', fontWeight: 700 }}>
        {rate}% {icon}
      </span>
      <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>{entered}/{total}</span>
    </div>
  );
}

function TestResultsTab({ classes }) {
  const { data: testsData, isLoading } = useFetch('/api/tests');
  const [filterClass, setFilterClass] = useState('');
  const [filterType,  setFilterType]  = useState('');

  const tests = useMemo(() => {
    return (testsData?.data ?? []).filter((t) => {
      if (filterClass && String(t.class_id) !== filterClass) return false;
      if (filterType  && t.type !== filterType)              return false;
      return true;
    });
  }, [testsData, filterClass, filterType]);

  return (
    <>
      <div className="card mb-4">
        <div className="card-body" style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <div style={{ flex: '0 0 200px' }}>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: '#374151', marginBottom: '4px' }}>Lớp</label>
            <select value={filterClass} onChange={(e) => setFilterClass(e.target.value)}
              style={{ width: '100%', padding: '0.4rem 0.75rem', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '0.875rem', background: '#fff' }}>
              <option value="">Tất cả lớp</option>
              {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div style={{ flex: '0 0 160px' }}>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: '#374151', marginBottom: '4px' }}>Loại</label>
            <select value={filterType} onChange={(e) => setFilterType(e.target.value)}
              style={{ width: '100%', padding: '0.4rem 0.75rem', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '0.875rem', background: '#fff' }}>
              <option value="">Tất cả loại</option>
              <option value="mini">Mini Test</option>
              <option value="full">Full Test</option>
            </select>
          </div>
          <p style={{ alignSelf: 'flex-end', fontSize: '0.8rem', color: '#64748b', paddingBottom: '2px' }}>
            {tests.length} bài kiểm tra
          </p>
        </div>
      </div>

      {isLoading && <p style={{ color: 'var(--blue-primary)', padding: '1rem' }}>Đang tải...</p>}

      {!isLoading && tests.length === 0 && (
        <div className="card"><div className="card-body" style={{ textAlign: 'center', color: '#94a3b8', padding: '2rem' }}>Chưa có bài kiểm tra nào.</div></div>
      )}

      {tests.length > 0 && (
        <div className="card">
          <div className="card-body p-0">
            <div className="table-wrapper">
              <table className="table" style={{ fontSize: '0.83rem' }}>
                <thead>
                  <tr>
                    <th>Lớp</th>
                    <th>Loại</th>
                    <th>Bài kiểm tra</th>
                    <th>Kỹ năng</th>
                    <th>Ngày</th>
                    <th>Điểm đạt</th>
                    <th>% Đạt</th>
                  </tr>
                </thead>
                <tbody>
                  {tests.map((t) => (
                    <tr key={t.id}>
                      <td style={{ fontWeight: 600 }}>{t.class_name}</td>
                      <td>
                        <span style={{ background: t.type === 'full' ? '#ede9fe' : '#dbeafe', color: t.type === 'full' ? '#5b21b6' : '#1e40af', padding: '2px 8px', borderRadius: '999px', fontSize: '0.75rem', fontWeight: 600 }}>
                          {TYPE_LABELS[t.type]}
                        </span>
                      </td>
                      <td>{t.name}</td>
                      <td style={{ color: '#64748b' }}>{t.skill ? SKILL_LABELS[t.skill] : '—'}</td>
                      <td style={{ color: '#475569' }}>{t.date ? t.date.slice(5).split('-').reverse().join('/') : '—'}</td>
                      <td style={{ color: '#1e293b' }}>{t.pass_score}</td>
                      <td><PassRate rate={t.pass_rate} entered={t.entered} total={t.total} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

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
  const pct      = Math.min((completed / total) * 100, 100);
  const over     = completed > total;
  const done     = !over && completed >= total;
  const barColor = over ? '#ef4444' : done ? '#22c55e' : 'var(--blue-primary)';
  return (
    <div style={{ minWidth: '80px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '3px' }}>
        <span style={{ fontSize: '0.8rem', fontWeight: 600, color: over ? '#b91c1c' : done ? '#166534' : '#1e293b' }}>
          {completed}/{total}
        </span>
        <span style={{ fontSize: '0.72rem', color: '#94a3b8' }}>{Math.round((completed / total) * 100)}%</span>
      </div>
      <div style={{ height: '5px', borderRadius: '999px', background: '#e2e8f0', overflow: 'hidden' }}>
        <div style={{ height: '100%', width: `${pct}%`, background: barColor, borderRadius: '999px' }} />
      </div>
    </div>
  );
}

// ─── Admin Feedback Tab ───────────────────────────────────────────────────────
function AdminFeedbackTab() {
  const { data: feedbackData, isLoading } = useFetch('/api/student-feedback');
  const [filterTeacher,  setFilterTeacher]  = useState('');
  const [filterVisible,  setFilterVisible]  = useState(''); // '' | 'teacher' | 'admin_only'

  function fmtDate(str) {
    if (!str) return '—';
    const [date] = str.split('T');
    const [, m, d] = date.split('-');
    return `${d}/${m}`;
  }

  const allFeedback = feedbackData?.data ?? [];

  // Build unique teachers from feedback
  const teachers = useMemo(() => {
    const map = new Map();
    allFeedback.forEach((f) => {
      if (f.teacher_id && !map.has(f.teacher_id)) {
        map.set(f.teacher_id, f.teacher_name);
      }
    });
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [allFeedback]);

  const filtered = allFeedback.filter((f) => {
    if (filterTeacher && String(f.teacher_id) !== filterTeacher) return false;
    if (filterVisible === 'teacher'    && !f.show_teacher)  return false;
    if (filterVisible === 'admin_only' && f.show_teacher)   return false;
    return true;
  });

  return (
    <>
      <div className="card mb-4">
        <div className="card-body" style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <div style={{ flex: '0 0 200px' }}>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: '#374151', marginBottom: '4px' }}>Giáo viên</label>
            <select value={filterTeacher} onChange={(e) => setFilterTeacher(e.target.value)}
              style={{ width: '100%', padding: '0.4rem 0.75rem', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '0.875rem', background: '#fff' }}>
              <option value="">Tất cả giáo viên</option>
              {teachers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </div>
          <div style={{ flex: '0 0 180px' }}>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: '#374151', marginBottom: '4px' }}>Hiển thị</label>
            <select value={filterVisible} onChange={(e) => setFilterVisible(e.target.value)}
              style={{ width: '100%', padding: '0.4rem 0.75rem', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '0.875rem', background: '#fff' }}>
              <option value="">Tất cả</option>
              <option value="teacher">GV xem được</option>
              <option value="admin_only">Chỉ admin</option>
            </select>
          </div>
          <p style={{ alignSelf: 'flex-end', fontSize: '0.8rem', color: '#64748b', paddingBottom: '2px' }}>
            {isLoading ? '' : `${filtered.length} phản hồi`}
          </p>
        </div>
      </div>

      {isLoading && <p className="text-sm text-gray-400">Đang tải...</p>}

      {!isLoading && filtered.length === 0 && (
        <p className="text-sm text-gray-400">Không có phản hồi nào.</p>
      )}

      {filtered.length > 0 && (
        <div className="card">
          <div className="card-body p-0">
            <div className="table-wrapper">
              <table className="table" style={{ fontSize: '0.85rem' }}>
                <thead>
                  <tr>
                    <th>Học viên</th>
                    <th>Giáo viên</th>
                    <th>Lớp</th>
                    <th>Ngày</th>
                    <th>Nội dung</th>
                    <th>Hiển thị</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((f) => (
                    <tr key={f.id}>
                      <td style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>{f.student_name}</td>
                      <td style={{ color: '#475569', whiteSpace: 'nowrap' }}>{f.teacher_name}</td>
                      <td style={{ color: '#475569', whiteSpace: 'nowrap' }}>{f.class_name}</td>
                      <td style={{ color: '#94a3b8', whiteSpace: 'nowrap' }}>{fmtDate(f.created_at)}</td>
                      <td style={{ color: '#374151', maxWidth: '320px' }}>{f.message}</td>
                      <td>
                        <span style={{
                          background: f.show_teacher ? '#d1fae5' : '#f1f5f9',
                          color:      f.show_teacher ? '#166534' : '#64748b',
                          padding: '2px 8px', borderRadius: '999px', fontSize: '0.72rem', fontWeight: 600, whiteSpace: 'nowrap',
                        }}>
                          {f.show_teacher ? 'GV xem ✓' : 'Chỉ admin'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

// ─── Edit Class Modal ─────────────────────────────────────────────────────────
function EditClassModal({ cls, teachers, subAdmins, onClose, onSaved }) {
  const [form, setForm] = useState({
    name:           cls.name           ?? '',
    level:          cls.level          ?? '',
    course_type:    cls.course_type    ?? '',
    schedule_text:  cls.schedule_text  ?? '',
    total_sessions: cls.total_sessions ?? '',
    max_students:   cls.max_students   ?? '',
    manager_name:   cls.manager_name   ?? '',
    manager_id:     cls.manager_id     ?? '',
    teacher_id:     cls.teacher_id     ?? '',
  });
  const [saving, setSaving] = useState(false);
  const [msg,    setMsg]    = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setMsg('');
    try {
      const res  = await fetch(`/api/classes/${cls.id}`, {
        method:  'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ ...form, teacher_id: form.teacher_id || null, manager_id: form.manager_id || null }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      onSaved();
      onClose();
    } catch (err) {
      setMsg(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-overlay">
      <div className="modal-content" style={{ width: 'min(520px, 100%)' }}>
        <div className="modal-header">
          <span>Chỉnh sửa lớp: {cls.name}</span>
          <button onClick={onClose}>&#10005;</button>
        </div>
        <div className="modal-body">
          <form onSubmit={handleSubmit}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 0.75rem' }}>
              <div className="input-group" style={{ gridColumn: '1/-1' }}>
                <label>Tên lớp *</label>
                <input type="text" value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} required />
              </div>
              <div className="input-group">
                <label>Trình độ *</label>
                <input type="text" value={form.level} onChange={(e) => setForm((p) => ({ ...p, level: e.target.value }))} required />
              </div>
              <div className="input-group">
                <label>Khoá</label>
                <input type="text" value={form.course_type} onChange={(e) => setForm((p) => ({ ...p, course_type: e.target.value }))} placeholder="TPBG, Junior..." />
              </div>
              <div className="input-group" style={{ gridColumn: '1/-1' }}>
                <label>Thời gian học</label>
                <input type="text" value={form.schedule_text} onChange={(e) => setForm((p) => ({ ...p, schedule_text: e.target.value }))} placeholder="VD: T3, T5 (19:30-21:30)" />
              </div>
              <div className="input-group">
                <label>Tổng buổi</label>
                <input type="number" min="0" value={form.total_sessions} onChange={(e) => setForm((p) => ({ ...p, total_sessions: e.target.value }))} />
              </div>
              <div className="input-group">
                <label>Sĩ số tối đa</label>
                <input type="number" min="0" value={form.max_students} onChange={(e) => setForm((p) => ({ ...p, max_students: e.target.value }))} />
              </div>
              <div className="input-group">
                <label>QLHV (tài khoản)</label>
                <select value={form.manager_id} onChange={(e) => setForm((p) => ({ ...p, manager_id: e.target.value }))}>
                  <option value="">— Chưa gán QLHV —</option>
                  {(subAdmins ?? []).map((s) => <option key={s.id} value={s.id}>{s.name ?? s.username}</option>)}
                </select>
              </div>
              <div className="input-group">
                <label>Giáo viên</label>
                <select value={form.teacher_id} onChange={(e) => setForm((p) => ({ ...p, teacher_id: e.target.value }))}>
                  <option value="">— Chưa phân công —</option>
                  {teachers.map((t) => <option key={t.id} value={t.id}>{t.name ?? t.username}</option>)}
                </select>
              </div>
            </div>
            {msg && <p style={{ fontSize: '0.85rem', color: '#dc2626', marginBottom: '0.75rem' }}>{msg}</p>}
            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
              <button type="button" className="btn btn-primary" onClick={onClose} disabled={saving}>Huỷ</button>
              <button type="submit" className="btn btn-secondary" disabled={saving}>
                {saving ? 'Đang lưu...' : 'Lưu thay đổi'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

// ─── Tab button ───────────────────────────────────────────────────────────────
function Tab({ label, active, onClick }) {
  return (
    <button
      onClick={onClick}
      style={{
        padding: '0.5rem 1.25rem',
        border: 'none',
        borderBottom: active ? '2px solid var(--blue-primary)' : '2px solid transparent',
        background: 'none',
        cursor: 'pointer',
        fontWeight: active ? 700 : 400,
        color: active ? 'var(--blue-primary)' : '#64748b',
        fontSize: '0.9rem',
        transition: 'all 0.15s',
      }}
    >
      {label}
    </button>
  );
}

// ─── Import Classes Modal ─────────────────────────────────────────────────────
const TEMPLATE_CSV = [
  'name,level,course_type,schedule_text,total_sessions,max_students,manager_name,manager_username,teacher_username',
  'IELG01,0-3.5,IELTS,T5 (17:00-19:00); CN (14:00-16:00),30,18,Trần Thảo,QLHV01,GV001',
  'IELG02,3.5-4.5,IELTS,T4 (19:30-21:30); CN (16:30-18:30),40,15,Trần Thảo,QLHV01,GV002',
  'IELG03,4.5-5.5,IELTS,,30,12,Hà Hương,,',
].join('\n');

function ImportClassModal({ isOpen, onClose, onImported }) {
  const fileRef                     = useRef(null);
  const [rows, setRows]             = useState([]);
  const [fileName, setFileName]     = useState('');
  const [parseErr, setParseErr]     = useState('');
  const [saving, setSaving]         = useState(false);
  const [result, setResult]         = useState(null);

  useState(() => { if (!isOpen) { setRows([]); setFileName(''); setParseErr(''); setResult(null); } });

  async function handleFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setParseErr('');
    setResult(null);
    const ext = file.name.split('.').pop().toLowerCase();
    try {
      let parsed = [];
      if (ext === 'csv') {
        const text = await file.text();
        const Papa = (await import('papaparse')).default;
        const res  = Papa.parse(text.trim(), { header: true, skipEmptyLines: true });
        parsed = res.data;
      } else if (ext === 'xlsx' || ext === 'xls') {
        const buffer = await file.arrayBuffer();
        const XLSX   = await import('xlsx');
        const wb     = XLSX.read(buffer, { type: 'array' });
        const ws     = wb.Sheets[wb.SheetNames[0]];
        parsed = XLSX.utils.sheet_to_json(ws, { defval: '' });
      } else {
        setParseErr('Chỉ hỗ trợ file .csv, .xlsx, .xls');
        return;
      }
      if (parsed.length === 0) { setParseErr('File trống hoặc không đọc được dữ liệu.'); return; }
      setRows(parsed);
    } catch (err) {
      setParseErr('Không đọc được file: ' + err.message);
    }
  }

  async function handleImport() {
    setSaving(true); setResult(null);
    try {
      const res  = await fetch('/api/admin/classes/import', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ rows }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setResult(json);
      if (json.imported > 0) onImported();
    } catch (err) {
      setParseErr(err.message);
    } finally {
      setSaving(false);
    }
  }

  const templateHref = 'data:text/csv;charset=utf-8,' + encodeURIComponent(TEMPLATE_CSV);

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Import lớp học từ file">
      <div style={{ marginBottom: '1rem' }}>
        <p style={{ fontSize: '0.85rem', color: '#64748b', marginBottom: '8px' }}>
          File cần có cột: <strong>name</strong>, <strong>level</strong> (bắt buộc).
          Tuỳ chọn: course_type, schedule_text, total_sessions, max_students, manager_name, manager_username, teacher_username.
        </p>
        <a href={templateHref} download="mau_import_lop_hoc.csv"
          style={{ fontSize: '0.8rem', color: 'var(--blue-primary)', textDecoration: 'underline' }}>
          Tải file mẫu CSV
        </a>
      </div>

      <div className="input-group">
        <label>Chọn file (.csv, .xlsx, .xls)</label>
        <input ref={fileRef} type="file" accept=".csv,.xlsx,.xls" onChange={handleFile}
          style={{ padding: '6px', border: '1px solid #cbd5e1', borderRadius: '6px', width: '100%', fontSize: '0.875rem' }} />
      </div>

      {parseErr && <p style={{ color: '#dc2626', fontSize: '0.85rem', marginBottom: '0.75rem' }}>{parseErr}</p>}

      {rows.length > 0 && !result && (
        <div style={{ marginBottom: '1rem' }}>
          <p style={{ fontSize: '0.8rem', color: '#475569', marginBottom: '6px' }}>
            Đọc được <strong>{rows.length}</strong> dòng từ <em>{fileName}</em>. Xem trước:
          </p>
          <div style={{ maxHeight: '160px', overflowY: 'auto', overflowX: 'auto', border: '1px solid #e2e8f0', borderRadius: '6px' }}>
            <table style={{ width: '100%', fontSize: '0.75rem', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ background: '#f8fafc' }}>
                  {Object.keys(rows[0]).map((k) => (
                    <th key={k} style={{ padding: '4px 8px', textAlign: 'left', borderBottom: '1px solid #e2e8f0', fontWeight: 600, whiteSpace: 'nowrap' }}>{k}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, 5).map((r, i) => (
                  <tr key={i}>
                    {Object.values(r).map((v, j) => (
                      <td key={j} style={{ padding: '3px 8px', borderBottom: '1px solid #f1f5f9', color: '#475569', whiteSpace: 'nowrap' }}>{String(v)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {rows.length > 5 && <p style={{ fontSize: '0.72rem', color: '#94a3b8', marginTop: '4px' }}>...và {rows.length - 5} dòng nữa</p>}
        </div>
      )}

      {result && (
        <div style={{ marginBottom: '1rem', padding: '12px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
          <p style={{ fontWeight: 700, color: '#166534', marginBottom: '6px' }}>Kết quả import:</p>
          <p style={{ fontSize: '0.85rem', color: '#166534' }}>✓ Tạo thành công: <strong>{result.imported}</strong> lớp</p>
          {result.skipped?.length > 0 && (
            <p style={{ fontSize: '0.85rem', color: '#92400e', marginTop: '4px' }}>
              Bỏ qua ({result.skipped.length}): {result.skipped.map((s) => s.name).join(', ')}
            </p>
          )}
          {result.errors?.length > 0 && (
            <p style={{ fontSize: '0.85rem', color: '#dc2626', marginTop: '4px' }}>
              Lỗi ({result.errors.length}): {result.errors.map((e) => `${e.name ?? '?'} — ${e.reason}`).join('; ')}
            </p>
          )}
        </div>
      )}

      <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
        <button onClick={onClose} style={{ padding: '0.5rem 1rem', border: '1px solid #e2e8f0', borderRadius: '6px', background: '#fff', cursor: 'pointer' }}>
          {result ? 'Đóng' : 'Huỷ'}
        </button>
        {!result && (
          <button className="btn btn-secondary" onClick={handleImport} disabled={rows.length === 0 || saving}>
            {saving ? 'Đang import...' : `Import ${rows.length > 0 ? rows.length + ' lớp' : ''}`}
          </button>
        )}
      </div>
    </Modal>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function AdminClassesPage() {
  const [tab, setTab] = useState('overview'); // 'overview' | 'manage' | 'tests'

  // Data
  const { data: overviewData, isLoading: overviewLoading } = useFetch('/api/classes/overview');
  const { data: classesData, isLoading: classesLoading, mutate } = useFetch('/api/classes/list');
  const { data: teachersData }  = useFetch('/api/users/teachers');
  const { data: subAdminsData } = useFetch('/api/users/list?role=sub_admin');
  const { data: alertsData }    = useFetch('/api/admin/alerts');

  const teachers      = teachersData?.data  ?? [];
  const subAdmins     = subAdminsData?.data ?? [];
  const classes       = classesData?.data   ?? [];
  const overviewItems = overviewData?.data  ?? [];
  const missingAttIds = useMemo(
    () => new Set((alertsData?.data ?? []).filter((a) => a.type === 'missing_attendance').map((a) => a.class_id)),
    [alertsData]
  );

  const [importOpen, setImportOpen] = useState(false);

  // ── Create form ───────────────────────────────────────────────────────────
  const EMPTY_FORM = { name: '', level: '', teacher_id: '', manager_id: '', course_type: '', schedule_text: '', manager_name: '', total_sessions: '', max_students: '' };
  const [form,      setForm]      = useState(EMPTY_FORM);
  const [creating,  setCreating]  = useState(false);
  const [createMsg, setCreateMsg] = useState('');

  async function handleCreate(e) {
    e.preventDefault();
    setCreating(true);
    setCreateMsg('');
    try {
      const res  = await fetch('/api/classes/create', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ ...form, teacher_id: form.teacher_id || null, manager_id: form.manager_id || null }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setForm(EMPTY_FORM);
      setCreateMsg(`✓ Đã tạo lớp "${json.data.name}"`);
      mutate();
      setTimeout(() => setCreateMsg(''), 3000);
    } catch (err) {
      setCreateMsg(err.message);
    } finally {
      setCreating(false);
    }
  }

  // ── Assign teacher inline ─────────────────────────────────────────────────
  const [assigningId,      setAssigningId]      = useState(null);
  const [assignTeacherId,  setAssignTeacherId]  = useState('');
  const [assignSaving,     setAssignSaving]     = useState(false);

  function startAssign(cls) { setAssigningId(cls.id); setAssignTeacherId(cls.teacher_id ?? ''); }

  async function saveAssign(classId) {
    setAssignSaving(true);
    try {
      const res = await fetch('/api/classes/assign-teacher', {
        method:  'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ classId, teacher_id: assignTeacherId || null }),
      });
      if (!res.ok) throw new Error();
      setAssigningId(null);
      mutate();
    } finally {
      setAssignSaving(false);
    }
  }

  // ── Edit class ───────────────────────────────────────────────────────────
  const [editingClass, setEditingClass] = useState(null);

  // ── Bulk selection ────────────────────────────────────────────────────────
  const [selectedClasses, setSelectedClasses] = useState(new Set());
  const [bulkTeacherId,   setBulkTeacherId]   = useState('');
  const [bulkAssigning,   setBulkAssigning]   = useState(false);
  const [bulkDeleting,    setBulkDeleting]    = useState(false);

  const allClassIds    = classes.map((c) => c.id);
  const allSelected    = allClassIds.length > 0 && allClassIds.every((id) => selectedClasses.has(id));
  const someSelected   = selectedClasses.size > 0;

  function toggleClass(id) {
    setSelectedClasses((prev) => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
  }
  function toggleAllClasses() {
    setSelectedClasses(allSelected ? new Set() : new Set(allClassIds));
  }

  async function handleBulkAssign() {
    if (!bulkTeacherId) { alert('Vui lòng chọn giáo viên trước'); return; }
    setBulkAssigning(true);
    try {
      const res  = await fetch('/api/admin/classes/bulk-assign', {
        method:  'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ classIds: [...selectedClasses], teacher_id: Number(bulkTeacherId) }),
      });
      if (!res.ok) { const j = await res.json(); throw new Error(j.error); }
      setSelectedClasses(new Set()); setBulkTeacherId(''); mutate();
    } catch (e) { alert('Lỗi: ' + e.message); }
    finally { setBulkAssigning(false); }
  }

  async function handleBulkDelete() {
    if (!confirm(`Xoá ${selectedClasses.size} lớp đã chọn?\nToàn bộ học viên trong lớp sẽ bị huỷ enrollment. Hành động không thể hoàn tác.`)) return;
    setBulkDeleting(true);
    try {
      const res  = await fetch('/api/admin/classes/bulk-delete', {
        method:  'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ ids: [...selectedClasses] }),
      });
      if (!res.ok) { const j = await res.json(); throw new Error(j.error); }
      setSelectedClasses(new Set()); mutate();
    } catch (e) { alert('Lỗi: ' + e.message); }
    finally { setBulkDeleting(false); }
  }

  // ── Overview filters ──────────────────────────────────────────────────────
  const [search,        setSearch]        = useState('');
  const [filterType,    setFilterType]    = useState('');
  const [filterLevel,   setFilterLevel]   = useState('');
  const [filterTeacher, setFilterTeacher] = useState('');

  const courseTypes = useMemo(() => [...new Set(overviewItems.map((c) => c.course_type).filter(Boolean))].sort(), [overviewItems]);
  const levels      = useMemo(() => [...new Set(overviewItems.map((c) => c.level).filter(Boolean))].sort(),       [overviewItems]);
  const teacherList = useMemo(() => [...new Set(overviewItems.map((c) => c.teacher_name).filter((t) => t !== '—'))].sort(), [overviewItems]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return overviewItems.filter((c) => {
      if (search && !c.name.toLowerCase().includes(q) && !c.teacher_name.toLowerCase().includes(q) && !c.manager_name?.toLowerCase().includes(q)) return false;
      if (filterType    && c.course_type  !== filterType)    return false;
      if (filterLevel   && c.level        !== filterLevel)   return false;
      if (filterTeacher && c.teacher_name !== filterTeacher) return false;
      return true;
    });
  }, [overviewItems, search, filterType, filterLevel, filterTeacher]);

  const grouped = useMemo(() => {
    const map = new Map();
    filtered.forEach((c) => {
      const key = c.course_type || 'Khác';
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(c);
    });
    return [...map.entries()];
  }, [filtered]);

  const totalStudents  = filtered.reduce((a, c) => a + c.student_count, 0);
  const hasActiveFilter = search || filterType || filterLevel || filterTeacher;

  return (
    <DashboardLayout>
      {/* Page header + tabs */}
      <div style={{ marginBottom: '1.25rem' }}>
        <h1 className="text-2xl font-bold" style={{ color: 'var(--blue-primary)', marginBottom: '0.75rem' }}>
          Quản lý lớp học
        </h1>
        <div style={{ display: 'flex', borderBottom: '1px solid #e2e8f0' }}>
          <Tab label="Tổng hợp"       active={tab === 'overview'}  onClick={() => setTab('overview')}  />
          <Tab label="Tạo & Phân công" active={tab === 'manage'}    onClick={() => setTab('manage')}    />
          <Tab label="Kết quả KT"     active={tab === 'tests'}     onClick={() => setTab('tests')}     />
          <Tab label="Phản hồi"       active={tab === 'feedback'}  onClick={() => setTab('feedback')}  />
        </div>
      </div>

      {/* ── TAB: TỔNG HỢP ──────────────────────────────────────────────────── */}
      {tab === 'overview' && (
        <>
          {/* Stats + filters */}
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
                { label: 'Khoá',      value: filterType,    setter: setFilterType,    opts: courseTypes },
                { label: 'Trình độ',  value: filterLevel,   setter: setFilterLevel,   opts: levels },
                { label: 'Giáo viên', value: filterTeacher, setter: setFilterTeacher, opts: teacherList },
              ].map(({ label, value, setter, opts }) => (
                <div key={label} style={{ flex: '0 0 150px' }}>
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
              {hasActiveFilter && (
                <button
                  onClick={() => { setSearch(''); setFilterType(''); setFilterLevel(''); setFilterTeacher(''); }}
                  style={{ padding: '0.4rem 0.875rem', border: '1px solid #e2e8f0', borderRadius: '6px', background: '#fff', cursor: 'pointer', fontSize: '0.875rem', color: '#64748b', alignSelf: 'flex-end' }}
                >
                  Xóa bộ lọc
                </button>
              )}
              <p style={{ alignSelf: 'flex-end', fontSize: '0.8rem', color: '#64748b', paddingBottom: '2px', whiteSpace: 'nowrap' }}>
                {filtered.length} lớp · {totalStudents} học sinh
              </p>
            </div>
          </div>

          {overviewLoading && <p style={{ color: 'var(--blue-primary)', padding: '1rem' }}>Đang tải...</p>}

          {!overviewLoading && grouped.length === 0 && (
            <div className="card">
              <div className="card-body" style={{ textAlign: 'center', color: '#94a3b8', padding: '2rem' }}>
                Không tìm thấy lớp nào.
              </div>
            </div>
          )}

          {grouped.map(([courseType, groupClasses]) => (
            <div key={courseType} className="card" style={{ marginBottom: '1.25rem' }}>
              <div className="card-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--blue-primary)' }}>{courseType}</span>
                <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
                  {groupClasses.length} lớp · {groupClasses.reduce((a, c) => a + c.student_count, 0)} học sinh
                </span>
              </div>
              <div className="card-body p-0">
                <div className="table-wrapper">
                  <table className="table" style={{ fontSize: '0.82rem' }}>
                    <thead>
                      <tr>
                        <th style={{ minWidth: '90px' }}>Lớp</th>
                        <th style={{ minWidth: '55px', textAlign: 'center' }}>Sĩ số</th>
                        <th style={{ minWidth: '150px' }}>Thời gian</th>
                        <th style={{ minWidth: '90px' }}>Trình độ</th>
                        <th style={{ minWidth: '110px' }}>Giáo viên</th>
                        <th style={{ minWidth: '85px' }}>QLHV</th>
                        <th style={{ minWidth: '120px' }}>Tiến độ</th>
                        <th style={{ minWidth: '100px' }}>ĐD hôm nay</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {groupClasses.map((cls) => {
                        const lvl = getLevelStyle(cls.level);
                        return (
                          <tr key={cls.id}>
                            <td style={{ fontWeight: 700 }}>
                              <Link href={`/admin/classes/${cls.id}`} style={{ color: 'var(--blue-primary)', textDecoration: 'none' }}>
                                {cls.name}
                              </Link>
                            </td>
                            <td style={{ textAlign: 'center', fontWeight: 700 }}>
                              {cls.student_count}{cls.max_students ? `/${cls.max_students}` : ''}
                            </td>
                            <td style={{ color: '#475569' }}>{cls.schedule_text || <span style={{ color: '#cbd5e1' }}>—</span>}</td>
                            <td>
                              {cls.level
                                ? <span style={{ display: 'inline-block', background: lvl.bg, color: lvl.color, border: `1px solid ${lvl.border}`, padding: '2px 10px', borderRadius: '999px', fontWeight: 600, fontSize: '0.75rem', whiteSpace: 'nowrap' }}>{cls.level}</span>
                                : <span style={{ color: '#cbd5e1' }}>—</span>}
                            </td>
                            <td style={{ color: cls.teacher_name === '—' ? '#94a3b8' : '#1e293b', fontWeight: cls.teacher_name !== '—' ? 500 : 400 }}>{cls.teacher_name}</td>
                            <td style={{ color: cls.manager_name ? '#1e293b' : '#cbd5e1' }}>{cls.manager_name || '—'}</td>
                            <td><ProgressBar completed={cls.sessions_completed} total={cls.total_sessions} /></td>
                            <td style={{ whiteSpace: 'nowrap' }}>
                              {missingAttIds.has(cls.id)
                                ? <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#92400e', background: '#fef3c7', border: '1px solid #fcd34d', borderRadius: '4px', padding: '2px 8px' }}>⏳ Chưa ĐD</span>
                                : <span style={{ color: '#cbd5e1', fontSize: '0.75rem' }}>—</span>
                              }
                            </td>
                            <td>
                              <button
                                onClick={() => setEditingClass({ id: cls.id, name: cls.name, level: cls.level, course_type: cls.course_type, schedule_text: cls.schedule_text, total_sessions: cls.total_sessions, max_students: cls.max_students, manager_name: cls.manager_name, manager_id: cls.manager_id, teacher_id: cls.teacher_id })}
                                style={{ background: 'none', border: '1px solid #cbd5e1', borderRadius: '5px', padding: '3px 10px', fontSize: '0.75rem', cursor: 'pointer', color: 'var(--blue-primary)', whiteSpace: 'nowrap' }}
                              >
                                Sửa
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ))}
        </>
      )}

      {/* ── TAB: TẠO & PHÂN CÔNG ───────────────────────────────────────────── */}
      {tab === 'manage' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '1.5rem', alignItems: 'start' }}>
          {/* Create form */}
          <div className="card">
            <div className="card-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <h3>Tạo lớp mới</h3>
              <button
                type="button"
                onClick={() => setImportOpen(true)}
                style={{ padding: '4px 12px', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '0.75rem', cursor: 'pointer', color: 'var(--blue-primary)', background: '#fff', whiteSpace: 'nowrap' }}
              >
                Import CSV / Excel
              </button>
            </div>
            <div className="card-body">
              <form onSubmit={handleCreate}>
                <div className="input-group">
                  <label>Tên lớp *</label>
                  <input type="text" value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} placeholder="VD: IEBG38" required />
                </div>
                <div className="input-group">
                  <label>Trình độ *</label>
                  <input type="text" value={form.level} onChange={(e) => setForm((p) => ({ ...p, level: e.target.value }))} placeholder="VD: 3.5-4.5" required />
                </div>
                <div className="input-group">
                  <label>Khoá</label>
                  <input type="text" value={form.course_type} onChange={(e) => setForm((p) => ({ ...p, course_type: e.target.value }))} placeholder="VD: TPBG, Junior, Online..." />
                </div>
                <div className="input-group">
                  <label>Thời gian học</label>
                  <input type="text" value={form.schedule_text} onChange={(e) => setForm((p) => ({ ...p, schedule_text: e.target.value }))} placeholder="VD: T3, T5 (19:30-21:30)" />
                </div>
                <div style={{ display: 'flex', gap: '0.75rem' }}>
                  <div className="input-group" style={{ flex: 1 }}>
                    <label>Tổng buổi</label>
                    <input type="number" min="0" value={form.total_sessions} onChange={(e) => setForm((p) => ({ ...p, total_sessions: e.target.value }))} placeholder="VD: 30" />
                  </div>
                  <div className="input-group" style={{ flex: 1 }}>
                    <label>Sĩ số tối đa</label>
                    <input type="number" min="0" value={form.max_students} onChange={(e) => setForm((p) => ({ ...p, max_students: e.target.value }))} placeholder="VD: 15" />
                  </div>
                </div>
                <div className="input-group">
                  <label>QLHV (tài khoản)</label>
                  <select value={form.manager_id} onChange={(e) => setForm((p) => ({ ...p, manager_id: e.target.value }))}>
                    <option value="">— Chưa gán QLHV —</option>
                    {subAdmins.map((s) => <option key={s.id} value={s.id}>{s.name ?? s.username}</option>)}
                  </select>
                </div>
                <div className="input-group">
                  <label>Giáo viên phụ trách</label>
                  <select value={form.teacher_id} onChange={(e) => setForm((p) => ({ ...p, teacher_id: e.target.value }))}>
                    <option value="">— Chưa phân công —</option>
                    {teachers.map((t) => <option key={t.id} value={t.id}>{t.name ?? t.username}</option>)}
                  </select>
                </div>
                {createMsg && (
                  <p className="text-sm mb-3" style={{ color: createMsg.startsWith('✓') ? '#166534' : '#dc2626' }}>{createMsg}</p>
                )}
                <button type="submit" className="btn btn-secondary w-full" disabled={creating}>
                  {creating ? 'Đang tạo...' : 'Tạo lớp'}
                </button>
              </form>
            </div>
          </div>

          {/* Classes list + assign teacher */}
          <div className="card">
            <div className="card-header" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
              <h3 style={{ margin: 0, flex: '0 0 auto' }}>Danh sách lớp ({classes.length})</h3>
              {someSelected && (
                <>
                  <select
                    value={bulkTeacherId}
                    onChange={(e) => setBulkTeacherId(e.target.value)}
                    style={{ padding: '4px 8px', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '0.8rem' }}
                  >
                    <option value="">— Chọn giáo viên —</option>
                    {teachers.map((t) => <option key={t.id} value={t.id}>{t.name ?? t.username}</option>)}
                  </select>
                  <button
                    onClick={handleBulkAssign}
                    disabled={bulkAssigning || !bulkTeacherId}
                    style={{ padding: '4px 12px', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '0.8rem', cursor: 'pointer', color: 'var(--blue-primary)', background: '#fff', whiteSpace: 'nowrap', opacity: (!bulkTeacherId || bulkAssigning) ? 0.5 : 1 }}
                  >
                    {bulkAssigning ? '...' : `Phân công ${selectedClasses.size} lớp`}
                  </button>
                  <button
                    onClick={handleBulkDelete}
                    disabled={bulkDeleting}
                    style={{ padding: '4px 12px', border: '1px solid #fca5a5', borderRadius: '6px', fontSize: '0.8rem', cursor: 'pointer', color: '#dc2626', background: '#fff', whiteSpace: 'nowrap', fontWeight: 600, opacity: bulkDeleting ? 0.5 : 1 }}
                  >
                    {bulkDeleting ? '...' : `Xoá ${selectedClasses.size} lớp`}
                  </button>
                </>
              )}
            </div>
            <div className="card-body p-0">
              {classesLoading && <p className="p-4 text-sm text-gray-400">Đang tải...</p>}
              {!classesLoading && classes.length === 0 && <p className="p-4 text-sm text-gray-400">Chưa có lớp nào.</p>}
              {classes.length > 0 && (
                <div className="table-wrapper">
                  <table className="table">
                    <thead>
                      <tr>
                        <th style={{ width: '36px', textAlign: 'center' }}>
                          <input type="checkbox" checked={allSelected} onChange={toggleAllClasses} style={{ cursor: 'pointer' }} />
                        </th>
                        <th>Tên lớp</th>
                        <th>Khoá</th>
                        <th>Trình độ</th>
                        <th>Giáo viên</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {classes.map((cls) => (
                        <tr key={cls.id} style={{ background: selectedClasses.has(cls.id) ? '#fef2f2' : undefined }}>
                          <td style={{ textAlign: 'center' }}>
                            <input type="checkbox" checked={selectedClasses.has(cls.id)} onChange={() => toggleClass(cls.id)} style={{ cursor: 'pointer' }} />
                          </td>
                          <td style={{ fontWeight: 600 }}>{cls.name}</td>
                          <td style={{ color: '#64748b', fontSize: '0.8rem' }}>{cls.course_type || '—'}</td>
                          <td>
                            <span style={{ background: '#dbeafe', color: '#1e40af', padding: '2px 10px', borderRadius: '999px', fontSize: '0.75rem', fontWeight: 600 }}>
                              {cls.level}
                            </span>
                          </td>
                          <td>
                            {assigningId === cls.id ? (
                              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                                <select
                                  value={assignTeacherId}
                                  onChange={(e) => setAssignTeacherId(e.target.value)}
                                  style={{ padding: '4px 8px', border: '1px solid #cbd5e1', borderRadius: '5px', fontSize: '0.875rem' }}
                                >
                                  <option value="">— Bỏ phân công —</option>
                                  {teachers.map((t) => <option key={t.id} value={t.id}>{t.name ?? t.username}</option>)}
                                </select>
                                <button className="btn btn-secondary" style={{ padding: '4px 12px', fontSize: '0.8rem' }} onClick={() => saveAssign(cls.id)} disabled={assignSaving}>
                                  {assignSaving ? '...' : 'Lưu'}
                                </button>
                                <button style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8', fontSize: '0.8rem' }} onClick={() => setAssigningId(null)}>Huỷ</button>
                              </div>
                            ) : (
                              <span style={{ color: cls.teacher_name === '—' ? '#94a3b8' : '#1e293b' }}>{cls.teacher_name}</span>
                            )}
                          </td>
                          <td>
                            {assigningId !== cls.id && (
                              <div style={{ display: 'flex', gap: '0.4rem' }}>
                                <button
                                  style={{ background: 'none', border: '1px solid #cbd5e1', borderRadius: '5px', padding: '3px 10px', fontSize: '0.75rem', cursor: 'pointer', color: 'var(--blue-primary)' }}
                                  onClick={() => startAssign(cls)}
                                >
                                  Phân công
                                </button>
                                <button
                                  style={{ background: 'none', border: '1px solid #fcd34d', borderRadius: '5px', padding: '3px 10px', fontSize: '0.75rem', cursor: 'pointer', color: '#92400e' }}
                                  onClick={() => setEditingClass(cls)}
                                >
                                  Sửa
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── TAB: KẾT QUẢ KT ────────────────────────────────────────────────── */}
      {tab === 'tests' && <TestResultsTab classes={classes} />}

      {/* ── TAB: PHẢN HỒI ──────────────────────────────────────────────────── */}
      {tab === 'feedback' && <AdminFeedbackTab />}

      {editingClass && (
        <EditClassModal
          cls={editingClass}
          teachers={teachers}
          subAdmins={subAdmins}
          onClose={() => setEditingClass(null)}
          onSaved={mutate}
        />
      )}
      <ImportClassModal
        isOpen={importOpen}
        onClose={() => setImportOpen(false)}
        onImported={() => mutate()}
      />
    </DashboardLayout>
  );
}
