'use client';

import { useState, useRef } from 'react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import { useFetch } from '@/hooks/useFetch';

const ROLE_OPTIONS = [
  { value: 'student', label: 'Học viên' },
  { value: 'parent',  label: 'Phụ huynh' },
  { value: 'teacher', label: 'Giáo viên' },
];

const EMPTY_FORM = {
  title:        '',
  content:      '',
  image_url:    '',
  link_url:     '',
  target_roles: ['student', 'parent'],
  display_type: 'banner',
  starts_at:    '',
  ends_at:      '',
};

function fmtDate(str) {
  if (!str) return '—';
  const [, m, d] = str.split('-');
  return `${d}/${m}`;
}

export default function AdminBannersPage() {
  const { data, isLoading, mutate } = useFetch('/api/admin/banners');
  const banners = data?.data ?? [];

  const [form,        setForm]        = useState(EMPTY_FORM);
  const [saving,      setSaving]      = useState(false);
  const [msg,         setMsg]         = useState('');
  const [editing,     setEditing]     = useState(null); // banner id being edited
  const [uploading,   setUploading]   = useState(false);
  const [imgPreview,  setImgPreview]  = useState('');
  const fileInputRef = useRef(null);

  async function handleImageUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setMsg('');
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res  = await fetch('/api/admin/upload-image', { method: 'POST', body: fd });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setForm((p) => ({ ...p, image_url: json.url }));
      setImgPreview(json.url);
    } catch (err) {
      setMsg(err.message);
    } finally {
      setUploading(false);
    }
  }

  function toggleRole(role) {
    setForm((p) => ({
      ...p,
      target_roles: p.target_roles.includes(role)
        ? p.target_roles.filter((r) => r !== role)
        : [...p.target_roles, role],
    }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setMsg('');
    try {
      const url    = editing ? `/api/banners/${editing}` : '/api/banners';
      const method = editing ? 'PATCH' : 'POST';
      const res    = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setForm(EMPTY_FORM);
      setEditing(null);
      setImgPreview('');
      setMsg(editing ? '✓ Đã cập nhật banner.' : '✓ Đã tạo banner mới.');
      mutate();
      setTimeout(() => setMsg(''), 3000);
    } catch (err) {
      setMsg(err.message);
    } finally {
      setSaving(false);
    }
  }

  function startEdit(b) {
    setEditing(b.id);
    setImgPreview(b.image_url ?? '');
    setForm({
      title:        b.title        ?? '',
      content:      b.content      ?? '',
      image_url:    b.image_url    ?? '',
      link_url:     b.link_url     ?? '',
      target_roles: (() => { try { return JSON.parse(b.target_roles); } catch { return []; } })(),
      display_type: b.display_type ?? 'banner',
      starts_at:    b.starts_at    ?? '',
      ends_at:      b.ends_at      ?? '',
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function cancelEdit() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setImgPreview('');
    setMsg('');
  }

  async function toggleActive(b) {
    await fetch(`/api/banners/${b.id}`, {
      method:  'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ is_active: !b.is_active }),
    });
    mutate();
  }

  async function deleteBanner(id) {
    if (!confirm('Xác nhận xoá banner này?')) return;
    await fetch(`/api/banners/${id}`, { method: 'DELETE' });
    mutate();
  }

  return (
    <DashboardLayout>
      <h1 className="text-2xl font-bold mb-6" style={{ color: 'var(--blue-primary)' }}>
        Quản lý Banners & Popup
      </h1>

      {/* Form tạo / sửa */}
      <div className="card mb-6">
        <div className="card-header">
          <h3>{editing ? 'Chỉnh sửa banner' : 'Tạo banner mới'}</h3>
        </div>
        <div className="card-body">
          <form onSubmit={handleSubmit}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 0.75rem' }}>
              <div className="input-group" style={{ gridColumn: '1/-1' }}>
                <label>Tiêu đề *</label>
                <input type="text" value={form.title} onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))} required />
              </div>
              <div className="input-group" style={{ gridColumn: '1/-1' }}>
                <label>Nội dung</label>
                <textarea rows={2} value={form.content} onChange={(e) => setForm((p) => ({ ...p, content: e.target.value }))} style={{ resize: 'vertical' }} />
              </div>
              <div className="input-group">
                <label>Ảnh banner</label>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  {imgPreview && (
                    <div style={{ position: 'relative', display: 'inline-block' }}>
                      <img
                        src={imgPreview}
                        alt="preview"
                        style={{ maxHeight: '120px', maxWidth: '100%', borderRadius: '6px', border: '1px solid #e2e8f0', objectFit: 'cover' }}
                      />
                      <button
                        type="button"
                        onClick={() => { setImgPreview(''); setForm((p) => ({ ...p, image_url: '' })); if (fileInputRef.current) fileInputRef.current.value = ''; }}
                        style={{ position: 'absolute', top: '4px', right: '4px', background: 'rgba(0,0,0,0.55)', color: '#fff', border: 'none', borderRadius: '50%', width: '22px', height: '22px', cursor: 'pointer', fontSize: '0.75rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                      >
                        &#10005;
                      </button>
                    </div>
                  )}
                  <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      onChange={handleImageUpload}
                      style={{ display: 'none' }}
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={uploading}
                      style={{
                        display: 'inline-flex', alignItems: 'center', gap: '0.4rem',
                        padding: '0.45rem 1rem', borderRadius: '6px', cursor: 'pointer',
                        border: '1.5px solid var(--blue-primary)', background: '#fff',
                        color: 'var(--blue-primary)', fontWeight: 600, fontSize: '0.875rem',
                        opacity: uploading ? 0.6 : 1,
                      }}
                    >
                      &#128247; {imgPreview ? 'Đổi ảnh' : 'Chọn ảnh'}
                    </button>
                    {uploading && <span style={{ fontSize: '0.8rem', color: '#64748b' }}>Đang tải lên...</span>}
                    {!uploading && !imgPreview && <span style={{ fontSize: '0.78rem', color: '#94a3b8' }}>JPEG, PNG, WEBP, GIF</span>}
                  </div>
                </div>
              </div>
              <div className="input-group">
                <label>Link "Xem thêm"</label>
                <input type="url" value={form.link_url} onChange={(e) => setForm((p) => ({ ...p, link_url: e.target.value }))} placeholder="https://..." />
              </div>
              <div className="input-group">
                <label>Ngày bắt đầu</label>
                <input type="date" value={form.starts_at} onChange={(e) => setForm((p) => ({ ...p, starts_at: e.target.value }))} />
              </div>
              <div className="input-group">
                <label>Ngày kết thúc</label>
                <input type="date" value={form.ends_at} onChange={(e) => setForm((p) => ({ ...p, ends_at: e.target.value }))} />
              </div>
            </div>

            {/* Loại hiển thị */}
            <div className="input-group">
              <label>Kiểu hiển thị</label>
              <div style={{ display: 'flex', gap: '1.5rem' }}>
                {[{ value: 'banner', label: 'Banner (dải ngang)' }, { value: 'popup', label: 'Popup (modal)' }].map((opt) => (
                  <label key={opt.value} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', cursor: 'pointer', fontWeight: 400, fontSize: '0.875rem', color: '#374151' }}>
                    <input type="radio" name="display_type" value={opt.value} checked={form.display_type === opt.value}
                      onChange={() => setForm((p) => ({ ...p, display_type: opt.value }))} />
                    {opt.label}
                  </label>
                ))}
              </div>
            </div>

            {/* Target roles */}
            <div className="input-group">
              <label>Hiển thị cho</label>
              <div style={{ display: 'flex', gap: '1.5rem' }}>
                {ROLE_OPTIONS.map((opt) => (
                  <label key={opt.value} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', cursor: 'pointer', fontWeight: 400, fontSize: '0.875rem', color: '#374151' }}>
                    <input type="checkbox" checked={form.target_roles.includes(opt.value)} onChange={() => toggleRole(opt.value)} />
                    {opt.label}
                  </label>
                ))}
              </div>
            </div>

            {msg && (
              <p style={{ fontSize: '0.85rem', color: msg.startsWith('✓') ? '#166534' : '#dc2626', marginBottom: '0.75rem' }}>{msg}</p>
            )}
            <div style={{ display: 'flex', gap: '0.75rem' }}>
              {editing && (
                <button type="button" className="btn btn-primary" onClick={cancelEdit}>Huỷ</button>
              )}
              <button type="submit" className="btn btn-secondary" disabled={saving}>
                {saving ? 'Đang lưu...' : editing ? 'Cập nhật' : 'Tạo banner'}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Danh sách banners */}
      <div className="card">
        <div className="card-header"><h3>Danh sách banners ({banners.length})</h3></div>
        <div className="card-body p-0">
          {isLoading && <p className="p-4 text-sm" style={{ color: '#94a3b8' }}>Đang tải...</p>}
          {!isLoading && banners.length === 0 && (
            <p className="p-4 text-sm" style={{ color: '#94a3b8' }}>Chưa có banner nào.</p>
          )}
          {banners.length > 0 && (
            <div className="table-wrapper">
              <table className="table" style={{ fontSize: '0.83rem' }}>
                <thead>
                  <tr>
                    <th>Tiêu đề</th>
                    <th>Kiểu</th>
                    <th>Đối tượng</th>
                    <th>Thời gian</th>
                    <th>Trạng thái</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {banners.map((b) => {
                    let roles;
                    try { roles = JSON.parse(b.target_roles); } catch { roles = []; }
                    return (
                      <tr key={b.id}>
                        <td>
                          <p style={{ fontWeight: 600, marginBottom: '2px' }}>{b.title}</p>
                          {b.content && <p style={{ color: '#64748b', fontSize: '0.78rem', maxWidth: '260px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{b.content}</p>}
                        </td>
                        <td>
                          <span style={{
                            background: b.display_type === 'popup' ? '#ede9fe' : '#dbeafe',
                            color:      b.display_type === 'popup' ? '#5b21b6' : '#1e40af',
                            padding: '2px 8px', borderRadius: '999px', fontSize: '0.75rem', fontWeight: 600,
                          }}>
                            {b.display_type === 'popup' ? 'Popup' : 'Banner'}
                          </span>
                        </td>
                        <td style={{ color: '#475569', fontSize: '0.78rem' }}>{roles.join(', ')}</td>
                        <td style={{ color: '#94a3b8', whiteSpace: 'nowrap', fontSize: '0.78rem' }}>
                          {b.starts_at || b.ends_at
                            ? `${fmtDate(b.starts_at)} — ${fmtDate(b.ends_at)}`
                            : 'Không giới hạn'}
                        </td>
                        <td>
                          <button
                            onClick={() => toggleActive(b)}
                            style={{
                              background: b.is_active ? '#d1fae5' : '#f1f5f9',
                              color:      b.is_active ? '#166534' : '#64748b',
                              border: 'none', borderRadius: '999px', padding: '3px 10px',
                              fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer',
                            }}>
                            {b.is_active ? 'Đang hiện' : 'Ẩn'}
                          </button>
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: '0.4rem' }}>
                            <button
                              onClick={() => startEdit(b)}
                              style={{ background: 'none', border: '1px solid #cbd5e1', borderRadius: '5px', padding: '3px 10px', fontSize: '0.75rem', cursor: 'pointer', color: 'var(--blue-primary)' }}>
                              Sửa
                            </button>
                            <button
                              onClick={() => deleteBanner(b.id)}
                              style={{ background: 'none', border: '1px solid #fca5a5', borderRadius: '5px', padding: '3px 10px', fontSize: '0.75rem', cursor: 'pointer', color: '#dc2626' }}>
                              Xoá
                            </button>
                          </div>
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
    </DashboardLayout>
  );
}
