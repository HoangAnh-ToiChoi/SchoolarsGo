# Tạo role `mcp_reader` và điền `chatbot/.env.mcp`

Chủ dự án chạy một lần, trong **cùng một cửa sổ terminal**, theo thứ tự. Các lệnh không xóa hay sửa dữ liệu học bổng.

## 1. Bật Docker Desktop, rồi bật Postgres của chatbot

```bash
cd /Users/hosynguyen/sgMcp/chatbot
docker start scholarsgochatbot-postgres-1
docker exec scholarsgochatbot-postgres-1 sh -c 'until pg_isready -q -U chatbot -d chatbot; do sleep 1; done; echo san sang'
```

Dùng `docker start` để bật đúng container đang có. Không chạy `docker compose up` ở thư mục này: ở đây không có `.env`, và compose có thể tạo lại container.

## 2. Tạo role

```bash
docker exec -i scholarsgochatbot-postgres-1 psql -U chatbot -d chatbot -v ON_ERROR_STOP=1 < ../docs/build/mcpServer/mcpReader.sql
```

Dòng cuối phải là `COMMIT`. Báo `schema "v2" does not exist` nghĩa là bản dữ liệu v2 chưa được nạp vào Postgres này: dừng lại và báo Planner.

## 3. Đặt mật khẩu và tạo `.env.mcp`

Mật khẩu do máy sinh, chỉ nằm trong biến `MCP_PW`: lịch sử lệnh chỉ ghi chữ `$MCP_PW`, không ghi giá trị. Khối này **ghi đè** `.env.mcp` nếu đã có, kể cả `RANK_KEY`.

```bash
MCP_PW=$(openssl rand -hex 24)
printf "ALTER ROLE mcp_reader PASSWORD '%s';\n" "$MCP_PW" \
  | docker exec -i scholarsgochatbot-postgres-1 psql -q -U chatbot -d chatbot -v ON_ERROR_STOP=1 \
  && (umask 077; rm -f .env.mcp; {
    grep -vE '^(MCP_DATABASE_URL|RANK_KEY)=' .env.mcp.example
    printf 'MCP_DATABASE_URL=postgresql://mcp_reader:%s@127.0.0.1:5433/chatbot\n' "$MCP_PW"
    printf 'RANK_KEY=%s\n' "$(openssl rand -hex 32)"
  } > .env.mcp) && echo xong
unset MCP_PW
```

## 4. Kiểm tra

```bash
git check-ignore .env.mcp     # phải in ra .env.mcp
uv run --env-file .env.mcp python - <<'PY'
import os, psycopg
with psycopg.connect(os.environ["MCP_DATABASE_URL"]) as c:
    print("đọc được", c.execute("SELECT count(*) FROM v2.scholarships").fetchone()[0], "học bổng")
    try:
        c.execute("SELECT 1 FROM public.scholarships")
        print("SAI: đọc được bảng khác")
    except psycopg.errors.InsufficientPrivilege:
        print("đúng: không đọc được bảng khác")
PY
```

Không mở, in hay gửi `.env.mcp` cho ai, kể cả trợ lý AI.

## Khi cần

| Việc | Cách làm |
|---|---|
| Đổi mật khẩu | chạy lại bước 3, rồi khởi động lại MCP server và `ai/` (vì `RANK_KEY` cũng đổi) |
| Khóa role tạm thời | `docker exec scholarsgochatbot-postgres-1 psql -U chatbot -d chatbot -c 'ALTER ROLE mcp_reader NOLOGIN'` |
| Mở lại, hoặc bảng v2 vừa được tạo lại | chạy lại bước 2 |
| Công cụ hay báo "Chưa đọc được dữ liệu học bổng" lúc đông | role có 5 kết nối, mỗi tiến trình MCP dùng tới 4. Đang chạy cùng lúc Claude Desktop, Claude Code và bản HTTP thì tắt bớt, hoặc gọi lại sau ít phút |
| Tắt Postgres | `docker stop scholarsgochatbot-postgres-1` (chatbot ở cổng 8002 cũng dùng Postgres này) |
