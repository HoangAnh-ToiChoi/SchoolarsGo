# ScholarsGo

Nền tảng tìm học bổng (du học và trong nước) và quản lý hồ sơ ứng tuyển cho sinh viên Việt Nam.

- **Quy ước code, cấu trúc thư mục, thiết kế:** xem [`CLAUDE.md`](CLAUDE.md)
- **Bản demo giao diện:** https://hoanganh-toichoi.github.io/SchoolarsGo/
- **API và cơ sở dữ liệu:** [`docs/api.md`](docs/api.md), [`docs/database.md`](docs/database.md)
- **Nhật ký thay đổi:** [`CHANGELOG.md`](CHANGELOG.md)

## Công nghệ

| Phần | Công nghệ |
|---|---|
| Frontend | React 19, Vite, TailwindCSS, shadcn/ui, Redux Toolkit, TanStack Query |
| Backend | Node.js, Express |
| Cơ sở dữ liệu | PostgreSQL (Supabase) |
| AI | Gemini (dự phòng Groq) |

## Chạy trên máy

Yêu cầu Node.js 18 trở lên.

```bash
# Backend
cd ScholarGo-api
cp .env.example .env      # điền SUPABASE_URL, SUPABASE_ANON_KEY, JWT_ACCESS_SECRET, JWT_REFRESH_SECRET...
npm install
npm run dev

# Frontend (cửa sổ terminal khác)
cd ScholarGo-ui
cp .env.example .env.local   # Vite proxy /api tới backend localhost:3000
npm install
npm run dev
```

Frontend luôn gọi API qua `/api`. Khi chạy local, Vite chuyển tiếp đường dẫn này tới backend ở `http://localhost:3000` (cổng trong `ScholarGo-api/.env.example`). Khi backend deploy đã được xác nhận, đặt biến môi trường `BACKEND_URL` trong Vercel thành origin HTTPS của backend, không kèm `/api`; cấu hình `ScholarGo-ui/vercel.json` sẽ chuyển tiếp `/api/*` tới backend. Thêm origin của frontend vào `CORS_ORIGINS` trên backend. FE không cần đổi URL API giữa local và production.

## Cấu trúc repo

```
ScholarGo-api/     API Express (routes → controllers → services → repositories)
ScholarGo-ui/    Ứng dụng React (xem CLAUDE.md)
docs/        api.md, database.md; docs/archive/ là tài liệu cũ giữ để tham khảo
ScholarGo-api/scripts/migrations/   Lược đồ CSDL: 000_baseline.sql + migration đánh số; dựng bằng `npm run migrate`
supabase/    Cấu hình Supabase local cho LAB và CI (docs/lab.md)
```
