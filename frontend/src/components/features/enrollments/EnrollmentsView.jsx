'use client';

import { useFetch } from '@/hooks/useFetch';
import { useMemo, useState } from 'react';
import DashboardLayout from '@/components/layout/DashboardLayout';

const STATUS_LABEL = {
  active: 'Đang học',
  transferred: 'Đã chuyển',
};

const STATUS_COLOR = {
  active: { background: '#d1fae5', color: '#065f46' },
  transferred: { background: '#fef3c7', color: '#92400e' },
};

export default function EnrollmentsView() {
  const { data, isLoading, error } = useFetch('/api/enrollments/list');
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');

  const rows = useMemo(() => {
    if (!data?.data) return [];
    return data.data.filter((e) => {
      const matchSearch =
        e.student_name.toLowerCase().includes(search.toLowerCase()) ||
        e.class_name.toLowerCase().includes(search.toLowerCase());
      const matchStatus = filterStatus === 'all' || e.status === filterStatus;
      return matchSearch && matchStatus;
    });
  }, [data, search, filterStatus]);

  const students = useMemo(() => {
    if (!data?.data) return [];
    const map = new Map();
    data.data.forEach((e) => {
      if (!map.has(e.student_id)) map.set(e.student_id, { student_id: e.student_id, student_name: e.student_name, rows: [] });
      map.get(e.student_id).rows.push(e);
    });
    return Array.from(map.values());
  }, [data]);

  if (isLoading) return <DashboardLayout><p style={{ color: 'var(--blue-primary)' }}>Đang tải...</p></DashboardLayout>;
  if (error) return <DashboardLayout><p style={{ color: '#dc2626' }}>Lỗi: {error?.message ?? 'Không thể tải dữ liệu'}</p></DashboardLayout>;

  return (
    <DashboardLayout>
      <h1 className="text-2xl font-bold mb-6" style={{ color: 'var(--blue-primary)' }}>
        Lịch sử Enrollment
      </h1>

      <div className="card mb-6">
        <div className="card-body" style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <input
            type="text"
            placeholder="Tìm theo tên học sinh hoặc lớp..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{
              flex: '1 1 220px',
              padding: '0.5rem 0.75rem',
              border: '1px solid #cbd5e1',
              borderRadius: '6px',
              fontSize: '0.875rem',
              outline: 'none',
            }}
          />
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            style={{
              padding: '0.5rem 0.75rem',
              border: '1px solid #cbd5e1',
              borderRadius: '6px',
              fontSize: '0.875rem',
              background: '#fff',
              cursor: 'pointer',
            }}
          >
            <option value="all">Tất cả trạng thái</option>
            <option value="active">Đang học</option>
            <option value="transferred">Đã chuyển</option>
          </select>
          <span style={{ fontSize: '0.875rem', color: '#64748b' }}>{rows.length} bản ghi</span>
        </div>
      </div>

      {filterStatus === 'all' && search === '' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {students.map(({ student_id, student_name, rows: sRows }) => {
            const active = sRows.find((r) => r.status === 'active');
            return (
              <div key={student_id} className="card">
                <div className="card-header" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <span style={{ fontWeight: 600, color: 'var(--blue-primary)', fontSize: '1rem' }}>
                    {student_name}
                  </span>
                  {active && (
                    <span style={{ ...STATUS_COLOR.active, padding: '2px 10px', borderRadius: '999px', fontSize: '0.75rem', fontWeight: 600 }}>
                      Đang học: {active.class_name}
                    </span>
                  )}
                </div>
                <div className="card-body" style={{ padding: 0 }}>
                  <div className="table-wrapper">
                    <table className="table">
                      <thead>
                        <tr>
                          <th>Lớp</th><th>Ngày vào</th><th>Ngày ra</th><th>Trạng thái</th><th>Lý do chuyển</th>
                        </tr>
                      </thead>
                      <tbody>
                        {sRows.map((row) => (
                          <tr key={row.id}>
                            <td style={{ fontWeight: 500 }}>{row.class_name}</td>
                            <td>{row.start_date}</td>
                            <td>{row.end_date ?? '—'}</td>
                            <td>
                              <span style={{ ...STATUS_COLOR[row.status], padding: '2px 10px', borderRadius: '999px', fontSize: '0.75rem', fontWeight: 600 }}>
                                {STATUS_LABEL[row.status] ?? row.status}
                              </span>
                            </td>
                            <td style={{ color: '#64748b', fontSize: '0.875rem' }}>{row.transfer_reason ?? '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="card">
          <div className="table-wrapper">
            <table className="table">
              <thead>
                <tr>
                  <th>Học sinh</th><th>Lớp</th><th>Ngày vào</th><th>Ngày ra</th><th>Trạng thái</th><th>Lý do chuyển</th>
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 ? (
                  <tr><td colSpan={6} style={{ textAlign: 'center', color: '#94a3b8', padding: '2rem' }}>Không tìm thấy kết quả</td></tr>
                ) : rows.map((row) => (
                  <tr key={row.id}>
                    <td style={{ fontWeight: 500 }}>{row.student_name}</td>
                    <td>{row.class_name}</td>
                    <td>{row.start_date}</td>
                    <td>{row.end_date ?? '—'}</td>
                    <td>
                      <span style={{ ...STATUS_COLOR[row.status], padding: '2px 10px', borderRadius: '999px', fontSize: '0.75rem', fontWeight: 600 }}>
                        {STATUS_LABEL[row.status] ?? row.status}
                      </span>
                    </td>
                    <td style={{ color: '#64748b', fontSize: '0.875rem' }}>{row.transfer_reason ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
