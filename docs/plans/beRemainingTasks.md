# Spec các task BE còn lại (B9, B13, B15, B10, B11, B12, B14, B16)

Ngày viết: 2026-12-04, nhánh `feat/beRemainingTasks` tách từ `dev` (sau PR #81). Hợp đồng AI: `docs/rankContract.md` + `contracts/rank/`.

Thứ tự làm: B9 (rankClient) → B13 → B15 → B10 → B11 → B12 → B14. B10 cần B9; B11 cần B10 (nhóm "hợp hồ sơ"). B16 chỉ làm sau e2e (F13).

---

## B9 · API gợi ý gọi `/rank`, AI lỗi thì dùng cách chấm cũ

**Người dùng thấy:** trang "Gợi ý cho bạn" vẫn như cũ. Khi dịch vụ AI chạy, thứ tự và lý do gợi ý do AI chấm ("Hướng data science của bạn gần với nội dung học bổng"). AI tắt / chậm / lỗi: danh sách vẫn hiện, chấm theo luật như trước. Học bổng chắc chắn không đủ điều kiện (quốc tịch sai, quá tuổi…) không còn xuất hiện.

**Việc nhỏ và kết quả**

| # | Việc | Kết quả |
|---|---|---|
| 9.1 | `configs/rank.config.js`: `RANK_URL`, `RANK_KEY`, `RANK_TIMEOUT_MS` (8000), `RANK_ENABLED` | Service không đọc `process.env` |
| 9.2 | `validations/rank.validation.js`: zod cho response `/v1/rank`, `/v1/similar` | Parse được `contracts/rank/*Response.json` |
| 9.3 | `utils/rankPayload.js`: hồ sơ → `profile`, học bổng → `item` (text, sha256, requirements) | Dùng chung B9, B13, B10 |
| 9.4 | `services/rankClient.js`: chia lô ≤ 200, timeout, header `x-internal-key`, trả `null` khi tắt / lỗi / sai zod, gọi `/health` không chờ để đánh thức | Một chỗ duy nhất BE biết AI |
| 9.5 | `recommend.service`: bỏ học bổng `ineligible` (eligibility.service), lấy 200 ứng viên đầu theo luật gửi `/rank`, ghép kết quả | `meta.source` = `ai` hoặc `rules` |

**Nên:** giữ nguyên hình dạng từng phần tử FE đang đọc (`scholarship`, `match_score`, `reasons` là mảng chữ). Chỉ gửi trường hợp đồng cho phép; `experience`, `bio` qua `removeContactInfo` rồi cắt 1.000 ký tự.
**Không nên:** gửi tên, email, `user_id` sang AI. Để lỗi AI thành lỗi 500 cho người dùng. Gọi AI cho từng học bổng một.

---

## B13 · Học bổng tương tự bằng vector

**Người dùng thấy:** cuối trang chi tiết có tối đa 6 học bổng gần nội dung nhất (không gồm chính nó). FE đổi sang API này ở task F15.

**Việc nhỏ:** `GET /scholarships/:id/similar` (công khai, `id` UUID) → `similar.service` lấy 200 học bổng đang mở làm ứng viên → `rankClient.similar` → bản ghi thẻ theo đúng thứ tự. AI lỗi: dự phòng cùng nước + bậc học. Kết quả giữ trong bộ nhớ 1 giờ theo `id`.

**Nên:** cache + giới hạn lượt gọi vì route công khai mà mỗi lần gọi tốn một request AI.
**Không nên:** nhận slug ở route này (trang chi tiết đã có `id`); trả học bổng đã tắt / hết hạn.

---

## B15 · Kéo học bổng điền ngành, quốc tịch, tuổi tối đa

**Người dùng thấy:** học bổng kéo về sau lượt chạy mới có thêm ngành, quốc tịch được nhận, tuổi tối đa, nên khối "Bạn có đủ điều kiện?" bớt "Chưa rõ".

**Việc nhỏ:** `extract.js` thêm 3 luật chữ:
- Ngành: nhãn "Field(s) of study / Subject(s) / Eligible fields: …" (≤ 255 ký tự).
- Quốc tịch: chỉ đọc khi có nhãn rõ ("Eligible countries / nationalities", "open to citizens / nationals of …"), đổi tên nước tiếng Anh sang mã ISO bằng `Intl.DisplayNames`. "All nationalities / international students" để `null` (không ghi giới hạn).
- Tuổi tối đa: "under the age of 35", "35 years or younger", "maximum age 35", "not older than 35"; chỉ nhận 10–100 (khớp CHECK của 008).

`toRow.js` + `store.js` ghi thêm 3 cột khi thêm mới.

**Nên:** đoán không chắc thì để `null` (null = "Chưa rõ", không loại học bổng).
**Không nên:** sửa đè dòng admin đã khóa; đổi prompt Gemini (task A4 của AI).

---

## B10 · Thông báo mức 2: học bổng mới hợp hồ sơ

**Người dùng thấy:** ai bật "Gợi ý học bổng mới theo hồ sơ" (mặc định tắt, F10 làm công tắc) sẽ nhận chuông "học bổng mới" kèm lý do khi có học bổng mới đủ điều kiện và AI chấm đạt ngưỡng. Tối đa 5 thông báo mức 2 mỗi tuần. Học bổng đã báo ở mức 1 thì không báo lại ở mức 2.

**Việc nhỏ**

| # | Việc | Kết quả |
|---|---|---|
| 10.1 | Migration `023_profileMatchAlerts.sql`: `profiles.match_alerts` (mặc định false), `profiles.email_digest` (mặc định true), `notifications.match_level` (1/2), `match_reasons`, `match_score`, `digest_sent_at` | Chạy lại không lỗi |
| 10.2 | `PUT /profile` nhận `match_alerts`, `email_digest` (boolean) | F10 bật tắt được |
| 10.3 | `profileMatch.service`: hồ sơ đã bật → lọc điều kiện → `rankClient.rank` từng người → điểm ≥ ngưỡng → dòng `new_match` mức 2 | Ghi sau mức 1 trong cùng lượt, UNIQUE chặn trùng |
| 10.4 | Chuông trả thêm `match_level`, `match_reasons` | F10 hiện lý do |

**Nên:** AI lỗi thì bỏ qua mức 2, mức 1 và việc đánh dấu đã xét vẫn chạy. Ngưỡng `0.35` để tạm trong `constants/profileMatch.js` tới khi A6 có số liệu.
**Không nên:** gọi AI cho người chưa bật; đếm lượt mức 2 vào lượt của theo dõi mức 1 (sửa `findUsedQuotaSince` chỉ đếm mức 1).

---

## B11 · Email tóm tắt hằng tuần (nodemailer)

**Người dùng thấy:** sáng thứ Hai 8:00 (giờ VN) nhận một email "Học bổng mới tuần này" gồm 2 nhóm: **Khớp theo dõi** (mức 1) và **Hợp hồ sơ** (mức 2). Tuần không có gì thì không nhận. Tắt được bằng `email_digest`.

**Việc nhỏ:** `configs/nodemailer.js` nhận 2 kiểu cấu hình: `SMTP_*` (đang có) hoặc kiểu Day69 `MAIL_AUTH_USER` + `GOOGLE_API_PASSWORD` (service gmail). `weeklyDigest.service` gom `new_match` 7 ngày chưa gửi theo người, bỏ trùng, bỏ học bổng đã đóng → gửi → đánh dấu `digest_sent_at`. `jobs/weeklyDigestJob.js` cron `0 8 * * 1`.

**Nên:** escape mọi chữ lấy từ dữ liệu kéo về trước khi chèn vào HTML; link qua `encodeURIComponent(slug)`; gửi lỗi một người thì bỏ qua người đó, không đánh dấu, lượt sau gửi lại.
**Không nên:** in nội dung email / địa chỉ người nhận ra log production; commit App Password; gửi cho người đã tắt.

---

## B12 · Giới hạn gọi API, miền giá trị, file độc

Đa phần đã có. Việc còn lại là kiểm bằng lệnh: GPA 5 thang 4 bị từ chối, `/profile/cv` quá lượt trả 429, file đổi đuôi bị chặn (đọc magic bytes), file scan báo `SCANNED`. Thêm giới hạn cho route mới `/scholarships/:id/similar`.

## B14 · Cloudflare Tunnel

Không làm được từ máy này (cần tài khoản Cloudflare + domain). Làm phần chuẩn bị: `docs/deploy/cloudflareTunnel.md` (lệnh, cấu hình mẫu 3 host `app.` `api.` `ai.`, CORS, cookie) và `.gitignore` chặn file credentials.

## B16 · Sửa lỗi từ e2e

Chờ F13 (Playwright). Không làm trong đợt này.

---

## Kiểm tra cho cả đợt

- `npm run lint` 0 lỗi, `test:contract`, `test:ingestion` qua; hành vi mới thử bằng lệnh `node` một lần (không thêm file test, theo yêu cầu của sếp).
- Thử `rankClient` với dịch vụ `ai/` chạy mock local và khi tắt.
- Threat model + quét: `security-reviewer`, `npm audit`, dò khóa trong diff.

---

## Kết quả (2026-12-04, chưa commit)

| Task | Trạng thái | Đã kiểm bằng |
|---|---|---|
| B9 | Xong | request dựng ra khớp từng byte `contracts/rank/rankRequest.json`; gọi `ai/` (mock) thật khớp response mẫu; 450 học bổng chia 3 lô; 5 kiểu lỗi (sai khóa, tắt, quá giờ, AI chết, thiếu URL) đều về luật |
| B13 | Xong (BE) | AI bật / tắt, cache, 404 học bổng đã tắt, 31 lần / phút → 429. FE đổi ở F15 |
| B15 | Xong, **chờ xác nhận với AI** (họ có thể đang làm lại phần kéo) | 85/85 test ingestion; chuỗi độc 5.000 ký tự chạy ≤ 20ms |
| B10 | Xong (BE) | AI tắt không ghi; không báo lại cặp đã báo mức 1; hết lượt tuần; học bổng không đủ điều kiện bị bỏ. Cần chạy migration 023 |
| B11 | Xong | escape HTML, bỏ trùng giữa 2 nhóm, bỏ học bổng quá hạn, người tắt email, SMTP lỗi không đánh dấu |
| B12 | Đã có sẵn, đã kiểm | GPA 5 / thang 4 bị từ chối, file đổi đuôi / exe bị chặn, CV 5 lần / ngày |
| B14 | Tài liệu + cấu hình mẫu | chưa chạy (cần tài khoản Cloudflare) |
| B16 | Chưa làm | chờ F13 |

Rà bảo mật (`security-reviewer`): đã sửa ReDoS ở `ingestion/requirements.js`, id lạ / lý do quá dài từ AI, redirect mang khóa, `/recommend` thiếu giới hạn lượt, cache `/similar` (hoa / thường, học bổng vừa tắt). Phần còn mở ghi ở `docs/pendingWork.md`.
