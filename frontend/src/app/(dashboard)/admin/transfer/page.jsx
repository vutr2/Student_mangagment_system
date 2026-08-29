'use client';

import { useState } from 'react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import TransferForm from '@/components/forms/TransferForm';
import Table from '@/components/ui/Table';
import { useFetch } from '@/hooks/useFetch';
import { transferStudent } from '@/services/enrollment.service';
import { formatDate } from '@/utils/format';

const historyColumns = [
  { key: 'class_name', label: 'Class' },
  { key: 'start_date', label: 'Start', render: (row) => formatDate(row.start_date) },
  { key: 'end_date', label: 'End', render: (row) => row.end_date ? formatDate(row.end_date) : '—' },
  {
    key: 'status', label: 'Status',
    render: (row) => (
      <span style={{
        padding: '2px 10px',
        borderRadius: '9999px',
        fontSize: '0.75rem',
        fontWeight: 700,
        background: row.status === 'active' ? '#dbeafe' : '#f3f4f6',
        color: row.status === 'active' ? '#1d4ed8' : '#6b7280',
      }}>
        {row.status}
      </span>
    ),
  },
  { key: 'transfer_reason', label: 'Reason', render: (row) => row.transfer_reason || '—' },
];

export default function AdminTransferPage() {
  const [historyStudentId, setHistoryStudentId] = useState(null);
  const [successMsg, setSuccessMsg] = useState('');

  const { data: studentsData } = useFetch('/api/students/list');
  const { data: classesData } = useFetch('/api/classes/list');
  const { data: historyData, mutate: refetchHistory } = useFetch(
    historyStudentId ? `/api/enrollments/history?studentId=${historyStudentId}` : null
  );

  async function handleTransfer(formData) {
    await transferStudent({
      studentId: formData.studentId,
      newClassId: formData.newClassId,
      reason: formData.reason,
    });
    setHistoryStudentId(formData.studentId);
    refetchHistory();
    setSuccessMsg('Transfer completed successfully!');
    setTimeout(() => setSuccessMsg(''), 4000);
  }

  return (
    <DashboardLayout>
      <h1 className="text-2xl font-bold mb-6" style={{ color: 'var(--blue-primary)' }}>
        Transfer Student
      </h1>

      {successMsg && (
        <div className="mb-4 px-4 py-3 rounded-md text-sm font-medium"
          style={{ background: '#dcfce7', color: '#166534', border: '1px solid #86efac' }}>
          {successMsg}
        </div>
      )}

      <div className="grid gap-6" style={{ gridTemplateColumns: historyStudentId ? '1fr 1fr' : '1fr' }}>
        <div className="card">
          <div className="card-header"><h3>Transfer Form</h3></div>
          <div className="card-body">
            <TransferForm
              onSubmit={handleTransfer}
              students={studentsData?.data ?? []}
              classes={classesData?.data ?? []}
            />
          </div>
        </div>

        {historyStudentId && (
          <div className="card">
            <div className="card-header"><h3>Enrollment History</h3></div>
            <div className="card-body p-0">
              <Table
                columns={historyColumns}
                data={historyData?.data ?? []}
                emptyMessage="No history found"
              />
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
