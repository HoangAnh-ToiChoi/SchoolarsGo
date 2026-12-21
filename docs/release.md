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
3. **Migration trước, backend sau:** nếu có migration mà `AUTO_MIGRATE` chưa bật, chạy `npm run migrate -- --env=.env.cloud --allow-remote` trong `backend/` trước khi Railway deploy xong.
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

## Giới hạn đã biết

- `/api/health` chưa trả phiên bản / commit, nên smoke test xác nhận "backend đang chạy và nối được DB", chưa xác nhận đúng bản của tag. Muốn chặt hơn: thêm `version` (từ biến `RAILWAY_GIT_COMMIT_SHA`) vào health rồi so với `GITHUB_SHA`.
- Railway ngừng đọc `railway.json` từ 01/01/2027: trước đó chuyển healthcheck, start command, pre-deploy sang Dashboard hoặc `.railway/railway.ts` (`docs/pendingWork.md` mục 6).
- `chatbot/` chạy trên laptop nên không có CD; CI chỉ chạy test ở chế độ mock.
