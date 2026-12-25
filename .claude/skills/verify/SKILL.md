---
name: verify
description: Chạy cổng kiểm tra trước khi báo xong hoặc tạo PR ở ScholarsGo — lint, build, test theo phần đã đổi (backend/frontend), quét quy ước, đối chiếu checklist CLAUDE.md, rồi in báo cáo PASS/FAIL. Dùng sau khi hoàn thành một phần việc, trước commit/PR, hoặc khi người dùng gõ /verify.
---

# Verify — cổng kiểm tra ScholarsGo

Chuyển thể từ ECC `verification-loop`, rút gọn theo dự án (JS thuần, không typecheck). **Bằng chứng trước khẳng định:** chỉ ghi PASS khi đã chạy lệnh và thấy kết quả.

## 1. Xác định phạm vi

```bash
git status --short
git diff --name-only HEAD
```
Ghi lại: có đổi `ScholarGo-api/`? `ScholarGo-ui/`? migration? `.claude/hooks/`?

Thiếu `node_modules` ở phần nào cần chạy → `npm ci` trong thư mục đó trước.

## 2. Chạy theo phần đã đổi (chạy song song khi độc lập)

| Đổi ở | Lệnh (trong thư mục tương ứng) |
|---|---|
| `ScholarGo-api/src`, `ScholarGo-api/tests` | `npm run lint` · `npm run test:contract` |
| `ScholarGo-api/src/ingestion` | thêm `npm run test:ingestion` |
| `ScholarGo-ui/src`, `ScholarGo-ui/tests` | `npm run lint` · `npm run build` · `npm test` (test hàm thuần trong `tests/**/*.test.js`, hiểu `~/` nhờ `testRegister.js`) |
| `ScholarGo-ui/src/utils/demo`, chế độ pages | thêm `npm run build:pages` |
| `.claude/hooks` | `node --test .claude/hooks/tests/*.test.mjs` (ở gốc repo) |

Lỗi → sửa nguyên nhân rồi chạy lại. **Không** sửa cấu hình lint, không `--no-verify`, không xóa test để cho qua.

## 3. Quét quy ước toàn bộ file đã đổi

Cùng lệnh CI chạy (luật của hook Stop, chỉ báo vi phạm mới so với nhánh gốc). Remote của repo nhóm theo máy mình (`upstream` hoặc `origin`):
```bash
node .claude/hooks/ciConventions.mjs upstream/dev
```
Còn vi phạm → sửa, không bỏ qua.

## 4. Kiểm giao diện FE bằng Playwright (khi đổi `ScholarGo-ui/src`)

Bản demo dùng dữ liệu minh họa nên không cần backend:
```bash
cd ScholarGo-ui && npm run build:pages && npx vite preview --mode pages --port 4178 --strictPort   # chạy nền
```
Với Playwright MCP: `browser_navigate` tới `http://localhost:4178/SchoolarsGo/`, rồi với **mỗi** độ rộng 360 / 768 / 1024 / 1280 gọi `browser_resize` (cao 800) và một `browser_evaluate` duyệt các trang vừa đổi (đường dẫn lấy từ `ROUTES` trong `src/utils/routes.js`):
```js
async () => {
  const routes = ['/', '/saved']; // thay bằng các trang vừa đổi
  const bad = [];
  for (const route of routes) {
    history.pushState({}, '', '/SchoolarsGo' + route);
    dispatchEvent(new PopStateEvent('popstate'));
    await new Promise((r) => setTimeout(r, 1200));
    const root = document.documentElement;
    const overflow = root.scrollWidth - root.clientWidth;
    if (overflow > 0) bad.push({ route, overflow });
  }
  return { width: innerWidth, bad };
}
```
`bad` rỗng ở cả 4 độ rộng mới ghi ✅. Có trang tràn → tìm phần tử có `getBoundingClientRect().right > innerWidth`, sửa ở component gốc. Xong thì `browser_close` và dừng preview (theo id tác vụ nền).
Không dùng iframe để đo nhiều độ rộng một lần: CSP của trang chặn framing. Chưa bật Playwright MCP → ghi "chưa kiểm", không ghi PASS.

## 5. Checklist CLAUDE.md (tự trả lời, có dẫn chứng)

- [ ] Số dòng: file vừa sửa/tạo không vượt ngưỡng (controller 100 · service BE 200 · model 250 · component 200 · hook 150 · service FE 200)
- [ ] FE: đối chiếu checklist R1–R11 trong `docs/frontendRules/frontendRules.md`; lỗi vừa sửa đã ghi "Nhật ký quy tắc"; không còn `helper.js` / `constants.js` / `useXxx.js` lẻ ở gốc trang
- [ ] FE màn hình đủ 4 trạng thái: skeleton · rỗng · lỗi có "Thử lại" · có dữ liệu
- [ ] BE route mới có `auth` (route quản trị ở `admin/be`); dữ liệu người dùng lọc `user_id`
- [ ] BE query: không SELECT * · không N+1 · đọc song song `Promise.all` · service mới có test
- [ ] BE lỗi: `new AppError(nhom.MA)` từ `constants/errors.js`; `process.env` chỉ trong `configs/`
- [ ] FE không cuộn ngang ở 360 / 768 / 1024 / 1280px: lấy kết quả bước 4, không tự khai
- [ ] Không console.log, import thừa, code bị comment

## 6. Báo cáo

```
## Verify — PASS | FAIL
| Bước | Kết quả |
|---|---|
| BE lint | ✅ 0 lỗi / ❌ n lỗi / — không đổi |
| BE test:contract | ✅ 42/42 / ❌ … |
| FE lint | … |
| FE build | … |
| FE test helpers | … |
| Quy ước | ✅ / ❌ (liệt kê) |
| FE cuộn ngang 360–1280 | ✅ n trang × 4 độ rộng / ❌ trang + độ rộng / ⚠️ chưa kiểm |
| Checklist | ✅ / ⚠️ mục chưa kiểm được |
Việc còn lại: …
```
FAIL hoặc mục chưa kiểm phải nói thẳng, không làm tròn thành PASS.
