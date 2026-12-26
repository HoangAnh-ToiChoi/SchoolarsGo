# Quy trình release `dev` → `main`

Vercel (FE) và Render (BE) **tự deploy từ `main`**. Release là: đưa `dev` lên `main`, gắn tag, để workflow `Release` kiểm bản vừa deploy rồi tạo GitHub Release. Không có Action nào tự deploy.

## Một lần (người có quyền tài khoản)

Làm đúng thứ tự, vì bước sau cần địa chỉ của bước trước. `main` phải có `render.yaml` rồi.

1. **Vercel:** Import repo hai lần, lấy hai địa chỉ production.

   | Project | Root Directory | Biến môi trường (Production) |
   |---|---|---|
   | Web sinh viên | `ScholarGo-ui` | `BACKEND_URL` (điền sau bước 2), `VITE_API_BASE_URL=/api`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_GOOGLE_CLIENT_ID` |
   | Trang quản trị | `admin/fe` | `ADMIN_API_URL` (điền sau bước 2), `VITE_GOOGLE_CLIENT_ID` |

2. **Render:** New → Blueprint → chọn repo, Render đọc `render.yaml` và hỏi các biến `sync: false` (ý nghĩa ở `ScholarGo-api/.env.production.example`). `FRONTEND_URL` và `CORS_ORIGINS` là địa chỉ Vercel tương ứng, không có `/` cuối. Các khóa JWT và `JOB_TRIGGER_KEY` Render tự sinh.
3. **Quay lại Vercel:** điền `BACKEND_URL`, `ADMIN_API_URL` là hai địa chỉ `https://….onrender.com` (không kèm `/api`) rồi Redeploy.
4. **GitHub** → Settings → Secrets and variables → Actions: secret `JOB_TRIGGER_KEY` (chép từ Render → scholarsgo-api → Environment); variables `SMOKE_BACKEND_URL`, `SMOKE_FRONTEND_URL`. Các secret `PG_*` cho `ingest.yml` giữ như cũ.
5. **Google Cloud Console:** thêm hai địa chỉ Vercel vào Authorized JavaScript origins của OAuth Client.
6. Bật branch protection cho `dev`, `main` (check bắt buộc ở dưới). Nhóm cần chốt trước: bật rồi thì mọi thay đổi phải qua PR.

Gói Render free: server ngủ sau 15 phút vắng khách, lần mở đầu chờ khoảng một phút; cả tài khoản có 750 giờ chạy mỗi tháng cho hai service.

## Việc định kỳ (Supabase gọi)

Server Render ngủ thì lịch trong Node không chạy, nên production đặt `IN_APP_CRON=false` và database gọi thay (`pg_cron` + `pg_net`, migration `035_backendCron.sql`). Local không đặt biến này thì lịch trong server vẫn chạy; nếu local nối database production thì **phải** đặt `IN_APP_CRON=false`, không thì gửi mail thật.

| Giờ VN | Việc | Job trong Supabase |
|---|---|---|
| 7:50–7:59 mỗi ngày | Đánh thức server | `backend-wake` |
| 8:00 Chủ nhật | Báo học bổng mới, mời quay lại, gửi mail | `backend-sunday` |
| 8:00 các ngày khác | Mời quay lại, gửi mail | `backend-comeback` |
| 2:00 mỗi ngày | Kiểm tra nhắc hạn, mail hẹn 8:00 | `backend-deadline` |
| 3:10 mỗi ngày | Tắt học bổng quá hạn, dọn dữ liệu cũ, vô hiệu hóa (không xóa) tài khoản đăng ký bỏ dở | `backend-cleanup` |
| 4:00 mỗi ngày | Xóa nhật ký chạy lịch cũ hơn 30 ngày, làm ngay trong database (migration `037_cronLogCleanup.sql`) | `cron-log-cleanup` |
| Mỗi 5 phút | Gửi mail đến hạn, không có mail thì không gọi | `backend-mail` |
| Mỗi 2 giờ · Chủ nhật 2:00 | Kéo học bổng tăng dần · đầy đủ | GitHub `ingest.yml` |

Các việc 2:00, 3:10, 8:00 gọi lại mỗi 10 phút tới khi server trả 200 thì thôi (chậm nhất 6:50, 5:50, 10:50); gọi lại không gửi trùng mail. Lý do: đêm 25/12/2026 Render trả 502 suốt 2,5 phút mà không khởi động server.

**Bật một lần:** Supabase → Integrations → Vault, thêm hai khóa: `backend_url` (gốc URL backend, không có `/` cuối) và `job_trigger_key` (chép `JOB_TRIGGER_KEY` từ Render). Thêm khóa **trước** khi đưa code lên `main`: thiếu một trong hai thì không việc nào chạy, và lịch cũ ở `cron.yml` đã bỏ. Muốn tắt thì xóa một khóa.

**Kiểm:** `SELECT id, status_code, timed_out, error_msg, created FROM net._http_response ORDER BY id DESC LIMIT 20;` (giữ khoảng 6 giờ). Chạy tay một việc: GitHub → Actions → Cron → Run workflow.

Check bắt buộc (tên job trong `.github/workflows/ci.yml`): `Backend (lint + test)`, `Frontend (lint + test + build)`, `E2E (Playwright)`, `Integration (Supabase local)`, `Harness (hook test + quy ước)`, `AI (ruff + pytest, mock)`, `Chatbot (ruff + pytest, mock)`. Các job `AI` và `Chatbot` luôn báo kết quả (tự bỏ qua khi không đổi) nên đặt bắt buộc được.

## Mỗi lần release

1. Mở PR `dev` → `main`. Ghi trong mô tả: migration mới (số + thứ tự chạy), biến môi trường mới, việc phải làm tay sau deploy (xem `docs/pendingWork.md` mục 2).
2. CI xanh, có người duyệt → merge (merge commit, không squash, để `main` giữ lịch sử của `dev`).
3. **Migration trước, backend sau:** nếu có migration mà `AUTO_MIGRATE` chưa bật, chạy `npm run migrate -- --env=.env.production --allow-remote` trong `ScholarGo-api/` trước khi Render deploy xong.
4. Gắn tag trên `main` theo SemVer rồi push:

   ```bash
   git fetch upstream && git checkout main && git pull --ff-only upstream main
   git tag -a v1.4.0 -m "v1.4.0"
   git push upstream v1.4.0
   ```

   - tăng `MAJOR` khi đổi API phá vỡ (FE cũ không chạy với BE mới), `MINOR` khi thêm tính năng, `PATCH` khi chỉ sửa lỗi.
5. Workflow `Release` chạy: tag phải nằm trên `main` → chờ backend `/api/health` trả `db = ok` (tối đa 10 phút) → trang chủ Vercel trả `index.html` → `/api/health` qua proxy Vercel tới được backend → tạo GitHub Release với ghi chú tự sinh.
6. Smoke test đỏ: xem log job, sửa trên nhánh `fix/…` → PR vào `dev` → release bản `PATCH` mới. Cần quay lại ngay thì **Redeploy** bản trước trên Render (Rollback) / **Promote** deployment trước trên Vercel (không xóa tag đã gắn).

Chạy tay smoke test bất kỳ lúc nào: Actions → Release → Run workflow (không tạo Release).

## Artifact của CI

Mỗi lần CI chạy (PR vào `dev`/`main`, push vào `dev`/`main`) lưu các artifact sau, giữ **14 ngày**. `<hậuTố>` là `pr<số PR>` khi chạy cho PR, sha đầy đủ khi push.

| Tên | Nội dung | Job | Khi nào có |
|---|---|---|---|
| `frontend-dist-<hậuTố>` | `ScholarGo-ui/dist/` build với `VITE_API_BASE_URL=/api` | Frontend | Bước build xanh (thiếu file thì job đỏ) |
| `frontend-test-reports-<hậuTố>` | `frontend.xml` (JUnit của `npm test`) | Frontend | Bước test đã chạy, xanh hay đỏ |
| `backend-test-reports-<hậuTố>` | `backend-contract.xml`, `backend-ingestion.xml` | Backend | Bước `test:contract` đã chạy |
| `integration-test-reports-<hậuTố>` | `integration.xml` | Integration | Bước `test:integration` đã chạy |
| `e2e-playwright-report-<hậuTố>` | `ScholarGo-ui/playwright-report/` (HTML, ảnh chụp khi lỗi, trace khi chạy lại) | E2E | Bước Playwright đã chạy, xanh hay đỏ |
| `ai-test-reports-<hậuTố>` | `ai.xml` (JUnit của pytest) | AI | Chỉ khi job không tự bỏ qua (có đổi `ai/`, `contracts/`, `ci.yml`) |
| `chatbot-test-reports-<hậuTố>` | `chatbot.xml` | Chatbot | Chỉ khi có `chatbot/` và có đổi |

Tải về: tab **Actions** → chọn lần chạy → mục **Artifacts** cuối trang, hoặc

```bash
gh run list -b <nhánh> -L 5                       # lấy run-id
gh run download <run-id> -n frontend-dist-pr123   # một artifact
gh run download <run-id>                          # tất cả
```

Xem bản build: giải nén `frontend-dist-…` rồi `npx vite preview --outDir <thư mục>` trong `ScholarGo-ui/` (gọi `/api` nên cần backend chạy local hoặc chỉ xem giao diện). Xem báo cáo Playwright: `npx playwright show-report <thư mục>`.

**Repo public: ai có tài khoản GitHub cũng tải được artifact.** Chỉ đưa bản build và báo cáo test lên. Không đưa `.env*`, `chatbot/.data/`, dữ liệu thật, khóa, `node_modules`. Bản build chỉ được nhúng biến `VITE_*` công khai; thêm biến `VITE_*` mới thì không đặt khóa bí mật vào đó. Kiểm lần đầu (22/12/2026): `dist` không có `.env`, file ẩn, source map hay chuỗi dạng khóa (`sk-`, JWT `eyJ…`, `SERVICE_ROLE`, `gsk_`, `hf_`, `AKIA`, `ghp_`, private key).

## Giới hạn đã biết

- `/api/health` chưa trả phiên bản / commit, nên smoke test xác nhận "backend đang chạy và nối được DB", chưa xác nhận đúng bản của tag. Muốn chặt hơn: thêm `version` (từ biến `RENDER_GIT_COMMIT`) vào health rồi so với `GITHUB_SHA`.
- `chatbot/` chạy trên laptop nên không có CD; CI chỉ chạy test ở chế độ mock.
