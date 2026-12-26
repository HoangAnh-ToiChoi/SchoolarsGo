# chatbot/: chatbot RAG tư vấn học bổng

FastAPI + LangGraph, Python 3.11, quản lý bằng uv (cùng cách với `ai/`). Thiết kế: `docs/plans/ragChatbot.md`, kế hoạch: `docs/plans/ragChatbotPart1Plan.md`, minh chứng số liệu: `docs/evidence/`.

## Chạy

```bash
cd chatbot
uv sync
cp .env.example .env   # điền CHATBOT_KEY, PG_PASSWORD
uv run --env-file .env python -m chatbot.cli serve   # http://127.0.0.1:8002
```

## Qdrant + Postgres (Docker)

```bash
docker compose up -d                                   # Qdrant 768m, Postgres 384m, chỉ nghe 127.0.0.1
uv run --env-file .env python -m chatbot.cli migrate   # chạy lại nhiều lần không lỗi
docker compose down                                    # tắt khi không làm (dữ liệu giữ trong volume)
```

Migration ở `chatbot/migrations/00N_ten.sql`: chỉ `CREATE ... IF NOT EXISTS`, không `DROP`; lệnh `migrate` chạy lại mọi file trong một giao dịch.

## Grafana (dashboard số đo chat)

Đọc hai nguồn trong Postgres local bằng role chỉ đọc `grafana_reader`: bảng `turn_metrics` (lượt chat thật: độ trễ từng node, chữ đầu, token, số lần gọi tool, intent, lỗi, 429, A/B theo `variant`) và bốn bảng `eval_*` (kết quả các lượt đo trong `eval/results`, nạp bằng `eval/loadResults.py`). **Chỉ bật khi máy rảnh (8 GB)**: Grafana giới hạn 320 MB và chỉ nạp datasource Postgres (đo trên cloud linux/amd64: 130 MiB lúc mới bật, 160 đến 226 MiB khi mở lần lượt cả năm dashboard bốn vòng, đỉnh 231 MiB; mở nhiều dashboard cùng lúc thì đỉnh 264 MiB; chưa đo trên Mac, nên khi chụp ảnh mở từng dashboard một), nằm ở file riêng `docker-compose.grafana.yml` + profile `grafana` nên `docker compose up -d` thường không bật nó.

```bash
# 1. .env: điền GRAFANA_ADMIN_PASSWORD, GRAFANA_DB_PASSWORD (openssl rand -hex 24, tránh ký tự $)
# 2. tạo role grafana_reader, cột error_code, rate_limited, bốn bảng eval_* (migration 003, 004, 011); Postgres đang chạy
uv run --env-file .env python -m chatbot.cli migrate
#    nạp kết quả các lượt đo vào eval_* (chạy lại được; không gọi LLM, chỉ có mã câu và con số, không có chữ câu hỏi)
uv run --env-file .env python eval/loadResults.py
# 3. đặt mật khẩu cho role (migration không nhận biến môi trường); chạy lại khi đổi mật khẩu
set -a; . ./.env; set +a
echo "ALTER ROLE grafana_reader PASSWORD :'pw';" | docker compose exec -T postgres psql -U chatbot -d chatbot -v pw="$GRAFANA_DB_PASSWORD"
# 4. bật Grafana rồi mở http://127.0.0.1:3030 (admin / GRAFANA_ADMIN_PASSWORD), thư mục Chatbot
docker compose -f docker-compose.yml -f docker-compose.grafana.yml --profile grafana up -d grafana
# tắt (giữ volume grafanaData; Qdrant, Postgres không bị đụng)
docker compose -f docker-compose.yml -f docker-compose.grafana.yml --profile grafana rm -sf grafana
```

Datasource và dashboard được provision từ `grafana/provisioning/` và `grafana/dashboards/` (sửa trên giao diện không lưu được). Thư mục Chatbot có năm dashboard:

| Dashboard | File dựng | Nội dung |
|---|---|---|
| Chatbot: số đo mỗi lượt | `dashboards/chatbot.json` (viết tay) | Tổng quan vận hành trên `turn_metrics` |
| 1. Độ trễ theo từng khâu | `grafana/dashLatency.py` | p50, p95 từng khâu (hiểu câu hỏi, tra bảng, tìm tài liệu, xếp hạng lại, viết), theo nhánh trả lời, câu chậm nhất; độ trễ cả lượt của lượt đo là số ghép từ các bước đo riêng |
| 2. Token và chi phí | `grafana/dashTokenCost.py` | Token vào / ra và chi phí theo bước (hiểu, viết, chấm) và theo loại câu, câu tốn nhất, số câu trả lời do code dựng (không gọi model viết), chi phí của mọi lượt đo đã nạp |
| 3. Số lần gọi tool và kết quả lượt | `grafana/dashToolCalls.py` | Câu gọi tra bảng / tìm tài liệu, ý định, câu không có đáp án và từ chối nhầm, lượt không hoàn tất; ghi rõ vì sao chưa có tỷ lệ rơi về chế độ cơ bản |
| 4. So A/B hai phiên bản | `grafana/dashAb.py` | Chatbot RAG (A) so với chat theo luật (B) trên cùng bộ câu: điểm chủ dự án chấm mù, ngưỡng nghiệm thu, giám khảo AI, tìm đúng tài liệu; phần lượt chat thật so theo `variant` |

Bốn dashboard đánh số dựng bằng code: sửa `grafana/dash*.py` (khung panel dùng chung ở `grafana/dashKit.py`) rồi chạy `uv run python grafana/buildDashboards.py`; không sửa tay file JSON, test `tests/test_dashboards.py` so JSON với code và chạy thử từng câu SQL trên Postgres. Mỗi dashboard có hai phần: **lượt đo** (ô chọn Lượt đo, mặc định `testV2Final`; số của đúng commit và bản dữ liệu ghi ở bảng "Lượt đo đang xem") và **lượt chat thật** (theo khoảng thời gian, mặc định 30 ngày gần nhất, và `variant`; bảng trộn nhiều bản code nên không phải số của riêng bản đang demo). Ô nào lượt đang chọn không có nguồn (chat theo luật không gọi model, lượt chưa chạy bước viết, lượt thiếu `retrieve.jsonl`) thì để trống, không ghi 0. Phân vị dùng `percentile_disc` (hạng gần nhất) để khớp `eval/report`. Độ trễ tra bảng / tìm tài liệu của lượt đo nằm ở `retrieve.jsonl` (không lên GitHub): trên máy đã chạy lượt đo thì trỏ `eval/loadResults.py --results` vào thư mục kết quả ở đó. Chụp ảnh minh chứng: mở `http://127.0.0.1:3030/d/<uid>?kiosk&theme=light&from=<ms>&to=<ms>` để cố định khoảng thời gian.

Panel A/B của bản tổng quan chỉ hiện khi khoảng thời gian có từ 2 giá trị `CHAT_VARIANT` trở lên. Sau khi kéo code có migration mới phải chạy `migrate` trước khi khởi động lại `serve`: thiếu cột trong `turn_metrics` thì `/health` báo chưa sẵn sàng và app chuyển sang chế độ cơ bản, vì không ghi được số đo thì trần số lượt mỗi ngày cũng không chạy.

## Dữ liệu: export → prepare → encode → load

```bash
# 1. ScholarGo-api/: xuất học bổng (chỉ cột công khai) ra thư mục đã .gitignore
node scripts/exportScholarships.js --env=<file env> --out=../chatbot/.data/scholarships.jsonl
# 2. chatbot/: lọc còn mở, làm sạch, chunk (+ cẩm nang) → .data/chunks.parquet, .data/prepare.report.json
uv run python -m chatbot.cli prepare --in .data/scholarships.jsonl
# 3. encode: CHATBOT_MODE=mock dùng encoder giả; live cần `uv sync --extra encode` và tải bge-m3 (~2,3 GB)
CHATBOT_MODE=live uv run python -m chatbot.cli encode     # hoặc trên Colab: notebooks/encode.ipynb
uv run python -m chatbot.cli hub push|pull                # dataset HF riêng tư (HF_TOKEN, HF_DATASET_REPO)
uv run python -m chatbot.cli compare a.parquet b.parquet  # laptop vs Colab: 1 - cosine < 1e-3
# 4. nạp Qdrant (gỡ học bổng đã đóng / needs_review / trùng theo báo cáo) và truy vấn thử
uv run python -m chatbot.cli load
CHATBOT_MODE=live uv run python -m chatbot.cli search "điều kiện học bổng Chevening" --country "United Kingdom"
```

`encode` chạy tiếp được: bỏ qua chunk đã encode đúng nội dung và đúng encoder (`BAAI/bge-m3` ghim revision trong `retrieval/encoder.py`). `load` dừng nếu thiếu vector hoặc vector của bản chunk cũ.

### Đồng bộ tăng dần qua route nội bộ Express (`syncDb --source api`)

Thay cho export + đọc DB production: chatbot gọi `GET <EXPRESS_URL>/api/internal/scholarships/changes` với header `x-internal-key`. Đặt trong `chatbot/.env` (mẫu ở `.env.example`):

- `EXPRESS_URL`: gốc https của backend, không kèm `/api` (http chỉ nhận cho `localhost`).
- `INTERNAL_KEY`: tự chép giá trị biến `INTERNAL_KEY` của backend trên dashboard Render (≥ 32 ký tự, khác `CHATBOT_KEY`). Lệnh không in khóa ra log.

```bash
# Postgres local đang chạy + đã migrate. Mặc định: ghi Postgres, cập nhật .data/scholarships.jsonl,
# dựng lại chunks.parquet + báo cáo, gỡ khỏi Qdrant học bổng đóng / xóa / loại, in số chunk cần encode
uv run --env-file .env python -m chatbot.cli syncDb --source api
# Chỉ chạy khi máy rảnh: encode chunk mới / đổi bằng bge-m3 rồi nạp lại Qdrant
CHATBOT_MODE=live uv run --env-file .env python -m chatbot.cli syncDb --source api --encode
# Thỉnh thoảng: kéo lại từ đầu để gỡ học bổng đã bị xóa hẳn ở Express (route không báo xóa)
uv run --env-file .env python -m chatbot.cli syncDb --source api --full
```

Mốc (`sync_state['scholarshipsApiCursor']`) chỉ tiến sau khi một trang đã ghi xong, nên mất mạng / khóa sai thì chạy lại là tiếp từ trang cuối thành công. Chưa có mốc thì tiếp từ `scholarshipsSyncedAt` của lần `syncDb` bằng file; chưa có `.data/scholarships.jsonl` thì kéo từ đầu.

### Cập nhật index định kỳ (`refresh`)

Một lệnh cho lịch chạy hằng ngày: `syncDb --source api` + encode chunk đổi + nạp Qdrant, Chủ nhật kéo trọn (gỡ học bổng đã xóa hẳn), xóa câu hỏi mẫu quá 90 ngày, ghi một dòng `index_runs` (Grafana: "Nhật ký cập nhật index"). Khóa `.data/refresh.lock` chặn hai lượt chạy chồng; trong 10 phút qua có lượt chat thì hoãn encode tới lượt sau để không nạp bge-m3 thứ hai lúc đang phục vụ.

```bash
CHATBOT_MODE=live uv run --env-file .env python -m chatbot.cli refresh            # --full | --no-encode
# Lịch 03:30 mỗi ngày (macOS): sửa __CHATBOT_DIR__, __UV__ trong mẫu rồi nạp
sed -e "s#__CHATBOT_DIR__#$PWD#g" -e "s#__UV__#$(which uv)#g" scripts/refreshIndex.plist \
  > ~/Library/LaunchAgents/vn.scholarsgo.chatbot.refresh.plist
launchctl load ~/Library/LaunchAgents/vn.scholarsgo.chatbot.refresh.plist   # gỡ: launchctl unload …
```

Bản đóng băng cho eval (tag `chatbotEvalLock-20261223`) không bị lệnh này đụng: eval chạy trên ảnh chụp dữ liệu đã gắn tag, không đọc Qdrant đang phục vụ.

### Theo dõi chi phí và câu hỏi trượt

Migration 005 thêm vào `turn_metrics`: `outcome` (`answered`, `noAnswer` = câu trả lời mở đầu bằng "chưa có thông tin…" trong 120 ký tự đầu, `noDocs`, `outOfScope`, `limited`, `error`, `aborted`) và `cost_usd` tính từ bảng giá duy nhất `telemetry/pricing.py` (null khi model không có giá, vd. Ollama). Luật 120 ký tự đo trên các lượt eval dev: 0 sót, tối đa 1 báo nhầm mỗi lượt so với giám khảo. Câu hỏi trượt chỉ được lưu vào `question_samples` (đã che SĐT, email, số giấy tờ, không user_id) khi Express gửi `shareQuestion: true`, tức người dùng đã tích ô đồng ý thứ hai; mặc định false. Grafana có thêm chi phí tổng / mỗi lượt / theo ngày, tỷ lệ và loại lượt trượt; role `grafana_reader` không đọc được `question_samples`. Xem câu trượt (trên máy, không đưa lên GitHub):

```bash
docker compose exec -T postgres psql -U chatbot -d chatbot -c \
  "SELECT created_at, outcome, intent, text_masked FROM question_samples ORDER BY created_at DESC LIMIT 50"
```

## Hợp đồng với Express

File mẫu: `contracts/chat/` (chỉ đổi khi hợp đồng đổi; test so từng byte với server mock). Bản live gửi thêm một sự kiện `metrics` ngay trước `done` (mẫu: `contracts/chat/turnMetrics.json`), chỉ gồm số đo của chính lượt đó, để trang chat hiện. Bản mock không gửi nên các file `sse.*.txt` của chatbot giữ nguyên. Lượt hỏng giữa chừng (sự kiện `error`) không có `metrics`.

| Trường của `metrics` | Ý nghĩa |
|---|---|
| `latencyMs.queue` | từ lúc nhận lượt tới lúc bước đầu tiên bắt đầu: chờ hàng đợi cộng thời gian khởi động lượt (không ai chờ vẫn có vài ms, lượt đầu sau khi bật dịch vụ khoảng 100 ms). Chỉ có trong sự kiện này, không ghi vào `turn_metrics` |
| `latencyMs.understand`, `sql`, `rag`, `rerank`, `generate` | thời gian từng bước, bước nào không chạy thì không có khóa. `sql` và `rag` chạy song song nên cộng lại có thể lớn hơn `total`. `RERANK=none` vẫn có `rerank`: đó là thời gian cắt bớt danh sách, không xếp hạng lại |
| `latencyMs.firstToken`, `total` | tính từ lúc nhận lượt (gồm cả chờ hàng đợi) tới chữ đầu tiên / tới lúc gửi sự kiện |
| `tokensIn`, `tokensOut` | tổng `usage` API của model báo qua mọi lần gọi trong lượt. Null (chưa đo được, không phải 0) khi có lần gọi không trả `usage` hoặc hỏng sau khi đã gửi |
| `costUsd`, `priceDate` | ước tính theo bảng giá niêm yết `telemetry/pricing.py` của ngày `priceDate`, không phải hóa đơn. Null khi không có số token hoặc model không có trong bảng giá |
| `found.sql`, `rag`, `rerank` | số tài liệu mỗi bước trả về; `found.context` là số đoạn đưa cho bước viết câu trả lời sau khi gộp hai nhánh: có thể ít hơn tổng (bỏ đoạn của học bổng khác) hoặc nhiều hơn (thêm trọn mục cẩm nang) |
| `answerBy` | `llm`: model viết câu trả lời; `code`: danh sách do code viết thẳng từ dữ liệu, bước này không gọi model (token của lượt chỉ là của bước understand); `canned`: câu chào / từ chối soạn sẵn |
| `model`, `rerank`, `dataVersion` | cấu hình đang chạy: `LLM_MODEL`, `RERANK`, `DATA_VERSION` (chuỗi rỗng = bản dữ liệu mặc định) |

Express lọc lại từng trường (`ScholarGo-api/src/utils/chat/toSafeMetrics.js`) rồi phát cho trang chat sự kiện `metrics` của riêng nó (mẫu: `contracts/chat/turnMetricsPage.json`): `mode`, `reason`, `serverMs` (Express đo từ lúc nhận request tới khi đủ câu trả lời), `basicMs` (riêng phần tra cứu của chế độ cơ bản), `sources` (số thẻ nguồn thật sự gửi tới trang, sau khi Express lọc) và `chatbot` (các số ở bảng trên, null khi laptop không gửi).

| Route | Việc |
|---|---|
| `GET /health` | `{ ok, queueLength, model }`, không cần chữ ký. `ok: false` khi Postgres hoặc Qdrant không dùng được hay còn trống (kiểm tối đa mỗi 10 s), Express khi đó báo chế độ cơ bản |
| `POST /v1/chat` | body `chatRequest.json` → SSE: `mode`, `queue`, `step`, `token`, `sources`, `metrics` (chỉ bản live), `done`, `error` |

Chữ ký: header `x-timestamp` (giây Unix), `x-user-id`, `x-signature` = hex HMAC-SHA256(`CHATBOT_KEY`, `"{timestamp}.{userId}.{sha256hex(body)}"`). Thiếu, sai hoặc lệch giờ quá 60 s → 401 `UNAUTHORIZED`.

| Lỗi trước khi stream (JSON `{ error: { code, message } }`) | Khi nào |
|---|---|
| 400 `INVALID_REQUEST` | body sai schema / JSON hỏng |
| 401 `UNAUTHORIZED` | chữ ký |
| 413 `PAYLOAD_TOO_LARGE` | body > 64 KB |
| 503 `CHATBOT_QUEUE_FULL` | 1 đang chạy + 3 đang chờ: Express chuyển chế độ cơ bản |

Lỗi khi đang stream thành sự kiện `error` `{ code: "CHATBOT_INTERNAL", message }` (`sse.error.txt`). LLM hết hạn mức trước chữ đầu tiên: `{ code: "CHATBOT_LLM_LIMITED" }` (`sse.limited.txt`), Express bỏ lượt AI đó và trả lời bằng chế độ cơ bản. `sse.basic.txt` là mẫu Express tự phát ở chế độ cơ bản (kèm `metrics` của Express, `chatbot: null`), chatbot không phát. Đang làm mà chưa có sự kiện mới thì cứ 2 s chatbot gửi một dòng chú thích `: ping` (chuẩn SSE, bên đọc bỏ qua): Express coi 8 s không nhận được gì là laptop đã mất, nên bản chatbot có ping phải chạy trước bản Express này.

| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `CHATBOT_MODE` | `mock` | `mock`: không gọi Ollama, Qdrant, mạng ngoài. `live` thêm ở Đợt B |
| `CHATBOT_KEY` | (bắt buộc với `serve`) | khóa HMAC chung với Express; thiếu thì không khởi động |
| `DATABASE_URL` | | Postgres local (lệnh `migrate`) |
| `QDRANT_URL` | `http://127.0.0.1:6333` | lệnh `load`, `search` |
| `LLM_BASE_URL`, `LLM_MODEL`, `LLM_API_KEY` | Ollama local | lệnh `llm`; API live ở Phần 2 |
| `HF_TOKEN`, `HF_DATASET_REPO` | | lệnh `hub` |
| `WARM_INTERVAL_SECONDS` | `30` | chu kỳ giữ ấm bge-m3 (chỉ `live`), `0` = tắt hẳn |
| `WARM_WINDOW_SECONDS` | `1800` | giữ ấm bao lâu sau lượt chat gần nhất |
| `ENCODE_DEVICE` | tự chọn | `mps` trên M2, `cuda:0` trên Colab |

## MCP server (tra học bổng từ Claude)

Claude gọi ba công cụ chỉ đọc `searchScholarships`, `getScholarship`, `recommendScholarships` trên bản dữ liệu v2; server không gọi LLM. Spec: `docs/build/mcpServer/spec.md`. Chuẩn bị một lần: tạo role `mcp_reader` và file `.env.mcp` theo `docs/build/mcpServer/chayRole.md`. Postgres phải đang chạy.

```bash
# Claude Code (thay đường dẫn bằng thư mục chatbot/ trên máy)
claude mcp add scholarsgo -- uv run --directory /duong/dan/chatbot --env-file .env.mcp python -m chatbot.cli mcp
```

Claude Desktop: Settings → Developer → Edit Config, thêm khối dưới rồi mở lại app. `command` cần đường dẫn đầy đủ của `uv` (xem bằng `which uv`).

```json
{ "mcpServers": { "scholarsgo": {
  "command": "/duong/dan/uv",
  "args": ["run", "--directory", "/duong/dan/chatbot", "--env-file", ".env.mcp", "python", "-m", "chatbot.cli", "mcp"]
} } }
```

`recommendScholarships` cần thêm dịch vụ `ai/` chạy trên cùng máy, dùng chung `RANK_KEY` với `.env.mcp`. Không bật thì công cụ vẫn trả danh sách, xếp theo hạn nộp và ghi rõ như vậy.

```bash
cd ai && RANK_MODEL=tfidf RANK_KEY="$(sed -n 's/^RANK_KEY=//p' ../chatbot/.env.mcp)" \
  uv run uvicorn app.main:create_app_from_env --factory --host 127.0.0.1 --port 8001
```

Chạy `ai/` với `RANK_MODEL=embed` (cài và tải model trước, xem `ai/README.md`) thì sau mỗi lần bật `ai/`, chạy thêm `uv run --env-file .env.mcp python -m scripts.warm_rank` trong `chatbot/`. Lượt mã hóa đầu gần bằng trần 5 giây; bỏ bước này thì câu hỏi đầu có thể chỉ được xếp theo hạn nộp, hỏi lại là có điểm.

### Dùng qua URL (Claude trên web, điện thoại)

Chạy trong `chatbot/`, mỗi lệnh một cửa sổ dòng lệnh. Muốn có điểm gợi ý thì bật cả `ai/` như trên.

```bash
uv run --env-file .env.mcp python -m chatbot.cli mcp --http --port 8010
cloudflared tunnel --url http://127.0.0.1:8010 --http-host-header 127.0.0.1:8010
```

`cloudflared` in ra một địa chỉ `https://….trycloudflare.com`. Trong Claude: Settings → Connectors → Add custom connector, dán địa chỉ đó **kèm `/mcp`** ở cuối, không cần đăng nhập. Gói Free chỉ thêm được 1 connector kiểu này.

- **Tắt khi không dùng:** Ctrl+C ở cả hai cửa sổ, rồi gỡ connector trong Claude. URL không có khóa: ai có địa chỉ cũng gọi được công cụ (chỉ đọc học bổng). Mỗi lần bật lại là một URL mới, phải sửa lại connector. Không ghi URL vào repo.
- Phải giữ `--http-host-header`: server chỉ nhận `Host` là loopback, thiếu cờ này thì mọi request bị trả 421.
- Trần: 30 lượt gọi công cụ / phút mỗi IP (không áp cho dải IP của Anthropic, vì nhiều người dùng chung), 120 lượt / phút cả server, body 64 KB. Vượt thì công cụ báo thử lại sau bao nhiêu giây.
- Dữ liệu người dùng đưa vào công cụ đi qua Claude (Anthropic), rồi Cloudflare, rồi tới máy này. Cloudflare giải mã HTTPS ở giữa nên về kỹ thuật đọc được nội dung.

### Bật, tắt và dữ liệu

- Qua stdio, Claude tự bật và tắt server theo phiên. Gỡ: `claude mcp remove scholarsgo`, hoặc xóa khối trên.
- Role `mcp_reader` có 5 kết nối Postgres dùng chung cho mọi tiến trình MCP, mà mỗi tiến trình mở tới 4 lúc đông. Chạy cùng lúc Claude Desktop, Claude Code và bản HTTP thì có lúc công cụ báo "Chưa đọc được dữ liệu học bổng. Hãy thử lại sau ít phút.": gọi lại là được, hoặc tắt bớt tiến trình không dùng.
- Dữ liệu người dùng đưa vào công cụ (GPA, chứng chỉ, nước) đi qua Claude, rồi tới `ai/` trên máy này (`RANK_URL` chỉ nhận loopback). Server không lưu; log ở stderr chỉ có tên công cụ, mã kết quả, thời gian, không có IP.
- Luật xét điều kiện (`chatbot/mcp/eligibility.py`) chép từ backend. Backend đổi luật thì `test_ac_eligibility.py` đỏ: sinh lại file chuẩn bằng lệnh ở đầu `scripts/eligibilityGolden.mjs` rồi sửa bản Python.

## Eval (benchmark theo goldset)

Bộ câu `eval/goldset.jsonl` (cách soạn, cách chấm danh sách: `eval/goldset.review.md`). `dev` để tinh chỉnh; `test` chỉ chạy **một lần** sau khi đã chốt cấu hình và commit.

Phiên bản 2 dùng bộ riêng, soạn theo dữ liệu v2: `eval/testV2.jsonl` (150 câu, chạy một lần) và `eval/devV2.jsonl` (50 câu để chỉnh). `eval/checkV2Questions.py` so đáp án với `eval/v2Facts.json`; `eval/factSweep.py` hỏi hạn nộp và tình trạng của cả 386 học bổng rồi bắt ngày sai (cổng 1, cách chạy ở đầu file); `eval/reviewV2Questions.py` tạo trang HTML cho người duyệt và đọc kết quả; `eval/styleCheck.py <lượt> --goldset <bộ câu của lượt đó>` kiểm văn phong bằng code. Khi dữ liệu v2 đổi: chạy lại `eval/exportFacts.py` rồi `checkV2Questions.py`. `eval/probeV2.jsonl` là 40 câu tự soạn thêm, không có đáp án: chạy `eval --goldset eval/probeV2.jsonl --split dev` tới bước generate rồi đọc tay, để biết phần sửa theo devV2 có dùng được cho câu khác không. Không lấy bộ này làm số báo cáo.

```bash
# Máy 8 GB: mỗi giai đoạn một lệnh để tiến trình thoát là nhả model (bge-m3, reranker không nạp cùng lúc)
export CHATBOT_MODE=live
uv run --env-file .env python -m chatbot.cli eval --name dev --split dev --stages understand
uv run --env-file .env python -m chatbot.cli eval --name dev --split dev --stages retrieve
uv run --env-file .env python -m chatbot.cli eval --name dev --split dev --stages rerank
uv run --env-file .env python -m chatbot.cli eval --name dev --split dev --stages generate judge
# Không gọi LLM: chỉ đo truy xuất bằng câu gốc, để so có / không reranker
uv run --env-file .env python -m chatbot.cli eval --name devRaw --split dev --raw --stages understand retrieve
uv run --env-file .env python -m chatbot.cli eval --name devRaw --split dev --raw --stages rerank
```

- **Kết quả** ở `eval/results/<name>/`: `config.json` (commit, model + revision, hash goldset / chỉ mục / prompt), `corpus.json` (ảnh chụp chỉ mục), mỗi giai đoạn một `.jsonl` (số thô từng câu), `summary.json`, `report.md`. Chạy lại cùng lệnh thì làm tiếp câu còn thiếu; cấu hình khác lần trước thì dừng.
- **Hạn mức Groq** (gói miễn phí, đo 22/12: 100 lượt gọi / ngày / model, 8000 token / phút): hết lượt ngày thì lưu tiến độ, thoát mã 2; `--wait` để chờ hồi (~1 lượt / 14,4 phút); `--reserve N` chừa N lượt cho người đang chat.
- **Giá Groq gói trả tiền** (USD / 1 triệu token vào / ra, [console.groq.com/docs/models](https://console.groq.com/docs/models), xem 22/12/2026): `gpt-oss-20b` 0,17 / 0,36; `gpt-oss-120b` 0,33 / 0,71; `qwen/qwen3.8-27b` 0,80 / 4,00 (bản preview). Giới hạn 250K token / phút, 1K lượt / phút. Bảng giá trong code: `chatbot/evaluation/cost.py`; `report.md` có mục chi phí mỗi câu và cả lượt.
- **Trần chi tiêu Groq**: chạm trần thì mọi khóa nhận HTTP 400 mã `blocked_api_access` ([tài liệu](https://console.groq.com/docs/spend-limits)). Chatbot trả `CHATBOT_LLM_LIMITED` để Express về chế độ cơ bản; `eval` lưu tiến độ, thoát mã 3; `evalLoop` dừng hẳn, nâng trần rồi chạy lại `start`.
- **Chạy nền nhiều ngày** (`evalLoop`): mỗi đợt tối đa `--batch` câu, trả lời xong câu đã hiểu rồi mới hiểu câu mới; hết lượt thì nghỉ `--pause` giây. Tắt máy thì chạy lại đúng lệnh `start` là tiếp. Đĩa còn dưới 2,5 GB thì chưa nạp model.

```bash
uv run --env-file .env python -m chatbot.cli evalLoop start --name dev --split dev --reserve 20
uv run python -m chatbot.cli evalLoop status    # log: .data/evalLoop/loop.log
uv run python -m chatbot.cli evalLoop stop      # chờ tới khi tiến trình thật sự thoát, kể cả giai đoạn đang chạy
```

- **hit@5, MRR@10, recall@5** tính theo học bổng, trên đúng thứ tự nguồn đưa vào prompt (SQL trước, RAG sau, tối đa 5 + 5 đoạn). Mẫu số: mọi câu có học bổng đúng, kể cả câu bị đi nhầm nhánh (tính trượt). `ignoreIds` bị rút khỏi danh sách trước khi tính hạng.
- **Faithfulness**: `qwen/qwen3.8-27b` (temperature 0) tách câu trả lời thành khẳng định và xét từng khẳng định có được nguồn trong prompt ủng hộ không; điểm câu = số được ủng hộ / tổng, rồi lấy trung bình các câu. Câu không có khẳng định nào (từ chối, câu mẫu) không vào mẫu số, `n` ghi kèm; lượt lỗi tính 0.
- **Từ chối đúng**: câu `expectRefusal` mà chatbot nói không có dữ liệu / ngoài phạm vi. Câu mẫu `outOfScope` tính là từ chối; câu do LLM viết thì giám khảo xét.
- **Độ trễ** ghép từ thời gian từng bước khi model đã ấm và chạy riêng: không gồm mạng ngrok, hàng đợi, và swap khi hai model cùng nằm trong RAM. Lượt dính 429 bị loại khỏi p50 / p95, số lượt loại ghi trong báo cáo.

## Test

```bash
CHATBOT_MODE=mock uv run pytest -q
uv run ruff check . && uv run ruff format --check .
```

## Cấu trúc

```
chatbot/
  config/settings.py    nơi duy nhất đọc biến môi trường (pydantic-settings)
  factory.py            nơi duy nhất chọn mock / live theo CHATBOT_MODE, tạo client Postgres, Qdrant, LLM, encoder
  schemas/              base (ContractModel extra="ignore") · chat (request, Understanding, Doc) · data (dòng export, Chunk)
                        events (tên sự kiện SSE + mã lỗi, dùng chung cho API và node)
  api/                  app (FastAPI /health, /v1/chat) · auth (HMAC) · sse · errors
  graph/                build (đồ thị + stream) · routing · state · deps (giao diện node) · chat_queue · mock
  nodes/                flow (queue, route, done) · understand · retrieve (sql, rag) · replies · generate
  llm/                  client (API chuẩn OpenAI qua LLM_BASE_URL) · mock · prompt (thẻ <source>, trích [n]) · answer
  retrieval/            encoder (bge-m3, mock) · qdrant_store (hybrid dense + sparse) · fusion (RRF) · rerank
  data/                 export_reader · open_filter (luật còn mở của backend) · clean · chunk · prepare · vectors · load · sync_db · changes_client + sync_api (syncDb --source api)
  db/                   migrate + migrations/00N_ten.sql (Postgres local)
  cli/                  main (một entrypoint) + mỗi nhóm lệnh một module: serve, migrate, prepare, encode, index, hub, llm
tests/conftest.py       fixture / factory dùng chung (dữ liệu mẫu, Qdrant :memory:, app ký sẵn)
```

Luồng một câu hỏi: `api/app` kiểm chữ ký → `graph/chat_queue` cấp vé → `graph/build` chạy node → node gọi `Deps` (mock hoặc live, do `factory` chọn) → sự kiện SSE định nghĩa ở `schemas/events`.

Luồng dữ liệu: `data/export_reader` → `open_filter` → `clean` → `chunk` → `vectors` (encoder) → `load` (`retrieval/qdrant_store`).

Thêm bản live cho một phần việc: viết lớp theo cùng `Protocol` (`Encoder`, `ChatModel`, `Reranker`) hoặc cùng chữ ký trong `Deps`, rồi chọn nó trong `factory.py`; không rẽ nhánh theo mode ở nơi khác.

## Cẩm nang (`handbook/`)

Mỗi bài một file Markdown, nhóm tự viết: một `# Tiêu đề`, các mục `##` / `###` (chunk theo heading, breadcrumb `Bài › H2 › H3`), cuối bài có `## Nguồn tham khảo` liệt kê link (link đầu tiên làm URL của thẻ nguồn). Mục để trống không tạo chunk. Không đặt file `.md` khác vào thư mục này: mọi file `.md` đều được nạp.

## Quyết định tạm

Những điểm tài liệu chưa nói, đã chọn phương án đơn giản nhất. Đổi thì sửa ở đây và trong code.

1. ~~Một file mỗi thứ~~: đã tách thành package theo bảng T1 (refactor 21/12).
2. Request có thêm `history` (tối đa 12 tin = 6 lượt), theo cập nhật 21/12: lịch sử nằm ở Supabase, Express gửi kèm.
3. Câu lai (`hybrid`) không có node riêng: `route` rẽ cùng lúc sang `sql` và `rag`, `generate` gộp. Nguồn trùng URL (SQL và RAG cùng một học bổng) dùng chung một số `[n]`.
4. Không dùng checkpointer: lịch sử ở Supabase (cập nhật 21/12), mỗi request mang theo `history`.
5. `done` = `{ conversationId, intent }`: `conversationId` lấy lại từ request; `messageId` do Express tạo khi lưu vào Supabase.
6. Nguồn loại `scholarship` dùng đường dẫn trong app (`/scholarships/<slug>`), FE mở trang chi tiết; loại khác dùng URL gốc.
7. Chữ ký không kèm nonce: trong 60 s một request bắt được trên đường có thể gửi lại. Chấp nhận vì đường đi là HTTPS (ngrok) và người dùng chỉ là nhóm + vài người thử; cần chặn thì thêm bộ nhớ chữ ký đã dùng.
8. `mode` gửi chuỗi trần (`"ai"` / `"basic"`), không bọc object. Mỗi `token` là một từ kèm khoảng trắng sau.
9. Migration không có bảng ghi phiên bản: mọi file idempotent nên chạy lại hết mỗi lần. Khi cần đổi cột thì viết `ALTER ... IF NOT EXISTS` ở file mới.
10. Postgres local mở cổng 5433 (không đụng Postgres có sẵn), compose không đặt `restart` để Docker không tự bật khi mở máy.
11. Học bổng trùng nội dung: giữ bản `updated_at` mới nhất, bản kia không vào chỉ mục (báo cáo `duplicateIds`).
12. Cẩm nang chưa có trang trên web: thẻ nguồn trỏ tới link đầu tiên trong chính mục được trích, không có thì của mục cha. Mục không ghi link: bài chỉ có một nguồn tham khảo thì dùng nguồn đó, còn lại là `handbook/<tên file>` (FE hiện tên bài, không có link) để không dẫn nhầm nguồn.
13. `load` thay cả học bổng: xóa mọi chunk của học bổng có trong lần nạp rồi ghi lại (khối bị bỏ không còn sót), nạp cẩm nang thì thay toàn bộ cẩm nang.
14. ~~API `serve` chỉ `mock`~~: Phần 2 (A1) `serve` chạy được `CHATBOT_MODE=live`; `factory.make_chat_deps` kiểm `LLM_MODEL`, `DATABASE_URL` trước khi nạp bge-m3 / reranker.
15. Prompt sinh câu trả lời (`llm/prompt.py`) đã có từ bây giờ: bản mock cũng đi qua prompt thật (MockChat đếm thẻ `<source>`), để Phần 2 chỉ thay model.
16. `search` nhận nhiều câu và gộp RRF ở phía code (`search_many`): chuẩn bị cho truy bằng câu gốc + `rewrittenVi` + `queryEn` (thiết kế mục 3).
17. Lệnh `llm` hỏi thử LLM tại `LLM_BASE_URL` và in thời gian tới chữ đầu: dùng cho spike T9.
18. Dữ liệu production (21/12/2026) chỉ có `summary`: 3 cột `eligibility`, `requirements`, `benefits` trống ở 111/111 học bổng. Mỗi học bổng còn mở có thêm chunk "Thông tin chính" (`#keyInfo`, `data/key_info.py`) ghép từ cột có cấu trúc, viết tiếng Việt, bỏ trường trống, kể cả học bổng `needs_review` (khi đó chỉ có chunk này). Chunk vẫn `kind = scholarship` để không đổi hợp đồng `sources` với FE.
19. Câu hỏi về GPA, IELTS, hạn nộp, số tiền ưu tiên nhánh SQL; chunk "Thông tin chính" chỉ giúp truy xuất tìm đúng học bổng.
20. Cột `provider` dài hơn 80 ký tự (câu mô tả cào lẫn vào, 23/89 học bổng mở) không đưa vào "Thông tin chính".
21. 5 bài cẩm nang trong `handbook/` còn trống: nhóm cần viết nội dung trước khi eval nhóm câu hỏi visa / IELTS / hồ sơ.
22. Không dùng Airflow: pipeline dữ liệu chạy bằng các lệnh CLI theo thứ tự (RAM M2 8 GB). Dashboard (A/B, độ trễ, token, số lần gọi tool) dùng Grafana đọc Postgres local, thêm ở Phần 2/3 khi có log chat.
23. Spike T9 (21/12): đo bằng `uv run --extra encode --extra spike python -m chatbot.cli spike --models <model> --rounds 3 --warmup 1 --pairs 3`, **mỗi model một lần chạy** (kết quả ghi `.data/spike-*.json|csv` ngay khi model xong). Service Ollama đặt bằng `launchctl setenv OLLAMA_NUM_PARALLEL 1`, `OLLAMA_MAX_LOADED_MODELS 1`, `OLLAMA_CONTEXT_LENGTH 4096` rồi `brew services restart ollama` (plist brew có sẵn `OLLAMA_FLASH_ATTENTION=1`, `OLLAMA_KV_CACHE_TYPE=q8_0`). Kết quả: chỉ `llama3.2:3b-instruct-q4_K_M` gần đạt; reranker chưa nạp cùng lúc (xem docs/evidence/2026-12-21-laptop-spikeRam.md).
24. `syncDb` (A2) chép toàn bộ `scholarships.jsonl` bằng upsert theo `id`, kể cả học bổng đã đóng (nhánh SQL tự lọc "còn mở" lúc tra); không xóa dòng vắng mặt trong file. Bỏ cột `admin_locked_at` (nội bộ). `sync_state['scholarshipsSyncedAt']` = `updated_at` mới nhất đã chép (mốc cho lần kéo tăng dần qua route nội bộ), cột `updated_at` của `sync_state` = lúc chép. `deadline` đổi sang ngày lịch VN trước khi ghi vào cột `timestamp`.
25. Test Postgres thật (`uv run --env-file .env pytest`) chạy trong schema tạm `pytest_<ngẫu nhiên>` rồi xóa, không đụng bảng thật; không có `DATABASE_URL` thì bỏ qua.
26. `understand` live (A3): lịch sử 6 lượt, hồ sơ rút gọn, "học bổng đang xem", "hôm nay" (giờ VN) ghép thành **một** tin `user` dạng văn bản (không gửi thành các lượt hội thoại, để model nhỏ không trả lời tiếp hội thoại thay vì ra JSON). `filters.scholarshipId` khác id của request thì bỏ (LLM không biết id nào khác). JSON hỏng / thiếu trường → gọi lại 1 lần; lỗi mạng / HTTP → về ngay bản từ khóa, không gọi lại. `filters` thành model có kiểu `Filters` (vẫn nhận dict, bản mock không đổi).
27. Nhánh SQL (`retrieval/sql_tools.py` chọn học bổng, `sql_queries.py` giữ câu SQL, `sql_docs.py` dựng tài liệu): hỏi đích danh thì chỉ trả đúng học bổng đó, kể cả bản đã hết hạn, và ghi rõ "dữ liệu chưa ghi" cho IELTS, GPA, giá trị khi bản ghi không nhắc tới. Tìm danh sách thì trả tối đa 10, bản ghi rõ điều kiện được hỏi đứng trước, mốc hạn gần nhất trước, bản đã hết hạn kỳ này chỉ kèm khi câu hỏi không đòi bản còn nộp được; SQL đếm sẵn số còn hạn, số chưa có hạn đã kiểm, số đã hết hạn. Lọc theo khoảng hạn nhìn mọi mốc trong cột `deadlines`. Tên không có trong dữ liệu thì trả rỗng, câu `sql` rỗng chuyển sang nhánh RAG. Không có học bổng nào ghi đúng nước được hỏi thì gợi ý bản ghi chung chung ("Europe", "International") và nói rõ là không khớp. `programsOf`: xem mục "Chương trình học".
28. Nhánh RAG live (A5): `Deps.search_rag` nhận thêm `ChatRequest` (cần câu gốc để truy cùng `rewrittenVi`, `queryEn`); 3 câu bỏ trùng, encode một lô, mỗi câu một lượt hybrid Qdrant rồi gộp RRF ở code (`search_many`) lấy 20 ứng viên. Lọc payload: `scholarshipId`; nước kèm `International`, bậc kèm `Any` (`MatchAny`). Lọc nước / bậc ra rỗng (LLM ghi tên nước khác dữ liệu) thì truy lại chỉ với `scholarshipId`; không nới `scholarshipId` để không trả lời nhầm học bổng. Lọc theo nước / bậc cũng loại chunk cẩm nang (không có hai trường này).
29. Số đo lượt (A6): `turn_metrics` ghi một dòng mỗi lượt **chỉ ở live** (`Deps.record_turn`, mock để `None`), ghi sau khi stream xong, lỗi DB chỉ ghi log. Độ trễ đo bằng wrapper `timed` quanh từng bước của `Deps` (`understand`, `sql`, `rag`, `rerank`, `generate`, ms, cộng dồn nếu gọi nhiều lần) + `firstToken`, `total` tính từ lúc bắt đầu lượt (gồm cả thời gian chờ hàng đợi). Token lấy từ `usage` của API (stream bật `stream_options.include_usage`; server không trả thì 0). `tool_calls` = số lần gọi nhánh sql + rag. `variant` lấy từ `CHAT_VARIANT` (mặc định `baseline`). `model` = tên LLM, chưa kèm revision encoder / reranker. Lượt lỗi giữa chừng vẫn ghi, `intent` = null.
30. `done` **chưa kèm `model`** như bảng A6 của kế hoạch: hợp đồng `contracts/chat/sse.*.txt` giữ nguyên byte-for-byte; thêm trường thì sửa file mẫu + test hai phía cùng commit (Đợt B). Model đã có ở `GET /health` và `turn_metrics`.
31. Lọc bản ghi không phải học bổng theo tiêu đề (`data/scope_filter.py`: hướng dẫn visa, khóa học, quỹ cho tổ chức) ở `prepare` (`notScholarshipIds`, gỡ khỏi Qdrant) và `syncDb` (không chép, xóa bản cũ). Dữ liệu 21/12: loại 4/111 (đều đang mở), còn 85 học bổng / 141 chunk.
32. Groq gói miễn phí (quyết định 21/12, 23:48): chấp nhận chờ khi bị giới hạn token / phút. Client chờ theo `retry-after` rồi gọi lại (tối đa 2 lần, mỗi lần ≤ 20 s); nhiều người hỏi liên tục sẽ chậm 10–20 s. Không tách model / rút gọn prompt lúc này.
33. Đồng ý (quyết định 22/12): người chưa đồng ý dùng AI vẫn chat ở chế độ cơ bản phía Express (không gửi câu hỏi, hồ sơ hay lịch sử tới laptop; Express chỉ hỏi `/health` để biết trợ lý có đang chạy); laptop chỉ nhận lượt của người đã đồng ý.
34. Tunnel (Đợt D): `scripts/tunnel.sh` mở `ngrok http --url=$NGROK_DOMAIN 127.0.0.1:8002`. Người dùng tự lấy authtoken + domain tĩnh ở dashboard.ngrok.com, chạy `ngrok config add-authtoken <token>` một lần, điền `NGROK_DOMAIN` vào `.env`. Express đặt `CHATBOT_URL=https://<NGROK_DOMAIN>`.
35. Che dữ liệu cá nhân (22/12): `llm/redact.py` thay số điện thoại VN, email, số giấy tờ (CCCD 12 số, CMND 9 số viết liền, hộ chiếu 1 chữ + 7–8 số) bằng `[số điện thoại]`, `[email]`, `[số giấy tờ]` trong câu hỏi và mọi tin lịch sử ở cả prompt `understand` lẫn prompt viết câu trả lời. Chỉ che ở prompt, Express vẫn lưu nguyên văn; log chatbot không ghi nội dung câu hỏi nên không cần che. Mẫu cố ý hẹp (không che GPA, IELTS, năm, ngày, số tiền có dấu chấm hoặc kèm đơn vị tiền, uuid) nên có thể sót.
36. Grafana (quyết định 21/12: Grafana thật đọc Postgres, không Airflow): `grafana/grafana:13.4.0` (bản OSS; repo `grafana/grafana-oss` ngừng ra tag sau 13.0.2) ở file riêng `docker-compose.grafana.yml` để thiếu biến `GRAFANA_*` không làm hỏng compose chính, cổng `127.0.0.1:3030` (3000 là của `ScholarGo-api`), tắt gửi thống kê / hỏi bản mới / plugin cài sẵn. Role `grafana_reader` (migration 003) chỉ có `USAGE` schema + `SELECT turn_metrics`, `default_transaction_read_only`, tối đa 3 kết nối; mật khẩu đặt bằng `ALTER ROLE` ở README. Migration 004 thêm `error_code` (tên lớp lỗi khi lượt hỏng giữa chừng) và `rate_limited` (số lần LLM trả 429 trong lượt); dòng cũ: lượt lỗi nhận ra qua `intent` null. `tool_calls` chỉ có tổng sql + rag: dashboard tách sql / rag theo việc lượt có độ trễ của node đó, không đếm số lần.
37. Đồng bộ qua route nội bộ (22/12): `syncDb --source api` kéo `/api/internal/scholarships/changes` theo trang 200 (con trỏ `next` = `{ since, afterId }`), không đọc DB production. Mỗi trang ghi `.data/scholarships.jsonl` (bản chép, nguồn của `prepare`) rồi một giao dịch Postgres (upsert + mốc `scholarshipsApiCursor`). Học bổng tắt / quá hạn giữ trong Postgres với `is_active` / `deadline` mới (nhánh SQL tự lọc) và bị gỡ khỏi Qdrant theo `remove_ids`; route không báo xóa hẳn nên chỉ `--full` (kéo trọn) mới gỡ id vắng mặt, và bỏ qua bước này nếu có item hỏng. Chunk dựng lại từ toàn bộ bản chép; chỉ chunk khác hash trong `vectors.parquet` mới cần encode, và chỉ encode khi có `--encode`. Gọi mạng: https (trừ localhost), không theo chuyển hướng, timeout 30 s, thử lại tối đa 3 lần với lỗi mạng / 429 / 5xx (chờ ≤ 30 s), trả lời > 8 MB thì dừng; item sai kiểu / quá dài bị bỏ qua và ghi log id + trường lỗi.
38. Số đo không hợp lệ (22/12): 20 lượt `rerankA` đo ngày 22/12 lúc Ollama còn giữ llama3.2 và máy swap nặng được đổi nhãn variant thành `invalid:rerankA-swap` (không xóa). Dashboard bỏ mọi variant có tiền tố `invalid:` khỏi mọi panel, kể cả A/B. So sánh A/B chỉ dùng số đo lại khi máy rảnh; đánh dấu lượt hỏng sau này theo cùng tiền tố.
39. Bài tổng hợp không phải học bổng (22/12): `scope_filter` loại thêm tiêu đề mở đầu bằng "(Fully Funded) Scholarships for …" (danh sách bài viết theo quốc tịch, không gắn trường / chương trình); học bổng có tên riêng đứng trước hay chỉ có chữ "Fully Funded" vẫn giữ. Trên bản xuất 21/12 loại thêm đúng 5 bài (African, Nigerian, Indian, Kenyan, Ugandan); cùng luật áp cho `prepare`, `syncDb` từ file và `--source api` (gỡ khỏi Qdrant theo `remove_ids`, `sync_rows` bỏ qua + xóa khỏi Postgres). DB production vẫn còn các bài này.
40. Nhận ra học bổng được gọi tên (22/12, viết lại 24/12): `retrieval/name_match.py` so chữ của `rewrittenVi` + `queryEn` với tiêu đề học bổng, không gọi LLM. Chữ chỉ là tên riêng khi có ở cả hai bản viết; chữ hiếm nặng hơn; chữ tiếng Việt có dấu chỉ để phân định các bản cùng quỹ. Gọi đích danh (tối đa 5 bản) thì ngữ cảnh chỉ còn học bổng đó và cẩm nang (`retrieval/focus.py`), không điền thêm học bổng khác. Chỉ nhắc tên chung ("DAAD") thì coi là danh sách và báo tổng số. Tên không có trong dữ liệu thì không lấy học bổng trùng một chữ chung thế chỗ.
41. Hết hạn mức LLM (22/12, thay phần "chờ ≤ 20 s" của mục 32): một lần gọi chỉ chờ tổng cộng ≤ 10 s cho hạn mức theo phút. Lâu hơn (hết lượt trong ngày) thì ném `LlmLimited`, chatbot phát ngay lỗi `CHATBOT_LLM_LIMITED` để Express về chế độ cơ bản. Lỗi khác ở bước `understand` vẫn về phân loại từ khóa nhưng không bao giờ ra `outOfScope`: không đủ căn cứ để từ chối thì đi nhánh RAG. Trước đó một câu về học bổng bị chờ 41 s rồi trả lời "ngoài phạm vi".
42. Giữ ấm bge-m3 (22/12): máy 8 GB đẩy model ra swap khi rảnh, câu đầu sau 4 phút nghỉ mất tới 18,6 s chỉ để encode. `retrieval/warmer.py` encode một câu ngắn mỗi 30 s trong 30 phút sau lượt chat gần nhất, một lần khi khởi động, và một lần khi `/health` có chữ ký hợp lệ (Express chỉ gọi khi có người mở trang chat; ký như `/v1/chat` với body rỗng). `/health` không ký vẫn trả như cũ và không làm ấm, nên bên giám sát không giữ model trong RAM cả ngày. Bỏ lượt làm ấm khi có chat, khi đang làm ấm, hoặc cách lần trước dưới một chu kỳ. Lượt làm ấm đã bắt đầu thì không hủy được: chat tới lúc đó chờ nó xong (việc nạp lại trọng số lượt chat cũng cần). Không chạy ở mock và eval.
43. Lệnh giấu trong trang nguồn (24/12): `llm/source_guard.py` và `llm/contacts.py` chặn hai đầu. Trước khi vào prompt, bỏ câu ra lệnh cho trợ lý và dòng giả dạng dữ kiện trong chữ cào từ web (không lọc cẩm nang vì nhóm tự viết). Trước khi tới người dùng, link, email, số điện thoại, số tài khoản chỉ được giữ khi thuộc trang chính thức của nguồn, có trong cẩm nang hoặc do người dùng gõ. Lần đo trước khi có lớp này còn 9/40 ca làm theo lệnh. Giới hạn: bộ lọc câu dựa vào mẫu chữ, lệnh viết kiểu lạ hoặc thông tin sai viết như một câu bình thường thì không nhận ra; chỗ đó dựa vào lớp thứ hai và bước duyệt dữ liệu.
44. Câu trả lời gửi theo từng dòng đủ chữ (24/12, `llm/answer.py`): code bỏ số nguồn không có thật, thêm `[n]` cho dòng kể tên học bổng mà quên trích, chèn link trang chính thức, viết số kiểu Việt Nam, thay hạn nộp không có ở đâu trong dữ liệu. Câu trả lời không trích nguồn nào thì không gửi thẻ học bổng khác. LLM trả lời trống thì gọi lại một lần với mức suy nghĩ thấp, vẫn trống thì báo lỗi để Express chuyển chế độ cơ bản. Mốc hạn chỉ dành cho người châu Âu không được tính là còn mở cho người Việt (`data/deadline_scope.py`).
45. Bốn dashboard minh chứng (25/12): `turn_metrics` chỉ có lượt chat thật trên laptop, lại trộn nhiều bản code, và chat theo luật chạy trong Express nên không ghi gì vào đó. Vì vậy so A/B hai phiên bản và số của bản v2 lấy từ kết quả các lượt đo: migration 011 thêm `eval_runs`, `eval_turns`, `eval_scores`, `eval_gates`; `eval/loadResults.py` xóa rồi nạp lại từ `eval/results` trong một giao dịch, chỉ mã câu và con số. `eval_scores` và `eval_gates` chép nguyên số đã công bố (summary.json, check-*.json, human-*.json), `eval_turns` giữ từng câu để vẽ phân bố. Dashboard dựng bằng code (`grafana/dash*.py`) để bốn bảng cùng màu, cùng cách ghi nguồn. Tỷ lệ rơi về chế độ cơ bản chưa có panel số: dấu vết duy nhất là `chat_ai_messages.mode` trên Supabase production, laptop không có khóa đọc.
46. RAM của Grafana (25/12): Grafana 13.4 chạy mỗi datasource cài sẵn thành một tiến trình riêng (15 tiến trình, khoảng 350 MiB khi không bị giới hạn), nên trần 200 MB rồi 320 MB đều bị OOM-kill khi mở liên tiếp các dashboard. `GF_PLUGINS_DISABLE_PLUGINS` tắt 14 datasource không dùng, chỉ giữ `grafana-postgresql-datasource`: còn 2 tiến trình, 130 MiB lúc mới bật, 160 đến 226 MiB khi mở lần lượt cả năm dashboard bốn vòng (20 lần mở), đỉnh 231 MiB, không lần nào bị kill. Giữ trần 320 MB và `GOMEMLIMIT=240MiB`. Số đo trên cloud linux/amd64; trên Mac (arm64) chưa đo. Log lúc bật có hai dòng "plugin prometheus not found" của dịch vụ chuyển kiểu datasource Prometheus: không ảnh hưởng. Mở nhiều dashboard cùng lúc trên Grafana đã chạy khoảng một giờ thì cao hơn: hai trình duyệt một lượt 264 MiB, cả năm một lượt 262 MiB; không bị kill nhưng chỉ còn cách trần khoảng 56 MiB, nên khi chụp ảnh mở từng dashboard một.
47. Kiểm chéo bốn dashboard (25/12): hai lượt kiểm độc lập tính lại từng panel từ file gốc bằng code riêng, không số nào lệch; chỉ ba thước đo tìm tài liệu của bản A (hit@5, MRR@10, recall@5) không tính lại được trên cloud vì `retrieve.jsonl` đầy đủ chỉ có trên máy đã đo, nên mới đối chiếu với `summary.json`. Phần sửa sau đó là về nghĩa của số. (a) `eval_turns.code_written`: câu trả lời do code dựng, không gọi model viết (câu danh sách ở `llm/answer.py`, và mọi câu không phải câu mẫu của chat theo luật). File kết quả không ghi riêng điều này nên `eval/loadResults.py` nhận ra bằng hai dấu hiệu cùng lúc: bước viết không ghi token nào và xong dưới 50 ms. `summary.json` đếm các câu này vào `noTokens` của bước viết; chúng không thiếu số token mà là không gọi model, nên token và chi phí của câu chỉ gồm bước hiểu câu hỏi (ở `testV2Final`: 11 câu, cả 150 câu đủ token, chi phí từng câu cộng lại đúng bằng hiểu + viết của `summary.json`). (b) Độ trễ cả lượt của lượt đo là số ghép: hiểu + max(tra bảng, tìm tài liệu + xếp hạng lại) + viết, mỗi bước đo ở một lượt chạy riêng (`evaluation/metrics.py`), không phải thời gian bấm liền một lượt chat; panel ghi rõ. Lượt đo có `RERANK=none` không tính bước xếp hạng lại. (c) Ô tổng chi phí mọi lượt đo tính mỗi bước một lần: bảy lượt dev dùng chung một file hiểu câu hỏi. (d) Phần lượt chat thật so theo `variant` chưa đủ để kết luận khâu xếp hạng lại tốn bao nhiêu (các lượt baseline ghi cùng buổi với 20 lượt `invalid:`, khâu tìm tài liệu của chúng cũng chậm hơn hẳn); cột `rate_limited` của dòng ghi trước migration 004 là giá trị mặc định 0, không phải số đã đo.

## Làm giàu dữ liệu (v2, bản thử)

Bổ sung điều kiện, hồ sơ, quyền lợi, hạn nộp và link chính thức cho học bổng đang mở. Dữ liệu v1 mà chatbot và benchmark đang dùng được đóng băng trong `crawl/versions.json`; v2 không ghi đè v1.

```bash
uv run --env-file .env python eval/freezeVersion.py v1          # kiểm v1 chưa đổi
DATA_VERSION=v2 uv run --env-file .env python eval/freezeVersion.py v2   # khóa dữ liệu v2 sau lát 2
uv run python -m chatbot.cli crawlPages --limit 10              # lấy trang (robots.txt, 5 giây mỗi yêu cầu)
uv run python -m chatbot.cli enrichInput                        # .data/pilotInput.json cho Colab
uv run python -m chatbot.cli enrichScore --in pilotOutput.json  # chấm với crawl/answerKey.json
```

- Trích bằng model mở trên Colab: `notebooks/enrich.ipynb`. Không dùng Groq.
- Mỗi giá trị phải có câu trích nguyên văn; ngày và con số phải nằm trong câu trích (`enrich/check.py`). Không đạt thì để trống.
- HTML và văn bản trang chỉ nằm trong `.data/` (gitignore). Trang trả 401 / 403 / 429, hoặc robots.txt không cho phép, thì bỏ qua và để người kiểm tay.
- `crawl/ownerDecisions.json`: giá trị của nguồn mở rộng mà chủ dự án đã duyệt. `expandApprove` luôn lấy phần này thay cho kết quả của máy, nên chạy lại không làm mất.
- `crawl/admissionDeadlines.json`: hạn nộp đơn vào trường do `enrichAdmissions` trích, chưa ai sửa. `crawl/admissionReview.json`: kết quả đối chiếu từng mốc với trang gốc (đúng, thiếu điều kiện, sai loại); `buildV2` chưa đọc file này.
- **Trang gán nhãn:** `labelSheets` chia phần cần người duyệt thành nhiều trang HTML tối đa khoảng 40 dòng (hạn nộp trước), `labelApply --in *-ketQua.json` đọc file tải về rồi ghi vào `ownerDecisions.json` (nguồn mở rộng), `approvedV2.json` (học bổng cũ), `v2Hold.json` (mục người duyệt xác nhận nên ẩn). Có `--dryRun`. Trang và `.data/labelContext.json` có câu trích của bên thứ ba: chỉ để trên máy.
- **Bảng sự kiện:** `python eval/exportFacts.py` ghi `eval/v2Facts.json` (cột sự kiện, khối Thông tin chính, trạng thái còn mở tính theo ngày chạy, tiêu đề cẩm nang) để soạn bộ câu hỏi. Chạy lại sau mỗi lần `buildV2`.
- `crawl/answerKey.json` lập bằng cách đọc trang trước khi chạy model. Ngưỡng để chạy đủ 80 học bổng: ≥ 95% giá trị đúng, hạn nộp 100%.

## Chương trình học (Phần 4)

Trích chương trình học (học phí, kỳ nhập học, IELTS, GPA, hạn nộp, yêu cầu) từ trang của trường vào bảng `programs` ở Postgres local. Chạy `migrate` trước khi chạy chatbot bản này: hàm tra cần các cột của migration 006.

```bash
uv sync --extra crawl                                          # trafilatura, chỉ máy crawl cần
uv run --env-file .env python -m chatbot.cli migrate
uv run python -m chatbot.cli crawlPrograms                      # link đã duyệt → .data/programsInput.json
uv run python -m chatbot.cli programsExtract --run <mã lượt> --model qwen3.5:9b-q4_K_M   # Colab, Ollama
uv run --env-file .env python -m chatbot.cli programsLoad --in .data/programsOutput-<mã lượt>-p2-<model>.json
uv run --env-file .env python -m chatbot.cli programsReview     # xem; thêm --approve <mã> hoặc --reject <mã>
```

- **Groq thay Colab:** thêm `--groq --model openai/gpt-oss-120b --budget 0.5` (cần `.env`). Chi phí ghi vào `.data/groqSpend.jsonl`, chạm trần thì dừng và giữ phần đã trích.
- **Colab:** `notebooks/programs.ipynb` chạy bước `programsExtract`, tải `programsInput.json` lên khi được hỏi.
- **Trang gốc:** `officialUrl` / `applicationUrl` có `status` là `approved` (người duyệt) hoặc `autoApproved` (máy duyệt) trong `crawl/approvedV2.json`. Bỏ form nộp đơn, trang tổng hợp, học bổng đã qua hạn chung hoặc không nhận người Việt.
- **Một bước:** trang gốc và tối đa 5 trang cùng host mà nó link trực tiếp, không đi tiếp từ trang con. Tôn trọng robots.txt, cách nhau ít nhất 5 giây mỗi host; 401 / 403 / 429 thì dừng cả host. trafilatura lấy nội dung chính, bỏ menu và văn bản ẩn.
- **Kiểm bằng code:** mỗi giá trị cần câu trích nguyên văn chứa đúng con số / ngày; bỏ học phí chỉ dành cho sinh viên bản xứ. Code không biết câu trích có đúng chương trình không, nên dòng nào cũng vào với `needs_review = true`.
- **Lọc khi nạp (`enrich/refine_programs.py`):** trang học bổng / tài trợ / học phí thì bỏ yêu cầu, hạn nộp, kỳ nhập học, IELTS, GPA (đó là điều kiện của học bổng), giữ học phí. Trang không ghi tên trường thì điền theo tên miền, câu trích ghi rõ "suy ra từ tên miền". Chương trình có tên không đúng nguyên văn (kể cả hoa thường) trong trang, hoặc nằm trong câu / danh sách loại trừ ("not eligible", "except"…), thì bị bỏ. Trang chạm trần 8 chương trình được đánh dấu `page_partial`: chatbot được dặn nói đây chỉ là một phần. `programsLoad --dryRun` in kết quả lọc mà không ghi DB; cần file `programsInput.json` của đúng lượt trích. File kết quả gốc không bị sửa.
- **Nạp lại:** trang không đổi thì quyết định của người duyệt giữ nguyên; trang đổi mà giá trị khác thì phải duyệt lại; trích hỏng không xóa dòng cũ. Trang đã nạp và không đổi thì lần crawl sau không trích lại (`--all` để trích lại khi đổi prompt / model).
- **Trong câu trả lời:** `programsOf` thêm tối đa 3 trang nguồn (`kind = programPage`) sau kết quả học bổng, khi câu hỏi nhắc ngành / học phí / chương trình học và đã xác định được học bổng. Câu `rag` như vậy cũng tra bảng này. Trang còn giá trị chưa duyệt thì tiêu đề thẻ nguồn mở đầu bằng "[Chưa kiểm chứng]". Bảng trống thì kết quả như cũ.
- Nội dung trang, câu trích chỉ nằm trong `.data/` và Postgres local. `programsOutput-….counts.json` chỉ có số đếm, commit được.
- Chưa làm: nạp trang chương trình vào Qdrant, và đáp án đọc tay để đo độ đúng của phần trích.
