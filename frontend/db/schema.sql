-- Run this in Supabase SQL Editor
-- WARNING: drops all existing tables
-- This is the fresh-install schema for a NEW (dev/staging) database.
-- Do NOT run the DROP TABLE line against the live WorldLink production DB —
-- see "Migration for existing DBs" at the bottom of this file instead.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

DROP TABLE IF EXISTS center_payments, fee_payments, student_parents, parent_monthly_feedback, session_timecards, student_feedback, test_results, tests, class_sessions, sub_admin_permissions, notifications, parent_children, score_feedback, scores, attendance, enrollments, classes, class_teachers, session_feedback, audit_logs, banners, users, centers CASCADE;

-- Tenants. One row per language center (subscriber). WorldLink is center id 1.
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
  period_end      DATE,   -- paid-plan expiry; set/extended by billing on successful payment
  enabled_features JSONB NOT NULL DEFAULT '[]'::jsonb,  -- whitelist keys, see src/lib/features.js
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE users (
  id                SERIAL PRIMARY KEY,
  -- center_id is nullable ONLY because super_admin (platform founder) is not
  -- scoped to any center. Every other role must carry a center_id — enforced below.
  center_id         INTEGER REFERENCES centers(id),
  username          TEXT NOT NULL,     -- Mã học viên / tên đăng nhập (VD: SV2024001)
  password_hash     TEXT NOT NULL,
  role              TEXT NOT NULL CHECK (role IN ('super_admin', 'admin', 'sub_admin', 'teacher', 'parent', 'student')),
  -- Profile (filled by user after first login)
  name              TEXT,
  dob               DATE,
  cccd              TEXT,
  address           TEXT,
  phone             TEXT,
  profile_completed BOOLEAN NOT NULL DEFAULT false,
  -- Extended fields (filled by student at complete-profile)
  email               TEXT,
  school_class        TEXT,        -- "10A1"
  school_name         TEXT,        -- "THPT Nguyễn Trãi"
  cccd_issue_date     DATE,
  -- Registration intent (student declares on first login)
  registered_course   TEXT,        -- Khoá học đã đăng ký
  entry_score         NUMERIC(3,1),
  entry_test_date     DATE,
  expected_end_date   DATE,
  counselor           TEXT,
  registration_notes  TEXT,
  -- Student learning goals (always editable by student)
  ielts_target        NUMERIC(3,1),
  ielts_target_date   DATE,
  study_goal          TEXT,         -- 'university' | 'study_abroad' | 'other'
  CONSTRAINT users_center_id_required_unless_super_admin
    CHECK ((role = 'super_admin' AND center_id IS NULL) OR (role <> 'super_admin' AND center_id IS NOT NULL)),
  -- Per-center, not global: two centers can both have a username 'ADMIN'.
  -- Login must resolve center (by slug) before checking username — see
  -- POST /api/auth/login.
  CONSTRAINT users_username_key UNIQUE (center_id, username)
);
CREATE INDEX idx_users_center ON users(center_id);
-- Postgres treats every NULL center_id as distinct, so the composite UNIQUE
-- above does NOT stop two super_admin rows (center_id IS NULL) from sharing a
-- username — enforce that separately.
CREATE UNIQUE INDEX users_super_admin_username_uidx ON users(username) WHERE role = 'super_admin';

CREATE TABLE classes (
  id             SERIAL PRIMARY KEY,
  center_id      INTEGER NOT NULL REFERENCES centers(id),
  name           TEXT    NOT NULL,
  level          TEXT    NOT NULL,
  teacher_id     INTEGER REFERENCES users(id),
  manager_id     INTEGER REFERENCES users(id), -- QLHV (sub_admin account)
  course_type    TEXT,                        -- Khoá: TPBG, Junior, Lang Giang, ...
  schedule_text  TEXT,                        -- Mô tả thời gian (text hiển thị)
  manager_name   TEXT,                        -- QLHV (text display, kept for backward compat)
  total_sessions INTEGER NOT NULL DEFAULT 0,  -- Tổng buổi học kế hoạch (tiến độ)
  max_students   INTEGER,                     -- Sĩ số tối đa
  -- Lịch cố định (template)
  schedule_days  TEXT,                        -- JSON array e.g. '[1,3]' (0=CN,1=T2...6=T7)
  schedule_start TIME,                        -- Giờ bắt đầu cố định
  schedule_end   TIME,                        -- Giờ kết thúc cố định
  schedule_room  TEXT                         -- Phòng học cố định
);
CREATE INDEX idx_classes_center ON classes(center_id);

CREATE TABLE enrollments (
  id              SERIAL PRIMARY KEY,
  center_id       INTEGER NOT NULL REFERENCES centers(id),
  student_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  class_id        INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  start_date      DATE NOT NULL DEFAULT CURRENT_DATE,
  end_date        DATE,
  status          TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'transferred')),
  enrollment_type TEXT NOT NULL DEFAULT 'main' CHECK (enrollment_type IN ('main', 'supplementary')),
  transfer_reason    TEXT,
  goal               TEXT,
  -- Admin-filled fields
  counselor          TEXT,
  entry_score        NUMERIC(3,1),
  entry_test_date    DATE,
  expected_end_date  DATE,
  notes              TEXT,
  total_fee          BIGINT
);
CREATE INDEX idx_enrollments_center ON enrollments(center_id);

CREATE TABLE attendance (
  id         SERIAL PRIMARY KEY,
  center_id  INTEGER NOT NULL REFERENCES centers(id),
  student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  date       DATE NOT NULL,
  status     TEXT NOT NULL DEFAULT 'present'
               CHECK (status IN ('present', 'absent', 'late', 'excused')),
  UNIQUE(student_id, date)
  -- NOTE: known bug, kept as-is for Sprint 1 step 2 — wrong when a student
  -- attends 2 classes same day. Sprint 1 step 3 changes this to a
  -- (center_id, student_id, class_id, date) or session_id-based key; needs a
  -- data migration since `class_id` does not exist on this table yet.
);
CREATE INDEX idx_attendance_center ON attendance(center_id);
-- Migration từ schema cũ (chạy 1 lần trên Supabase nếu bảng đã tồn tại):
-- ALTER TABLE attendance ADD COLUMN status TEXT NOT NULL DEFAULT 'present' CHECK (status IN ('present','absent','late','excused'));
-- UPDATE attendance SET status = CASE WHEN present = true THEN 'present' ELSE 'absent' END;
-- ALTER TABLE attendance DROP COLUMN present;
-- ALTER TABLE classes ADD COLUMN manager_id INTEGER REFERENCES users(id);
-- CREATE TABLE banners (id SERIAL PRIMARY KEY, title TEXT NOT NULL, content TEXT, image_url TEXT, link_url TEXT, target_roles TEXT NOT NULL DEFAULT '["student","parent"]', display_type TEXT NOT NULL DEFAULT 'banner' CHECK (display_type IN ('banner','popup')), is_active BOOLEAN NOT NULL DEFAULT true, starts_at DATE, ends_at DATE, created_by INTEGER REFERENCES users(id), created_at TIMESTAMPTZ NOT NULL DEFAULT now());

CREATE TABLE class_teachers (
  id         SERIAL PRIMARY KEY,
  center_id  INTEGER NOT NULL REFERENCES centers(id),
  class_id   INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  teacher_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role       TEXT NOT NULL DEFAULT 'assistant' CHECK (role IN ('main', 'assistant')),
  UNIQUE(class_id, teacher_id)
);
CREATE INDEX idx_class_teachers_class   ON class_teachers(class_id);
CREATE INDEX idx_class_teachers_teacher ON class_teachers(teacher_id);
CREATE INDEX idx_class_teachers_center  ON class_teachers(center_id);
-- Migration: CREATE TABLE class_teachers (id SERIAL PRIMARY KEY, class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE, teacher_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, role TEXT NOT NULL DEFAULT 'assistant' CHECK (role IN ('main','assistant')), UNIQUE(class_id, teacher_id));

CREATE TABLE session_feedback (
  id           SERIAL PRIMARY KEY,
  center_id    INTEGER NOT NULL REFERENCES centers(id),
  class_id     INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  session_date DATE NOT NULL,
  teacher_id   INTEGER NOT NULL REFERENCES users(id),
  content      TEXT NOT NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(class_id, session_date, teacher_id)
);
CREATE INDEX idx_session_feedback_class  ON session_feedback(class_id);
CREATE INDEX idx_session_feedback_center ON session_feedback(center_id);
-- Migration: CREATE TABLE session_feedback (id SERIAL PRIMARY KEY, class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE, session_date DATE NOT NULL, teacher_id INTEGER NOT NULL REFERENCES users(id), content TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), UNIQUE(class_id, session_date, teacher_id));

CREATE TABLE scores (
  id         SERIAL PRIMARY KEY,
  center_id  INTEGER NOT NULL REFERENCES centers(id),
  student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  skill      TEXT NOT NULL CHECK (skill IN ('listening', 'speaking', 'reading', 'writing', 'overall')),
  score      NUMERIC(3,1) NOT NULL CHECK (score >= 0 AND score <= 9),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_scores_center ON scores(center_id);

-- class_sessions lưu ngoại lệ: cancelled (nghỉ), override (đổi giờ/phòng), extra (thêm)

CREATE TABLE score_feedback (
  id                SERIAL PRIMARY KEY,
  center_id         INTEGER NOT NULL REFERENCES centers(id),
  student_id        INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  teacher_id        INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  feedback          TEXT,
  solution          TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- Approval workflow
  status            TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved')),
  original_feedback TEXT,   -- nội dung gốc của GV (trước khi admin sửa)
  original_solution TEXT,
  reviewed_by       INTEGER REFERENCES users(id),
  reviewed_at       TIMESTAMPTZ
);
CREATE INDEX idx_score_feedback_center ON score_feedback(center_id);

-- Audit log: lưu ai sửa gì và khi nào
CREATE TABLE audit_logs (
  id           SERIAL PRIMARY KEY,
  center_id    INTEGER NOT NULL REFERENCES centers(id),
  changed_by   INTEGER NOT NULL REFERENCES users(id),
  changed_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  action       TEXT NOT NULL,
  target_table TEXT,
  target_id    INTEGER,
  note         TEXT
);
CREATE INDEX idx_audit_logs_center ON audit_logs(center_id);

CREATE TABLE notifications (
  id         SERIAL PRIMARY KEY,
  center_id  INTEGER NOT NULL REFERENCES centers(id),
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type       TEXT NOT NULL CHECK (type IN ('score_update', 'birthday', 'announcement')),
  message    TEXT NOT NULL,
  is_read    BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_notifications_center ON notifications(center_id);

CREATE TABLE parent_children (
  id         SERIAL PRIMARY KEY,
  center_id  INTEGER NOT NULL REFERENCES centers(id),
  parent_id  INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  child_name TEXT NOT NULL,
  child_dob  DATE NOT NULL,
  child_code TEXT NOT NULL   -- mã học viên (username) của học sinh
);
CREATE INDEX idx_parent_children_center ON parent_children(center_id);

CREATE TABLE class_sessions (
  id          SERIAL PRIMARY KEY,
  center_id   INTEGER NOT NULL REFERENCES centers(id),
  class_id    INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  date        DATE    NOT NULL,
  type        TEXT    NOT NULL DEFAULT 'extra' CHECK (type IN ('cancelled', 'override', 'extra')),
  start_time  TIME,   -- NULL khi type='cancelled'
  end_time    TIME,   -- NULL khi type='cancelled'
  room        TEXT,
  note        TEXT
);
CREATE INDEX idx_class_sessions_center ON class_sessions(center_id);

CREATE TABLE sub_admin_permissions (
  id          SERIAL PRIMARY KEY,
  center_id   INTEGER NOT NULL REFERENCES centers(id),
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  permission  TEXT    NOT NULL,
  granted_by  INTEGER NOT NULL REFERENCES users(id),
  granted_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(user_id, permission)
);
CREATE INDEX idx_sub_admin_perm_center ON sub_admin_permissions(center_id);

-- Indexes for performance
CREATE INDEX idx_enrollments_student_id ON enrollments(student_id);
CREATE INDEX idx_enrollments_class_id   ON enrollments(class_id);
CREATE INDEX idx_enrollments_status     ON enrollments(status);
CREATE INDEX idx_scores_student_id         ON scores(student_id);
CREATE INDEX idx_score_feedback_student    ON score_feedback(student_id, created_at DESC);
CREATE INDEX idx_score_feedback_teacher    ON score_feedback(teacher_id);
CREATE INDEX idx_attendance_student_id  ON attendance(student_id);
CREATE INDEX idx_notifications_user_id      ON notifications(user_id);
CREATE INDEX idx_notifications_user_created ON notifications(user_id, created_at DESC);
CREATE INDEX idx_parent_children_parent ON parent_children(parent_id);
CREATE INDEX idx_classes_teacher_id     ON classes(teacher_id);
CREATE INDEX idx_sub_admin_perm_user   ON sub_admin_permissions(user_id);
CREATE INDEX idx_class_sessions_date     ON class_sessions(date);
CREATE INDEX idx_class_sessions_class_id ON class_sessions(class_id);

CREATE TABLE tests (
  id          SERIAL PRIMARY KEY,
  center_id   INTEGER NOT NULL REFERENCES centers(id),
  class_id    INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  type        TEXT NOT NULL CHECK (type IN ('mini', 'full')),
  skill       TEXT CHECK (skill IN ('listening', 'speaking', 'reading', 'writing', 'overall')),
  date        DATE NOT NULL,
  pass_score  NUMERIC(3,1) NOT NULL DEFAULT 5.0 CHECK (pass_score >= 0 AND pass_score <= 9),
  created_by  INTEGER NOT NULL REFERENCES users(id)
);

CREATE TABLE test_results (
  id             SERIAL PRIMARY KEY,
  center_id      INTEGER NOT NULL REFERENCES centers(id),
  test_id        INTEGER NOT NULL REFERENCES tests(id) ON DELETE CASCADE,
  student_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  score          NUMERIC(3,1) CHECK (score >= 0 AND score <= 9),
  note           TEXT,
  skill_comments JSONB,   -- {listening:"...", speaking:"...", reading:"...", writing:"..."}
  UNIQUE(test_id, student_id)
);

-- Migration for existing DBs: ALTER TABLE test_results ADD COLUMN IF NOT EXISTS skill_comments JSONB;

CREATE INDEX idx_tests_class_id        ON tests(class_id);
CREATE INDEX idx_tests_center          ON tests(center_id);
CREATE INDEX idx_test_results_test_id  ON test_results(test_id);
CREATE INDEX idx_test_results_student  ON test_results(student_id);
CREATE INDEX idx_test_results_center   ON test_results(center_id);

CREATE TABLE student_feedback (
  id           SERIAL PRIMARY KEY,
  center_id    INTEGER NOT NULL REFERENCES centers(id),
  student_id   INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  class_id     INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  message      TEXT NOT NULL,
  show_teacher BOOLEAN NOT NULL DEFAULT false,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_student_feedback_class   ON student_feedback(class_id);
CREATE INDEX idx_student_feedback_student ON student_feedback(student_id);
CREATE INDEX idx_student_feedback_center  ON student_feedback(center_id);

CREATE TABLE parent_monthly_feedback (
  id           SERIAL PRIMARY KEY,
  center_id    INTEGER NOT NULL REFERENCES centers(id),
  student_id   INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  parent_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  month        TEXT NOT NULL,
  study_hours  TEXT,
  attitude     TEXT,
  difficulties TEXT,
  extra_note   TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (student_id, month)
);
CREATE INDEX idx_parent_monthly_feedback_center ON parent_monthly_feedback(center_id);

CREATE TABLE student_parents (
  id              SERIAL PRIMARY KEY,
  center_id       INTEGER NOT NULL REFERENCES centers(id),
  student_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  relation        TEXT NOT NULL CHECK (relation IN ('father','mother','guardian')),
  name            TEXT,
  phone           TEXT,
  cccd            TEXT,
  cccd_issue_date DATE
);
CREATE INDEX IF NOT EXISTS idx_student_parents_student ON student_parents(student_id);
CREATE INDEX IF NOT EXISTS idx_student_parents_center  ON student_parents(center_id);

CREATE TABLE fee_payments (
  id            SERIAL PRIMARY KEY,
  center_id     INTEGER NOT NULL REFERENCES centers(id),
  enrollment_id INTEGER NOT NULL REFERENCES enrollments(id) ON DELETE CASCADE,
  sequence      INTEGER NOT NULL,
  amount        BIGINT NOT NULL,
  receipt_code  TEXT,
  method        TEXT NOT NULL CHECK (method IN ('cash','transfer')),
  paid_date     DATE NOT NULL DEFAULT CURRENT_DATE,
  note          TEXT,
  created_by    INTEGER REFERENCES users(id),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_fee_payments_enrollment ON fee_payments(enrollment_id);
CREATE INDEX IF NOT EXISTS idx_fee_payments_center     ON fee_payments(center_id);

CREATE TABLE banners (
  id           SERIAL PRIMARY KEY,
  center_id    INTEGER NOT NULL REFERENCES centers(id),
  title        TEXT NOT NULL,
  content      TEXT,
  image_url    TEXT,
  link_url     TEXT,
  target_roles TEXT NOT NULL DEFAULT '["student","parent"]', -- JSON array of roles
  display_type TEXT NOT NULL DEFAULT 'banner' CHECK (display_type IN ('banner', 'popup')),
  is_active    BOOLEAN NOT NULL DEFAULT true,
  starts_at    DATE,
  ends_at      DATE,
  created_by   INTEGER REFERENCES users(id),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_banners_active ON banners(is_active);
CREATE INDEX idx_banners_center ON banners(center_id);

CREATE TABLE session_timecards (
  id                   SERIAL PRIMARY KEY,
  center_id            INTEGER NOT NULL REFERENCES centers(id),
  session_id           INTEGER NOT NULL UNIQUE REFERENCES class_sessions(id) ON DELETE CASCADE,
  teacher_id           INTEGER NOT NULL REFERENCES users(id),
  teacher_note         TEXT,
  teacher_submitted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  admin_confirmed_at   TIMESTAMPTZ,
  admin_confirmed_by   INTEGER REFERENCES users(id),
  status               TEXT NOT NULL DEFAULT 'submitted'
                         CHECK (status IN ('submitted', 'confirmed'))
);
CREATE INDEX idx_timecards_teacher ON session_timecards(teacher_id);
CREATE INDEX idx_timecards_session ON session_timecards(session_id);
CREATE INDEX idx_timecards_center  ON session_timecards(center_id);

-- Center subscription payments (SePay one-time checkout per billing cycle).
-- This is NOT fee_payments (which is per-student tuition) — this is the
-- center's own subscription bill to CenterOS.
CREATE TABLE center_payments (
  id             SERIAL PRIMARY KEY,
  center_id      INTEGER NOT NULL REFERENCES centers(id),
  order_id       TEXT UNIQUE NOT NULL,
  plan           TEXT NOT NULL CHECK (plan IN ('starter', 'pro')),
  billing_period TEXT NOT NULL DEFAULT 'monthly' CHECK (billing_period IN ('monthly')),
  amount         BIGINT NOT NULL,
  currency       TEXT NOT NULL DEFAULT 'VND',
  payment_method TEXT NOT NULL DEFAULT 'sepay' CHECK (payment_method IN ('sepay', 'manual')),
  status         TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'failed', 'cancelled')),
  created_by     INTEGER REFERENCES users(id),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  paid_at        TIMESTAMPTZ
);
CREATE INDEX idx_center_payments_center ON center_payments(center_id);
CREATE INDEX idx_center_payments_order  ON center_payments(order_id);

-- Seed data (password for all accounts: password123)
-- pgcrypto crypt() produces $2a$ prefix which bcryptjs handles correctly

-- Tenant #1: WorldLink (existing production customer)
INSERT INTO centers (id, name, slug, plan, status) VALUES
  (1, 'WorldLink Academy', 'worldlink', 'pro', 'active');
SELECT setval(pg_get_serial_sequence('centers', 'id'), (SELECT MAX(id) FROM centers));

INSERT INTO users (center_id, username, password_hash, role, name, profile_completed) VALUES
  (NULL, 'SUPERADMIN', crypt('password123', gen_salt('bf', 10)), 'super_admin', 'Platform Owner', true),
  (1,    'ADMIN',      crypt('password123', gen_salt('bf', 10)), 'admin',   'Admin',      true),
  (1,    'GV001',      crypt('password123', gen_salt('bf', 10)), 'teacher', 'Ms. Nguyen', true),
  (1,    'PH001',      crypt('password123', gen_salt('bf', 10)), 'parent',  NULL,         false),
  (1,    'SV2024001',  crypt('password123', gen_salt('bf', 10)), 'student', NULL,         false),
  (1,    'SV2024002',  crypt('password123', gen_salt('bf', 10)), 'student', NULL,         false);

INSERT INTO classes (center_id, name, level, teacher_id, course_type, schedule_text, manager_name, total_sessions) VALUES
  (1, 'Pre 0-3.5', '0-3.5', 3, 'TPBG',   'T2, T4 (17:00-19:00)', 'Admin', 30),
  (1, 'Class 4-6', '4-6',   3, 'Junior',  'T3, T5 (19:30-21:30)', 'Admin', 30);

INSERT INTO enrollments (center_id, student_id, class_id, start_date, status) VALUES
  (1, 5, 1, '2025-01-01', 'active'),
  (1, 6, 2, '2025-01-01', 'active');

INSERT INTO attendance (center_id, student_id, date, status) VALUES
  (1, 5, '2025-03-01', 'present'),
  (1, 5, '2025-03-02', 'absent'),
  (1, 6, '2025-03-01', 'present');

INSERT INTO scores (center_id, student_id, skill, score) VALUES
  (1, 5, 'listening', 6.5),
  (1, 5, 'speaking',  5.5),
  (1, 5, 'reading',   6.0),
  (1, 5, 'writing',   5.0),
  (1, 5, 'overall',   5.5),
  (1, 6, 'listening', 7.5),
  (1, 6, 'speaking',  7.0),
  (1, 6, 'overall',   7.0);

INSERT INTO score_feedback (center_id, student_id, teacher_id, feedback, solution) VALUES
  (1, 5, 3, 'Học viên có tiến bộ, cần chú ý phần Writing.', 'Luyện thêm bài writing task 2, đặc biệt phần lập luận.'),
  (1, 6, 3, 'Kết quả tốt, duy trì phong độ.', NULL);

-- Tenant #2: seed a second center so isolation can be smoke-tested (Sprint 1 step 7)
INSERT INTO centers (name, slug, plan, status, trial_ends_at) VALUES
  ('Demo Ngoại Ngữ ABC', 'demo-abc', 'trial', 'active', CURRENT_DATE + INTERVAL '14 days');

INSERT INTO users (center_id, username, password_hash, role, name, profile_completed) VALUES
  (2, 'ADMIN',      crypt('password123', gen_salt('bf', 10)), 'admin',   'Demo Admin', true),
  (2, 'GV001',      crypt('password123', gen_salt('bf', 10)), 'teacher', 'Demo Teacher', true),
  (2, 'SV2024001',  crypt('password123', gen_salt('bf', 10)), 'student', NULL, false);
-- Deliberately reuses center 1's exact usernames (ADMIN/GV001/SV2024001) to prove
-- UNIQUE(center_id, username) — login must resolve center by slug first
-- (POST /api/auth/login), then look up username scoped to that center_id.

INSERT INTO classes (center_id, name, level, teacher_id, course_type, schedule_text, total_sessions) VALUES
  (2, 'Beginner A1', 'A1', 8, 'General English', 'T3, T5 (18:00-20:00)', 24);


-- =====================================================================
-- Migration for EXISTING populated DBs (e.g. live WorldLink production).
-- Run manually, in order. Do NOT run the DROP TABLE / fresh CREATE TABLE
-- statements above against that database.
-- =====================================================================
--
-- BEGIN;
--
-- CREATE TABLE centers (
--   id              SERIAL PRIMARY KEY,
--   name            TEXT NOT NULL,
--   slug            TEXT UNIQUE NOT NULL,
--   logo_url        TEXT,
--   primary_color   TEXT,
--   plan            TEXT NOT NULL DEFAULT 'trial' CHECK (plan IN ('trial', 'starter', 'pro')),
--   status          TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
--   trial_ends_at   DATE,
--   created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
-- );
--
-- INSERT INTO centers (id, name, slug, plan, status) VALUES
--   (1, 'WorldLink Academy', 'worldlink', 'pro', 'active');
-- SELECT setval(pg_get_serial_sequence('centers', 'id'), (SELECT MAX(id) FROM centers));
--
-- -- users: center_id nullable (super_admin has none), backfill everyone else to 1
-- ALTER TABLE users ADD COLUMN center_id INTEGER REFERENCES centers(id);
-- UPDATE users SET center_id = 1;
-- ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check;
-- ALTER TABLE users ADD CONSTRAINT users_role_check
--   CHECK (role IN ('super_admin', 'admin', 'sub_admin', 'teacher', 'parent', 'student'));
-- ALTER TABLE users ADD CONSTRAINT users_center_id_required_unless_super_admin
--   CHECK ((role = 'super_admin' AND center_id IS NULL) OR (role <> 'super_admin' AND center_id IS NOT NULL));
-- CREATE INDEX idx_users_center ON users(center_id);
--
-- -- every other business table: NOT NULL, backfilled to center 1
-- DO $$
-- DECLARE
--   t TEXT;
-- BEGIN
--   FOREACH t IN ARRAY ARRAY[
--     'classes','enrollments','attendance','scores','score_feedback','notifications',
--     'parent_children','class_sessions','sub_admin_permissions','tests','test_results',
--     'student_feedback','parent_monthly_feedback','student_parents','fee_payments',
--     'banners','session_timecards','class_teachers','session_feedback','audit_logs'
--   ]
--   LOOP
--     EXECUTE format('ALTER TABLE %I ADD COLUMN center_id INTEGER REFERENCES centers(id)', t);
--     EXECUTE format('UPDATE %I SET center_id = 1', t);
--     EXECUTE format('ALTER TABLE %I ALTER COLUMN center_id SET NOT NULL', t);
--     EXECUTE format('CREATE INDEX idx_%s_center ON %I(center_id)', t, t);
--   END LOOP;
-- END $$;
--
-- COMMIT;
--
-- -- Sprint 1 step 3a: username uniqueness. Separate migration, run AFTER the
-- -- block above. Safe on a single-tenant DB (all rows share center_id=1, so
-- -- there are no existing collisions to resolve) — but MUST ship together
-- -- with the slug-aware POST /api/auth/login (already in this codebase),
-- -- otherwise existing users can no longer log in.
-- ALTER TABLE users DROP CONSTRAINT IF EXISTS users_username_key;
-- ALTER TABLE users ADD CONSTRAINT users_username_key UNIQUE (center_id, username);
-- CREATE UNIQUE INDEX IF NOT EXISTS users_super_admin_username_uidx ON users(username) WHERE role = 'super_admin';
--
-- -- Sprint 1 step 3b (still separate, NOT done here):
-- --   fix attendance uniqueness (needs a class_id/session_id column added first)
--
-- -- Sprint 3: billing (SePay). Run separately, after the Sprint 1 migration above.
-- ALTER TABLE centers ADD COLUMN period_end DATE;
--
-- CREATE TABLE center_payments (
--   id             SERIAL PRIMARY KEY,
--   center_id      INTEGER NOT NULL REFERENCES centers(id),
--   order_id       TEXT UNIQUE NOT NULL,
--   plan           TEXT NOT NULL CHECK (plan IN ('starter', 'pro')),
--   billing_period TEXT NOT NULL DEFAULT 'monthly' CHECK (billing_period IN ('monthly')),
--   amount         BIGINT NOT NULL,
--   currency       TEXT NOT NULL DEFAULT 'VND',
--   payment_method TEXT NOT NULL DEFAULT 'sepay' CHECK (payment_method IN ('sepay', 'manual')),
--   status         TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'failed', 'cancelled')),
--   created_by     INTEGER REFERENCES users(id),
--   created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
--   paid_at        TIMESTAMPTZ
-- );
-- CREATE INDEX idx_center_payments_center ON center_payments(center_id);
-- CREATE INDEX idx_center_payments_order  ON center_payments(order_id);
--
-- -- AI Center Configurator. Run separately, after the Sprint 1 migration above.
-- ALTER TABLE centers ADD COLUMN enabled_features JSONB NOT NULL DEFAULT '[]'::jsonb;
