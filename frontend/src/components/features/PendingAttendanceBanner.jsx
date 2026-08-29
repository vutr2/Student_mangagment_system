'use client';

import Link from 'next/link';
import { useFetch } from '@/hooks/useFetch';
import { useAuth } from '@/hooks/useAuth';

function ClassLinks({ classes, tab, borderColor, textColor }) {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', flex: 1 }}>
      {classes.map((c) => (
        <Link
          key={c.id}
          href={`/teacher/classes/${c.id}?tab=${tab}`}
          style={{
            display: 'inline-block',
            background: '#fff',
            border: `1px solid ${borderColor}`,
            borderRadius: '6px',
            padding: '2px 10px',
            fontSize: '0.8rem',
            color: textColor,
            fontWeight: 600,
            textDecoration: 'none',
          }}
        >
          {c.name} →
        </Link>
      ))}
    </div>
  );
}

export default function PendingAttendanceBanner() {
  const { user } = useAuth();
  const { data } = useFetch(user?.role === 'teacher' ? '/api/teacher/today-alerts' : null);
  const pending        = data?.pending        ?? [];
  const pendingFeedback = data?.pendingFeedback ?? [];

  if (pending.length === 0 && pendingFeedback.length === 0) return null;

  return (
    <div style={{ width: '100%', zIndex: 40 }}>
      {pending.length > 0 && (
        <div style={{
          background: '#fff7ed',
          borderBottom: '2px solid #fed7aa',
          padding: '0.45rem 1.25rem',
          display: 'flex',
          alignItems: 'center',
          gap: '0.75rem',
          flexWrap: 'wrap',
        }}>
          <span style={{ fontSize: '1rem' }}>⚠️</span>
          <span style={{ fontWeight: 700, color: '#c2410c', fontSize: '0.85rem', whiteSpace: 'nowrap' }}>
            Chưa điểm danh hôm nay ({pending.length} lớp):
          </span>
          <ClassLinks classes={pending} tab="attendance" borderColor="#fb923c" textColor="#c2410c" />
        </div>
      )}
      {pendingFeedback.length > 0 && (
        <div style={{
          background: '#eff6ff',
          borderBottom: '2px solid #bfdbfe',
          padding: '0.45rem 1.25rem',
          display: 'flex',
          alignItems: 'center',
          gap: '0.75rem',
          flexWrap: 'wrap',
        }}>
          <span style={{ fontSize: '1rem' }}>📝</span>
          <span style={{ fontWeight: 700, color: '#1d4ed8', fontSize: '0.85rem', whiteSpace: 'nowrap' }}>
            Chưa gửi nhận xét buổi học ({pendingFeedback.length} lớp):
          </span>
          <ClassLinks classes={pendingFeedback} tab="feedback" borderColor="#93c5fd" textColor="#1d4ed8" />
        </div>
      )}
    </div>
  );
}
