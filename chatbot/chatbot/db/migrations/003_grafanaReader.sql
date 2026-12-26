-- Role chỉ đọc cho Grafana (profile grafana trong docker-compose.yml): chỉ SELECT bảng turn_metrics.
-- Tạo không mật khẩu nên chưa đăng nhập được; đặt mật khẩu bằng lệnh ở README (mục Grafana) vì file
-- migration không nhận biến môi trường. Chạy lại nhiều lần không lỗi.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'grafana_reader') THEN
    CREATE ROLE grafana_reader LOGIN CONNECTION LIMIT 3;
  END IF;
  -- Schema hiện hành (public trên laptop, pytest_<ngẫu nhiên> khi test): không ghi cứng tên schema
  EXECUTE format('GRANT USAGE ON SCHEMA %I TO grafana_reader', current_schema());
END
$$;
-- Lớp chặn thứ hai: dù lỡ được cấp thêm quyền, mọi giao dịch của role này vẫn chỉ đọc
ALTER ROLE grafana_reader SET default_transaction_read_only = on;
GRANT SELECT ON turn_metrics TO grafana_reader;
