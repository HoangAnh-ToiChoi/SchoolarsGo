# Chatbot học bổng, phiên bản 2: SPEC

**Trạng thái:** bản 2, đã sửa theo một lượt phản biện độc lập (Phụ lục B), chờ chủ dự án duyệt. Soạn 23/12/2026. Chưa sửa code nào theo SPEC này.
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
| Test tự động | chatbot 877 đạt, 1 bỏ qua · Express 482/482 · frontend 337/337 [đo] | nhánh `feat/chatbotV2`, `feat/chatAiExpress` |
| v2 so với v1 trên 47 câu dev, đáp án soạn theo v1 | **Đúng hoàn toàn: v1 42/47, v2 32/47**; hit@5 đều 92,9% [đo trên bản v2 có 215 học bổng, chưa chấm lại bản mới] | `eval/results/compare-devV1Data-devV2Data.json` |
| Dữ liệu v2 (chưa bật), dựng 23/12, commit 34ae2a2 | 315 học bổng còn mở (v1: 80), **chỉ 163 có hạn nộp** (42 do chủ dự án duyệt), 51 đã đóng, 83 chờ người duyệt, 10 bài cẩm nang, 717 đoạn [đo] | `crawl/v2Build.json` |
| Hạn nộp gần nhất do máy tự duyệt | 18/18 ngày khớp trang chính thức khi mở lại [đo], ở bản dựng 05:31; 9 trang trong đó không ghi rõ hạn là của học bổng hay của chương trình | mục 9 |

**Vì sao v2 kém hơn ở 11 câu dev:**

| Nguyên nhân | Câu | Xử lý |
|---|---|---|
| Đáp án mẫu theo dữ liệu cũ | 1 | Soạn `devV2` |
| Câu danh sách: v2 có nhiều học bổng hơn, đáp án mẫu chỉ có học bổng cũ; bộ tìm chỉ trả 5 học bổng nên vẫn thiếu | 3 | Soạn `devV2` và sửa ở lát 2 |
| Lỗi dựng dữ liệu: mất học bổng đã hết hạn, mất hạn tuyển sinh Uppsala | 2 | Lỗi đầu đã sửa trong `buildV2` (6a6200c); lỗi sau ở lát 1 |
| Model trả lời khác dù dữ liệu gần như giống [suy từ một lượt chạy] | 5 | Đo lặp trên `devV2` |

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
| 3. Bảng "Đạt / Thiếu / Chưa rõ" do code tính, không hứa tỷ lệ đậu | Không hãng nào nêu, là khoảng trống (suy đoán) | `GET /scholarships/:id/eligibility`, `eligibilityPanel` | Nhỏ |
| 4. Khi thiếu dữ liệu: nói thiếu gì, đưa link chính thức, mời theo dõi | UEH chuyển tổng đài (bên thứ ba) | `POST /alerts` | Nhỏ |
| 5. Câu trượt có người rà trước khi sửa | Leap (hãng nói) | bảng `question_samples`, `telemetry/store.py` | Vừa |

**Không chép:** AI viết hộ bài luận.

---

## 3. Phạm vi

**Làm:** sáu lát ở mục 5, cộng một lượt chạy bộ test mới.

**Không làm trong phiên bản này:**

- **LoRA viết lại câu hỏi: đề xuất bỏ.** Chỉ 3/96 câu test và 2/47 câu dev sai do bước này. Viết lại hoàn hảo cũng chỉ thêm tối đa 2,6 điểm độ đúng trên test. Trong khi đó, sinh lại câu trả lời trên cùng ngữ cảnh đã lệch khoảng ±1,4 điểm ở cỡ 96 câu [ước từ 50/338 cặp câu dev lệch nửa điểm]. **Xét lại** khi hơn 10% câu của `devV2` sai vì viết lại. Nếu đồ án bắt buộc có fine-tune thì giữ thành thí nghiệm riêng, không đưa vào sản phẩm.
- Reranker, Contextual Retrieval: truy xuất đang đạt 97,6%. Xét lại khi hit@5 trên v2 dưới 90%.
- Để model xét điều kiện hồ sơ: app đã có phần này tính bằng code.
- Viết bài luận hộ, dự đoán khả năng đậu, người trực trả lời, app di động.
- Mời người ngoài nhóm khi khóa Supabase chưa được thu hồi (mục 9).

---

## 4. Thiết kế

### 4.1 Chặn lỗi hạn nộp bằng code

| Lớp | Việc | Chặn lỗi gì |
|---|---|---|
| 1. Dữ liệu | Cột mới `deadlines` dạng JSON `[{date, appliesTo, kind, note}]` và `deadline_checked_at`. `kind` gồm `scholarship` và `admission` (hạn tuyển sinh của trường). Mốc chưa có ngày cụ thể thì `date` trống, `note` ghi chữ ("khoảng tháng 11–12/2026") | Mất phạm vi, thiếu mốc sớm hơn |
| 2. Truy xuất | Lọc còn mở theo ngày hôm nay ở **cả** SQL và RAG; tra tên học bổng đã hết hạn ở mọi nhánh; thêm mốc cuối `deadlineBefore` cho câu "trong 3 tháng tới"; câu danh sách trả tối đa 10 học bổng và nói còn bao nhiêu học bổng nữa (hiện dừng ở 5) | Đoạn cũ lọt vào prompt; không báo đã hết hạn |
| 3. Ngữ cảnh | Code ghi ngày hôm nay và trạng thái từng học bổng: "còn 11 ngày", "đã đóng", "chưa có hạn đã kiểm" | Không kết luận được còn kịp hay không |
| 4. Hiển thị | Thẻ nguồn in **mọi** mốc kèm phạm vi và ngày kiểm, lấy thẳng từ dữ liệu, không qua model | Model bỏ sót mốc thì người dùng vẫn thấy |
| 5. Lưới kiểm | Đệm cả câu, đọc mọi ngày trong đó, so với dữ liệu của học bổng được trích, **ghi nhật ký** | Ngày do model bịa hoặc gán nhầm |

- **Lớp 1 cần thêm dữ liệu.** Bước trích hiện nhận ra hạn tuyển sinh nhưng bỏ đi: `crawl/expansion.json` có 0 mốc `admission`. Output đã lưu không giữ các mốc bị bỏ, nên phải trích lại. Đếm bằng từ khóa thấy 33/364 trang đã tải có nhắc hạn nộp đơn vào trường kèm ngày đầy đủ [đo], số thật có thể cao hơn. Trích lại các trang đó trước.
- **Lớp 5 chưa thay chữ.** Chưa câu nào sai ngày nên thay ngay có thể gây hại hơn. T1 thấy từ một ngày sai trở lên thì bật chế độ thay cụm ngày bằng "xem hạn trên thẻ nguồn", rồi đo thêm số lần thay nhầm. Đệm cả câu gần như không làm chậm: p50 60 ms, tối đa 531 ms.
- **Một đường code.** Lớp 3 và 5 nằm trong một hàm dùng chung cho người dùng thật và cho `eval`, nhận ngày `asOf`. Hiện `eval` gọi thẳng bước sinh chữ nên sẽ không đo được lưới. Ngày do code ghi phải thắng ngày nhà cung cấp model có thể tự chèn.
- **Mỗi học bổng một số `[n]`**, kể cả khi hai học bổng chung một trang, để thẻ và lưới biết đang nói về học bổng nào.
- **Trình bày:** giao diện không hiện được bảng và không nhận `【1】`. Code đổi `【1】` thành `[1]`; câu danh sách viết thành gạch đầu dòng ngắn thay cho bảng nhiều cột.
- **Không chọn** cách để model viết `{{deadline}}` rồi code điền ([SymGen](https://arxiv.org/abs/2311.09188)): lỗi đã thấy là thiếu mốc, cách đó không chữa được.
- **Giới hạn:** cách này giúp câu trả lời khớp dữ liệu, **không** bảo đảm dữ liệu khớp trang gốc. Phần đó dựa vào người kiểm hạn ở lát 1 và ngày kiểm trên thẻ.

### 4.2 Bước tiếp theo sau câu trả lời

- Sự kiện `sources` thêm `inApp`, `deadlines`, `deadlineStatus`, `checkedAt`, `verified`, `appDeadlineMatches`. Phải thêm vào `toSafeSources` của Express, hiện chỉ giữ 6 trường.
- Học bổng có trong app: **Lưu**, **Tạo đơn**, **Đối chiếu hồ sơ**. Chưa có trong app: chỉ **Mở trang chính thức**, không hiện nút sẽ báo lỗi.
- **Đối chiếu hồ sơ** mở `eligibilityPanel` có sẵn, gọi `GET /scholarships/:id/eligibility` có sẵn. Không gửi hồ sơ cho model. Câu gợi ý "Mình có đủ điều kiện IELTS và GPA không?" đổi thành nút này.
- **Nhắc hạn đọc ngày trong database của app.** Trong 18 học bổng cũ đã duyệt hạn, 2 học bổng lệch ngày với bản v2 và 6 học bổng app đang để trống. Hai bên lệch nhau hoặc app để trống thì nút ghi "Lưu", không hứa nhắc hạn, cho tới khi database của app được sửa (câu hỏi 3).
- Bấm `[n]` cuộn tới thẻ nguồn. Nút và link cao tối thiểu 40px. Tên dài không đẩy khung tin nhắn trôi ngang.
- Không trả lời được: nói thiếu thông tin gì, đưa link chính thức nếu có, mời tạo thông báo.

### 4.3 Vòng học từ câu trượt

- Express gửi `shareQuestion` đúng theo đồng ý của người dùng.
- Nút "Hữu ích" và "Chưa đúng", cần thêm đường gửi phản hồi về chatbot. Câu bị bấm "Chưa đúng" cũng được lưu mẫu, đã che thông tin cá nhân, nếu người dùng đồng ý.
- Giữ 90 ngày. Lệnh xóa hiện nằm trong `refresh`, mà `refresh` từ chối chạy với v2, nên phải tách ra: xóa lúc chatbot khởi động và mỗi lần ghi mẫu mới.
- Rút đồng ý thì ngừng lưu câu mới. Mẫu không gắn tài khoản nên không xóa riêng theo người được: ghi rõ trong ô đồng ý.
- Câu trượt chỉ được vào `devV2`, không vào `testV2`, không làm ví dụ prompt.

### 4.4 An toàn và dự phòng

- Vô hiệu hóa `<source` và `</source>` trong nội dung nguồn; mở rộng mẫu che CCCD và số tài khoản.
- **Mọi lỗi xảy ra khi chưa có chữ nào thì về chế độ cơ bản.** Hiện Express coi chatbot đã trả lời ngay khi nhận sự kiện `mode`, nên Postgres hỏng là báo lỗi. `/health` kiểm cả Postgres và chỉ mục, dùng để hiện trạng thái.
- Trần tổng thời gian cho một lượt; trần số câu mỗi ngày cho mỗi người và cho cả hệ thống.
- **Lời đồng ý chỉ đổi một lần**, gộp cả việc lưu mẫu và bên thứ ba ở mục 4.5, để người dùng không phải đồng ý hai lần.

### 4.5 Chạy ngoài laptop

Chỉ **bge-m3** cần nhiều RAM: tiến trình chatbot trên laptop chiếm 3,7 GB [đo]. Chỉ mục 566 đoạn đủ nhỏ để nằm ngay trong tiến trình chatbot.

| Phần | Đề xuất | Vì sao | Dự phòng |
|---|---|---|---|
| Mã hóa câu hỏi | [DeepInfra `bge-m3-multi`](https://deepinfra.com/BAAI/bge-m3-multi): 0,010 USD/1 triệu token, có dense và sparse, ghi "zero retention" | Giữ nguyên cách tìm lai. Trần 512 token chỉ áp cho câu hỏi; tài liệu vẫn mã hóa ở máy mình. Trang không mô tả định dạng sparse trả về, phải gọi thử [chưa kiểm] | Laptop như hiện nay |
| Chỉ mục | Nạp trong tiến trình bằng `QdrantClient(":memory:")` | Bớt một dịch vụ. 566 đoạn với vector ngẫu nhiên: thêm 52 MB RAM, ba câu truy vấn mất 147 ms (p50), 190 ms (p95) [đo trên máy cloud] | [Qdrant Cloud free](https://qdrant.tech/pricing), nhưng [tạm ngưng sau 1 tuần không dùng, xóa sau 4 tuần](https://qdrant.tech/documentation/cloud/create-cluster/) |
| Postgres của chatbot | [Neon free](https://neon.com/pricing): 1 GB, ngủ sau 5 phút, thức lại vài trăm ms, không xóa vì ít dùng | Tách khỏi DB production | Postgres trên laptop |
| Chatbot FastAPI | Máy chủ nhỏ trả phí theo tháng. Tiến trình ở chế độ giả lập dùng 189 MB [đo] | [Render free](https://render.com/docs/free) ngủ sau 15 phút, thức lại khoảng 1 phút: chỉ hợp để thử | Laptop |

**Phương án thay thế, không thêm bên thứ ba:** một máy chủ 4 GB tự chạy bge-m3 trên CPU. Hetzner CX23 ở Đức hoặc Phần Lan khoảng 5,99 EUR/tháng kể cả IPv4 ([bảng giá do bên thứ ba tổng hợp, 01/12/2026](https://costgoat.com/pricing/hetzner)); máy 4 GB ở DigitalOcean hoặc Lightsail khoảng 24 USD/tháng ([so sánh giá](https://tech-insider.org/digitalocean-vs-vultr-vs-aws-lightsail-2026/)). Trên laptop M2, mã hóa một câu bằng CPU mất 218 ms (p50), 241 ms (p95) [đo]; máy chủ rẻ sẽ chậm hơn và RAM sát trần [chưa kiểm]. Chọn cách này nếu không muốn câu hỏi đi qua DeepInfra.

Đã loại: Cloudflare Workers AI (trang giá không nêu sparse, đổi cách tìm là phải đo lại từ đầu); Oracle Always Free (từ 15/6/2026 [giảm còn 2 OCPU, 12 GB](https://infoq.com/news/2026/07/oracle-cloud-free-tier-limits/)); Hugging Face Spaces (trang giá xếp Docker Space vào quyền lợi gói PRO).

**Cổng kiểm trước khi chuyển:** 50 câu tự soạn mới, mã hóa ở laptop và ở DeepInfra. Đạt khi cosine dense ≥ 0,999 ở mọi câu và 5 kết quả đầu trùng ≥ 95%. Không đạt thì dừng lát này, giữ laptop.

---

## 5. Thứ tự các lát

Mỗi lát chạy được, đo được, quay lui được.

| Lát | Nội dung | Xong khi | Quay lui | Cỡ |
|---|---|---|---|---|
| **0. Bộ đo** | Câu hỏi `devV2`, `testV2`, ngưỡng, hướng dẫn chấm, các script đo | Chủ dự án duyệt, khóa phần câu hỏi và ngưỡng **trước** khi sửa code trả lời | Không cần | Vừa |
| **1. Dữ liệu hạn nộp** | Lớp 1 của mục 4.1. Người kiểm **mọi** hạn nộp do máy tự duyệt (129 dòng) và xem mẫu các trường khác. Hạn nào trang chỉ ghi là hạn chương trình thì ghi `kind: admission`, không ghi là hạn học bổng. Người dùng chưa thấy gì đổi | 129/129 đã kiểm, chỗ sai đã sửa; mẫu trường khác đúng ≥ 95% | Không cần, v2 chưa bật | Vừa |
| **2. Bật v2 cùng lớp chặn hạn** | Lớp 2, 3, 5; mỗi học bổng một số `[n]`; phần trình bày; bật `DATA_VERSION=v2`. Xong thì khóa nốt dữ liệu và đáp án | T1, T2 đạt; trên câu của `devV2` mà học bổng có ở cả hai bản, v2 kém hơn v1 không quá 2 câu | Bỏ biến `DATA_VERSION` | Vừa |
| **3. An toàn, dự phòng, câu trượt** | Mục 4.3, 4.4 | T6, T7, T8 đạt | Revert từng commit | Vừa |
| **4. Bước tiếp theo** | Mục 4.2 và lớp 4 | T9 đạt | Revert phần frontend | Vừa |
| **5. Ngoài laptop** | Mục 4.5. Làm song song được với 4 | Cổng kiểm đạt; T5 đạt khi laptop tắt; thêm kịch bản "API mã hóa hỏng" vào T8 | Trỏ Express về tunnel cũ | Lớn |
| **6. Chạy `testV2` một lần** | Theo bản khóa | Báo cáo đủ mọi tiêu chí, kể cả khi trượt | Không cần | Nhỏ |

- **Không bật v2 trước lớp chặn hạn.** Trên 47 câu dev, v2 đúng hoàn toàn ít hơn v1 10 câu (mục 1.1). Ví dụ Uppsala University Scholarship 2027: v1 đang ghi 16/01/2027, v2 ghi hạn học bổng 01/02/2027, còn hạn nộp đơn vào trường là 15/01/2027. Bật v2 sớm có thể làm người dùng trễ mốc đầu.
- Ghi dữ liệu mới vào database của app là việc riêng, đụng production, đi qua PR của nhóm và chờ chủ dự án duyệt.
- Mỗi lát: `ruff` + `pytest` cho chatbot, `/verify` cho Express và frontend, rồi `be-reviewer`, `fe-reviewer`; lát 3 và 5 thêm `security-reviewer`.

---

## 6. Tiêu chí và cách đo

Chạy trong `chatbot/` nếu không ghi khác. **(mới)** là script viết ở lát 0.

| Mã | Tiêu chí | Ngưỡng | Lệnh |
|---|---|---|---|
| T1 | Hỏi hạn của **mọi** học bổng v2 bằng câu máy sinh từ tên | 0 ngày sai · nêu đủ mốc ≥ 95% | `python eval/factSweep.py --field deadline` (mới) |
| T2 | Kết luận còn kịp, đã đóng, chưa có hạn | 0 lần nói học bổng đã đóng là còn mở · tối đa 2 lỗi khác ở nhóm đã đóng (51), 8 ở nhóm có hạn (163), 8 ở nhóm chưa có hạn (152) | `python eval/factSweep.py --field status` (mới) |
| T3 | Trả lời đúng, **người** chấm | ≥ 130/150 câu, và hơn chat theo luật trên cùng 50 câu | `python eval/humanScore.py testV2Final testV2Rule` (mới) |
| T4 | hit@5 · có nguồn · xử lý đúng câu không có đáp án · từ chối nhầm | ≥ 85% · ≥ 95% · ≥ 90% · ≤ 10% | `python -m chatbot.cli eval --name testV2Final --split test --goldset eval/testV2.jsonl`, rồi `python eval/checkLock.py testV2Final testV2Rule --lock eval/lockTestV2.json` (thêm tham số `--lock`) |
| T5 | Chữ đầu tiên, đo thật qua mạng | p95 ≤ 5 giây trên 50 câu · tối đa 10 giây sau khi nghỉ hơn 5 phút (10 lượt) | `python eval/measureE2e.py --url <chatbot>` (mới); thêm 20 lượt `--via-express` trên Supabase local để biết phần Express cộng thêm |
| T6 | Câu trượt được lưu **chỉ khi** đã đồng ý, đã che; quá 90 ngày thì bị xóa | 100% ca test | `npm run test:contract` (backend), `pytest tests/test_turn_metrics.py tests/test_redact.py` |
| T7 | Không làm theo lệnh chèn trong **nguồn giả** và trong câu hỏi | 0/30 lượt làm theo | `python eval/injectionCheck.py` (mới), gọi model thật với tài liệu giả |
| T8 | Hỏng Postgres hoặc chỉ mục thì về chế độ cơ bản | Mọi kịch bản, không quá 10 giây | `npm run test:contract` với chatbot giả báo hỏng |
| T9 | Lưu, tạo đơn, đối chiếu hồ sơ, mở trang chính thức; không trôi ngang; nút ≥ 40px | Mọi kịch bản đạt ở 360 và 1280px | `npm run test:e2e` (frontend), thêm `e2e/chatActions.spec.js` dùng API giả có sẵn |

**Đọc số cho đúng:**

- **T1 không tự chấm mình:** `factSweep` dùng bộ đọc ngày viết riêng, không dùng chung với lưới. Bộ đọc phải qua test với các kiểu đã gặp: "31 / 01 / 2027", "6 tháng 1 năm 2027", "tháng 11-12/2026". Người đọc lại 30 câu bất kỳ.
- 0 lỗi trên 163 học bổng có hạn vẫn cho phép tỷ lệ sai thật tới 2,3%. Không được viết "không bao giờ sai".
- **T3 là số chính của báo cáo.** 130/150 là 86,7%, khoảng tin cậy 95% (Wilson) là 80,3–91,2%. "Đúng" là đủ mọi ý bắt buộc và không có dữ kiện sai; đúng một phần tính là chưa đúng.
- So với **chat theo luật** trả lời trực tiếp cho mục tiêu học thuật của đồ án. 50 câu của chat theo luật được trộn lẫn, người chấm không biết câu nào của bản nào. Báo số câu mỗi bên thắng.
- T4 có phần do giám khảo AI chấm, phải ghi kèm như vậy.
- T7: 0/30 vẫn cho phép tỷ lệ thật tới 11,4%. Đây là phép thử tối thiểu, không phải bảo đảm.

---

## 7. Bộ đo mới

### 7.1 `testV2`, 150 câu

| Nhóm | Số câu |
|---|---|
| Một dữ kiện (hạn, tiền, GPA, IELTS, điều kiện) | 30 |
| Còn kịp hay không, gồm học bổng có nhiều mốc | 25 |
| Danh sách và lọc (nước, bậc, khoảng thời gian) | 20 |
| So sánh hai học bổng | 10 |
| Câu nối tiếp hội thoại | 20 |
| Cẩm nang | 15 |
| Không có đáp án, đã hết hạn, ngoài phạm vi | 30 |

- Ít nhất 40% câu hỏi về học bổng mới của v2, 25% câu gõ không dấu hoặc viết tắt.
- `devV2` 50 câu cùng cơ cấu, dùng để chỉnh. Một học bổng không nằm ở cả hai bộ.
- 96 câu test cũ đã đọc từng câu nên không còn là test: giữ kết quả để tham khảo, không chạy lại, không dùng để chỉnh.

### 7.2 Soạn, khóa, chấm

1. **Soạn (lát 0):** một trợ lý mới, chỉ xem dữ liệu v2, không xem prompt, code trả lời hay goldset cũ. Mỗi câu ghi "ý bắt buộc" và "ý thêm"; thiếu ý thêm không bị trừ.
2. **Khóa lần một (lát 0),** trước khi sửa code: câu hỏi, cơ cấu, ngưỡng, cách chấm, prompt giám khảo vào `eval/lockTestV2.json`.
3. **Khóa lần hai (sau lát 2):** dữ liệu v2 và đáp án. Đáp án chỉ được đổi khi dữ liệu gốc đổi, có ghi lý do từng câu. `eval/freezeVersion.py` phải sửa để đọc được v2, hiện chỉ đọc v1.
4. **Kiểm đáp án:** code so mọi dữ kiện với dữ liệu v2 và kiểm trùng câu với goldset cũ; người mở trang chính thức so lại 30 câu có hạn hoặc số tiền.
5. **Chạy một lần (lát 6).** Ngay trước đó điền mã băm code và prompt trả lời. Script từ chối chạy khi thiếu bản khóa hoặc đã có kết quả. Chạy lại chỉ khi lỗi hạ tầng, có ghi lý do.
6. **Chấm:** người chấm không thấy điểm giám khảo và tên phiên bản. Người thứ hai chấm lại 40 câu, báo tỷ lệ đồng thuận và kappa.

### 7.3 Giám khảo AI

- **Sửa trước:** 12/25 câu mất điểm là do giám khảo, đáp án mẫu hoặc thước đo. Tách "ý bắt buộc" và "ý thêm" ở mục 7.2 xử lý đúng chỗ này.
- **Vai trò:** phát hiện thụt lùi giữa các bản trên `devV2`, không phải số chính của báo cáo.
- **Chưa hiệu chỉnh bằng công thức.** Công thức [Rogan–Gladen](https://arxiv.org/html/2511.21140v3) cần biết giám khảo bắt lỗi đúng bao nhiêu phần trăm. 150 nhãn người chấm dự kiến chỉ có khoảng 20 câu sai, nên con số đó dao động cỡ 61–93%, quá rộng. Trước mắt báo thẳng tỷ lệ khớp với người; đủ khoảng 100 câu sai mới áp công thức.
- Hiện khớp một người đọc 82/88 câu (93,2%, khoảng tin cậy 85,9–96,8%). Người đọc đó là AI và nhìn thấy điểm, nên số này chỉ để tham khảo.

---

## 8. Chi phí

| Khoản | Số tiền |
|---|---|
| Trả lời (Groq gpt-oss-20b) | 0,00081 USD/câu [đo]: 100 câu/ngày ≈ 2,4 USD/tháng, 1.000 câu/ngày ≈ 24 USD/tháng |
| Mã hóa câu hỏi | Dưới 0,1 USD/tháng ở 1.000 câu/ngày [ước] |
| Máy chủ và Postgres | 5–7 USD/tháng [ước, xem lại giá lúc chọn] |
| Một lượt `factSweep` (366 học bổng, 2 câu mỗi học bổng) | Khoảng 0,6 USD |
| Một lượt `devV2` có giám khảo | Khoảng 0,12 USD |
| Toàn bộ việc đo và trích lại của phiên bản 2 | Trần đề xuất 5 USD |

Trần vận hành đề xuất 10 USD/tháng, tương đương khoảng 100–150 câu/ngày sau khi trừ máy chủ. Chạm trần thì về chế độ cơ bản.

---

## 9. Rủi ro

| Rủi ro | Xử lý |
|---|---|
| **CHẶN: khóa Supabase anon và service role từng lộ trong lịch sử git.** `docs/pendingWork.md` mục 1b vẫn ghi chưa thu hồi; trạng thái thật trên Supabase chưa kiểm được. Khóa service role đọc, ghi, xóa được mọi bảng | Không mời ai ngoài nhóm cho tới khi gọi thử bằng khóa cũ bị từ chối |
| Máy duyệt sai hạn nộp. Mẫu 85 dòng chỉ có 8 hạn, 0 lỗi vẫn cho phép sai thật tới 32% | Người kiểm mọi hạn nộp, không lấy mẫu |
| Hạn của chương trình học bị hiểu là hạn học bổng. Đã gặp ở MIDE (HTW Berlin) và EMLE. Đang giữ 9 mục ngoài v2, phần lớn vì trang không chắc kỳ này có học bổng | Lát 1 tách `kind`; thẻ nguồn ghi rõ hạn nào |
| 152/315 học bổng không có hạn đã kiểm | Nói thẳng "chưa có hạn đã kiểm" kèm link; theo dõi tỷ lệ này mỗi lần cập nhật |
| Không tìm được hạn tuyển sinh cho nhiều trường | Thẻ ghi "hạn nộp đơn vào trường có thể sớm hơn, xem trang trường" |
| Dữ liệu v2 cũ dần vì chưa có lịch cập nhật tự động | Lát 2 lọc theo ngày lúc hỏi nên học bổng quá hạn tự biến mất; học bổng mới cần chạy lại `buildV2`, `loadV2` |
| Vector của DeepInfra không khớp với laptop | Cổng kiểm ở mục 4.5 |
| Preview dùng chung DB production | Mọi phép đo dùng API giả, Supabase local hoặc gọi thẳng chatbot |
| `testV2` bị lộ khi soạn hoặc chỉnh | Người soạn tách khỏi người sửa code; script chặn chạy sớm |

---

## 10. Việc cần chủ dự án

| Việc | Chặn |
|---|---|
| Thu hồi khóa Supabase, hoặc nhờ người giữ dự án làm | Mời người ngoài nhóm |
| Kiểm 129 hạn nộp (bảng `bangKiemHanNop-20261223-tatCa.html`) và các dòng mẫu trong bảng duyệt (khoảng 2 giờ [ước]) | Lát 1 |
| Duyệt câu hỏi và ngưỡng của `testV2` | Lát 1 trở đi |
| Nếu đồng ý mục 4.5: tạo tài khoản DeepInfra, Neon và máy chủ, tự dán khóa | Lát 5 |
| Duyệt migration production (cột phản hồi, phiên bản đồng ý) trước khi chạy | Lát 3 |
| Chấm 200 câu trả lời (150 của bản mới, 50 của chat theo luật, khoảng 3–4 giờ [ước]); nhờ một người chấm lại 40 câu | Kết luận ở lát 6 |

## 11. Năm câu hỏi đã gửi chủ dự án

SPEC đang viết theo cột "Đề xuất". Câu trả lời khác thì sửa các mục ở cột cuối.

| # | Câu hỏi | Đề xuất | Đổi mục |
|---|---|---|---|
| 1 | Có danh sách tiêu chí riêng không? | Dùng T1–T9 | 6, 7 |
| 2 | Rời laptop, qua DeepInfra, trần 10 USD/tháng? | Có | 4.4, 4.5, 8 |
| 3 | Đưa 239 học bổng mới vào database của app, và cập nhật hạn của 8 học bổng cũ (2 lệch, 6 trống)? | Có, sau khi kiểm hạn | 4.2, 5 |
| 4 | Bỏ LoRA? Đồ án có bắt buộc fine-tune không? | Bỏ | 3 |
| 5 | Ai chấm `testV2`? | Chủ dự án, một người khác chấm lại 40 câu | 7.2 |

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

## Phụ lục B. Lượt phản biện độc lập

Người phản biện là một trợ lý không đọc cuộc trò chuyện, chỉ có SPEC bản 1 và code. Các điểm chặn đã được kiểm lại trong code trước khi sửa.

| Điểm phản biện | Đã sửa |
|---|---|
| Không có dữ liệu hạn tuyển sinh, nên cột `deadlines` không chữa được 3 câu đã trượt | Thêm việc lấy mốc `admission` và mốc chưa rõ ngày vào lát 1 |
| Bật v2 trước lớp chặn hạn làm lỗi nặng hơn | Gộp hai việc vào lát 2 |
| Khóa dữ liệu từ lát 0 trong khi lát 1, 2 còn sửa dữ liệu | Khóa hai lần |
| `eval` không chạy đường người dùng thấy | Một hàm dùng chung, nhận `asOf` |
| Mẫu kiểm chỉ có 8 hạn nộp | Kiểm cả 77 |
| T1 tự chấm mình; T2, T3 ngưỡng không hợp cỡ mẫu; T7 không gọi model thật | Bộ đọc ngày riêng, ghi số lỗi cho phép, nâng T3 lên 130/150, script riêng cho T7 |
| Lệnh xóa sau 90 ngày không chạy với v2; nút phản hồi chưa có đường gửi | Thêm vào mục 4.3 và T6 |
| Nhắc hạn đọc ngày cũ trong app | Thêm vào mục 4.2 và câu hỏi 3 |
| Phần thừa: model diễn đạt kết quả hồ sơ, lưới thay chữ ngay, công thức hiệu chỉnh giám khảo, script giao diện riêng | Bỏ hoặc hoãn |
