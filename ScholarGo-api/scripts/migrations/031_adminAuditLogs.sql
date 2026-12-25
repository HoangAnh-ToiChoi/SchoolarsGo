-- ============================================================
-- SCHOLARSGO — 031: nhật ký thao tác admin
-- ============================================================
-- Chạy lại nhiều lần không lỗi.
--   Mỗi lần admin khóa / đổi quyền / đăng xuất từ xa / thêm sửa xóa học bổng thì admin/be ghi một dòng,
--   cùng transaction với thao tác. Chỉ thêm, không có API sửa hay xóa.
--   admin_id không đặt khóa ngoại và lưu kèm email: tài khoản admin bị xóa thì nhật ký vẫn đọc được là ai.

BEGIN;

CREATE TABLE IF NOT EXISTS admin_audit_logs (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id     UUID        NOT NULL,
  admin_email  TEXT        NOT NULL,
  action       VARCHAR(50) NOT NULL,
  target_type  VARCHAR(30) NOT NULL,
  target_id    UUID,
  target_label TEXT        NOT NULL DEFAULT '',
  details      JSONB       NOT NULL DEFAULT '{}'::jsonb,
  ip           TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_created ON admin_audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_action  ON admin_audit_logs(action, created_at DESC);

-- Bảng mới: bật RLS, không tạo policy (khóa anon không đọc ghi được)
ALTER TABLE admin_audit_logs ENABLE ROW LEVEL SECURITY;

COMMIT;
