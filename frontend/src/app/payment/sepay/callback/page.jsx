'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';

const STATUS_INFO = {
  success:   { title: 'Đã ghi nhận thanh toán', desc: 'Gói dịch vụ sẽ được kích hoạt trong giây lát. Nếu sau vài phút chưa thấy cập nhật, vui lòng liên hệ hỗ trợ.', color: '#166534' },
  failed:    { title: 'Thanh toán thất bại',    desc: 'Giao dịch không thành công. Vui lòng thử lại.', color: '#dc2626' },
  cancelled: { title: 'Đã huỷ thanh toán',      desc: 'Bạn đã huỷ giao dịch.', color: '#64748b' },
  error:     { title: 'Có lỗi xảy ra',          desc: 'Vui lòng thử lại hoặc liên hệ hỗ trợ.', color: '#dc2626' },
};

function CallbackContent() {
  const params = useSearchParams();
  const status = params.get('status') ?? 'error';
  const info = STATUS_INFO[status] ?? STATUS_INFO.error;

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f8fafc' }}>
      <div className="card" style={{ maxWidth: '420px', textAlign: 'center' }}>
        <div className="card-body">
          <h2 style={{ color: info.color, marginBottom: '0.5rem' }}>{info.title}</h2>
          <p style={{ color: '#64748b', marginBottom: '1.5rem' }}>{info.desc}</p>
          <Link href="/admin/billing" className="btn btn-secondary">Quay lại trang gói dịch vụ</Link>
        </div>
      </div>
    </div>
  );
}

export default function SepayCallbackPage() {
  return (
    <Suspense fallback={null}>
      <CallbackContent />
    </Suspense>
  );
}
