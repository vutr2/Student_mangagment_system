'use client';

export default function BannerBar({ banners }) {
  if (!banners || banners.length === 0) return null;

  // Join all banners into one continuous ticker text
  const tickerText = banners
    .map((b) => b.content || b.title)
    .join('     ✦     ');

  return (
    <div style={{
      background: '#1a6dbf',
      color: '#fff',
      height: '36px',
      display: 'flex',
      alignItems: 'center',
      overflow: 'hidden',
      marginBottom: '0.75rem',
      borderRadius: '6px',
    }}>
      <div style={{
        width: '100%',
        overflow: 'hidden',
        position: 'relative',
      }}>
        <div style={{
          display: 'inline-block',
          whiteSpace: 'nowrap',
          animation: 'ticker-scroll 30s linear infinite',
          fontSize: '0.875rem',
          fontWeight: 500,
          paddingLeft: '100%',
        }}>
          {tickerText}
          <span style={{ marginLeft: '4rem' }}>&#10022;</span>
          <span style={{ marginLeft: '4rem' }}>{tickerText}</span>
        </div>
      </div>

      <style>{`
        @keyframes ticker-scroll {
          0%   { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
      `}</style>
    </div>
  );
}
