# Quy trình release `dev` → `main`

Vercel (FE) và Railway (BE) **tự deploy từ `main`**. Release là: đưa `dev` lên `main`, gắn tag, để workflow `Release` kiểm bản vừa deploy rồi tạo GitHub Release. Không có Action nào tự deploy.

## Một lần (người có quyền admin repo)

| Việc | Ở đâu |
|---|---|
| Repo variable `SMOKE_FRONTEND_URL` (URL Vercel production, không có `/` cuối) và `SMOKE_BACKEND_URL` (URL Railway) | GitHub → Settings → Secrets and variables → Actions → Variables |
| Railway: bật **Wait for CI** để chỉ deploy khi CI trên `main` xanh | Railway → service backend → Settings → Source |
| Branch protection / ruleset cho `dev`, `main` (check bắt buộc ở bảng dưới) | GitHub → Settings → Rules. **Nhóm cần chốt trước**: bắt buộc check thì không merge thẳng `--no-ff` rồi push `dev` được nữa, mọi thay đổi phải qua PR |

Check bắt buộc (tên job trong `.github/workflows/ci.yml`): `Backend (lint + test)`, `Frontend (lint + test + build)`, `E2E (Playwright)`, `Integration (Supabase local)`, `Harness (hook test + quy ước)`, `AI (ruff + pytest, mock)`, `Chatbot (ruff + pytest, mock)`. Các job `AI` và `Chatbot` luôn báo kết quả (tự bỏ qua khi không đổi) nên đặt bắt buộc được.

## Mỗi lần release

1. Mở PR `dev` → `main`. Ghi trong mô tả: migration mới (số + thứ tự chạy), biến môi trường mới, việc phải làm tay sau deploy (xem `docs/pendingWork.md` mục 2).
2. CI xanh, có người duyệt → merge (merge commit, không squash, để `main` giữ lịch sử của `dev`).
3. **Migration trước, backend sau:** nếu có migration mà `AUTO_MIGRATE` chưa bật, chạy `npm run migrate -- --env=.env.cloud --allow-remote` trong `ScholarGo-api/` trước khi Railway deploy xong.
4. Gắn tag trên `main` theo SemVer rồi push:

   ```bash
   git fetch upstream && git checkout main && git pull --ff-only upstream main
   git tag -a v1.4.0 -m "v1.4.0"
   git push upstream v1.4.0
   ```

   - tăng `MAJOR` khi đổi API phá vỡ (FE cũ không chạy với BE mới), `MINOR` khi thêm tính năng, `PATCH` khi chỉ sửa lỗi.
5. Workflow `Release` chạy: tag phải nằm trên `main` → chờ backend `/api/health` trả `db = ok` (tối đa 10 phút) → trang chủ Vercel trả `index.html` → `/api/health` qua proxy Vercel tới được backend → tạo GitHub Release với ghi chú tự sinh.
6. Smoke test đỏ: xem log job, sửa trên nhánh `fix/…` → PR vào `dev` → release bản `PATCH` mới. Cần quay lại ngay thì **Redeploy** bản trước trên Railway / **Promote** deployment trước trên Vercel (không xóa tag đã gắn).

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

- `/api/health` chưa trả phiên bản / commit, nên smoke test xác nhận "backend đang chạy và nối được DB", chưa xác nhận đúng bản của tag. Muốn chặt hơn: thêm `version` (từ biến `RAILWAY_GIT_COMMIT_SHA`) vào health rồi so với `GITHUB_SHA`.
- Railway ngừng đọc `railway.json` từ 01/01/2027: trước đó chuyển healthcheck, start command, pre-deploy sang Dashboard hoặc `.railway/railway.ts` (`docs/pendingWork.md` mục 6).
- `chatbot/` chạy trên laptop nên không có CD; CI chỉ chạy test ở chế độ mock.
