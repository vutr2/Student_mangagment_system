'use client';

import { useState, useRef, useEffect } from 'react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import { useFetch } from '@/hooks/useFetch';

export default function AdminSettingsPage() {
  const { data, isLoading, mutate } = useFetch('/api/admin/center');
  const center = data?.center;
  const availableFeatures = data?.availableFeatures ?? {};

  return (
    <DashboardLayout>
      <h1 className="text-2xl font-bold mb-6" style={{ color: 'var(--brand)' }}>Cài đặt trung tâm</h1>

      {isLoading && <p style={{ color: 'var(--muted)' }}>Đang tải...</p>}

      {center && (
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.1fr) minmax(0, 0.9fr)', gap: '1.5rem' }}>
          <div>
            <BrandingForm center={center} onSaved={mutate} />
            <FeatureToggles center={center} availableFeatures={availableFeatures} onSaved={mutate} />
          </div>
          <AiConfiguratorPanel onChanged={mutate} />
        </div>
      )}
    </DashboardLayout>
  );
}

function BrandingForm({ center, onSaved }) {
  const [name, setName] = useState(center.name ?? '');
  const [color, setColor] = useState(center.primary_color ?? '#2563eb');
  const [logoUrl, setLogoUrl] = useState(center.logo_url ?? '');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [msg, setMsg] = useState('');
  const fileInputRef = useRef(null);

  async function handleLogoUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setMsg('');
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/admin/upload-image', { method: 'POST', body: fd });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setLogoUrl(json.url);
    } catch (err) {
      setMsg(err.message);
    } finally {
      setUploading(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setMsg('');
    try {
      const res = await fetch('/api/admin/center/branding', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, primary_color: color, logo_url: logoUrl }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setMsg('✓ Đã lưu.');
      onSaved();
      setTimeout(() => setMsg(''), 2500);
    } catch (err) {
      setMsg(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="card mb-4">
      <div className="card-header"><h3>Thương hiệu</h3></div>
      <div className="card-body">
        <form onSubmit={handleSubmit}>
          <div className="input-group">
            <label>Tên trung tâm</label>
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div className="input-group">
            <label>Màu chủ đạo</label>
            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
              <input type="color" value={color} onChange={(e) => setColor(e.target.value)} style={{ width: '48px', height: '38px', padding: '2px', cursor: 'pointer' }} />
              <input type="text" value={color} onChange={(e) => setColor(e.target.value)} placeholder="#2563eb" style={{ flex: 1 }} />
            </div>
          </div>
          <div className="input-group">
            <label>Logo</label>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {logoUrl && (
                <img src={logoUrl} alt="logo preview" style={{ maxHeight: '80px', maxWidth: '200px', objectFit: 'contain', border: '1px solid var(--border)', borderRadius: '6px', padding: '4px' }} />
              )}
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={handleLogoUpload} style={{ display: 'none' }} />
                <button type="button" className="btn btn-primary" onClick={() => fileInputRef.current?.click()} disabled={uploading}>
                  {uploading ? 'Đang tải...' : logoUrl ? 'Đổi logo' : 'Chọn logo'}
                </button>
              </div>
            </div>
          </div>
          {msg && <p className="text-sm mb-3" style={{ color: msg.startsWith('✓') ? 'var(--success)' : 'var(--danger)' }}>{msg}</p>}
          <button type="submit" className="btn btn-secondary" disabled={saving}>{saving ? 'Đang lưu...' : 'Lưu thay đổi'}</button>
        </form>
      </div>
    </div>
  );
}

function FeatureToggles({ center, availableFeatures, onSaved }) {
  const [pending, setPending] = useState(null);
  const enabled = new Set(center.enabled_features ?? []);

  async function toggle(feature) {
    setPending(feature);
    try {
      await fetch('/api/admin/center/features', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ feature, enabled: !enabled.has(feature) }),
      });
      onSaved();
    } finally {
      setPending(null);
    }
  }

  return (
    <div className="card">
      <div className="card-header"><h3>Tính năng</h3></div>
      <div className="card-body">
        {Object.entries(availableFeatures).map(([key, info]) => (
          <label key={key} style={{ display: 'flex', alignItems: 'flex-start', gap: '0.6rem', padding: '0.5rem 0', cursor: 'pointer', borderBottom: '1px solid var(--border)' }}>
            <input type="checkbox" checked={enabled.has(key)} onChange={() => toggle(key)} disabled={pending === key} style={{ marginTop: '3px' }} />
            <span>
              <span style={{ display: 'block', fontWeight: 600, fontSize: '0.875rem' }}>{info.label}</span>
              <span style={{ display: 'block', fontSize: '0.78rem', color: 'var(--muted)' }}>{info.description}</span>
            </span>
          </label>
        ))}
      </div>
    </div>
  );
}

function AiConfiguratorPanel({ onChanged }) {
  const [messages, setMessages] = useState([]); // [{role: 'user'|'assistant', text}]
  const [history, setHistory] = useState([]); // raw Anthropic message history
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  async function handleSend(e) {
    e.preventDefault();
    const text = input.trim();
    if (!text || sending) return;

    setMessages((m) => [...m, { role: 'user', text }]);
    setInput('');
    setSending(true);
    setError('');

    try {
      const res = await fetch('/api/admin/center/ai-configure', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text, history }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);

      const toolCalls = json.toolCallsMade ?? [];
      setMessages((m) => [...m, { role: 'assistant', text: json.reply, toolCalls }]);
      setHistory(json.history ?? []);
      if (toolCalls.some((c) => c.ok && c.tool !== 'get_center_state')) {
        onChanged();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="card" style={{ display: 'flex', flexDirection: 'column', height: '600px' }}>
      <div className="card-header"><h3>Trợ lý cấu hình (AI)</h3></div>
      <div className="card-body" style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
        {messages.length === 0 && (
          <p style={{ color: 'var(--muted)', fontSize: '0.85rem' }}>
            Ví dụ: "đổi tên trung tâm thành ABC English", "bật sổ thu học phí", "màu chủ đạo là màu tím"...
          </p>
        )}
        {messages.map((m, i) => (
          <div key={i} style={{ alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start', maxWidth: '85%' }}>
            <div style={{
              background: m.role === 'user' ? 'var(--brand)' : '#f1f5f9',
              color: m.role === 'user' ? '#fff' : 'var(--foreground)',
              padding: '0.5rem 0.75rem',
              borderRadius: '10px',
              fontSize: '0.875rem',
              whiteSpace: 'pre-wrap',
            }}>
              {m.text}
            </div>
            {(m.toolCalls ?? []).filter((c) => c.tool !== 'get_center_state').map((c, j) => (
              <div key={j} style={{
                marginTop: '4px',
                fontSize: '0.7rem',
                color: c.ok ? 'var(--success)' : 'var(--danger)',
              }}>
                {c.ok
                  ? `✓ DeepSeek đã xác minh: ${c.tool}`
                  : `✗ DeepSeek từ chối: ${c.reason ?? c.error ?? ''}`}
              </div>
            ))}
          </div>
        ))}
        {sending && <p style={{ color: 'var(--muted)', fontSize: '0.8rem' }}>Đang xử lý...</p>}
        {error && <p style={{ color: 'var(--danger)', fontSize: '0.8rem' }}>{error}</p>}
        <div ref={bottomRef} />
      </div>
      <form onSubmit={handleSend} style={{ display: 'flex', gap: '0.5rem', padding: '0.75rem', borderTop: '1px solid var(--border)' }}>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Nhập yêu cầu..."
          style={{ flex: 1, padding: '0.5rem 0.75rem', border: '1px solid var(--border)', borderRadius: '8px', fontSize: '0.875rem' }}
          disabled={sending}
        />
        <button type="submit" className="btn btn-secondary" disabled={sending || !input.trim()}>Gửi</button>
      </form>
    </div>
  );
}
