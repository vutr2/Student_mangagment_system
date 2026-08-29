import Table from '@/components/ui/Table';

const columns = [
  { key: 'student_name', label: 'Student' },
  { key: 'date', label: 'Date' },
  {
    key: 'status',
    label: 'Status',
    render: (row) => (
      <span
        style={{
          padding: '2px 10px',
          borderRadius: '9999px',
          fontSize: '0.75rem',
          fontWeight: 700,
          background: row.status === 'Present' ? '#dcfce7' : '#fee2e2',
          color: row.status === 'Present' ? '#166534' : '#991b1b',
        }}>
        {row.status}
      </span>
    ),
  },
];

export default function AttendanceTable({ data = [] }) {
  return <Table columns={columns} data={data} emptyMessage="No attendance records found" />;
}
