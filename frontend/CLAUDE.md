# CenterOS — Vertical SaaS quản lý học viên cho trung tâm ngoại ngữ (VN)

Bạn là kỹ sư triển khai sản phẩm này. Đọc hết spec rồi mới sửa code. Không tự đổi hướng kiến trúc.

## Mục tiêu
Lấy codebase hiện tại của app quản lý học viên WorldLink và biến thành **một webapp multi-tenant bán subscription** cho nhiều trung tâm ngoại ngữ Việt Nam.

Không phải: generate app riêng cho từng trung tâm, không white-label bằng cách clone repo.

**Cập nhật 2026-08-29** — quyết định "KHÔNG AI" đã bị đảo ngược có chủ ý (xác nhận trực tiếp từ founder). Xem mục "AI Center Configurator" bên dưới. Vẫn giữ nguyên: KHÔNG generate app riêng / KHÔNG code riêng per-tenant — AI chỉ được gọi qua một tập tool cố định, hẹp, để sửa state (branding, bật/tắt module) trong CÙNG MỘT app dùng chung. AI không bao giờ sinh code, sinh trang mới, hay chạy SQL tự do.

Một codebase, một deploy, nhiều `center_id`. Trung tâm đăng ký → có workspace riêng (data isolated) → dùng sẵn chức năng quản lý học viên.

Thị trường đầu: Việt Nam. WorldLink là tenant #1 (nếu họ đồng ý), không phải khách hàng duy nhất.

## Source of truth
- Repo gốc (CHỈ ĐỌC, không commit lên đây): `vutr2/student_management` (private)
- Live WorldLink: https://student-management-phi-seven.vercel.app
- Stack gốc: Next.js 16 (App Router) + React 19 + Tailwind 4 + Supabase + JWT cookie + bcryptjs + SWR + Zustand + xlsx/papaparse
- App nằm trong thư mục `frontend/`
- Auth hiện tại: username (in hoa) + password, cookie `session` 7 ngày, JWT tự ký (`src/lib/session.js`)
- Role: `admin | sub_admin | teacher | parent | student`
- API dùng `supabaseAdmin` (service role, bypass RLS) — mọi isolation tenant PHẢI filter `center_id` trong query, không tin body client

Repo mới (nơi bạn làm việc): fork/copy từ `student_management`. Giữ WorldLink production nguyên.

## Quyết định đã chốt — KHÔNG ĐỔI
- KHÔNG Clerk, KHÔNG Auth0, KHÔNG NextAuth, KHÔNG Supabase Auth. Giữ username + bcrypt + JWT.
- KHÔNG module pháp lý / thuế / hóa đơn điện tử / chữ ký số.
- KHÔNG Zalo OA, KHÔNG mobile app ở phase 1–2.
- AI: CHỈ dùng cho "AI Center Configurator" (xem mục riêng bên dưới). Không dùng AI ở bất kỳ chỗ nào khác (không AI chấm điểm, không AI viết nhận xét GV, không AI generate code/app).
- KHÔNG Stripe. Thu tiền sau (PayOS / SePay / chuyển khoản). Phase 1 chỉ có `plan` + `trial_ends_at` + `status`.
- KHÔNG per-seat theo số học viên.
- Một user staff giai đoạn đầu thuộc ĐÚNG 1 center. Chưa làm `center_memberships` (1 GV 2 trung tâm).
- Học viên / phụ huynh không tự đăng ký SaaS. Chỉ admin trung tâm tạo account (form + import Excel — đã có).

## Sản phẩm bán gì
Trung tâm ngoại ngữ (và sau này trung tâm du học) trả tháng để có:
- Quản lý học viên, lớp, ghi danh, chuyển lớp
- Lịch + buổi học (nghỉ / đổi giờ / thêm)
- Điểm danh, điểm, nhận xét GV (có duyệt admin)
- Cổng phụ huynh (con, điểm danh, test, feedback tháng)
- Học phí từng đợt (`fee_payments`) — sổ thu nội bộ, không phải hóa đơn thuế
- Timecard GV, banner, thông báo, audit log, sub-admin permissions
- Import Excel học viên / lớp
- White-label nhẹ: tên trung tâm, logo, màu, slug
- AI Center Configurator: chat để đổi branding + bật/tắt module (xem mục riêng)

Điểm IELTS 0–9 đang hardcode. Phase 1 giữ nguyên (đối tượng chính là trung tâm Anh ngữ). Đừng generalize scoring engine lúc này.

## Data model — tenant
Thêm bảng:

```sql
CREATE TABLE centers (
  id              SERIAL PRIMARY KEY,
  name            TEXT NOT NULL,
  slug            TEXT UNIQUE NOT NULL,   -- subdomain hoặc path key: worldlink
  logo_url        TEXT,
  primary_color   TEXT,
  plan            TEXT NOT NULL DEFAULT 'trial'
                    CHECK (plan IN ('trial', 'starter', 'pro')),
  status          TEXT NOT NULL DEFAULT 'active'
                    CHECK (status IN ('active', 'suspended')),
  trial_ends_at   DATE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

Mọi bảng nghiệp vụ thêm `center_id INTEGER NOT NULL REFERENCES centers(id)` + index:
`users`, `classes`, `enrollments`, `attendance`, `scores`, `score_feedback`, `notifications`,
`parent_children`, `class_sessions`, `sub_admin_permissions`, `tests`, `test_results`,
`student_feedback`, `parent_monthly_feedback`, `student_parents`, `fee_payments`,
`banners`, `session_timecards`, `class_teachers`, `session_feedback`, `audit_logs`

Role mới: `super_admin` — bạn (founder). Không thuộc center. Tạo / khóa center, xem danh sách tenant. Không ngồi lẫn với `admin` của trung tâm.

JWT payload bắt buộc:

```json
{
  "id": 12,
  "username": "ADMIN",
  "name": "...",
  "role": "admin",
  "center_id": 3,
  "profile_completed": true,
  "permissions": []
}
```

`super_admin`: `center_id` = null.
Còn lại: `center_id` bắt buộc.

Helper server: `getSession()` đọc cookie, verify JWT, trả user. Mọi route handler gọi helper này rồi `.eq('center_id', session.center_id)`. Không nhận `center_id` từ query/body trừ super_admin.

Center bị `suspended` hoặc `trial` hết hạn → staff/học viên không login được (trừ super_admin). Message rõ: liên hệ gia hạn.

## AI Center Configurator (mới, 2026-08-29)
Mục tiêu: admin trung tâm không rành công nghệ có thể chat để cấu hình workspace của họ (branding + bật/tắt module), thay vì tự mò form. **Đây KHÔNG PHẢI AI generate app** — AI chỉ được phép gọi một tập tool cố định, mỗi tool là một update an toàn, có validate, scoped theo `center_id` của người chat (không khác gì admin tự bấm form, chỉ là qua chat).

Tool cố định AI được gọi (không thêm tool ngoài danh sách này khi chưa hỏi lại):
- `update_branding(name?, primary_color?, logo_url?)` — sửa `centers.name/primary_color/logo_url`. Không cho sửa `slug` (khoá sau khi set, theo Sprint 2).
- `set_feature_enabled(feature, enabled)` — bật/tắt 1 phần tử trong `centers.enabled_features`. `feature` phải nằm trong whitelist cố định (xem `FEATURE_KEYS` trong code), reject nếu không khớp.
- `get_center_state()` — đọc lại state hiện tại để AI trả lời đúng, không đoán.

AI KHÔNG được: chạy SQL, sinh file/code, tạo route mới, đổi role user, đổi center khác ngoài center của người đang chat, đổi `slug`/`plan`/`status` (những field đó do billing/super_admin quản lý).

Data model thêm:
```sql
ALTER TABLE centers ADD COLUMN enabled_features JSONB NOT NULL DEFAULT '[]'::jsonb;
```
`FEATURE_KEYS` (whitelist, định nghĩa trong `src/lib/features.js`): `fee_tracking`, `timecards`, `banners`, `sub_admins`. Các module lõi (học viên/lớp/điểm danh/điểm số/cổng phụ huynh) luôn bật, không nằm trong danh sách tắt được.

**Kiến trúc 2 agent (cập nhật 2026-08-29, theo yêu cầu founder)** — không chỉ 1 model:
- **Agent 1 — Claude** (`src/lib/aiConfigurator.js`): agent hội thoại chính, nói chuyện với admin, gọi Anthropic Messages API trực tiếp (không qua SDK bên thứ 3), model `claude-sonnet-5`, dùng tool use. Đề xuất tool call, KHÔNG tự thực thi ngay.
- **Agent 2 — DeepSeek** (`src/lib/deepseekVerifier.js`): lớp kiểm duyệt độc lập. Mọi tool **mutating** (`update_branding`, `set_feature_enabled`) Claude đề xuất đều phải qua DeepSeek xác minh (đúng ý admin + an toàn) TRƯỚC khi chạy thật. `get_center_state` là read-only, bỏ qua bước này. Gọi DeepSeek's chat completions API (tương thích OpenAI), model `deepseek-chat`, `response_format: json_object` để ép trả JSON `{approved, reason}`.
- **Fail closed bắt buộc**: verifier lỗi (thiếu key, network lỗi, response sai định dạng) = `approved: false`, KHÔNG bao giờ coi lỗi verifier là "bỏ qua bước xác minh rồi chạy luôn". Xem `SePay IPN` route để đối chiếu cùng nguyên tắc fail-closed đã áp dụng trước đó.
- Claude nhận lại kết quả xác minh (approved/rejected + lý do) như một tool_result bình thường, tự giải thích cho admin — không có cơ chế "thử lại tự động" ở phase này.
- Cần cả `ANTHROPIC_API_KEY` và `DEEPSEEK_API_KEY` trong `.env.local`, không hardcode, không commit. Thiếu 1 trong 2 → tính năng mutating bị chặn hoàn toàn (đọc state vẫn chạy được vì không cần verify).

Không lưu lịch sử chat vào DB ở phase này (đơn giản, tránh rủi ro lưu data nhạy cảm) — chat state sống trong React state của trang, mất khi refresh.

## Bug schema nên sửa khi migrate (đừng quên)
1. `attendance` hiện `UNIQUE(student_id, date)` — sai khi học 2 lớp/ngày. Đổi thành unique `(center_id, student_id, class_id, date)` hoặc gắn `session_id`. Phải migrate data cũ.
2. Branding hardcode WorldLink: `frontend/src/app/layout.jsx` metadata, logo `public/logo.jpg` + `dashboard_logo.png`. Đổi thành lấy từ `centers`.
3. Course type kiểu `TPBG`, `Junior`, `Lang Giang` là data WorldLink — đưa vào config per-center (text/enum do admin tự đặt), không hardcode trong code SaaS.
4. Username unique toàn hệ thống (`users.username TEXT UNIQUE`) sẽ đụng khi 2 trung tâm cùng mã `SV001`. Đổi thành `UNIQUE(center_id, username)`. Login: cần biết center (slug trên URL / subdomain / chọn trung tâm) rồi mới `eq username` trong center đó.

Login multi-tenant:
- URL `/{slug}/login` hoặc subdomain `{slug}.app.vn/login` — phase 1 dùng path `/{slug}/login` cho dễ deploy Vercel.
- Super admin: `/platform/login` riêng.

## Việc KHÔNG làm trong từng file
- Đừng rewrite UI hàng loạt. Tái sử dụng page admin/teacher/parent/student hiện có.
- Đừng tách monorepo, đừng đổi sang Prisma/Drizzle trừ khi được yêu cầu.
- Đừng bật RLS phức tạp như lớp bảo vệ duy nhất khi vẫn dùng service role. Filter `center_id` trên mọi query là bắt buộc. RLS là lớp phụ (nên thêm sau, không chặn sprint 1).
- Đừng xóa seed / flow complete-profile / import Excel.
- Đừng commit secret Supabase.

## Thứ tự triển khai (bám đúng)

### Sprint 1 — isolation (ưu tiên tuyệt đối)
1. Copy/fork repo → đây là working tree.
2. SQL migration: `centers` + `center_id` trên mọi bảng + backfill WorldLink = center id 1 slug `worldlink`.
3. Sửa unique username, unique attendance.
4. JWT + login theo slug + `getSession()` + gắn `center_id` vào mọi API route.
5. Middleware: bảo vệ `/{slug}/admin|teacher|parent|student`, super_admin `/platform`.
6. Layout/sidebar title + logo đọc từ center, không hardcode WorldLink.
7. Smoke test: 2 center trên 1 DB, admin A không thấy học viên center B.

### Sprint 2 — bán được
- Landing đơn giản + form đăng ký trung tâm (tạo center + user admin, trial 14 ngày). — ĐÃ XONG
- Trang settings trung tâm: tên, slug (khóa sau khi set), logo, màu, bật/tắt module.
- AI Center Configurator: chat panel trên trang settings, gọi tool cố định ở trên.
- Banner hết trial / suspended.
- Super-admin list centers (status, plan, trial_ends_at).

### Sprint 3 — tiền
- Ghi nhận thanh toán thủ công hoặc PayOS. Field `plan`, `status`, `period_end`.
- Chưa làm billing seat.

## Definition of done Sprint 1
- Hai center seed, data không lẫn.
- WorldLink-equivalent flows (login admin/GV/phụ huynh/học viên, điểm danh, tạo lớp) chạy trên center 1.
- Không còn string "WorldLink Academy" hardcode trên UI tenant (trừ data seed center 1).
- Không Clerk. Không phá repo gốc.

## Giọng làm việc
- Sửa nhỏ, commit rõ. Mỗi commit một việc (schema / auth / API filter / UI branding).
- Trước khi đụng hàng loạt API, viết helper `requireCenterSession(request)` và dùng lại.
- Khi không chắc table nào thiếu `center_id`, grep schema.sql + `from('...')` trong `src/app/api`.
- Hỏi lại chỉ khi đụng phá data production WorldLink hoặc đổi unique constraint có rủi ro mất data. Còn lại làm theo spec này.
