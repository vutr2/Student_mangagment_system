const SKILL_COLOR = {
  listening: { background: '#dbeafe', color: '#1e40af' },
  speaking:  { background: '#dcfce7', color: '#166534' },
  reading:   { background: '#fef9c3', color: '#854d0e' },
  writing:   { background: '#fce7f3', color: '#9d174d' },
  overall:   { background: '#ede9fe', color: '#5b21b6' },
};

export default function ScoreTable({ data = [] }) {
  if (data.length === 0) {
    return <p className="p-4 text-sm" style={{ color: '#94a3b8' }}>Chưa có điểm nào.</p>;
  }

  return (
    <div className="table-wrapper">
      <table className="table">
        <thead>
          <tr>
            <th>Kỹ năng</th>
            <th>Điểm</th>
          </tr>
        </thead>
        <tbody>
          {data.map((row) => (
            <tr key={row.id}>
              <td>
                <span style={{
                  ...SKILL_COLOR[row.skill],
                  padding: '2px 10px',
                  borderRadius: '999px',
                  fontSize: '0.75rem',
                  fontWeight: 600,
                }}>
                  {row.skill_label ?? row.skill}
                </span>
              </td>
              <td>
                <span style={{
                  fontWeight: 700,
                  fontSize: '1rem',
                  color: row.score >= 7 ? '#16a34a' : row.score >= 5.5 ? 'var(--blue-primary)' : '#dc2626',
                }}>
                  {row.score}
                </span>
                <span style={{ color: '#94a3b8', fontSize: '0.75rem' }}> / 9</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
