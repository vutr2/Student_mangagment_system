'use client';

import { useState, useEffect, useRef } from 'react';

function timeAgo(dateStr) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Vừa xong';
  if (mins < 60) return `${mins} phút trước`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} giờ trước`;
  const days = Math.floor(hrs / 24);
  return `${days} ngày trước`;
}

export default function NotificationBell({ checkBirthday = true }) {
  const [notifications, setNotifications] = useState([]);
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  const unread = notifications.filter(n => !n.is_read).length;

  useEffect(() => {
    // Check birthday notifications only for student/parent roles
    if (checkBirthday) {
      fetch('/api/notifications/check-birthday', { method: 'POST' })
        .then(() => loadNotifications());
    } else {
      loadNotifications();
    }

    // Close dropdown on outside click
    function handleClick(e) {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  function loadNotifications() {
    fetch('/api/notifications')
      .then(r => r.json())
      .then(json => { if (json.data) setNotifications(json.data); });
  }

  function handleOpen() {
    const wasOpen = open;
    setOpen(o => !o);
    if (!wasOpen && unread > 0) {
      // Mark all as read
      fetch('/api/notifications/read-all', { method: 'PATCH' })
        .then(() => setNotifications(prev => prev.map(n => ({ ...n, is_read: true }))));
    }
  }

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button
        onClick={handleOpen}
        aria-label="Thông báo"
        style={{
          background: 'none',
          border: 'none',
          cursor: 'pointer',
          position: 'relative',
          padding: '4px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        {/* Bell icon */}
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none"
          stroke={unread > 0 ? '#fde68a' : 'rgba(255,255,255,0.85)'}
          strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>
        {unread > 0 && (
          <span style={{
            position: 'absolute',
            top: '0px',
            right: '0px',
            background: '#ef4444',
            color: '#fff',
            borderRadius: '999px',
            fontSize: '0.65rem',
            fontWeight: 700,
            minWidth: '16px',
            height: '16px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '0 3px',
            lineHeight: 1,
          }}>
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div style={{
          position: 'absolute',
          right: 0,
          top: 'calc(100% + 8px)',
          width: '320px',
          background: '#fff',
          borderRadius: '10px',
          boxShadow: '0 8px 32px rgba(0,0,0,0.15)',
          zIndex: 1000,
          overflow: 'hidden',
          border: '1px solid #e2e8f0',
        }}>
          <div style={{
            padding: '12px 16px',
            borderBottom: '1px solid #f1f5f9',
            fontWeight: 700,
            fontSize: '0.875rem',
            color: '#1e293b',
          }}>
            Thông báo
          </div>

          {notifications.length === 0 ? (
            <div style={{ padding: '24px 16px', textAlign: 'center', color: '#94a3b8', fontSize: '0.875rem' }}>
              Chưa có thông báo nào.
            </div>
          ) : (
            <ul style={{ maxHeight: '360px', overflowY: 'auto', margin: 0, padding: 0, listStyle: 'none' }}>
              {notifications.map(n => (
                <li key={n.id} style={{
                  padding: '10px 16px',
                  borderBottom: '1px solid #f8fafc',
                  background: n.is_read ? '#fff' : '#f0f9ff',
                }}>
                  <p style={{ fontSize: '0.8rem', color: '#1e293b', lineHeight: 1.4, margin: 0 }}>
                    {n.message}
                  </p>
                  <p style={{ fontSize: '0.7rem', color: '#94a3b8', marginTop: '4px' }}>
                    {timeAgo(n.created_at)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
