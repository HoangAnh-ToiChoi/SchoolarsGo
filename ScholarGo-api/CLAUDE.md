# ScholarsGo — Quy ước backend

Phần backend của quy ước dự án. Quy trình, checklist, quy ước chung và lệnh ở `CLAUDE.md` gốc repo; file này giữ nguyên số mục 4.x để các chú thích "CLAUDE.md 4.6"… trong code vẫn trỏ đúng. Claude Code tự nạp file này khi đọc / sửa file trong `ScholarGo-api/`.

## 4. Backend

### 4.1 Kiến trúc ba lớp

```
routes/          URL + middleware: auth, validate(schema)
  → controllers/ đọc req → gọi service → trả res. Không nghiệp vụ, không gọi DB
  → services/    nghiệp vụ (luật chuyển trạng thái đơn, mốc nhắc hạn…). Không gọi DB client trực tiếp
  → models/      chỉ truy vấn DB (Supabase client hoặc pg). Không nghiệp vụ
```

Vi phạm ranh giới → sửa trước khi merge.

### 4.2 Cấu trúc thư mục

```
ScholarGo-api/src/
  server.js app.js     mở cổng + bật cron · middleware chung (helmet, cors, cookie, rate limit) + gắn routes
  routes/ controllers/ services/ models/   thư mục con theo tính năng (routes/ để phẳng); routes/index.js tự nạp *.routes.js (saved.routes.js → /saved)
  middlewares/         auth (auth, optionalAuth), validate, upload, rateLimiter
  jobs/                tự nạp hàm start*: thông báo ở notificationJobs.js (nhắc hạn kiểm tra 2:00 và gửi mail 8:00 mỗi ngày, báo học bổng mới CN 8:00, mời quay lại 8:00 mỗi ngày, gửi hàng đợi mail mỗi phút), kéo học bổng CN 2:00, tắt học bổng quá hạn 3:00, xóa mail + thông báo cũ, vô hiệu hóa tài khoản không xác minh email 3:40 (dataCleanupJob.js, số ngày giữ ở constants/cleanup.js) (kéo tăng dần mỗi 2 giờ: .github/workflows/ingest.yml). Production đặt IN_APP_CRON=false: Supabase (migration 035_backendCron.sql) gọi cronTasks.js thay lịch trong server
  ingestion/           module kéo học bổng, tự chứa (đọc index.js trước)
  channels/            vé Realtime riêng tư, tự chứa (index.js · services/ models/ constants/ riêng); BE chính chỉ gọi qua index.js, khối này không gọi ngược service BE chính
  configs/ validations/ utils/   CORS, DB, JWT, mail, Supabase · schema zod theo nghiệp vụ · hash, hàm thuần dùng chung
ScholarGo-api/scripts/migrations/  000_baseline.sql + 00N_tenMigration.sql, đánh số tăng dần, chạy lại không lỗi; dựng DB = npm run migrate
ScholarGo-api/tests/       contracts/ (test service) · ingestion/ (test module kéo học bổng)
```

**File của một tính năng nằm trong thư mục con cùng tên** ở năm tầng `controllers/`, `services/`, `models/`, `validations/`, `utils/` (vd. `services/notification/mail.service.js`, `validations/saved/saved.validation.js`), kể cả khi mới có một file. File nhiều tính năng cùng dùng thì để ở gốc tầng (`utils/deadline.js`, `services/gemini.service.js`). `constants/` để phẳng, tên file mang tên tính năng (`notificationMail.js`). `routes/` và `jobs/` để phẳng vì được tự nạp theo tên file.

Có sẵn, gọi lại thay vì chép:

| Cần | Dùng |
|---|---|
| Chia lô khi ghi / hỏi DB, gọi AI, gửi mail | `utils/chunk.js` |
| Gộp lần gọi chồng nhau trong một tiến trình | `utils/singleFlight.js` |
| Múi giờ VN, số ms một ngày · đặt lịch cron giờ VN | `constants/time.js` · `utils/scheduleVn.js` |
| Học bổng còn mở, bộ lọc, thứ tự liên quan | `utils/scholarship/scholarshipFilter.js` (`onlyOpen`, `applyScholarshipFilters`, `orderByRelevance`) |
| Tham số, nạp env, rào `--allow-remote`, pool cho script chạy tay | `scripts/lib/cli.js`, `scripts/lib/db.js` |

### 4.3 Class: một bản dùng chung

**Mỗi file class xuất sẵn một bản dùng chung, không container, không `this` cho phụ thuộc.**

- Cuối file model / service / controller chỉ có `export default new SavedService();`.
- **Cấm:** `const x = new X(); export default x;` · `export { Class }` · constructor nhận phụ thuộc.
- Nơi dùng `import savedService from '~/services/saved/saved.service.js'` rồi gọi thẳng. Service gọi model đã import; model gọi `getSupabase()` trong từng hàm. Không tham chiếu lại bản dùng chung.
- Hàm phụ chỉ file đó dùng (dựng prompt, quy đổi, kiểm tra…) viết thành method private `#tên` trong chính class và gọi bằng `this.#tên()`; hàm dùng ≥ 2 file thì tách ra `utils/`. `this` chỉ cho trạng thái riêng (cache, parser) và hàm private.
- Bản dùng chung chạy lúc import nên `import 'dotenv/config'` là dòng đầu `app.js`, `server.js`.
- Không event bus: cần gì thì gọi thẳng trong service.
- **Thứ tự trong class:** method public ở trên, đọc từ trên xuống là hiểu luồng chính; method private `#tên` ở dưới, xếp theo thứ tự được gọi.
- **Service viết đơn giản, ít gián tiếp:** một luồng nghiệp vụ là một service đọc một mạch, không thêm lớp trung gian chỉ để chuyển tiếp. Người viết phải giải thích được từng dòng khi vấn đáp.

### 4.4 ESM + Express 5

- `"type": "module"`: `import` / `export` có đuôi `.js`, không `require`. Nhiều hàm xuất `export { a, b }`.
- **Import nội bộ dùng `~/` (= `ScholarGo-api/src/`), không `../`**; cùng thư mục thì `./`. `register.js` (một file: tự đăng ký làm hook) dạy Node hiểu `~/`, nên mọi lệnh chạy `src/` phải có `--import ./register.js` (script `dev`, `start`, `test:*`, `ingest`, `render.yaml` đã có).
- `__dirname` = `path.dirname(fileURLToPath(import.meta.url))`. Cần đặt biến môi trường trước khi nạp module → `await import()`.
- Express 5: `req.query` chỉ đọc (`validate` đã xử lý), `req.body` luôn là object.

### 4.5 Cách viết hàm

- **Mỗi dòng tối đa 3 thao tác, tốt nhất 1 đến 2.** Không lồng hàm hay phương thức. Chuỗi dài thì tách bằng biến trung gian có tên nói rõ ý nghĩa, rồi xử lý ở dòng kế.
- **Mỗi hàm một việc**, tên nói đúng việc (`detectKind`, `toGpa4`). Không viết hàm dài rồi chia đoạn bằng comment: tách thành hàm nhỏ. Hàm phụ là method private `#tên` trong class (xem 4.3); hàm dùng ≥ 2 file mới tách ra `utils/`.

```js
// Sai: 4 thao tác trên một dòng, khó đọc, khó gỡ lỗi
const draft = cvDraftSchema.parse(JSON.parse(raw.trim().replace(/```json|```/g, '')));

// Đúng: mỗi dòng một đến hai thao tác
const cleaned = raw.trim();
const parsed = JSON.parse(cleaned);
const draft = cvDraftSchema.parse(parsed);
```

### 4.6 Cấu hình và hằng số (không viết cứng)

| Loại giá trị | Đặt ở | Ví dụ |
|---|---|---|
| Số ma thuật (timeout, giới hạn kích thước / độ dài, ngưỡng), MIME, regex, danh sách giá trị hợp lệ, thông báo | `constants/<tínhNăng>.js` | `constants/cv.js` |
| Mã lỗi + thông báo | nhóm trong `constants/errors.js` | `new AppError(cv.SCANNED)` |
| Mọi thứ đọc từ biến môi trường (`process.env`), kể cả giá trị khác nhau theo môi trường (production / dev) | hàm trong `configs/<tênDịchVụ>.config.js` | `getGeminiModel()` |

- Service, middleware **không** đọc `process.env` trực tiếp.
- Không đặt cấu hình trong `utils/`, không tự gõ lại mã lỗi (vd. dùng `authorization.ACCESS_TOKEN_EXPIRED`).

### 4.7 Phân quyền và phiên đăng nhập

- **Đăng nhập:** `auth` (bắt buộc) hoặc `optionalAuth` → `req.user = { id, sid, role }`; token trong cookie httpOnly.
- **Admin:** không có route quản trị ở đây; API quản trị nằm ở `admin/be` (`admin/CLAUDE.md`).
- **Dữ liệu của người dùng** (đơn, đã lưu, thông báo, tài liệu): model **luôn lọc theo `user_id`** (`findByIdAndUser(id, userId)`). Không thấy → **404** (không 403, để không lộ bản ghi tồn tại).
- Access token 15 phút; refresh token 7 ngày, lưu hash trong `user_sessions`. LocalStorage FE chỉ giữ `{ full_name, avatar_url }`; quyền admin luôn lấy từ `/auth/me`.

### 4.8 Lỗi

- **Controller không `try/catch/next`**, handler chỉ `(req, res)`: Express 5 tự chuyển lỗi `async` sang `errorHandle.controller`.
- **Service, model cũng không `try/catch` chỉ để đổi lỗi:** để lỗi rơi xuống `errorHandle.controller`. Muốn đổi lỗi thư viện (PDF hỏng, Gemini, JSON hỏng…) thành mã chuẩn thì thêm mã vào `constants/errors.js` + một mapper ở `utils/resolveError.js`. Chỉ `try/catch` khi thật sự có cách xử lý tiếp (thử lại, giá trị dự phòng).
- **Lỗi nghiệp vụ:** class `AppError` nằm cùng các định nghĩa lỗi trong `constants/errors.js` (không còn `utils/AppError.js`), nhập bằng `import { AppError } from '~/constants/errors.js'`. Chỉ có một cách ném:

  ```js
  throw new AppError(saved.ALREADY_SAVED);              // định nghĩa { statusCode, code, message } dựng sẵn
  throw new AppError(profile.gpaOutOfRange(maxGpa));    // thông báo có phần thay đổi thì định nghĩa là hàm
  ```

  **Không** tự gõ chữ / mã / status ở nơi ném lỗi, không còn `AppError.badRequest | notFound…`. Nhóm đặt theo tính năng (`application`, `saved`, `profile`, `cv`…). Danh sách giá trị hợp lệ dùng trong thông báo lấy từ `constants/<tínhNăng>.js`, không gõ lại.
- **`errorHandle.controller.js`** gọi `resolveError()` (`utils/resolveError.js`) đổi mọi lỗi (zod, Postgres, JWT, multer, JSON hỏng / quá lớn, `AppError`, lỗi lạ) thành `{ statusCode, code, errorCode, message, details }`; lỗi lạ trả 500 chung chung. Kiểu lỗi mới = mã trong `constants/errors.js` + một mapper ở `utils/resolveError.js`.

### 4.9 Response và kiểm tra đầu vào

- **Response** (`response.controller.js` gắn `res.success/created/error`, mount đầu `app.js`):
  - Thành công: `{ success, data, message, meta }`.
  - Lỗi: `{ success: false, message, code, error, errors? }`. `code` và `errors` FE đang đọc, **không đổi tên / bỏ**; `error` là mã UPPER_SNAKE_CASE.
  - Mọi response lỗi (kể cả 404, rate limit, upload) qua `res.error(…)`.
- **Đầu vào** kiểm tra bằng zod ở `validations/<nghiệpVụ>.validation.js`, gắn route qua `validate(schema, 'query' | 'body' | 'params')`. Sai → 400 `VALIDATION_ERROR` kèm `errors` từng trường.

### 4.10 Query

- Chọn cột cụ thể, không `SELECT *` / `select('*')`.
- Không N+1: JOIN / select lồng (`scholarships(id, title)`) hoặc `Promise.all`.
- Lọc theo cột mới → kiểm tra index, thiếu thì thêm trong migration.
- **Bảng mới:** `ENABLE ROW LEVEL SECURITY` và **không tạo policy**. App không dùng Supabase Auth (`auth.uid()` luôn NULL); backend dùng service role nên không bị chặn, còn khóa anon (công khai) không đọc ghi được gì. Test: `npm run test:integration` trên Supabase local.
- **Lọc không viết gọn được bằng SQL** (tính điểm, so khớp hồ sơ, xếp hạng):
  1. Model lấy nhẹ `id` + cột điều kiện.
  2. Service lọc / chấm điểm / sắp xếp, phân trang trên danh sách `id`.
  3. Model lấy bản ghi đầy đủ một lần theo `id` (`.in('id', ids)` / `WHERE id = ANY($1)`), service ghép đúng thứ tự.

  Điều kiện gọn (bằng, khoảng, `ILIKE`, `user_id`) thì để SQL lọc luôn.
- "Hôm nay", "còn N ngày" tính theo giờ `Asia/Ho_Chi_Minh`.

### 4.11 Test

- Mỗi hàm service mới có test: đúng, đầu vào sai, không tìm thấy.
- Giả lập model bằng `tests/contracts/helpers/mockService.js` (`mockService`, `mockSupabase`) **trước** khi `await import()` service; mỗi test gán `ref.current` = model giả, không gọi DB thật.
- `tests/setupEnv.js` đặt biến môi trường giả. Test lỗi / response: `tests/contracts/errorResponse.contract.test.js`.
