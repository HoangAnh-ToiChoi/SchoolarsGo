# ScholarsGo — Quy ước dự án

Nền tảng tìm học bổng cho sinh viên Việt Nam. File này cùng `ScholarGo-api/CLAUDE.md`, `ScholarGo-ui/CLAUDE.md` và `admin/CLAUDE.md` là **nguồn quy ước duy nhất** cho người và AI. File này giữ phần ai cũng cần (quy trình, checklist, quy ước chung, lệnh) và làm bản đồ; luật riêng từng phía ở file trong thư mục đó.

| | |
|---|---|
| **Frontend** | React 19 + Vite (admin/fe còn React 18), Tailwind 3, shadcn/ui, Redux Toolkit, TanStack Query |
| **Backend** | Node.js (ESM) + Express 5, Supabase PostgreSQL |
| **Thư mục** | API sinh viên ở `ScholarGo-api/` (trước là `backend/`), web sinh viên ở `ScholarGo-ui/` (trước là `frontend/`). Tên có gạch ngang là ngoại lệ của luật `camelCase` |
| **Admin** | `admin/be` (Express, cổng 3001) + `admin/fe` (React + Recharts, cổng 5174), chung database, đăng nhập riêng |
| **Demo** | GitHub Pages (chỉ FE) |
| **Tài liệu** | `docs/frontendRules/frontendRules.md` (quy tắc FE bắt buộc R1–R11; **sửa lỗi xong phải ghi thành quy tắc ở đó**) · `docs/roadmap.md` (việc từng vai trò) · `docs/api.md` · `docs/database.md` · `docs/scholarshipIngestion/` · `docs/harness.md` (hook, agent, lệnh `/verify` `/review-diff`… của Claude Code) · `docs/pendingWork.md` (việc đã xác định nhưng chưa làm) |

Tài liệu lệch code thì **code là đúng**.

**Mục lục:** [1. Quy trình](#1-quy-trình-làm-việc) · [2. Quy ước chung](#2-quy-ước-code-chung) · [3. Lệnh](#3-lệnh) · [4–5. Luật riêng BE / FE](#4-5-luật-riêng-backend--frontend)

---

## 1. Quy trình làm việc

### 1.1 Từ yêu cầu đến `dev`

1. **Làm rõ yêu cầu.** Mơ hồ → hỏi trước. Rõ → làm luôn.
2. **Tạo nhánh từ `dev`:** `feat/…`, `fix/…`, `refactor/…`, `docs/…`.
3. **Làm từng phần:** viết → tự review → checklist → test → commit `feat|fix|refactor|style|docs: mô tả ngắn`.
4. **Đưa vào `dev`:** commit trên nhánh → push nhánh → **từ nhánh đó** `git merge --no-ff <nhánh>` vào `dev` → push `dev`. Lint + build + test phải qua.

**Cấm:** commit / merge thẳng trên `dev` · force-push `dev` · commit thẳng `main` · commit `.env`, khóa API, dữ liệu cá nhân.

### 1.2 Làm đúng việc được giao (người và AI)

| Người dùng nói | Được làm | **Không** được làm |
|---|---|---|
| "review / đánh giá / kiểm tra / quét" | Đọc, chạy lệnh đọc (`grep`, lint, build), báo kết quả và đề xuất | **Sửa code.** Muốn sửa thì **hỏi trước** và chờ đồng ý |
| "tạo file / viết tài liệu .md" | Chỉ tạo / sửa đúng file tài liệu đó | Sửa code, tách file, đổi cấu trúc "tiện tay" |
| "sửa / làm / áp dụng" | Sửa đúng phạm vi được nêu | Mở rộng sang trang hoặc việc khác chưa được nhắc |

- **Lệnh trực tiếp của sếp (chủ dự án) cao hơn hook / quy ước tự động trong `.claude/hooks`.** Hook chặn đúng việc sếp vừa giao → sửa hook (và test của hook, `docs/harness.md`) cho khớp lệnh, ghi quy ước mới vào CLAUDE.md, không bỏ dở việc.
- Việc khó hoàn tác (hoàn tác code, xóa, push, merge) chỉ làm khi được yêu cầu rõ. Đổi nhiều file thì **cất bằng `git stash`** thay vì xóa.
- Trả lời **ngắn, đúng ngay lần đầu**: kết luận trước, ví dụ React hoặc bảng nhỏ; bản dài chỉ khi được yêu cầu.

### 1.3 Checklist trước khi báo xong

```
□ File vừa sửa/tạo vượt ngưỡng số dòng? → tách trước
□ FE: đối chiếu frontendRules (R1–R11), ghi lỗi vừa sửa vào "Nhật ký quy tắc"; không còn helper.js / constants.js / useXxx.js lẻ ở gốc trang
□ FE màn hình: đủ 4 trạng thái (skeleton, rỗng, lỗi có nút thử lại, có dữ liệu) · 360 / 768 / 1024 / 1280px không cuộn ngang
□ BE route mới: auth / requireRole? dữ liệu người dùng lọc theo user_id?
□ BE query: không SELECT * · không await trong vòng lặp (N+1) · đọc song song dùng Promise.all · service mới có test
□ Không còn console.log, import thừa, code bị comment
```

### 1.4 Giới hạn số dòng (vượt → tách)

| Loại | Tối đa | | Loại | Tối đa |
|---|---|---|---|---|
| FE component | 200 | | BE controller | 100 |
| FE hook | 150 | | BE service | 200 |
| FE service | 200 | | BE model | 250 |

---

## 2. Quy ước code chung

Áp dụng cho cả FE và BE.

- **Đơn giản trước.** Không thêm lớp trừu tượng, thư mục con, `index.js` re-export khi chưa có ≥ 3 chỗ dùng (ngoại lệ: `hooks/ helpers/ constants/` của trang FE). Tên file nói rõ việc nó làm.
- **Đặt tên:** tên do dự án đặt đều `camelCase` (thư mục, file, route `/forgotPassword`, endpoint, class CSS tự định nghĩa). Giữ tên do thư viện áp đặt (class Tailwind, gói npm, `README.md`…).

  | Loại | Kiểu |
  |---|---|
  | Component | `PascalCase` |
  | Hook | `useXxx` |
  | Hằng số | `UPPER_SNAKE` |
  | Biến môi trường FE | `VITE_UPPER_SNAKE` |

- **Comment tiếng Việt**, chỉ giải thích *vì sao* hoặc quy tắc nghiệp vụ. Không để code chết. Không bắt lỗi cho trường hợp không thể xảy ra.
- **Bất đồng bộ:** hàm dùng `async function`; method trong class dùng `async methodName(...) {}`. Không async arrow function, không gán function vào class field.
- **Import chia 2 nhóm, cách nhau 1 dòng trống:** thư viện ngoài (gói npm, `node:…`) ở trên; dòng trống; rồi file trong `src/` (`~/…`, cùng thư mục `./…`). Trong nhóm nội bộ FE giữ thứ tự ở `ScholarGo-ui/CLAUDE.md` mục 5.1.

  ```js
  import { Router } from 'express';
  import { z } from 'zod';

  import alertController from '~/controllers/alert.controller.js';
  import { auth } from '~/middlewares/auth.js';
  ```

- **Thân hàm chia cụm theo ý, giữa các cụm 1 dòng trống:** kiểm tra + ném lỗi / `return` sớm gom một cụm; đọc dữ liệu; xử lý; trả kết quả. Không cách dòng bên trong một cụm. Hàm ngắn (≤ 3 dòng) không cần chia. Mẫu: `alert.service.js` (`setEnabled`).

---

## 3. Lệnh

```bash
# ScholarGo-ui/
npm run dev | lint | test | build  # dev gọi API theo VITE_API_BASE_URL (.env.local) · lint 0 lỗi · test hàm thuần · build được
npm run build:pages             # bản demo GitHub Pages (dữ liệu minh họa)

# ScholarGo-api/
npm run dev | lint              # nodemon src/server.js · lint 0 lỗi
npm run test:contract           # test service với model giả, không cần DB
npm run test:ingestion          # test module kéo học bổng, không cần mạng / DB
npm run ingest:dry              # chạy thử kéo học bổng, không ghi DB
npm run migrate                 # áp migration chưa chạy (000 → mới nhất), ghi vào schema_migrations; DB thật thêm --env=.env.production --allow-remote
# env: ScholarGo-api/.env.local (local, npm run dev / start nạp qua dotenv_config_path) · ScholarGo-api/.env.production (script chạy lên production) · ScholarGo-ui/.env.local
npm run test:integration        # app thật qua HTTP trên Supabase local (docs/lab.md); thiếu env thì tự bỏ qua. Tự bật admin/be nên cần npm ci ở đó

# admin/be/ (env: admin/be/.env.local, khóa JWT khác backend)
npm run dev | lint | test:contract

# admin/fe/
npm run dev | lint | test | build
```

**Demo:** đẩy `ScholarGo-ui/dist/` (sau `build:pages`) lên nhánh `gh-pages` → https://hoanganh-toichoi.github.io/SchoolarsGo/

---

## 4–5. Luật riêng backend / frontend

Khối quản trị có luật riêng (nhật ký, phân quyền, code chép đôi) ở [`admin/CLAUDE.md`](admin/CLAUDE.md). Không nạp sẵn ở đây để giữ file này ngắn. **Đọc trước khi sửa phần tương ứng** (Claude Code tự nạp khi đọc / sửa file trong thư mục đó; người và công cụ khác mở tay):

| Sửa ở | Đọc | Có gì |
|---|---|---|
| `ScholarGo-api/` | [`ScholarGo-api/CLAUDE.md`](ScholarGo-api/CLAUDE.md) | 4.1 ba lớp · 4.2 thư mục · 4.3 bản dùng chung · 4.4 ESM/Express 5 · 4.5 viết hàm · 4.6 cấu hình · 4.7 phân quyền · 4.8 lỗi · 4.9 response · 4.10 query · 4.11 test |
| `ScholarGo-ui/` | [`ScholarGo-ui/CLAUDE.md`](ScholarGo-ui/CLAUDE.md) + `docs/frontendRules/frontendRules.md` | 5.1 cấu trúc · 5.2 file phụ của trang · 5.3 component · 5.4 dữ liệu · 5.5 hiệu năng/bảo mật/a11y · 5.6 thiết kế (5 màu, bố cục, cỡ) |

Luật máy dò được (SELECT *, `../`, async arrow, màu cứng, số dòng…) do hook kiểm ngay lúc sửa và CI kiểm lại: `docs/harness.md`.
