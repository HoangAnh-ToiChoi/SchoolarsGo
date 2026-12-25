-- Role chỉ đọc cho MCP server (spec 4.5): chỉ SELECT được v2.scholarships, không đụng dữ liệu.
-- Tạo không mật khẩu nên chưa đăng nhập được qua mạng; đặt mật khẩu theo chayRole.md cùng thư mục.
-- Chạy lại nhiều lần không lỗi. Bảng v2.scholarships bị xóa rồi tạo lại thì phải chạy lại file này.
BEGIN;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'mcp_reader') THEN
    CREATE ROLE mcp_reader;
  END IF;
END
$$;

-- Đặt lại mỗi lần chạy: thuộc tính của role, và quyền trên bảng, schema của public và v2. KHÔNG gỡ tư cách
-- thành viên của role khác hay quyền ở schema khác: role có sẵn mà lỡ được cấp những thứ đó thì phải tự thu
ALTER ROLE mcp_reader LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS CONNECTION LIMIT 5;
REVOKE ALL ON ALL TABLES IN SCHEMA public, v2 FROM mcp_reader;
REVOKE ALL ON SCHEMA public, v2 FROM mcp_reader;

GRANT USAGE ON SCHEMA v2 TO mcp_reader;
GRANT SELECT ON v2.scholarships TO mcp_reader;

-- Lớp chặn thứ hai: dù lỡ được cấp thêm quyền, giao dịch của role này mặc định vẫn chỉ đọc
ALTER ROLE mcp_reader SET default_transaction_read_only = on;
ALTER ROLE mcp_reader SET statement_timeout = '3s';
ALTER ROLE mcp_reader SET idle_in_transaction_session_timeout = '10s';

COMMIT;
