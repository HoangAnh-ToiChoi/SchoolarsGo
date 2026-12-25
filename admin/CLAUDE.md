# ScholarsGo — Quy ước khối admin

Khối quản trị tách khỏi `ScholarGo-api/` và `ScholarGo-ui/`: server riêng, trang riêng, phiên đăng nhập riêng, **chung một database**. Quy trình và quy ước chung ở `CLAUDE.md` gốc; `admin/be` theo thêm `ScholarGo-api/CLAUDE.md`, `admin/fe` theo thêm `ScholarGo-ui/CLAUDE.md`. File này chỉ ghi chỗ khác.

```
admin/
  be/   Express, cổng 3001. routes → controllers → services → models (pg, không dùng Supabase client)
  fe/   React + Vite + Recharts, cổng 5174. Không dùng Redux: phiên đọc bằng TanStack Query (hooks/useSession)
```

Chạy lần đầu: `npm ci` trong từng thư mục, chép `be/.env.example` thành `be/.env.local` rồi điền, chạy migration từ `ScholarGo-api/` (`npm run migrate`), sau đó `npm run dev` ở cả hai. Tài khoản admin tạo bằng `ScholarGo-api/scripts/seedAdmin.js`.

## Luật bảo mật

- **Phân quyền:** mọi file `routes/*.routes.js` tự nằm sau `requireAdmin` (`app.js`). Route mở chỉ có `routes/public/`. Quyền đọc từ DB ở mỗi request, không tin token.
- **Phiên riêng:** cookie `adminAccessToken` / `adminRefreshToken`, khóa `JWT_*` **phải khác** `ScholarGo-api/`. Trình duyệt không tách cookie theo cổng nên không được dùng chung tên với web sinh viên.
- **SQL:** giá trị từ request luôn là `$1, $2`, dựng bằng `utils/sqlFilter.js`. Tên cột không bao giờ lấy từ request: thêm cột ghi được thì thêm vào `WRITABLE_COLUMNS` của `scholarship.model.js`.
- **Nhật ký:** thao tác ghi mới phải ghi `admin_audit_logs` **trong cùng transaction** (`runInTransaction` + `auditLogModel.insert`). Nhật ký chỉ thêm và xem, không có API sửa / xóa.
- **XSS:** không `dangerouslySetInnerHTML`; link từ dữ liệu đi qua `ExternalLink` (`safeUrl`). CSP ở `fe/vite.config.js` và `fe/vercel.json`: thêm nguồn ngoài thì sửa cả hai.
- **Không cron:** việc nền chỉ chạy ở `ScholarGo-api/`, chạy hai nơi là nhắc hạn hai lần. Các nút "Mô phỏng" (trang Thông báo) không tự chạy job mà gọi `POST /api/jobs/<job>` của ScholarGo-api (`simulateSunday`, `simulateDeadline`, `simulateComeback` chỉ cho tài khoản admin đang bấm; `flushOutbox` gửi hàng đợi mail) bằng khóa chung `JOB_TRIGGER_KEY` (đặt giống nhau ở hai server), rồi ghi nhật ký `job_run`. Nút "Kéo học bổng ngay" (trang Kéo học bổng) đi cùng đường (`ingestion`) nhưng là **lượt kéo thật**, không phải demo: tăng dần, chạy nền, FE hỏi `GET /api/jobs/ingestion/status` tới khi xong.

## Code chép từ ScholarGo-api/ và ScholarGo-ui/: sửa một bên phải sửa bên kia

| Việc | `admin/` | Bản gốc |
|---|---|---|
| Khóa đăng nhập khi sai mật khẩu | `be/src/{services,models}/loginLock.*` | `ScholarGo-api/src/{services,models}/loginLock.*` |
| Nạp nút Đăng nhập với Google | `fe/src/pages/login/hooks/useGoogleButton.js` | `ScholarGo-ui/src/components/common/googleSignInButton/hooks/useGoogleButton.js` |
| Luật hạn nộp | `be/src/utils/deadline.js` | `ScholarGo-api/src/utils/deadline.js` |
| Tên nước, mức tài trợ chuẩn | `be/src/utils/scholarshipVocabulary.js` | `ScholarGo-api/src/utils/scholarship/scholarshipVocabulary.js` |
| Trạng thái đơn, mã quốc gia | `be/src/constants/` | `ScholarGo-api/src/constants/` |
| Màu, nhãn học bổng / đơn | `fe/src/utils/` | `ScholarGo-ui/src/utils/` |

## Lệnh

```bash
# admin/be
npm run dev | lint | test:contract
# admin/fe
npm run dev | lint | test | build
```
