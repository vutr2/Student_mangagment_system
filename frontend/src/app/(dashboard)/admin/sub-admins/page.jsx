'use client';

import { useFetch } from '@/hooks/useFetch';
import { useState } from 'react';
import DashboardLayout from '@/components/layout/DashboardLayout';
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
        style={{ accentColor: 'var(--blue-primary)', width: '16px', height: '16px' }}
      />
      <span style={{ fontSize: '0.875rem', color: '#1e293b' }}>{label}</span>
    </label>
  );
}

export default function SubAdminsPage() {
  const { data, isLoading, error, mutate } = useFetch('/api/users/list?role=sub_admin');
  const [selected, setSelected] = useState(null); // { id, name, username }
  const [perms, setPerms] = useState([]);
  const [permsLoading, setPermsLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState('');

  async function openPanel(subAdmin) {
    setSelected(subAdmin);
    setSaveMsg('');
    setPermsLoading(true);
    try {
      const res = await fetch(`/api/admin/sub-admin-permissions?userId=${subAdmin.id}`);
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

  const subAdmins = data?.data ?? [];

  return (
    <DashboardLayout>
      <h1 className="text-2xl font-bold mb-6" style={{ color: 'var(--blue-primary)' }}>
        Quản lý Admin phụ
      </h1>

      <div style={{ display: 'flex', gap: '1.5rem', alignItems: 'flex-start', flexWrap: 'wrap' }}>
        {/* List */}
        <div className="card" style={{ flex: '0 0 280px', minWidth: 0 }}>
          <div className="card-header">
            <span style={{ fontWeight: 600, color: 'var(--blue-primary)' }}>Danh sách Admin phụ</span>
          </div>
          <div className="card-body" style={{ padding: 0 }}>
            {isLoading && <p style={{ padding: '1rem', color: 'var(--blue-primary)' }}>Đang tải...</p>}
            {error && <p style={{ padding: '1rem', color: '#dc2626' }}>Lỗi: {error}</p>}
            {!isLoading && subAdmins.length === 0 && (
              <p style={{ padding: '1rem', color: '#94a3b8', fontSize: '0.875rem' }}>
                Chưa có admin phụ nào. Tạo tài khoản với vai trò "Admin phụ" trước.
              </p>
            )}
            {subAdmins.map((sa) => (
              <button
                key={sa.id}
                onClick={() => openPanel(sa)}
                style={{
                  display: 'block',
                  width: '100%',
                  textAlign: 'left',
                  padding: '0.75rem 1rem',
                  borderBottom: '1px solid #e2e8f0',
                  background: selected?.id === sa.id ? 'var(--blue-light)' : 'transparent',
                  cursor: 'pointer',
                  border: 'none',
                  borderBottom: '1px solid #e2e8f0',
                }}
              >
                <p style={{ fontWeight: 600, color: 'var(--blue-primary)', fontSize: '0.875rem' }}>
                  {sa.name || sa.username}
                </p>
                <p style={{ fontSize: '0.75rem', color: '#64748b' }}>{sa.username}</p>
              </button>
            ))}
          </div>
        </div>

        {/* Permission panel */}
        {selected && (
          <div className="card" style={{ flex: '1 1 340px', minWidth: 0 }}>
            <div className="card-header">
              <span style={{ fontWeight: 600, color: 'var(--blue-primary)' }}>
                Quyền của: {selected.name || selected.username}
              </span>
            </div>
            <div className="card-body">
              {permsLoading ? (
                <p style={{ color: 'var(--blue-primary)' }}>Đang tải quyền...</p>
              ) : (
                <>
                  <p style={{ fontSize: '0.8rem', color: '#64748b', marginBottom: '1rem' }}>
                    Chọn những quyền bạn muốn cấp. Sub-admin cần đăng nhập lại để quyền có hiệu lực.
                  </p>

                  {/* Functional permissions */}
                  <p style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#94a3b8', marginBottom: '0.5rem' }}>
                    Chức năng
                  </p>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginBottom: '1rem' }}>
                    {PERMISSION_LIST.filter((p) => p.group === 'feature').map(({ key, label }) => (
                      <PermCheckbox key={key} permKey={key} label={label} perms={perms} onToggle={togglePerm} />
                    ))}
                  </div>

                  {/* Field-level permissions — only shown when view_students is granted */}
                  {perms.includes('view_students') && (
                    <>
                      <p style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#94a3b8', marginBottom: '0.5rem', marginTop: '0.5rem' }}>
                        Trường thông tin học viên được xem
                      </p>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginBottom: '1rem' }}>
                        {PERMISSION_LIST.filter((p) => p.group === 'student_field').map(({ key, label }) => (
                          <PermCheckbox key={key} permKey={key} label={label} perms={perms} onToggle={togglePerm} />
                        ))}
                      </div>
                    </>
                  )}
                  {saveMsg && (
                    <p style={{
                      fontSize: '0.875rem',
                      marginBottom: '0.75rem',
                      color: saveMsg.startsWith('Lỗi') ? '#dc2626' : '#065f46',
                    }}>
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
    </DashboardLayout>
  );
}
