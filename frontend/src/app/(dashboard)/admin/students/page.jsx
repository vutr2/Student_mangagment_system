'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import DashboardLayout from '@/components/layout/DashboardLayout';
import Modal from '@/components/ui/Modal';
import { useFetch } from '@/hooks/useFetch';
import { useAppStore } from '@/store/useAppStore';

function formatDate(dateStr) {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('vi-VN');
}

function buildUrl(classId, search, showProgress) {
  const params = new URLSearchParams();
  if (classId)      params.set('classId', classId);
  if (search)       params.set('search', search);
  if (showProgress) params.set('includeProgress', '1');
  return `/api/students/list?${params.toString()}`;
}

// ─── Class badges ─────────────────────────────────────────────────────────────
function ClassBadges({ classes, showProgress }) {
  if (!classes || classes.length === 0) {
    return <span style={{ color: '#94a3b8', fontSize: '0.875rem' }}>Chưa có lớp</span>;
  }
  return (
    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
      {classes.map((c) => (
        <div key={c.enrollment_id} style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
          <span
            style={{
              background: c.enrollment_type === 'supplementary' ? '#f3e8ff' : '#dbeafe',
              color:      c.enrollment_type === 'supplementary' ? '#6b21a8' : '#1e40af',
              padding: '2px 10px', borderRadius: '999px',
              fontSize: '0.75rem', fontWeight: 600,
            }}
          >
            {c.class_name}
            {c.enrollment_type === 'supplementary' && (
              <span style={{ fontWeight: 400, opacity: 0.8 }}> · bổ trợ</span>
            )}
          </span>
          {showProgress && c.progress && (
            <div style={{ display: 'flex', gap: '3px', paddingLeft: '2px', flexWrap: 'wrap' }}>
              {c.progress.warned && (
                <span style={{ fontSize: '0.68rem', fontWeight: 700, color: '#dc2626', background: '#fef2f2', border: '1px solid #fca5a5', borderRadius: '4px', padding: '1px 5px' }}>
                  ⚠ Cảnh báo
                </span>
              )}
              <span style={{ fontSize: '0.68rem', color: '#166534', background: '#dcfce7', borderRadius: '3px', padding: '1px 4px' }}>
                {c.progress.present} có mặt
              </span>
              <span style={{ fontSize: '0.68rem', color: '#991b1b', background: '#fee2e2', borderRadius: '3px', padding: '1px 4px' }}>
                {c.progress.absent} vắng
              </span>
              {c.progress.late > 0 && (
                <span style={{ fontSize: '0.68rem', color: '#92400e', background: '#fef3c7', borderRadius: '3px', padding: '1px 4px' }}>
                  {c.progress.late} muộn
                </span>
              )}
              {c.progress.excused > 0 && (
                <span style={{ fontSize: '0.68rem', color: '#475569', background: '#f1f5f9', borderRadius: '3px', padding: '1px 4px' }}>
                  {c.progress.excused} có phép
                </span>
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

// ─── Add supplementary modal ──────────────────────────────────────────────────
function AddSupplementaryModal({ isOpen, onClose, student, classes, onAdded }) {
  const [classId, setClassId] = useState('');
  const [saving, setSaving]   = useState(false);
  const [err, setErr]         = useState('');

  useEffect(() => { if (isOpen) { setClassId(''); setErr(''); } }, [isOpen]);

  // Exclude classes the student is already enrolled in
  const currentClassIds = new Set((student?.classes ?? []).map((c) => c.class_id));
  const available = (classes ?? []).filter((c) => !currentClassIds.has(c.id));

  async function handleAdd() {
    if (!classId) { setErr('Chọn lớp bổ trợ.'); return; }
    setSaving(true); setErr('');
    try {
      const res  = await fetch('/api/enrollments/supplementary', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ studentId: student.id, classId: Number(classId) }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      onAdded();
      onClose();
    } catch (e) {
      setErr(e.message || 'Thêm thất bại');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Thêm lớp bổ trợ">
      {student && (
        <p style={{ fontSize: '0.875rem', color: '#475569', marginBottom: '1rem' }}>
          Học sinh: <strong>{student.name}</strong>
        </p>
      )}
      <div className="input-group">
        <label>Lớp bổ trợ *</label>
        <select value={classId} onChange={(e) => setClassId(e.target.value)}>
          <option value="">— Chọn lớp —</option>
          {available.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
        {available.length === 0 && (
          <p style={{ fontSize: '0.8rem', color: '#94a3b8', marginTop: '4px' }}>
            Không còn lớp nào khả dụng.
          </p>
        )}
      </div>
      {err && <p style={{ color: '#dc2626', fontSize: '0.875rem', marginBottom: '0.5rem' }}>{err}</p>}
      <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
        <button onClick={onClose} style={{ padding: '0.5rem 1rem', border: '1px solid #e2e8f0', borderRadius: '6px', background: '#fff', cursor: 'pointer' }}>Huỷ</button>
        <button className="btn btn-secondary" onClick={handleAdd} disabled={saving || available.length === 0}>
          {saving ? 'Đang thêm...' : 'Thêm'}
        </button>
      </div>
    </Modal>
  );
}

// ─── Import Modal ─────────────────────────────────────────────────────────────
function ImportModal({ isOpen, onClose, onImported }) {
  const fileRef                   = useRef(null);
  const [rows, setRows]           = useState([]);
  const [fileName, setFileName]   = useState('');
  const [parseErr, setParseErr]   = useState('');
  const [saving, setSaving]       = useState(false);
  const [result, setResult]       = useState(null);
  const [classId, setClassId]     = useState('');

  const { data: classesData } = useFetch(isOpen ? '/api/classes/list' : null);
  const classList = classesData?.data ?? [];

  useEffect(() => { if (!isOpen) { setRows([]); setFileName(''); setParseErr(''); setResult(null); setClassId(''); } }, [isOpen]);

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
      const res  = await fetch('/api/admin/students/import', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ rows, classId: classId ? Number(classId) : null }),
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

  const templateCsv = 'data:text/csv;charset=utf-8,username,password\nSV2024001,matkhau123\nSV2024002,matkhau123';

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Import học viên từ file">
      <div style={{ marginBottom: '1rem' }}>
        <p style={{ fontSize: '0.85rem', color: '#64748b', marginBottom: '8px' }}>
          File cần có các cột: <strong>username</strong>, <strong>password</strong> (bắt buộc).
        </p>
        <a href={templateCsv} download="mau_import_hoc_vien.csv"
          style={{ fontSize: '0.8rem', color: 'var(--blue-primary)', textDecoration: 'underline' }}>
          Tải file mẫu CSV
        </a>
      </div>

      <div className="input-group">
        <label>Xếp vào lớp <span style={{ color: '#94a3b8', fontWeight: 400 }}>(tuỳ chọn)</span></label>
        <select
          value={classId}
          onChange={(e) => setClassId(e.target.value)}
          style={{ width: '100%', padding: '0.45rem 0.6rem', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '0.875rem' }}
        >
          <option value="">— Không xếp lớp —</option>
          {classList.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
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
          <div style={{ maxHeight: '160px', overflowY: 'auto', border: '1px solid #e2e8f0', borderRadius: '6px' }}>
            <table style={{ width: '100%', fontSize: '0.75rem', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ background: '#f8fafc' }}>
                  {Object.keys(rows[0]).map((k) => (
                    <th key={k} style={{ padding: '4px 8px', textAlign: 'left', borderBottom: '1px solid #e2e8f0', fontWeight: 600 }}>{k}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, 5).map((r, i) => (
                  <tr key={i}>
                    {Object.values(r).map((v, j) => (
                      <td key={j} style={{ padding: '3px 8px', borderBottom: '1px solid #f1f5f9', color: '#475569' }}>{String(v)}</td>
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
          <p style={{ fontSize: '0.85rem', color: '#166534' }}>✓ Tạo thành công: <strong>{result.imported}</strong> học viên</p>
          {result.enrolled > 0 && (
            <p style={{ fontSize: '0.85rem', color: '#166534', marginTop: '2px' }}>✓ Đã xếp vào lớp: <strong>{result.enrolled}</strong> học viên</p>
          )}
          {result.skipped?.length > 0 && (
            <p style={{ fontSize: '0.85rem', color: '#92400e', marginTop: '4px' }}>
              Bỏ qua ({result.skipped.length}): {result.skipped.map((s) => s.username).join(', ')}
            </p>
          )}
          {result.errors?.length > 0 && (
            <p style={{ fontSize: '0.85rem', color: '#dc2626', marginTop: '4px' }}>
              Lỗi ({result.errors.length}): {result.errors.map((e) => `${e.username ?? '?'} — ${e.reason}`).join('; ')}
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
            {saving ? 'Đang import...' : `Import ${rows.length > 0 ? rows.length + ' học viên' : ''}`}
          </button>
        )}
      </div>
    </Modal>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function AdminStudentsPage() {
  const user = useAppStore((s) => s.user);
  const [classId, setClassId]           = useState('');
  const [searchInput, setSearchInput]   = useState('');
  const [search, setSearch]             = useState('');
  const [modalStudent, setModalStudent] = useState(null);
  const [importOpen, setImportOpen]     = useState(false);
  const [selected, setSelected]         = useState(new Set());
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const [showProgress, setShowProgress] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setSearch(searchInput.trim()), 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  const { data: classesData }                      = useFetch('/api/classes/list');
  const { data: studentsData, isLoading, mutate } = useFetch(buildUrl(classId, search, showProgress && !classId));

  const students   = studentsData?.data ?? [];
  const isAdmin    = user?.role === 'admin';
  const isSubAdmin = user?.role === 'sub_admin';

  const allIds       = students.map((s) => s.id);
  const allSelected  = allIds.length > 0 && allIds.every((id) => selected.has(id));
  const someSelected = selected.size > 0;

  function toggleOne(id) {
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  function toggleAll() {
    if (allSelected) {
      setSelected(new Set());
    } else {
      setSelected(new Set(allIds));
    }
  }

  async function handleBulkDelete() {
    const count = selected.size;
    if (!confirm(`Xoá ${count} tài khoản đã chọn?\nHành động này không thể hoàn tác.`)) return;
    setBulkDeleting(true);
    try {
      const res  = await fetch('/api/admin/users/bulk-delete', {
        method:  'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ ids: [...selected] }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setSelected(new Set());
      mutate();
    } catch (e) {
      alert('Xoá thất bại: ' + e.message);
    } finally {
      setBulkDeleting(false);
    }
  }
  const perms    = user?.permissions ?? [];
  const canImport  = isAdmin || perms.includes('import_students');
  const canManage  = isAdmin || perms.includes('manage_classes');
  const showDob    = isAdmin || perms.includes('view_student_dob');
  const showCccd   = isAdmin || perms.includes('view_student_cccd');
  const showPhone  = isAdmin || perms.includes('view_student_phone');

  // Adapt: when filtering by class, API returns flat list with class_id/class_name
  // When all students, API returns classes[] array
  function getClasses(s) {
    if (s.classes) return s.classes; // all-students mode
    if (s.class_name && s.class_name !== '—') {
      return [{ enrollment_id: null, class_id: s.class_id, class_name: s.class_name, enrollment_type: 'main' }];
    }
    return [];
  }

  return (
    <DashboardLayout>
      <h1 className="text-2xl font-bold mb-6" style={{ color: 'var(--blue-primary)' }}>
        Danh sách học sinh
      </h1>

      <div className="mb-4 flex items-end gap-4 flex-wrap">
        <div style={{ flex: '1 1 220px' }}>
          <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 500, marginBottom: '4px', color: '#374151' }}>
            Tìm kiếm
          </label>
          <input
            type="text"
            placeholder="Tìm theo tên hoặc mã học sinh..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            style={{ width: '100%', padding: '0.5rem 0.75rem', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '0.875rem', outline: 'none' }}
          />
        </div>
        <div className="input-group" style={{ flex: '0 0 220px', marginBottom: 0 }}>
          <label htmlFor="classSelect">Lọc theo lớp</label>
          <select id="classSelect" value={classId} onChange={(e) => setClassId(e.target.value)}>
            <option value="">— Tất cả học sinh —</option>
            {classesData?.data?.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>
        <p className="text-sm" style={{ color: '#6b7280', paddingBottom: '2px', whiteSpace: 'nowrap' }}>
          {isLoading ? '' : `${students.length} học sinh`}
        </p>
        {!classId && (
          <button
            onClick={() => setShowProgress((v) => !v)}
            style={{
              whiteSpace: 'nowrap', padding: '0.45rem 1rem', fontSize: '0.875rem',
              borderRadius: '6px', cursor: 'pointer', fontWeight: 600,
              border: showProgress ? '1px solid #6366f1' : '1px solid #cbd5e1',
              background: showProgress ? '#eef2ff' : '#fff',
              color: showProgress ? '#4338ca' : '#374151',
            }}
          >
            {showProgress ? '📊 Ẩn tiến độ' : '📊 Xem tiến độ'}
          </button>
        )}
        {isSubAdmin && (
          <span style={{ fontSize: '0.75rem', color: '#6b7280', background: '#f1f5f9', border: '1px solid #e2e8f0', borderRadius: '6px', padding: '4px 10px', whiteSpace: 'nowrap' }}>
            Chỉ hiển thị lớp bạn phụ trách
          </span>
        )}
        {canImport && (
          <button
            onClick={() => setImportOpen(true)}
            className="btn btn-secondary"
            style={{ whiteSpace: 'nowrap', padding: '0.45rem 1rem', fontSize: '0.875rem' }}
          >
            Import CSV / Excel
          </button>
        )}
        {isAdmin && someSelected && (
          <button
            onClick={handleBulkDelete}
            disabled={bulkDeleting}
            style={{ whiteSpace: 'nowrap', padding: '0.45rem 1rem', fontSize: '0.875rem', borderRadius: '6px', border: '1px solid #fca5a5', background: '#fff', color: '#dc2626', cursor: 'pointer', fontWeight: 600, opacity: bulkDeleting ? 0.6 : 1 }}
          >
            {bulkDeleting ? 'Đang xoá...' : `Xoá ${selected.size} tài khoản`}
          </button>
        )}
      </div>

      <div className="card">
        <div className="card-body p-0">
          {isLoading && <p className="p-4 text-sm text-gray-400">Đang tải...</p>}
          {!isLoading && students.length === 0 && (
            <p className="p-4 text-sm text-gray-400">Không có học sinh nào.</p>
          )}
          {!isLoading && students.length > 0 && (
            <div className="table-wrapper">
              <table className="table">
                <thead>
                  <tr>
                    {isAdmin && (
                      <th style={{ width: '36px', textAlign: 'center' }}>
                        <input type="checkbox" checked={allSelected} onChange={toggleAll} style={{ cursor: 'pointer' }} />
                      </th>
                    )}
                    <th>Họ tên</th>
                    {showDob   && <th>Ngày sinh</th>}
                    {showCccd  && <th>CCCD</th>}
                    {showPhone && <th>Số điện thoại</th>}
                    <th>Lớp đang học</th>
                    {canManage && !classId && <th></th>}
                  </tr>
                </thead>
                <tbody>
                  {students.map((s) => {
                    const cls = getClasses(s);
                    return (
                      <tr key={s.id} style={{ background: selected.has(s.id) ? '#fef2f2' : undefined }}>
                        {isAdmin && (
                          <td style={{ textAlign: 'center' }}>
                            <input type="checkbox" checked={selected.has(s.id)} onChange={() => toggleOne(s.id)} style={{ cursor: 'pointer' }} />
                          </td>
                        )}
                        <td>
                          <Link href={`/admin/students/${s.username}`} style={{ fontWeight: 600, color: 'var(--blue-primary)', textDecoration: 'none' }}>
                            {s.name ?? s.username}
                          </Link>
                          <p style={{ fontSize: '0.75rem', color: '#94a3b8' }}>{s.username}</p>
                        </td>
                        {showDob   && <td style={{ color: '#475569' }}>{formatDate(s.dob)}</td>}
                        {showCccd  && <td style={{ color: '#475569' }}>{s.cccd ?? '—'}</td>}
                        {showPhone && <td style={{ color: '#475569' }}>{s.phone ?? '—'}</td>}
                        <td><ClassBadges classes={cls} showProgress={showProgress && !classId} /></td>
                        {canManage && !classId && (
                          <td>
                            <button
                              onClick={() => setModalStudent(s)}
                              style={{ padding: '3px 10px', border: '1px solid #cbd5e1', borderRadius: '5px', fontSize: '0.75rem', cursor: 'pointer', color: 'var(--blue-primary)', background: '#fff', whiteSpace: 'nowrap' }}
                            >
                              + Lớp bổ trợ
                            </button>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <AddSupplementaryModal
        isOpen={!!modalStudent}
        onClose={() => setModalStudent(null)}
        student={modalStudent}
        classes={classesData?.data ?? []}
        onAdded={() => mutate()}
      />

      <ImportModal
        isOpen={importOpen}
        onClose={() => setImportOpen(false)}
        onImported={() => mutate()}
      />

    </DashboardLayout>
  );
}
