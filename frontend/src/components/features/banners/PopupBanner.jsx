'use client';

import { useState, useEffect } from 'react';

export default function PopupBanner({ popup }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!popup) return;
    const key = `dismissed_popup_${popup.id}`;
    if (!sessionStorage.getItem(key)) {
      setVisible(true);
    }
  }, [popup]);

  function dismiss() {
    if (popup) sessionStorage.setItem(`dismissed_popup_${popup.id}`, '1');
    setVisible(false);
  }

  if (!visible || !popup) return null;

  return (
    <div
      onClick={(e) => { if (e.target === e.currentTarget) dismiss(); }}
      style={{
        position: 'fixed', inset: 0, zIndex: 2000,
        background: 'rgba(15,23,42,0.55)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: '1rem',
        backdropFilter: 'blur(2px)',
      }}
    >
      <div style={{
        background: '#fff',
        borderRadius: '16px',
        width: 'min(440px, 100%)',
        overflow: 'hidden',
        boxShadow: '0 24px 60px rgba(0,0,0,0.2)',
        animation: 'popup-in 0.22s ease',
      }}>
        {/* Image */}
        {popup.image_url && (
          <img
            src={popup.image_url}
            alt={popup.title}
            style={{ width: '100%', maxHeight: '200px', objectFit: 'cover', display: 'block' }}
          />
        )}

        {/* Body */}
        <div style={{ padding: '1.5rem 1.5rem 1.25rem' }}>
          {/* Close button */}
          <h2 style={{ margin: '0 0 0.75rem', fontSize: '1.1rem', fontWeight: 700, color: '#0f172a', lineHeight: 1.3 }}>
            {popup.title}
          </h2>

          {popup.content && (
            <p style={{ color: '#475569', fontSize: '0.9rem', lineHeight: 1.65, margin: '0 0 1.25rem' }}>
              {popup.content}
            </p>
          )}

          <div style={{ display: 'flex', gap: '0.625rem', justifyContent: 'flex-end' }}>
            {popup.link_url && (
              <a
                href={popup.link_url}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  padding: '0.5rem 1.25rem', borderRadius: '8px',
                  background: 'var(--blue-primary)', color: '#fff',
                  fontWeight: 600, fontSize: '0.875rem', textDecoration: 'none',
                }}
              >
                Xem thêm
              </a>
            )}
            <button
              onClick={dismiss}
              style={{
                padding: '0.5rem 1.25rem', borderRadius: '8px',
                background: '#f1f5f9', border: 'none', cursor: 'pointer',
                color: '#475569', fontWeight: 600, fontSize: '0.875rem',
              }}
            >
              Đóng
            </button>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes popup-in {
          from { opacity: 0; transform: scale(0.94) translateY(8px); }
          to   { opacity: 1; transform: scale(1)    translateY(0); }
        }
      `}</style>
    </div>
  );
}
