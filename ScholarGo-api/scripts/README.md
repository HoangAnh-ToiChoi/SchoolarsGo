# Scripts

Các script dùng cho development, seeding và debugging. Chạy với `node scripts/<file>`.

## Seeding Data

| Script | Mô tả |
|--------|--------|
| `seedAdmin.js` | Tạo admin (hoặc nâng quyền tài khoản có sẵn) từ `ADMIN_EMAIL` + `ADMIN_PASSWORD` (≥ 12 ký tự); DB ngoài localhost cần `--allow-remote` |
| `seedTestUser.js` | Tạo tài khoản test user (mật khẩu công khai): chỉ chạy trên DB local, host khác bị từ chối |

## Cào dữ liệu

| Script | Mô tả |
|--------|--------|

## Notes

- Tất cả scripts dùng `dotenv` để load `.env.local` (mặc định) hoặc file trong `--env=`
- Đọc tham số, nạp env, rào `--allow-remote` và tạo pool dùng chung ở `lib/cli.js`, `lib/db.js`; script mới gọi lại, không chép
- Scripts trong thư mục này chỉ chạy local, không chạy trên production

## Dọn dữ liệu cũ

| Script | Mô tả |
|---|---|
| `cleanDb.js` | Xoá học bổng, user thường, profile, tài liệu, đơn, đã lưu, chat. **Giữ tài khoản admin.** Mặc định chỉ đếm, thêm `--yes` mới xoá. |
| `cleanDb.sql` | Cùng nội dung ở dạng SQL, dán vào Supabase SQL Editor nếu không muốn chạy script. |

```bash
# Production (copy .env.production.example thành .env.production, điền giá trị production)
node scripts/cleanDb.js --env=.env.production --allow-remote                           # đếm
node scripts/cleanDb.js --env=.env.production --allow-remote --confirm=<PG_HOST> --yes # xoá thật

```

Backup trước khi dọn: Supabase Dashboard → Database → Backups.
File đã upload trong bucket `documents` của Storage **không** bị xoá bởi SQL, cần xoá tay trong Dashboard.

## Cấu hình

Dự án chạy theo **Supabase Cloud** (không dùng Docker nữa):

| Thứ | Vai trò |
|---|---|
| `ScholarGo-api/.env.local` | Cấu hình chính (Supabase URL, key, `PG_*`) |
| `ScholarGo-api/.env.production` | Cấu hình riêng cho script chạy tay (tự tạo từ `.env.production.example`, không commit) |

Tạo bảng: `npm run migrate` (DB local) hoặc `npm run migrate -- --env=.env.production --allow-remote` (Supabase Cloud), sau đó `ADMIN_EMAIL=… ADMIN_PASSWORD=… node scripts/seedAdmin.js --env=<file env>` (thêm `--allow-remote` cho DB thật). Script chạy `migrations/000_baseline.sql` → mới nhất, bỏ qua file đã ghi trong bảng `schema_migrations`.

## Kéo học bổng từ nguồn bên ngoài

| Script | Mô tả |
|---|---|
| `ingest.js` | Kéo học bổng từ 5 nguồn (module `src/ingestion`). Chi tiết: `docs/scholarshipIngestion/architecture.md`. Dùng `--dry-run` để chạy thử |
| `migrate.js` (`npm run migrate`) | Chạy mọi migration chưa áp theo thứ tự, ghi vào `schema_migrations`. `--dry-run` chỉ liệt kê, không ghi gì vào DB |
| `exportScholarships.js` | Xuất học bổng (chỉ cột công khai) ra JSONL cho chatbot RAG (`--out=`, `--since=` cho cập nhật tăng dần). Chỉ đọc; DB ngoài localhost cần `--allow-remote` |
| `applyMigration.js` | Chạy một file trong `scripts/migrations/` (ví dụ `--file=003_ingestion.sql`), không ghi `schema_migrations` |
