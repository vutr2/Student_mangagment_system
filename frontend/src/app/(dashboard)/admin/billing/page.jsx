'use client';

import { useState } from 'react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import { useFetch } from '@/hooks/useFetch';
import { PLANS } from '@/lib/plans';

const PLAN_LIST = Object.values(PLANS);

function fmtVND(n) {
  return Number(n).toLocaleString('vi-VN') + 'đ';
}

const STATUS_LABEL = {
  pending: 'Chờ thanh toán',
  completed: 'Đã thanh toán',
  failed: 'Thất bại',
  cancelled: 'Đã huỷ',
};

export default function AdminBillingPage() {
  const { data, isLoading, mutate } = useFetch('/api/admin/billing/history');
  const center = data?.center;
  const payments = data?.data ?? [];

  const [loadingPlan, setLoadingPlan] = useState(null);
  const [msg, setMsg] = useState('');

  async function handleUpgrade(planId) {
    setLoadingPlan(planId);
    setMsg('');
    try {
      const res = await fetch('/api/admin/billing/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan: planId }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Không tạo được đơn thanh toán');

      // sepay-pg-node's hosted checkout is a POST-redirect: build+submit a
      // hidden form with the fields it returned.
      const form = document.createElement('form');
      form.method = 'POST';
      form.action = json.checkoutURL;
      Object.entries(json.fields).forEach(([key, value]) => {
        const input = document.createElement('input');
        input.type = 'hidden';
        input.name = key;
        input.value = value;
        form.appendChild(input);
      });
      document.body.appendChild(form);
      form.submit();
    } catch (err) {
      setMsg(err.message);
      setLoadingPlan(null);
    }
  }

  return (
    <DashboardLayout>
      <h1 className="text-2xl font-bold mb-6" style={{ color: 'var(--blue-primary)' }}>
        Gói dịch vụ &amp; Thanh toán
      </h1>

      <div className="card mb-6">
        <div className="card-header"><h3>Trung tâm của bạn</h3></div>
        <div className="card-body">
          {isLoading && <p style={{ color: '#94a3b8' }}>Đang tải...</p>}
          {center && (
            <div style={{ display: 'flex', gap: '2rem', flexWrap: 'wrap' }}>
              <div>
                <p style={{ fontSize: '0.78rem', color: '#64748b' }}>Gói hiện tại</p>
                <p style={{ fontWeight: 700, textTransform: 'capitalize' }}>{center.plan}</p>
              </div>
              <div>
                <p style={{ fontSize: '0.78rem', color: '#64748b' }}>Trạng thái</p>
                <p style={{ fontWeight: 700, textTransform: 'capitalize' }}>{center.status}</p>
              </div>
              {center.plan === 'trial' && center.trial_ends_at && (
                <div>
                  <p style={{ fontSize: '0.78rem', color: '#64748b' }}>Hết hạn dùng thử</p>
                  <p style={{ fontWeight: 700 }}>{center.trial_ends_at}</p>
                </div>
              )}
              {center.period_end && (
                <div>
                  <p style={{ fontSize: '0.78rem', color: '#64748b' }}>Hết hạn gói trả phí</p>
                  <p style={{ fontWeight: 700 }}>{center.period_end}</p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="mb-6" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }}>
        {PLAN_LIST.map((p) => (
          <div key={p.id} className="card">
            <div className="card-body">
              <h3 style={{ marginBottom: '0.25rem' }}>{p.label}</h3>
              <p style={{ color: '#64748b', fontSize: '0.85rem', marginBottom: '0.75rem' }}>{p.description}</p>
              <p style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '1rem' }}>
                {fmtVND(p.monthlyPrice)}
                <span style={{ fontSize: '0.8rem', fontWeight: 400, color: '#94a3b8' }}>/tháng</span>
              </p>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={loadingPlan === p.id || center?.plan === p.id}
                onClick={() => handleUpgrade(p.id)}
              >
                {center?.plan === p.id ? 'Đang dùng' : loadingPlan === p.id ? 'Đang chuyển...' : `Chọn gói ${p.label}`}
              </button>
            </div>
          </div>
        ))}
      </div>

      {msg && <p style={{ color: '#dc2626', fontSize: '0.85rem', marginBottom: '1rem' }}>{msg}</p>}

      <div className="card">
        <div className="card-header"><h3>Lịch sử thanh toán</h3></div>
        <div className="card-body p-0">
          {payments.length === 0 && (
            <p className="p-4 text-sm" style={{ color: '#94a3b8' }}>Chưa có giao dịch nào.</p>
          )}
          {payments.length > 0 && (
            <div className="table-wrapper">
              <table className="table" style={{ fontSize: '0.83rem' }}>
                <thead>
                  <tr>
                    <th>Mã đơn</th>
                    <th>Gói</th>
                    <th>Số tiền</th>
                    <th>Trạng thái</th>
                    <th>Ngày tạo</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((p) => (
                    <tr key={p.id}>
                      <td>{p.order_id}</td>
                      <td style={{ textTransform: 'capitalize' }}>{p.plan}</td>
                      <td>{fmtVND(p.amount)}</td>
                      <td>{STATUS_LABEL[p.status] ?? p.status}</td>
                      <td>{new Date(p.created_at).toLocaleDateString('vi-VN')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
