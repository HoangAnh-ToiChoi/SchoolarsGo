# Hợp đồng API `/rank` (BE ↔ AI), v1

Trạng thái: **đã chốt 2026-11-29** (thiết kế: `docs/plans/aiRecommend.md`). Nguồn sự thật là các file mẫu ở `contracts/rank/`; file này giải thích quy ước. Hai nơi lệch nhau thì file mẫu đúng.

## Đổi hợp đồng

1. Sửa file mẫu trong `contracts/rank/` và file này trong cùng một PR, rồi mới sửa code.
2. PR cần **đủ 3 approve: FE, BE, AI**. CODEOWNERS tự mời cả 3 nhưng GitHub chỉ chặn tới khi có 1 người duyệt, nên người merge phải tự kiểm đủ 3.
3. Thêm trường mới thì luôn để tùy chọn. Đổi kiểu, xóa trường, hay đổi nghĩa là thay đổi phá vỡ: ra `/v2`, chạy song song với `/v1`.

## Nguyên tắc

- **AI là hàm thuần:** BE gửi đủ dữ liệu, AI không đọc DB, không biết `user_id`.
- **Riêng tư:** không gửi tên, email, SĐT. `experience` / `bio` đi qua `removeContactInfo` rồi cắt còn 1.000 ký tự.
- **BE chỉ có một chỗ biết AI:** `ScholarGo-api/src/services/recommend/rankClient.js` (dựng request, timeout, kiểm response bằng zod, dự phòng phương án 0).
- **Bên nhận bỏ qua trường lạ** (Pydantic `extra="ignore"`, zod `strip`).

## Route

| Route | Khóa | Request mẫu | Response mẫu |
|---|---|---|---|
| `POST /v1/rank` | có | `rankRequest.json` | `rankResponse.json` |
| `POST /v1/similar` | có | `similarRequest.json` | `similarResponse.json` |
| `GET /health` | không | — | `health.json` |

`/v1/similar` không có `skipped`: ứng viên có `text` rỗng hoặc quá 2.000 ký tự bị bỏ khỏi `results`, và nếu `item` gốc bị bỏ vì lý do đó thì `results` rỗng. `id` và `contentHash` dài 1–64 ký tự, sai thì 400 `INVALID_REQUEST`.

Header: `x-internal-key` (sai hoặc thiếu thì 401), `x-request-id` (BE lấy theo request đang xử lý, AI ghi vào log).

## Quy ước trường

| Trường | Quy ước |
|---|---|
| `profile.current` / `profile.target` | `{ degree, field }` / `{ degree, field, country, intake }`. Mục tiêu nặng hơn hiện tại khi chấm |
| `profile.gpa4`, `certificates` | BE đã quy đổi: GPA thang 4 (0–4), chứng chỉ `{ type, score }` với `type` chữ thường (`ielts`, `toefl`, `toeic`…) |
| `items[].text` | BE ghép `title + summary + field_of_study`, tối đa 2.000 ký tự. Không gửi `description` |
| `items[].contentHash` | sha256 (hex) của đúng `text`. AI chỉ tính lại vector khi hash đổi |
| `items[].requirements` | `{ minGpa4, minIelts, degrees }`, thiếu thì bỏ trường |
| Kích thước | tối đa 200 `items` / `candidates` mỗi lần (vượt thì 413); BE chia lô và gộp theo `score`. Body tối đa 1 MB |
| `options` | `/rank`: `{ limit: 1–200 (20), explain: true }`; `/similar`: `{ limit: 1–200 (6) }` |
| `results[].score` | thang 0–1, sắp giảm dần, bằng điểm thì xếp theo `id`. Mỗi model có ánh xạ cố định về 0–1 nên ngưỡng không đổi theo lô |
| `results[].reasons` | câu tiếng Việt theo mẫu, tối đa 3, `kind` ∈ `field`, `experience`, `requirement` (thứ tự ưu tiên này). `explain=false` thì không có trường này |
| `skipped[].code` | `NO_TEXT` (text rỗng), `TOO_LONG` (quá 2.000 ký tự). BE xếp các mục này xuống cuối |
| `model` | tên model đã chấm (`mock-1`, sau này `tfidf-…`, `embed-…`), để tra khi điểm đổi bất thường |
| `/health.ready` | `false` khi model đang nạp; BE dùng dự phòng |

## Lỗi

Thân lỗi luôn là `{ "error": { "code", "message" } }` (mẫu: `error*.json`).

| HTTP | `code` |
|---|---|
| 400 | `INVALID_REQUEST` |
| 401 | `UNAUTHORIZED` |
| 413 | `TOO_MANY_ITEMS`, `PAYLOAD_TOO_LARGE` |
| 404 / 405 | `HTTP_404`, `HTTP_405` |
| 500 | `INTERNAL_ERROR` |

## Phía BE (Phần 3)

| Biến môi trường | Ý nghĩa |
|---|---|
| `RANK_URL` | gốc dịch vụ AI, ví dụ `https://<space>.hf.space` |
| `RANK_KEY` | khóa nội bộ, giống `RANK_KEY` đặt trong Space |
| `RANK_TIMEOUT_MS` | mặc định 8000 |
| `RANK_ENABLED` | `false` thì không gọi AI, dùng phương án 0 (tắt khẩn cấp) |

`rankClient` trả `null` khi tắt, quá giờ, HTTP lỗi hoặc response sai zod; khi đó BE chấm theo luật, đặt `meta.source = "rules"` và gọi `/health` không chờ để đánh thức Space.

## Kiểm tra hợp đồng

- **AI** (`ai/tests`): Pydantic đọc được mọi request mẫu; ranker `mock` sinh ra **đúng từng byte** các response mẫu; lỗi trả đúng `error*.json`.
- **BE** (Phần 3): zod của `rankClient` parse được các response mẫu; từ một hồ sơ cố định, BE dựng ra đúng `rankRequest.json`.

## Chỗ nối về sau (chưa làm)

- Thông báo mức 2 (một học bổng × nhiều hồ sơ): `/v1/match` hoặc chấm theo lô; `explain=false` đã có sẵn.
- Lý do do LLM viết: thêm trường tùy chọn, không đổi `reasons`.
