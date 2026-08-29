'use client';

import DashboardLayout from '@/components/layout/DashboardLayout';
import { useFetch } from '@/hooks/useFetch';
import { useState } from 'react';
import { PERMISSION_LIST } from '@/lib/permissions';

function PermCheckbox({ permKey, label, perms, onToggle }) {
  const checked = perms.includes(permKey);
  return (
    <label
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '0.625rem',
        cursor: 'pointer',
        padding: '0.5rem 0.75rem',
        borderRadius: '6px',
        background: checked ? 'var(--blue-light)' : 'transparent',
        border: '1px solid',
        borderColor: checked ? 'var(--blue-primary)' : '#e2e8f0',
        transition: 'all 0.15s',
      }}
    >
      <input
        type="checkbox"
        checked={checked}
        onChange={() => onToggle(permKey)}
        style={{
          accentColor: 'var(--blue-primary)',
          width: '16px',
          height: '16px',
        }}
      />
      <span style={{ fontSize: '0.875rem', color: '#1e293b' }}>{label}</span>
    </label>
  );
}

export default function TeachersPage() {
  const { data: teachersData, isLoading: tLoading, mutate: mutateTeachers } = useFetch(
    '/api/users/teachers'
  );
  const { data: classesData, isLoading: cLoading } =
    useFetch('/api/classes/list');

  const [selected, setSelected] = useState(null);
  const [perms, setPerms] = useState([]);
  const [permsLoading, setPermsLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState('');
  const [resetTarget, setResetTarget] = useState(null); // { id, name }
  const [newPw, setNewPw] = useState('');
  const [resetSaving, setResetSaving] = useState(false);
  const [resetMsg, setResetMsg] = useState('');
  const [editTarget, setEditTarget]   = useState(null); // { id, username, name }
  const [editUsername, setEditUsername] = useState('');
  const [editRole, setEditRole]         = useState('teacher');
  const [editSaving, setEditSaving]     = useState(false);
  const [editMsg, setEditMsg]           = useState('');

  async function doResetPw(e) {
    e.preventDefault();
    if (newPw.length < 6) {
      setResetMsg('Mật khẩu phải có ít nhất 6 ký tự');
      return;
    }
    setResetSaving(true);
    setResetMsg('');
    try {
      const res = await fetch(
        `/api/admin/users/${resetTarget.id}/reset-password`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ newPassword: newPw }),
        }
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setResetMsg('Đã đặt lại mật khẩu');
      setTimeout(() => {
        setResetTarget(null);
        setNewPw('');
        setResetMsg('');
      }, 1200);
    } catch (err) {
      setResetMsg(err.message);
    } finally {
      setResetSaving(false);
    }
  }

  async function doEditAccount(e) {
    e.preventDefault();
    setEditSaving(true); setEditMsg('');
    try {
      const res = await fetch(`/api/admin/users/${editTarget.id}/update-account`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: editUsername, role: editRole }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setEditMsg('✓ Đã cập nhật tài khoản');
      setTimeout(() => {
        setEditTarget(null);
        mutateTeachers();
      }, 900);
    } catch (err) {
      setEditMsg(err.message);
    } finally {
      setEditSaving(false);
    }
  }

  const isLoading = tLoading || cLoading;
  const teachers = teachersData?.data ?? [];
  const classes = classesData?.data ?? [];

  const classByTeacher = new Map();
  for (const cls of classes) {
    if (!cls.teacher_id) continue;
    if (!classByTeacher.has(cls.teacher_id))
      classByTeacher.set(cls.teacher_id, []);
    classByTeacher.get(cls.teacher_id).push(cls);
  }

  const assigned = teachers.filter((t) => classByTeacher.has(t.id));
  const unassigned = teachers.filter((t) => !classByTeacher.has(t.id));

  async function openPanel(teacher) {
    setSelected(teacher);
    setSaveMsg('');
    setPermsLoading(true);
    try {
      const res = await fetch(
        `/api/admin/sub-admin-permissions?userId=${teacher.id}`
      );
      const json = await res.json();
      setPerms(json.data ?? []);
    } finally {
      setPermsLoading(false);
    }
  }

  function togglePerm(key) {
    setPerms((prev) =>
      prev.includes(key) ? prev.filter((p) => p !== key) : [...prev, key]
    );
  }

  async function savePerms() {
    setSaving(true);
    setSaveMsg('');
    try {
      const res = await fetch('/api/admin/sub-admin-permissions', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: selected.id, permissions: perms }),
      });
      if (!res.ok) {
        const json = await res.json();
        setSaveMsg(`Lỗi: ${json.error}`);
      } else {
        setSaveMsg('Đã lưu quyền thành công.');
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <DashboardLayout>
      <h1
        className="text-2xl font-bold mb-6"
        style={{ color: 'var(--blue-primary)' }}
      >
        Giáo viên
      </h1>

      {isLoading && <p className="text-sm text-gray-400">Đang tải...</p>}

      {!isLoading && (
        <div
          style={{
            display: 'flex',
            gap: '1.5rem',
            alignItems: 'flex-start',
            flexWrap: 'wrap',
          }}
        >
          {/* Teacher tables */}
          <div
            style={{
              flex: '1 1 480px',
              minWidth: 0,
              display: 'grid',
              gap: '24px',
            }}
          >
            {/* Assigned */}
            <div className="card">
              <div
                className="card-header"
                style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
              >
                <h3 style={{ margin: 0 }}>Đang giảng dạy</h3>
                <span
                  style={{
                    background: '#dcfce7',
                    color: '#166534',
                    borderRadius: '999px',
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    padding: '1px 8px',
                  }}
                >
                  {assigned.length}
                </span>
              </div>
              <div className="card-body p-0">
                {assigned.length === 0 ? (
                  <p className="p-4 text-sm" style={{ color: '#94a3b8' }}>
                    Chưa có giáo viên nào được phân công.
                  </p>
                ) : (
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Giáo viên</th>
                        <th>Mã GV</th>
                        <th>Lớp đang dạy</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {assigned.map((teacher) => (
                        <tr key={teacher.id}>
                          <td style={{ fontWeight: 600, color: '#1e293b' }}>
                            {teacher.name ?? teacher.username}
                          </td>
                          <td style={{ color: '#64748b', fontSize: '0.8rem' }}>
                            {teacher.username}
                          </td>
                          <td>
                            <div
                              style={{
                                display: 'flex',
                                flexWrap: 'wrap',
                                gap: '6px',
                              }}
                            >
                              {(classByTeacher.get(teacher.id) ?? []).map(
                                (cls) => (
                                  <span
                                    key={cls.id}
                                    style={{
                                      background: '#dbeafe',
                                      color: '#1e40af',
                                      borderRadius: '999px',
                                      fontSize: '0.75rem',
                                      fontWeight: 600,
                                      padding: '2px 10px',
                                    }}
                                  >
                                    {cls.name}
                                    <span
                                      style={{
                                        fontWeight: 400,
                                        marginLeft: '4px',
                                        color: '#3b82f6',
                                      }}
                                    >
                                      ({cls.level})
                                    </span>
                                  </span>
                                )
                              )}
                            </div>
                          </td>
                          <td>
                            <div style={{ display: 'flex', gap: '0.4rem' }}>
                              <button
                                className="btn btn-secondary"
                                style={{
                                  fontSize: '0.75rem',
                                  padding: '4px 10px',
                                }}
                                onClick={() => openPanel(teacher)}
                              >
                                Phân Quyền
                              </button>
                              <button
                                style={{
                                  background: 'none',
                                  border: '1px solid #fcd34d',
                                  borderRadius: '5px',
                                  padding: '4px 10px',
                                  fontSize: '0.75rem',
                                  cursor: 'pointer',
                                  color: '#92400e',
                                }}
                                onClick={() => {
                                  setResetTarget(teacher);
                                  setNewPw('');
                                  setResetMsg('');
                                }}
                              >
                                Đổi MK
                              </button>
                              <button
                                style={{
                                  background: 'none',
                                  border: '1px solid #cbd5e1',
                                  borderRadius: '5px',
                                  padding: '4px 10px',
                                  fontSize: '0.75rem',
                                  cursor: 'pointer',
                                  color: 'var(--blue-primary)',
                                }}
                                onClick={() => {
                                  setEditTarget(teacher);
                                  setEditUsername(teacher.username);
                                  setEditRole(teacher.role ?? 'teacher');
                                  setEditMsg('');
                                }}
                              >
                                Sửa TK
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>

            {/* Unassigned */}
            <div className="card">
              <div
                className="card-header"
                style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
              >
                <h3 style={{ margin: 0 }}>Chưa được phân công</h3>
                <span
                  style={{
                    background: unassigned.length > 0 ? '#fef9c3' : '#f1f5f9',
                    color: unassigned.length > 0 ? '#854d0e' : '#94a3b8',
                    borderRadius: '999px',
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    padding: '1px 8px',
                  }}
                >
                  {unassigned.length}
                </span>
              </div>
              <div className="card-body p-0">
                {unassigned.length === 0 ? (
                  <p className="p-4 text-sm" style={{ color: '#94a3b8' }}>
                    Tất cả giáo viên đã được phân công lớp.
                  </p>
                ) : (
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Giáo viên</th>
                        <th>Mã GV</th>
                        <th>Trạng thái</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {unassigned.map((teacher) => (
                        <tr key={teacher.id}>
                          <td style={{ fontWeight: 600, color: '#1e293b' }}>
                            {teacher.name ?? teacher.username}
                          </td>
                          <td style={{ color: '#64748b', fontSize: '0.8rem' }}>
                            {teacher.username}
                          </td>
                          <td>
                            <span
                              style={{
                                background: '#fef9c3',
                                color: '#854d0e',
                                borderRadius: '999px',
                                fontSize: '0.75rem',
                                fontWeight: 600,
                                padding: '2px 10px',
                              }}
                            >
                              Chưa có lớp
                            </span>
                          </td>
                          <td>
                            <div style={{ display: 'flex', gap: '0.4rem' }}>
                              <button
                                className="btn btn-secondary"
                                style={{
                                  fontSize: '0.75rem',
                                  padding: '4px 10px',
                                }}
                                onClick={() => openPanel(teacher)}
                              >
                                Phân Quyền
                              </button>
                              <button
                                style={{
                                  background: 'none',
                                  border: '1px solid #fcd34d',
                                  borderRadius: '5px',
                                  padding: '4px 10px',
                                  fontSize: '0.75rem',
                                  cursor: 'pointer',
                                  color: '#92400e',
                                }}
                                onClick={() => {
                                  setResetTarget(teacher);
                                  setNewPw('');
                                  setResetMsg('');
                                }}
                              >
                                Đổi MK
                              </button>
                              <button
                                style={{
                                  background: 'none',
                                  border: '1px solid #cbd5e1',
                                  borderRadius: '5px',
                                  padding: '4px 10px',
                                  fontSize: '0.75rem',
                                  cursor: 'pointer',
                                  color: 'var(--blue-primary)',
                                }}
                                onClick={() => {
                                  setEditTarget(teacher);
                                  setEditUsername(teacher.username);
                                  setEditRole(teacher.role ?? 'teacher');
                                  setEditMsg('');
                                }}
                              >
                                Sửa TK
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          </div>

          {/* Permission panel */}
          {selected && (
            <div className="card" style={{ flex: '0 0 320px', minWidth: 0 }}>
              <div className="card-header">
                <span style={{ fontWeight: 600, color: 'var(--blue-primary)' }}>
                  Quyền của: {selected.name || selected.username}
                </span>
              </div>
              <div className="card-body">
                {permsLoading ? (
                  <p style={{ color: 'var(--blue-primary)' }}>
                    Đang tải quyền...
                  </p>
                ) : (
                  <>
                    <p
                      style={{
                        fontSize: '0.8rem',
                        color: '#64748b',
                        marginBottom: '1rem',
                      }}
                    >
                      Chọn những quyền bạn muốn cấp. Giáo viên cần đăng nhập lại
                      để quyền có hiệu lực.
                    </p>

                    <p
                      style={{
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        textTransform: 'uppercase',
                        letterSpacing: '0.05em',
                        color: '#94a3b8',
                        marginBottom: '0.5rem',
                      }}
                    >
                      Chức năng
                    </p>
                    <div
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.5rem',
                        marginBottom: '1rem',
                      }}
                    >
                      {PERMISSION_LIST.filter((p) => p.group === 'feature').map(
                        ({ key, label }) => (
                          <PermCheckbox
                            key={key}
                            permKey={key}
                            label={label}
                            perms={perms}
                            onToggle={togglePerm}
                          />
                        )
                      )}
                    </div>

                    {perms.includes('view_students') && (
                      <>
                        <p
                          style={{
                            fontSize: '0.75rem',
                            fontWeight: 700,
                            textTransform: 'uppercase',
                            letterSpacing: '0.05em',
                            color: '#94a3b8',
                            marginBottom: '0.5rem',
                            marginTop: '0.5rem',
                          }}
                        >
                          Trường thông tin học viên được xem
                        </p>
                        <div
                          style={{
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '0.5rem',
                            marginBottom: '1rem',
                          }}
                        >
                          {PERMISSION_LIST.filter(
                            (p) => p.group === 'student_field'
                          ).map(({ key, label }) => (
                            <PermCheckbox
                              key={key}
                              permKey={key}
                              label={label}
                              perms={perms}
                              onToggle={togglePerm}
                            />
                          ))}
                        </div>
                      </>
                    )}

                    {saveMsg && (
                      <p
                        style={{
                          fontSize: '0.875rem',
                          marginBottom: '0.75rem',
                          color: saveMsg.startsWith('Lỗi')
                            ? '#dc2626'
                            : '#065f46',
                        }}
                      >
                        {saveMsg}
                      </p>
                    )}
                    <button
                      className="btn btn-secondary"
                      onClick={savePerms}
                      disabled={saving}
                    >
                      {saving ? 'Đang lưu...' : 'Lưu quyền'}
                    </button>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Edit account modal */}
      {editTarget && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ width: 'min(420px, 100%)' }}>
            <div className="modal-header">
              <span>Sửa tài khoản: {editTarget.name ?? editTarget.username}</span>
              <button onClick={() => setEditTarget(null)}>&#10005;</button>
            </div>
            <div className="modal-body">
              <form onSubmit={doEditAccount}>
                <div className="input-group">
                  <label>Mã tài khoản</label>
                  <input
                    type="text"
                    value={editUsername}
                    onChange={(e) => setEditUsername(e.target.value.toUpperCase())}
                    autoFocus
                  />
                </div>
                <div className="input-group">
                  <label>Vai trò</label>
                  <select value={editRole} onChange={(e) => setEditRole(e.target.value)}>
                    <option value="student">Học viên</option>
                    <option value="teacher">Giáo viên</option>
                    <option value="parent">Phụ huynh</option>
                    <option value="sub_admin">Phụ quản trị</option>
                    <option value="admin">Quản trị viên</option>
                  </select>
                </div>
                {editRole !== (editTarget.role ?? 'teacher') && (
                  <p style={{ fontSize: '0.8rem', color: '#92400e', background: '#fef3c7', padding: '6px 10px', borderRadius: '6px', marginBottom: '12px' }}>
                    Lưu ý: Đổi vai trò sẽ ảnh hưởng đến quyền truy cập. Người dùng cần đăng nhập lại để thay đổi có hiệu lực.
                  </p>
                )}
                {editMsg && (
                  <p style={{ fontSize: '0.85rem', color: editMsg.startsWith('✓') ? '#166534' : '#dc2626', marginBottom: '0.75rem' }}>
                    {editMsg}
                  </p>
                )}
                <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
                  <button type="button" className="btn btn-primary" onClick={() => setEditTarget(null)}>Huỷ</button>
                  <button type="submit" className="btn btn-secondary" disabled={editSaving}>
                    {editSaving ? 'Đang lưu...' : 'Xác nhận'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Reset password modal */}
      {resetTarget && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ width: 'min(400px, 100%)' }}>
            <div className="modal-header">
              <span>
                Đổi Mật Khẩu: {resetTarget.name ?? resetTarget.username}
              </span>
              <button onClick={() => setResetTarget(null)}>&#10005;</button>
            </div>
            <div className="modal-body">
              <form onSubmit={doResetPw}>
                <div className="input-group">
                  <label>Mật Khẩu Mới (Tối thiểu 6 ký tự)</label>
                  <input
                    type="text"
                    value={newPw}
                    onChange={(e) => setNewPw(e.target.value)}
                    autoFocus
                  />
                </div>
                {resetMsg && (
                  <p
                    style={{
                      fontSize: '0.85rem',
                      color: resetMsg.startsWith('Da') ? '#166534' : '#dc2626',
                      marginBottom: '0.75rem',
                    }}
                  >
                    {resetMsg}
                  </p>
                )}
                <div
                  style={{
                    display: 'flex',
                    gap: '0.75rem',
                    justifyContent: 'flex-end',
                  }}
                >
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => setResetTarget(null)}
                  >
                    Huỷ
                  </button>
                  <button
                    type="submit"
                    className="btn btn-secondary"
                    disabled={resetSaving}
                  >
                    {resetSaving ? 'Đang lưu...' : 'Xác nhận'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
