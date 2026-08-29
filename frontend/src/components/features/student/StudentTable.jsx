import Table from '@/components/ui/Table';

const columns = [
  { key: 'name', label: 'Name' },
  { key: 'studentId', label: 'Student ID' },
  { key: 'className', label: 'Class' },
  { key: 'status', label: 'Status' },
];

export default function StudentTable({ data = [] }) {
  return <Table columns={columns} data={data} emptyMessage="No students found" />;
}
