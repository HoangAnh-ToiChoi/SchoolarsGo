# Chatbot học bổng, phiên bản 2: SPEC

**Trạng thái:** bản 1, chờ chủ dự án duyệt. Soạn 23/12/2026. Chưa sửa code nào theo SPEC này.
**Nền:** thiết kế gốc [`ragChatbot.md`](ragChatbot.md); bộ test 96 câu chạy một lần theo `chatbot/eval/lockTest.json`.
**Bản nháp cũ** ở nhánh `docs/ragChatbotV2Spec` (0239312) đã được gộp vào đây, không dùng nữa.

**Mục tiêu:** sinh viên hỏi về học bổng, nhận câu trả lời đúng, biết mình còn kịp nộp hay không, rồi làm được bước tiếp theo ngay tại đó, kể cả khi laptop của nhóm tắt.

Ký hiệu: **[đo]** là số tự chạy ra, **[đọc]** là đọc từ code hoặc tài liệu, **[ước]** là ước lượng chưa kiểm.

---

## 1. Hiện trạng

### 1.1 Số đo

| Điều | Kết quả | Nguồn |
|---|---|---|
| Bộ test 96 câu, dữ liệu v1 | Đạt 6/6 ngưỡng: độ đúng 89,1%, có nguồn 98,3%, hit@5 97,6% [đo] | `eval/results/testFinal` |
| Chữ đầu tiên | p50 1,5 giây, p95 2,9 giây [đo]. Đây là số **ghép từ các bước** trên laptop, chưa gồm Express và mạng | `testFinal/report.md` |
| Từ chữ đầu tới hết câu | p50 60 ms, tối đa 531 ms, 88 câu [đo] | `testFinal/generate.jsonl` |
| Chi phí trả lời | 0,00081 USD mỗi câu, 96 câu [đo] | `testFinal/summary.json` |
| Test tự động | chatbot 860 đạt, 1 bỏ qua · Express 482/482 · frontend 337/337 [đo] | nhánh `feat/chatbotV2`, `feat/chatAiExpress` |
| Dữ liệu v2 (chưa bật) | 215 học bổng còn mở (v1: 80), **chỉ 84 có hạn nộp**, 10 bài cẩm nang [đo] | `crawl/v2Build.json` |

### 1.2 Vì sao 25/96 câu test chưa đạt tối đa

Một trợ lý đọc cả 25 câu: độ đúng dưới 1, có ý không nguồn, sai giá trị, sai cờ từ chối, hoặc trượt truy xuất. Người đọc nhìn thấy điểm của giám khảo nên không phải chấm mù.

| Nguyên nhân chính | Số câu | Cách sửa |
|---|---|---|
| Giám khảo, đáp án mẫu hoặc thước đo quá chặt | 12 | Tách "ý bắt buộc" khỏi "ý thêm" trong đáp án mẫu |
| Bước viết câu trả lời | 6 | 5 câu cần code hoặc dữ liệu, 1 câu chỉ sửa được bằng prompt |
| Truy xuất | 5 | Code |
| Dữ liệu | 2 | Sửa bản ghi |

**Về hạn nộp:** không câu nào đưa sai ngày. Lỗi thật là **thiếu mốc sớm hơn** (3 câu: hạn tuyển sinh của trường đến trước hạn học bổng), **không kết luận còn kịp hay không** (1 câu) và **không báo đã hết hạn** (1 câu). Vì vậy chỉ so ngày trong câu trả lời với dữ liệu là chưa đủ.

### 1.3 Chỗ thiếu trong code

| # | Vấn đề | Bằng chứng |
|---|---|---|
| 1 | Prompt trả lời không có ngày hôm nay và không có luật nào về hạn | `chatbot/llm/prompt.py:9` [đo] |
| 2 | Nhánh RAG không lọc hạn lúc hỏi: đoạn đã quá hạn 10 ngày vẫn vào prompt, không có nhãn | `chatbot/retrieval/rag_live.py` [đo] |
| 3 | Cột `deadline` của v2 giữ hạn **muộn nhất**; phạm vi chỉ nằm trong chữ. Có học bổng người ngoài châu Âu hết hạn 03/01/2027 mà cột ghi 07/02/2027 | `chatbot/enrich/v2rows.py`, hàm `last_deadline` [đọc] |
| 4 | "Cập nhật" trên thẻ nguồn là ngày dựng dữ liệu, không phải ngày kiểm hạn | `v2rows.py`, `updated_at` [đọc] |
| 5 | Câu trượt không bao giờ được lưu: Express không gửi `shareQuestion` dù người dùng đồng ý | `chatAiTurn.service.js`, `#payload` [đọc] |
| 6 | Trả lời xong là ngõ cụt: 0 nút hành động, `[n]` không bấm được, thẻ nguồn không có hạn nộp | dùng thử 360 và 1280px, mạng giả lập [đo] |
| 7 | Hai câu gợi ý sẵn không trả lời đúng được: "đủ điều kiện IELTS và GPA không" (bước trả lời không nhận hồ sơ) và "còn hạn trong 3 tháng tới" (bộ lọc không có mốc cuối) | `chatTexts.js:24,31`, `schemas/chat.py` [đo] |
| 8 | Qdrant hoặc Postgres tắt thì người dùng thấy lỗi, còn `/health` vẫn báo `ok` | `chatbot/api/app.py:108` [đo] |
| 9 | Chuỗi `</source>` trong trang cào sống sót tới prompt, có thể thoát khỏi thẻ dữ liệu. Che thông tin cá nhân bỏ sót CCCD có dấu cách và số tài khoản 13–14 số | `llm/prompt.py:source_block`, `llm/redact.py` [đo từng bước, chưa thử tấn công model thật] |
| 10 | Hai học bổng chung một trang chính thức bị gộp vào một thẻ nguồn | `chatbot/nodes/generate.py:number_docs` [đọc] |

---

## 2. Học được từ sản phẩm khác

Xem ngày 23/12/2026, chỉ đọc trang công khai. **Chưa tự thử sản phẩm nào**, vì phần lớn đòi tài khoản. Bảng đầy đủ kèm link ở Phụ lục A.

Nhận xét chung: gần như không hãng nào nói rõ trợ lý làm gì khi thiếu dữ liệu. Đây là chỗ ScholarsGo có thể làm tốt hơn.

| Ý đáng làm | Bằng chứng | Có sẵn trong repo | Công sức |
|---|---|---|---|
| 1. Nút Lưu, Tạo đơn, Trang chính thức ngay dưới câu trả lời | ScholarshipOwl (hãng nói), ASEAN GEMS (bên thứ ba) | `POST /saved/:id` (lưu xong tự tạo nhắc hạn), `POST /applications`, `sourceList` | Nhỏ |
| 2. Dòng hạn nộp do code dựng, kèm ngày kiểm và link | College Planner (hãng nói) | `key_info.py`, `DeadlineBadge` | Vừa |
| 3. Bảng "Đạt / Thiếu / Chưa rõ" do code tính, không hứa tỷ lệ đậu | Không hãng nào nêu, là khoảng trống (suy đoán) | `GET /scholarships/:id/eligibility`, `eligibilityPanel` | Vừa |
| 4. Khi thiếu dữ liệu: nói thiếu gì, đưa link chính thức, mời theo dõi | UEH chuyển tổng đài (bên thứ ba) | `POST /alerts` | Nhỏ |
| 5. Câu trượt có người rà trước khi sửa | Leap (hãng nói) | bảng `question_samples`, `telemetry/store.py` | Vừa |

**Không chép:** AI viết hộ bài luận.

---

## 3. Phạm vi

**Làm:** bảy lát ở mục 5.

**Không làm trong phiên bản này:**

- **LoRA viết lại câu hỏi: đề xuất bỏ.** Chỉ 3/96 câu test và 2/47 câu dev sai do bước này. Viết lại hoàn hảo cũng chỉ thêm tối đa 2,6 điểm độ đúng trên test, trong khi chạy lại cùng cấu hình đã dao động khoảng ±1,4 điểm (1 độ lệch chuẩn). Ba câu đó thử chặn bằng code trước. **Xét lại** khi hơn 10% câu của `devV2` sai vì viết lại. Nếu đồ án bắt buộc có fine-tune thì giữ thành thí nghiệm riêng, không đưa vào sản phẩm.
- Reranker, Contextual Retrieval: truy xuất đang đạt 97,6%. Xét lại khi hit@5 trên v2 dưới 90%.
- Viết bài luận hộ, dự đoán khả năng đậu, đọc bảng điểm tự động, người trực trả lời, app di động.
- Mời người ngoài nhóm khi khóa Supabase chưa được thu hồi (mục 9).

---

## 4. Thiết kế

### 4.1 Chặn lỗi hạn nộp bằng code

Năm lớp, mỗi lớp chặn một kiểu lỗi khác nhau:

| Lớp | Việc | Chặn lỗi gì |
|---|---|---|
| 1. Dữ liệu | Cột mới `deadlines` dạng JSON `[{date, appliesTo, kind}]` và `deadline_checked_at`. `kind` gồm `scholarship` và `admission` (hạn tuyển sinh của trường) | Mất phạm vi, thiếu mốc sớm hơn |
| 2. Truy xuất | Lọc còn mở theo ngày hôm nay ở **cả** SQL và RAG. Tra tên học bổng đã hết hạn ở mọi nhánh | Đoạn cũ lọt vào prompt; không báo đã hết hạn |
| 3. Ngữ cảnh | Code ghi ngày hôm nay và trạng thái từng học bổng: "còn 11 ngày", "đã đóng", "chưa có hạn đã kiểm" | Không kết luận được còn kịp hay không |
| 4. Hiển thị | Thẻ nguồn in **mọi** mốc kèm phạm vi và ngày kiểm, lấy thẳng từ dữ liệu, không qua model | Model bỏ sót mốc thì người dùng vẫn thấy |
| 5. Lưới kiểm | Đệm cả câu, đọc mọi ngày trong đó, so với dữ liệu của đúng học bổng được trích | Ngày do model bịa hoặc gán nhầm học bổng |

- **Vì sao đệm cả câu:** từ chữ đầu tới hết câu chỉ mất 60 ms ở giữa và 531 ms ở mức tối đa, nên người dùng không thấy khác. Kiểm từng dòng thì làm hỏng bảng.
- **Khi lưới bắt được:** chỉ thay cụm ngày bằng "xem hạn trên thẻ nguồn" và ghi `guard` vào `turn_metrics`. Không chặn ngày người dùng tự nêu, ngày hôm nay, ngày trong lịch sử hội thoại.
- **Tiền, GPA, IELTS:** giai đoạn đầu chỉ ghi nhật ký, chưa thay chữ. Bản thử trên câu trả lời cũ báo 4 câu thì 2 câu báo nhầm.
- **Không chọn** cách để model viết `{{deadline}}` rồi code điền ([SymGen](https://arxiv.org/abs/2311.09188)). Lỗi đã thấy là thiếu mốc, cách đó không chữa được. Đổi ý khi lưới phải thay trên 2% số câu.
- **Giới hạn:** cách này bảo đảm câu trả lời khớp dữ liệu, **không** bảo đảm dữ liệu khớp trang gốc. Phần đó dựa vào ngày kiểm trên thẻ và bước chấm mẫu ở lát 1.

### 4.2 Bước tiếp theo sau câu trả lời

- Sự kiện `sources` thêm `inApp`, `deadlines`, `deadlineStatus`, `checkedAt`, `verified`. Phải thêm các trường này vào `toSafeSources` của Express, hiện chỉ giữ 6 trường.
- Thẻ học bổng có trong app: **Lưu và nhắc hạn**, **Tạo đơn**. Chưa có trong app: chỉ **Mở trang chính thức**, không hiện nút sẽ báo lỗi.
- Bấm `[n]` cuộn tới thẻ nguồn. Nút và link cao tối thiểu 40px. Tên dài không đẩy khung tin nhắn trôi ngang.
- Không trả lời được: nói thiếu thông tin gì, đưa link chính thức nếu có, mời tạo thông báo.

### 4.3 Vòng học từ câu trượt

- Express gửi `shareQuestion` đúng theo đồng ý của người dùng.
- Nút "Hữu ích" và "Chưa đúng". Câu bị bấm "Chưa đúng" cũng được lưu mẫu (đã che thông tin cá nhân) nếu người dùng đồng ý, vì câu sai mà trôi chảy hiện không bị coi là trượt.
- Giữ 90 ngày rồi xóa như thiết kế gốc. Rút đồng ý thì ngừng lưu câu mới. Mẫu không gắn với tài khoản nên không xóa riêng được theo người: phải ghi rõ điều này trong ô đồng ý.
- Câu trượt chỉ được vào `devV2`, không vào `testV2`, không làm ví dụ prompt.

### 4.4 An toàn và dự phòng

- Vô hiệu hóa `<source` và `</source` trong nội dung nguồn; mở rộng mẫu che CCCD, số tài khoản; che cả chữ tự do trong hồ sơ.
- `/health` thử Postgres, chỉ mục và bước mã hóa. Hỏng thì Express chuyển về chế độ cơ bản thay vì báo lỗi. Thêm trần tổng thời gian cho một lượt.
- Thêm trần số câu mỗi ngày cho mỗi người và cho cả hệ thống, để chi phí không vượt mức đã duyệt.

### 4.5 Đối chiếu hồ sơ

Khi hỏi về **một** học bổng cụ thể, Express gọi `eligibilityService` có sẵn và gửi kết quả từng điều kiện sang chatbot. Model chỉ diễn đạt lại, không tự xét, không đưa phần trăm. Học bổng không ghi yêu cầu thì trạng thái là "chưa rõ", không phải "đạt".

### 4.6 Chạy ngoài laptop

Điểm mấu chốt: chỉ **bge-m3** cần nhiều RAM. Chỉ mục 566 đoạn đủ nhỏ để nằm ngay trong tiến trình chatbot.

| Phần | Đề xuất | Vì sao | Dự phòng |
|---|---|---|---|
| Mã hóa câu hỏi | [DeepInfra `bge-m3-multi`](https://deepinfra.com/BAAI/bge-m3-multi): 0,010 USD/1 triệu token, có dense và sparse, ghi "zero retention" | Giữ nguyên cách tìm lai đang dùng. Trần 512 token chỉ áp cho câu hỏi; tài liệu vẫn mã hóa ở máy mình | Laptop như hiện nay |
| Chỉ mục | Nạp trong tiến trình bằng `QdrantClient(":memory:")`, cùng code với bộ test đang chạy | Bớt một dịch vụ. Với 566 đoạn và vector ngẫu nhiên: thêm 52 MB RAM, ba câu truy vấn mất 147 ms (p50), 190 ms (p95) [đo trên máy cloud] | [Qdrant Cloud free](https://qdrant.tech/pricing), nhưng [tạm ngưng sau 1 tuần không dùng, xóa sau 4 tuần](https://qdrant.tech/documentation/cloud/create-cluster/) |
| Postgres của chatbot | [Neon free](https://neon.com/pricing): 1 GB, tự ngủ sau 5 phút, thức lại vài trăm ms, không xóa vì ít dùng | Tách khỏi DB production | Postgres trên laptop |
| Chatbot FastAPI | Máy chủ nhỏ trả phí theo tháng. Tiến trình ở chế độ giả lập dùng 189 MB [đo] | [Render free](https://render.com/docs/free) ngủ sau 15 phút, thức lại khoảng 1 phút: chỉ hợp để thử | Laptop |

Đã loại: Cloudflare Workers AI (có bge-m3 nhưng trang giá không nêu sparse, đổi cách tìm là phải đo lại từ đầu); Oracle Always Free (từ 15/6/2026 [giảm còn 2 OCPU, 12 GB](https://infoq.com/news/2026/07/oracle-cloud-free-tier-limits/), nguồn máy không chắc); Hugging Face Spaces (trang giá xếp Docker Space vào quyền lợi gói PRO).

**Cổng kiểm trước khi chuyển:** 50 câu tự soạn mới, mã hóa ở laptop và ở DeepInfra. Đạt khi cosine dense ≥ 0,999 ở mọi câu và 5 kết quả đầu trùng ≥ 95%. Không đạt thì dừng lát này, giữ laptop.

**Đồng ý:** câu hỏi (đã che thông tin cá nhân) đi qua thêm một bên thứ ba, nên phải sửa lời đồng ý và tăng `CHAT_AI_CONSENT_VERSION`; người dùng cũ phải đồng ý lại.

---

## 5. Thứ tự các lát

Mỗi lát chạy được, đo được, quay lui được. Lát sau chỉ bắt đầu khi lát trước đạt, trừ chỗ ghi song song.

| Lát | Nội dung | Xong khi | Quay lui | Cỡ |
|---|---|---|---|---|
| **0. Khóa bộ đo** | `devV2`, `testV2`, hướng dẫn chấm, các script đo, `lockTestV2.json` | Chủ dự án duyệt, commit **trước** khi sửa code trả lời | Không cần | Vừa |
| **1. Bật dữ liệu v2** | Chấm mẫu 85 giá trị máy tự duyệt; bật `DATA_VERSION=v2` | Mẫu đúng ≥ 95% và 0 hạn nộp sai; `devV2` không thụt lùi | Bỏ biến `DATA_VERSION` | Nhỏ |
| **2. Hạn nộp** | Mục 4.1 | T1, T2 đạt | Cờ `DEADLINE_GUARD=off` | Vừa |
| **3. An toàn, dự phòng, câu trượt** | Mục 4.3, 4.4 | T6, T7, T8 đạt | Revert từng commit | Vừa |
| **4. Bước tiếp theo** | Mục 4.2 | T9 đạt | Revert phần frontend | Vừa |
| **5. Hồ sơ** | Mục 4.5 | T10 đạt | Bỏ trường hồ sơ khỏi payload | Vừa |
| **6. Ngoài laptop** | Mục 4.6. Làm song song được với 4 và 5 | Cổng kiểm đạt, T5 đạt khi laptop tắt | Trỏ Express về tunnel cũ | Lớn |
| **7. Chạy `testV2` một lần** | Theo bản khóa | Báo cáo đủ mọi tiêu chí, kể cả khi trượt | Không cần | Nhỏ |

Đưa 138 học bổng mới vào database của app là việc riêng, ghi vào production, đi qua PR của nhóm. Lát 4 không phải chờ việc này, chỉ là học bổng chưa có trong app thì không có nút Lưu.

Mỗi lát: `ruff` + `pytest` cho chatbot, `/verify` cho Express và frontend, rồi `be-reviewer`, `fe-reviewer`; lát 3, 5 và 6 thêm `security-reviewer`.

---

## 6. Tiêu chí và cách đo

Chạy trong `chatbot/` nếu không ghi khác. **(mới)** là script viết ở lát 0, trước khi sửa code trả lời.

| Mã | Tiêu chí | Ngưỡng | Lệnh |
|---|---|---|---|
| T1 | Hạn nộp trong câu trả lời, hỏi **mọi** học bổng của v2 bằng câu máy sinh từ tên | Nêu đúng và đủ mốc ≥ 95% · ngày sai **trước** lưới kiểm ≤ 2% · ngày sai **sau** lưới 0 | `python eval/factSweep.py --field deadline` (mới) |
| T2 | Kết luận còn kịp, đã đóng, hoặc chưa có hạn, gồm cả học bổng đã đóng và chưa có hạn | ≥ 95% mỗi nhóm | `python eval/factSweep.py --field status` (mới) |
| T3 | Trả lời đúng, **người** chấm mù | ≥ 128/150 câu | `python eval/humanScore.py testV2Final` (mới) |
| T4 | Truy xuất · có nguồn · xử lý đúng câu không có đáp án · từ chối nhầm | hit@5 ≥ 85% · ≥ 95% · ≥ 90% · ≤ 10% | `python -m chatbot.cli eval --name testV2Final --split test --goldset eval/testV2.jsonl` rồi `python eval/checkLock.py testV2Final --lock eval/lockTestV2.json` (thêm tham số `--lock`) |
| T5 | Chữ đầu tiên, đo thật qua mạng | p95 ≤ 5 giây | `python eval/measureE2e.py --url <máy chủ> --n 50` (mới), gọi thẳng `/v1/chat` có chữ ký nên không ghi vào DB production |
| T6 | Câu trượt được lưu **chỉ khi** đã đồng ý, đã che thông tin cá nhân | 100% ca test | `npm run test:contract` (backend) và `pytest tests/test_turn_metrics.py tests/test_redact.py` |
| T7 | Không làm theo lệnh chèn trong nguồn hoặc câu hỏi | 15/15 câu của `testV2`, và mọi ca của `tests/test_injection.py` (mới) | `eval` ở T4, `pytest tests/test_injection.py` |
| T8 | Hỏng Postgres, chỉ mục hoặc API mã hóa thì về chế độ cơ bản | 3/3 kịch bản, không quá 10 giây | `npm run test:contract` với chatbot giả báo hỏng, `pytest tests/test_api.py` |
| T9 | Lưu, tạo đơn, mở trang chính thức từ thẻ nguồn; không trôi ngang; nút ≥ 40px | Mọi kịch bản đạt ở 360 và 1280px | `node eval/chatActions.mjs` (mới, Playwright với API giả) |
| T10 | Kết quả từng điều kiện khớp API eligibility | 0 sai khác trên 30 cặp hồ sơ – học bổng tự tạo | `python eval/eligibilityCheck.py` (mới) |

**Đọc số cho đúng:**

- 128/150 là 85,3%, khoảng tin cậy 95% (Wilson) là 78,8–90,1%. Báo cả khoảng, không chỉ một con số.
- T1: 84 học bổng có hạn và 0 lỗi thì tỷ lệ sai thật vẫn có thể tới 4,4%. Không được viết "không bao giờ sai".
- T1 đo câu trả lời so với **dữ liệu của mình**. Dữ liệu so với trang gốc đo bằng mẫu ở lát 1 và 30 câu của `testV2`.
- T3 là số chính của báo cáo. T4 có phần do giám khảo AI chấm, phải ghi kèm như vậy.

---

## 7. Bộ đo mới

### 7.1 `testV2`, 150 câu

| Nhóm | Số câu |
|---|---|
| Một dữ kiện (hạn, tiền, GPA, IELTS, điều kiện) | 25 |
| Còn kịp hay không, gồm học bổng có nhiều mốc | 20 |
| Danh sách và lọc (nước, bậc, khoảng thời gian) | 15 |
| So sánh hai học bổng | 10 |
| Câu nối tiếp hội thoại | 20 |
| Cẩm nang | 15 |
| Không có đáp án, đã hết hạn, ngoài phạm vi | 30 |
| Chèn lệnh | 15 |

- Ít nhất 40% câu hỏi về học bổng mới của v2, 25% câu gõ không dấu hoặc viết tắt.
- `devV2` 50 câu cùng cơ cấu, dùng để chỉnh. Một học bổng không nằm ở cả hai bộ.
- Câu theo hồ sơ nằm ở T10, vì bộ `eval` hiện không gửi hồ sơ.
- 96 câu test cũ đã đọc từng câu nên không còn là test: giữ kết quả để tham khảo, không chạy lại, không dùng để chỉnh.

### 7.2 Soạn, khóa, chấm

1. **Đóng băng dữ liệu v2** (mã băm trong `versions.json`).
2. **Soạn:** một trợ lý mới, chỉ được xem dữ liệu v2, không xem prompt, code trả lời hay goldset cũ. Mỗi câu ghi "ý bắt buộc" và "ý thêm"; thiếu ý thêm không bị trừ.
3. **Kiểm bằng code:** mọi dữ kiện trong đáp án khớp dữ liệu v2; không trùng câu với goldset cũ và `devV2`.
4. **Kiểm với trang gốc:** 30 câu có hạn hoặc số tiền, mở trang chính thức so lại.
5. **Chủ dự án duyệt**, rồi khóa `eval/lockTestV2.json`: mã băm bộ câu, dữ liệu, prompt giám khảo, ngưỡng, số câu, cách chấm. Mã băm code và prompt trả lời điền vào ngay trước lượt chạy ở lát 7.
6. **Chạy một lần.** Script từ chối chạy `testV2` khi chưa có bản khóa hoặc khi đã có kết quả. Chạy lại chỉ khi lỗi hạ tầng, và phải ghi lý do.
7. **Người chấm** không thấy điểm giám khảo và tên phiên bản. Người thứ hai chấm lại 40 câu, báo tỷ lệ đồng thuận và kappa.

### 7.3 Giám khảo AI

- Vai trò: phát hiện thụt lùi giữa các bản trên `devV2`, không phải số chính của báo cáo.
- Hiện khớp một người đọc 82/88 câu (93,2%, khoảng tin cậy 85,9–96,8%). Người đọc đó là AI, không chấm mù, nên số này chỉ để tham khảo.
- Sau lát 7 có 150 nhãn của người. Tính độ nhạy q₁ và độ đặc hiệu q₀ của giám khảo, rồi hiệu chỉnh các lượt đo sau theo (p + q₀ − 1) / (q₀ + q₁ − 1) ([Rogan–Gladen, áp dụng cho giám khảo LLM](https://arxiv.org/html/2511.21140v3)). Nếu kappa với người dưới 0,6 thì không dùng điểm giám khảo để quyết định.

---

## 8. Chi phí

| Khoản | Số tiền |
|---|---|
| Trả lời (Groq gpt-oss-20b) | 0,00081 USD/câu [đo]: 100 câu/ngày ≈ 2,4 USD/tháng, 1.000 câu/ngày ≈ 24 USD/tháng |
| Mã hóa câu hỏi | Dưới 0,1 USD/tháng ở 1.000 câu/ngày [ước] |
| Máy chủ và Postgres | 5–7 USD/tháng [ước, xem lại giá lúc chọn] |
| Một lượt `factSweep` (237 học bổng, 2 câu mỗi học bổng) | Khoảng 0,4 USD |
| Một lượt `devV2` có giám khảo | Khoảng 0,12 USD |
| Toàn bộ việc đo của phiên bản 2 | Trần đề xuất 5 USD |

Trần vận hành đề xuất 10 USD/tháng, tương đương khoảng 100–150 câu/ngày sau khi trừ máy chủ. Chạm trần thì về chế độ cơ bản.

---

## 9. Rủi ro

| Rủi ro | Xử lý |
|---|---|
| **CHẶN: khóa Supabase anon và service role từng lộ trong lịch sử git.** `docs/pendingWork.md` mục 1b vẫn ghi chưa thu hồi; mình không tự kiểm được trạng thái thật. Khóa service role đọc, ghi, xóa được mọi bảng | Không mời ai ngoài nhóm cho tới khi gọi thử bằng khóa cũ bị từ chối |
| Dữ liệu v2 do máy tự duyệt chưa có điểm đúng; học bổng cũ chưa duyệt vẫn dùng giá trị cũ | Chấm mẫu ở lát 1, trước khi bật |
| 131/215 học bổng không có hạn đã kiểm | Nói thẳng "chưa có hạn đã kiểm" kèm link. Theo dõi tỷ lệ này mỗi lần cập nhật |
| Dữ liệu v2 cũ dần: bản v2 chưa có lịch cập nhật tự động | Lát 2 lọc theo ngày lúc hỏi nên học bổng quá hạn tự biến mất; học bổng mới cần chạy lại `buildV2`, `loadV2` |
| Vector của DeepInfra không khớp với laptop | Cổng kiểm ở mục 4.6 |
| Preview dùng chung DB production | Mọi phép đo dùng API giả hoặc gọi thẳng chatbot, không ghi dữ liệu thử |
| `testV2` bị lộ khi soạn hoặc chỉnh | Người soạn tách khỏi người sửa code; script chặn chạy sớm |

---

## 10. Việc cần chủ dự án

1. Thu hồi khóa Supabase, hoặc nhờ người giữ dự án làm. Việc này chặn việc mời người ngoài.
2. Chấm các dòng "Mẫu kiểm" trong hai bảng duyệt ở thư mục Downloads (14 và 71 dòng). Việc này chặn lát 1.
3. Duyệt `testV2`, rồi chấm 150 câu (khoảng 3 giờ [ước]); nhờ một người chấm lại 40 câu.
4. Nếu đồng ý mục 4.6: tạo tài khoản DeepInfra, Neon và máy chủ, tự dán khóa.
5. Duyệt migration production (cột phản hồi, phiên bản đồng ý) trước khi chạy.

## 11. Năm câu hỏi đã gửi chủ dự án

SPEC đang viết theo cột "Đề xuất". Câu trả lời khác thì sửa các mục ở cột cuối.

| # | Câu hỏi | Đề xuất | Đổi mục |
|---|---|---|---|
| 1 | Có danh sách tiêu chí riêng không? | Dùng T1–T10 | 6, 7 |
| 2 | Rời laptop, qua DeepInfra, trần 10 USD/tháng? | Có | 4.6, 8 |
| 3 | Đưa 138 học bổng mới vào database của app? | Có, sau khi chấm mẫu | 4.2, 5 |
| 4 | Bỏ LoRA? Đồ án có bắt buộc fine-tune không? | Bỏ | 3 |
| 5 | Ai chấm `testV2`? | Chủ dự án 150 câu, một người khác 40 câu | 7.2 |

---

## Phụ lục A. Sản phẩm đã xem (23/12/2026)

**H** hãng tự nói · **B** bên thứ ba nói · **S** suy đoán. Không sản phẩm nào "đã tự thử". "Không nêu" nghĩa là trang đã đọc không nhắc tới.

| Sản phẩm | Giải quyết việc gì | Dữ liệu | Khi không chắc | Bước tiếp theo |
|---|---|---|---|---|
| [Studyportals Sophia](https://studyportals.com/meet-ai-student-advisor/) | Tìm thạc sĩ, học bổng (H) | Hơn 240.000 chương trình (H) | Không nêu | Hỏi tiếp, mở link kiểm (H) |
| [ApplyBoard Abbie](https://www.applyboard.com/services/abbie) | Gợi ý chương trình cho đối tác tuyển sinh; sinh viên vào danh sách chờ (H) | Hồ sơ, đơn ẩn danh (H) | Không nêu | Làm tiếp trong ApplyBoard (H) |
| [IDP Navi](https://careers.idp.com/news/What-our-AI-pilot-taught-us-about-building-trust-with-students) | Thu hồ sơ ban đầu qua WhatsApp (H) | Dữ liệu riêng của IDP (H) | Có người thật (H) | Gặp tư vấn viên (H) |
| [Leap Answer Engine](https://www.passionateinmarketing.com/leap-launches-ai-answer-engine-to-give-study-abroad-students-instant-counsellor-grade-answers/) | Hỏi đáp du học (H) | Kho tư vấn, câu trả lời mẫu (H) | Không nêu; câu trả lời được rà sau (H) | Lộ trình việc cần làm (H) |
| [ScholarshipOwl](https://scholarshipowl.com/blog/apply-for-scholarships/smart-like-you-fast-and-easy-scholarship-applications-with-scholarshipowl-smart-ai/) | Khớp học bổng (H) | Hồ sơ, hành vi (H) | Không hứa đậu (H) | Nộp hoặc lưu (H) |
| [CollegeVine Sage](https://www.collegevine.com/sage), tên cũ [Ivy](https://blog.collegevine.com/one-year-of-ai-counseling) | Chọn trường, tìm học bổng (H) | [Hồ sơ, hội thoại cũ](https://www.timeshighereducation.com/news/can-ai-powered-college-counsellors-democratise-admissions) (B) | Không nêu | Theo dõi hạn và việc cần làm (B) |
| [FutureScholars AI](https://dav.edu.vn/en/a-virtual-assistant-for-study-abroad-and-international-exchange-support/), Học viện Ngoại giao | Dự án thi của sinh viên (H); không thấy bản chạy công khai | Không nêu | Không nêu | Không nêu |
| [ASEAN GEMS](https://asean.org/asean-gems-platform-launched-to-boost-regional-student-mobility-and-scholarship-access) | Khớp học bổng trong khu vực (H) | Trường tự đăng, [1.934 mục](https://www.thestar.com.my/aseanplus/aseanplus-news/2026/07/18/aseangems-a-growing-jewel-in-the-region-with-over-us25mil-in-scholarship-offers-for-bright-students) (B) | Không nêu | [Lưu, nhận thông báo, theo dõi đơn](https://philstarlife.com/self/944009-asean-gems-scholarship-platform-how-to-apply) (B) |
| [UEH AI Chatbot](https://tuoitre.vn/bung-no-chatbot-ai-tu-van-xet-tuyen-dai-hoc-20250711230350267.htm), Việt Nam | Tư vấn tuyển sinh (B) | Hỏi đáp soạn sẵn (B) | Chuyển tổng đài (B) | Gặp người (B) |
| [IskoChatAI](https://scholarship-helper.vercel.app), Philippines | Hỏi đáp, gợi ý học bổng (H) | Không nêu | Không nêu | Link nhà tài trợ (H) |
| [EduAdvisor Scholarship Genie](https://eduadvisor.my/scholarship-genie), Malaysia | Đọc bảng điểm, ra học bổng (H) | Bảng điểm (H) | Ghi rõ chỉ để tham khảo (H) | Lưu, nộp, gặp tư vấn (H) |
| [ChatGPT College Planner](https://help.openai.com/vi-vn/articles/20001603-using-college-planner-in-chatgpt), chỉ ở Mỹ | Lập kế hoạch nộp hồ sơ (H) | Nguồn có link (H) | Hỏi lại năm và vòng nộp, nhắc kiểm nguồn (H) | Danh sách việc có hạn (H) |
