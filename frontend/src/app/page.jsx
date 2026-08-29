import Link from 'next/link';

const FEATURES = [
  { title: 'Quản lý học viên & lớp học', desc: 'Ghi danh, chuyển lớp, theo dõi tiến độ — tất cả trong một nơi, không cần Excel rời rạc.' },
  { title: 'Điểm danh & lịch học', desc: 'Điểm danh từng buổi, xử lý nghỉ/đổi giờ/thêm buổi chỉ với vài cú click.' },
  { title: 'Điểm số & nhận xét giáo viên', desc: 'Giáo viên nhập điểm, nhận xét — admin duyệt trước khi gửi phụ huynh.' },
  { title: 'Cổng phụ huynh riêng', desc: 'Phụ huynh tự xem điểm danh, điểm số, nhận xét của con — giảm tải cho tư vấn viên.' },
  { title: 'Sổ thu học phí', desc: 'Ghi nhận học phí theo từng đợt đóng, theo dõi công nợ học viên rõ ràng.' },
  { title: 'Import Excel có sẵn', desc: 'Đưa danh sách học viên, lớp học từ Excel vào hệ thống trong vài phút.' },
];

export default function LandingPage() {
  return (
    <div style={{ background: 'var(--background)' }}>
      {/* Header */}
      <header className="flex items-center justify-between px-6 py-4 max-w-6xl mx-auto">
        <span className="text-xl font-bold" style={{ color: 'var(--blue-primary)' }}>CenterOS</span>
        <nav className="flex items-center gap-3">
          <Link href="/login" className="btn btn-primary">Đăng nhập</Link>
          <Link href="/signup" className="btn btn-secondary">Dùng thử miễn phí</Link>
        </nav>
      </header>

      {/* Hero */}
      <section className="max-w-4xl mx-auto text-center px-6" style={{ padding: '4rem 1.5rem 3rem' }}>
        <h1 className="text-3xl md:text-4xl font-bold mb-4" style={{ color: 'var(--foreground)', lineHeight: 1.3 }}>
          Phần mềm quản lý học viên cho trung tâm ngoại ngữ
        </h1>
        <p className="text-base md:text-lg mb-8" style={{ color: '#64748b', maxWidth: '640px', margin: '0 auto 2rem' }}>
          Không cần thuê lập trình viên, không cần cài đặt phức tạp. Đăng ký là có ngay hệ thống
          quản lý học viên, lớp học, điểm danh, điểm số và cổng phụ huynh — thao tác đơn giản, ai cũng dùng được.
        </p>
        <div className="flex items-center justify-center gap-3" style={{ flexWrap: 'wrap' }}>
          <Link href="/signup" className="btn btn-secondary" style={{ padding: '0.75rem 2rem', fontSize: '1rem' }}>
            Dùng thử miễn phí 14 ngày
          </Link>
          <Link href="/login" className="btn btn-primary" style={{ padding: '0.75rem 2rem', fontSize: '1rem' }}>
            Đăng nhập
          </Link>
        </div>
        <p className="text-sm mt-3" style={{ color: '#94a3b8' }}>Không cần thẻ thanh toán để dùng thử.</p>
      </section>

      {/* Features */}
      <section className="max-w-5xl mx-auto px-6" style={{ padding: '2rem 1.5rem 4rem' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1rem' }}>
          {FEATURES.map((f) => (
            <div key={f.title} className="card">
              <div className="card-body">
                <h3 className="font-bold mb-2" style={{ color: 'var(--blue-primary)', fontSize: '1rem' }}>{f.title}</h3>
                <p style={{ color: '#64748b', fontSize: '0.875rem' }}>{f.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="text-center" style={{ padding: '3rem 1.5rem 4rem' }}>
        <h2 className="text-xl font-bold mb-3" style={{ color: 'var(--foreground)' }}>
          Sẵn sàng chuyển từ Excel sang hệ thống quản lý thật sự?
        </h2>
        <Link href="/signup" className="btn btn-secondary" style={{ padding: '0.75rem 2rem', fontSize: '1rem' }}>
          Tạo trung tâm của bạn ngay
        </Link>
      </section>

      <footer className="text-center text-sm" style={{ color: '#94a3b8', padding: '1.5rem' }}>
        © {new Date().getFullYear()} CenterOS
      </footer>
    </div>
  );
}
