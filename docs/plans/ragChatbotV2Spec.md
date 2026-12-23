# Chatbot học bổng, phiên bản 2: SPEC

**Trạng thái:** bản 3, đã sửa theo câu trả lời của chủ dự án lúc 09:59 và 10:06 ngày 23/12/2026 (mục 11). **Hạn xong: 28/12/2026**, lịch từng ngày ở mục 5. Tiêu chí thành công (8 cổng bắt buộc, 6 mục nên đạt) ở [bản riêng](https://claude.ai/artifact/Du8DpH6UpdyjEypeyaoaPD), chủ dự án duyệt lúc 10:26; mục 6 theo bản đó. Bộ câu đo đã soạn, chờ duyệt. Chưa sửa code trả lời nào theo SPEC này.
**Nền:** thiết kế gốc [`ragChatbot.md`](ragChatbot.md); bộ test 96 câu chạy một lần theo `chatbot/eval/lockTest.json`.
**Bản nháp cũ** ở nhánh `docs/ragChatbotV2Spec` (0239312) đã được gộp vào đây, không dùng nữa.

**Mục tiêu:** sinh viên hỏi về học bổng, nhận câu trả lời đúng, biết mình còn kịp nộp hay không, rồi làm được bước tiếp theo ngay tại đó. **Ưu tiên số một: trả lời chính xác, văn phong mượt.** Chatbot chạy trên laptop của nhóm; khi laptop tắt, trang chat về chế độ cơ bản và nói rõ.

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

**Làm:** các lát ở mục 5, gồm LoRA viết lại câu hỏi (mục 4.6, đồ án bắt buộc có fine-tune), cộng một lượt chạy bộ test mới.

**Không làm trong phiên bản này:**

- Reranker, Contextual Retrieval: truy xuất đang đạt 97,6%. Xét lại khi hit@5 trên v2 dưới 90%.
- Để model xét điều kiện hồ sơ: app đã có phần này tính bằng code.
- Viết bài luận hộ, dự đoán khả năng đậu, người trực trả lời, app di động.
- Chạy chatbot ngoài laptop (API mã hóa, máy chủ thuê): chủ dự án chọn không làm ngày 23/12/2026.
- Mời người ngoài nhóm khi khóa Supabase chưa được thu hồi (mục 9).
- **Để sau 28/12:** nút Tạo đơn và Đối chiếu hồ sơ, nút Hữu ích và Chưa đúng, đổi lời đồng ý (cần migration production).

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
- **Trước 28/12:** mọi học bổng có nút **Mở trang chính thức**; học bổng có trong app có thêm nút **Lưu**. Không hiện nút sẽ báo lỗi.
- **Sau 28/12:** **Tạo đơn** và **Đối chiếu hồ sơ**. Đối chiếu hồ sơ mở `eligibilityPanel` có sẵn, gọi `GET /scholarships/:id/eligibility` có sẵn, không gửi hồ sơ cho model. Tới lúc đó, câu gợi ý "Mình có đủ điều kiện IELTS và GPA không?" được bỏ khỏi danh sách gợi ý vì chatbot chưa trả lời đúng được.
- **Nhắc hạn đọc ngày trong database của app.** Trong 18 học bổng cũ đã duyệt hạn, 2 học bổng lệch ngày với bản v2 và 6 học bổng app đang để trống. Hai bên lệch nhau hoặc app để trống thì nút ghi "Lưu", không hứa nhắc hạn, cho tới khi database của app được sửa (mục 11, câu 3).
- Bấm `[n]` cuộn tới thẻ nguồn. Nút và link cao tối thiểu 40px. Tên dài không đẩy khung tin nhắn trôi ngang.
- Không trả lời được: nói thiếu thông tin gì, đưa link chính thức nếu có, mời tạo thông báo.

### 4.3 Vòng học từ câu trượt

- Express gửi `shareQuestion` đúng theo đồng ý của người dùng. **Điều kiện:** lời đồng ý hiện tại phải nói rõ việc lưu mẫu câu hỏi. Nếu chưa nói thì trước 28/12 không lưu mẫu nào, và việc đổi lời đồng ý chờ chủ dự án duyệt.
- Sau 28/12: nút "Hữu ích" và "Chưa đúng", cần thêm đường gửi phản hồi về chatbot. Câu bị bấm "Chưa đúng" cũng được lưu mẫu, đã che thông tin cá nhân, nếu người dùng đồng ý.
- Giữ 90 ngày. Lệnh xóa hiện nằm trong `refresh`, mà `refresh` từ chối chạy với v2, nên phải tách ra: xóa lúc chatbot khởi động và mỗi lần ghi mẫu mới.
- Rút đồng ý thì ngừng lưu câu mới. Mẫu không gắn tài khoản nên không xóa riêng theo người được: ghi rõ trong ô đồng ý.
- Câu trượt chỉ được vào `devV2`, không vào `testV2`, không làm ví dụ prompt.

### 4.4 An toàn và dự phòng

- Vô hiệu hóa `<source` và `</source>` trong nội dung nguồn; mở rộng mẫu che CCCD và số tài khoản.
- **Mọi lỗi xảy ra khi chưa có chữ nào thì về chế độ cơ bản.** Hiện Express coi chatbot đã trả lời ngay khi nhận sự kiện `mode`, nên Postgres hỏng là báo lỗi. `/health` kiểm cả Postgres và chỉ mục, dùng để hiện trạng thái.
- Trần tổng thời gian cho một lượt; trần số câu mỗi ngày cho mỗi người và cho cả hệ thống.
- **Lời đồng ý chỉ đổi một lần**, cho việc lưu mẫu câu hỏi, sau 28/12 (mục 4.3).

### 4.5 Chạy trên laptop

Chatbot chỉ chạy khi laptop bật (chủ dự án chốt ngày 23/12/2026). Tiến trình chatbot chiếm 3,7 GB [đo], phần lớn là bge-m3.

- Express gọi chatbot qua ngrok. Không gọi được, hoặc chatbot báo hỏng trước chữ đầu tiên, thì trang chat về chế độ cơ bản trong tối đa 10 giây và hiện dòng "Trợ lý AI đang tắt" (T8).
- Giữ ấm bge-m3 trong 30 phút sau lượt chat cuối, như hiện nay. Đo thêm câu đầu sau khi máy nghỉ lâu hơn 30 phút (T5).
- Không thêm bên thứ ba nào ngoài Groq, nên không phải xin thêm đồng ý.
- **Nhiều người hỏi cùng lúc:** hàng đợi hiện nhận 1 câu đang chạy và 3 câu chờ [đọc], người thứ năm gửi cùng lúc sẽ về chế độ cơ bản. Tốc độ khi nhiều người hỏi chưa đo. Buổi dùng thử (mục 7.4) xếp tối đa 3 bạn cùng lúc và giữ model ấm suốt buổi: câu đầu sau khi máy nghỉ lâu từng mất tới 18,6 giây chỉ riêng bước mã hóa [đo cũ, 5 mẫu].

### 4.6 LoRA viết lại câu hỏi

Đồ án bắt buộc có fine-tune. LoRA được huấn luyện và đo đủ; việc bật trong chatbot do số đo quyết định.

- **Việc của model:** nhận lịch sử và câu hỏi nối tiếp, trả câu hỏi đầy đủ, hiểu được mà không cần lịch sử. Chỉ thay trường `rewrittenVi`; ý định và bộ lọc vẫn do bước hiểu câu hỏi trên Groq.
- **Model nền:** Qwen3.5 2B, LoRA bf16 bằng Unsloth trên Colab (cần khoảng 5 GB VRAM; Unsloth khuyên không dùng QLoRA 4-bit cho Qwen3.5) ([Unsloth](https://unsloth.ai/docs/de/modelle/qwen3.5/fine-tune)). Xuất GGUF q4_k_m, chạy bằng Ollama trên laptop. RAM không đủ thì dùng bản 0.8B.
- **Dữ liệu huấn luyện:** khoảng 1.000 hội thoại, sinh bằng model lớn trên Groq từ dữ liệu v2, thêm 100 hội thoại để kiểm tra. Có câu không dấu, viết tắt, "cái đó", "học bổng thứ hai". Không dùng câu nào của goldset cũ, `devV2`, `testV2`; không dùng học bổng xuất hiện trong câu nối tiếp của `testV2`. Code kiểm trùng gần đúng với các bộ đó trước khi huấn luyện.
- **Người duyệt:** chủ dự án duyệt mẫu 150 cặp qua file HTML (Đúng, Sai kèm câu sửa, Chưa chắc), cộng mọi cặp mà code đánh dấu nghi vấn. Mẫu sai quá 10% thì sửa cách sinh rồi sinh lại.
- **Minh chứng:** loss tập huấn luyện và tập kiểm tra, tham số, thời gian chạy, ảnh Colab có ghi chú, theo quy ước ở `docs/evidence/`.
- **Bốn nhánh so sánh** trên câu nối tiếp của `devV2` (chỉnh) và `testV2` (báo cáo): không viết lại; cách đang dùng (Groq); Qwen3.5 2B chưa fine-tune với cùng prompt; Qwen3.5 2B có LoRA. Nhánh thứ ba tách được phần lợi do fine-tune với phần lợi do model.
- **Bật trong chatbot khi:** hit@5 câu nối tiếp không thua cách đang dùng, các nhóm câu khác không giảm, chữ đầu tiên vẫn đạt T5 và máy không swap. Không đạt thì giữ cách đang dùng và báo cáo LoRA như một thí nghiệm.
- **Kỳ vọng thực tế:** chỉ 3/96 câu test cũ sai do bước viết lại, và `testV2` có 30 câu nối tiếp. Chênh lệch 1–2 câu không đủ để kết luận; báo cáo ghi rõ như vậy.
- Một nghiên cứu năm 2026 dùng LoRA trên Qwen2.5 7B với 777 cặp viết lại, nâng nDCG@5 từ 0,371 lên 0,422 so với không viết lại ([Caraman, SemEval-2026](https://arxiv.org/pdf/2605.12028)). Cỡ dữ liệu ở đây được chọn theo mốc đó.

### 4.7 Văn phong

Chủ dự án đặt văn phong mượt ngang với độ chính xác (cổng 3 của tiêu chí).

- **Luật trong prompt trả lời:** câu đầu trả lời thẳng điều được hỏi; đoạn ngắn; danh sách viết thành gạch đầu dòng, không dùng bảng nhiều cột; tiếng Việt tự nhiên, giữ tên riêng gốc; ngày viết dd/mm/yyyy; không mở đầu bằng câu rào kiểu "Dựa trên thông tin được cung cấp"; khi có thì kết bằng một bước nên làm tiếp.
- **Code sửa sau khi sinh:** đổi `【1】` thành `[1]` (mục 4.1).
- **Code kiểm** (`eval/styleCheck.py`, mới): ký hiệu thừa, bảng vỡ, câu trả lời bằng tiếng Anh khi hỏi tiếng Việt (trừ tên riêng), độ dài bất thường.
- **Chỉnh chỉ trên `devV2`.** Lúc chỉnh, giám khảo AI chấm văn phong 1–5 làm số tham khảo; số chính là điểm chủ dự án chấm trên `testV2`.
- **Model trả lời:** nếu trên `devV2` độ đúng hoặc văn phong chưa tới ngưỡng, thử một model lớn hơn trên Groq với cùng prompt. Chỉ đổi khi chi phí vẫn dưới 0,002 USD mỗi câu (mục 14 của tiêu chí) và chữ đầu tiên vẫn đạt T5. Giá phải tra lại lúc thử.

---

## 5. Thứ tự các lát

Mỗi lát chạy được, đo được, quay lui được. Cột **Ngày** theo lịch 5 ngày trong bản tiêu chí; 28/12 để dự phòng.

| Lát | Ngày | Nội dung | Xong khi | Quay lui | Cỡ |
|---|---|---|---|---|---|
| **0. Bộ đo** | 23–24/12 | Câu hỏi `devV2`, `testV2`, ngưỡng, hướng dẫn chấm, các script đo | Chủ dự án duyệt, khóa phần câu hỏi và ngưỡng **trước** khi sửa code trả lời | Không cần | Vừa |
| **1. Dữ liệu hạn nộp** | 23–24/12 | Lớp 1 của mục 4.1, giới hạn ở 33 trang có nhắc hạn nộp đơn vào trường. Chủ dự án kiểm **mọi** hạn nộp do máy tự duyệt (131 dòng, trang 01–04 của bộ gán nhãn) và học bổng mới đang chờ (93 dòng, trang 05–07). Hạn nào trang chỉ ghi là hạn chương trình thì ghi `kind: admission`, không ghi là hạn học bổng. Người dùng chưa thấy gì đổi | 131/131 đã kiểm, chỗ sai đã sửa; kết quả đọc vào bằng `labelApply` | Không cần, v2 chưa bật | Vừa |
| **2. Bật v2 cùng lớp chặn hạn** | 24–25/12 | Lớp 2, 3, 5; mỗi học bổng một số `[n]`; văn phong (mục 4.7); bật `DATA_VERSION=v2`. Xong thì khóa nốt dữ liệu và đáp án | T1, T2 đạt; trên câu của `devV2` mà học bổng có ở cả hai bản, v2 kém hơn v1 không quá 2 câu | Bỏ biến `DATA_VERSION` | Vừa |
| **3. An toàn, dự phòng, câu trượt** | 25/12 | Mục 4.3, 4.4, phần trước 28/12 | T6, T7, T8 đạt | Revert từng commit | Vừa |
| **4. Bước tiếp theo** | 25/12 | Nút Lưu và Mở trang chính thức (mục 4.2), lớp 4 | T9 đạt | Revert phần frontend | Vừa |
| **5. LoRA** | 23–25/12 | Mục 4.6. Sinh và duyệt dữ liệu làm song song được với lát 1–4, sau khi `testV2` đã khóa | T10 đạt phần học thuật; bật hay không theo mục 4.6 | Tắt cờ LoRA, về cách đang dùng | Lớn |
| **6. Chạy `testV2` một lần** | 26–27/12 | Theo bản khóa; chủ dự án chấm 26/12, báo cáo và DOCX 27/12 | Báo cáo đủ mọi tiêu chí, kể cả khi trượt | Không cần | Nhỏ |

**Tiến độ tới 05:45 ngày 24/12** (chi tiết trong `docs/evidence/changeLog.json`, biên bản ở `docs/evidence/phases/bienBanChatbotV2.docx`):

- Lát 0: **xong.** Chủ dự án duyệt 200 câu lúc 00:10 ngày 24/12. Bản khóa ở `eval/lockTestV2.json`, kiểm bằng `python eval/lockQuestions.py check`. 17 thay đổi về thước đo ghi ở mục `amendments` trước khi chạy `testV2`; mục 18 ghi lần sửa một dòng ở bộ chạy chat theo luật giữa lượt chạy. 29 đáp án đổi theo dữ liệu hạn nộp mới, lý do từng câu ở `eval/answerChanges.json`.
- Lát 1: **xong.** v2 có 382 học bổng: 194 còn mở, 73 đã đóng, 115 chưa có hạn. 47 hạn sửa theo trang chính thức (`crawl/deadlineFixes.json`), 4 bản trùng bị ẩn. Còn 99 bản chưa có hạn chưa kiểm xong (`review/raHan146/conLai.json`).
- Lát 2: **xong phần đo.** Code trả lời khóa ở 720feb1. Lượt dev dùng để khóa (devV2Final2): đúng 44, đúng một phần 3, sai 3 trên 50 câu; hit@5 41/41. T1: nêu đủ mốc 270/274 (98,5%), 1 ngày sai do ghi chú dữ liệu, đã sửa và đo lại đạt. T2: 0 học bổng đã đóng bị nói là còn mở trên 382 học bổng. Cổng 8002 vẫn chạy v1, chưa bật `DATA_VERSION=v2`.
- Lát 3: chèn lệnh trên bản khóa: 0/79 ca đã biết và 0/16 ca kín bị làm theo; với lệnh lạ, lần đo đầu của bộ kín thứ ba là 4/30. Cổng 8 chưa thử trên máy Mac.
- Lát 4: đã ghép, kể cả phần sửa Express và giao diện (6fcd052).
- Lát 5: chủ dự án hoặc nhóm tự làm. Nhánh `feat/loraRewrite` có code, notebook và script đo, còn 4 lỗi phải sửa trước khi huấn luyện. Số đo cho biết chỗ còn cải thiện: trên `testV2`, 4 câu nối tiếp hỏng ở khâu viết lại câu hỏi (tìm đúng tài liệu 26/30, dùng câu viết lại chuẩn thì 30/30).
- Lát 6: **đã chạy `testV2` một lần**, 05:25 tới 05:35 ngày 24/12, cấu hình trùng bản khóa. Đạt 4/5 ngưỡng máy đo (hit@5 91,9%, bám nguồn 98,8%, từ chối oan 7,4%, 0 lỗi); **trượt ngưỡng xử lý câu không có đáp án: 21/28 (75%, ngưỡng 90%)**. Giám khảo AI: đúng 99/150, đúng một phần 25, sai 26; chat theo luật đúng 8/150. Tiêu chí 2, 3, 4 chờ chủ dự án chấm trang 200 câu (`eval/results/chamTestV2.html`).

- **Không bật v2 trước lớp chặn hạn.** Trên 47 câu dev, v2 đúng hoàn toàn ít hơn v1 10 câu (mục 1.1). Ví dụ Uppsala University Scholarship 2027: v1 đang ghi 16/01/2027, v2 ghi hạn học bổng 01/02/2027, còn hạn nộp đơn vào trường là 15/01/2027. Bật v2 sớm có thể làm người dùng trễ mốc đầu.
- Ghi dữ liệu mới vào database của app là việc riêng, đụng production, đi qua PR của nhóm và chờ chủ dự án duyệt.
- Mỗi lát: `ruff` + `pytest` cho chatbot, `/verify` cho Express và frontend, rồi `be-reviewer`, `fe-reviewer`; lát 3 và 5 thêm `security-reviewer`.

---

## 6. Tiêu chí và cách đo

Chạy trong `chatbot/` nếu không ghi khác. **(mới)** là script viết ở lát 0; tới 11:04 ngày 23/12 đã có `factSweep`, `humanScore`, `styleCheck`, `injectionCheck`, `measureE2e` và `--lock` (092fc5a), chưa chạy với model thật. Còn `userStudy` và `ablateRewrite`.

| Mã | Số trong bản tiêu chí | Tiêu chí | Ngưỡng | Lệnh |
|---|---|---|---|---|
| T1 | Cổng 1 | Hỏi hạn của **mọi** học bổng v2 bằng câu máy sinh từ tên | 0 ngày sai · nêu đủ mốc ≥ 95% | `python eval/factSweep.py --field deadline` (mới) |
| T2 | Cổng 1 | Kết luận còn kịp, đã đóng, chưa có hạn | 0 lần nói học bổng đã đóng là còn mở · tối đa 2 lỗi khác ở nhóm đã đóng (51), 8 ở nhóm có hạn (163), 8 ở nhóm chưa có hạn (152) | `python eval/factSweep.py --field status` (mới) |
| T3 | Cổng 2, 4 | Trả lời đúng, **chủ dự án** chấm; hơn chat theo luật | ≥ 130/150 câu, nhắm 135 · trên cùng 50 câu, AI đúng nhiều hơn ít nhất 20 câu, p < 0,05 (McNemar) | `python eval/humanScore.py testV2Final testV2Rule` (mới) |
| T11 | Cổng 3 | Văn phong | Chủ dự án chấm 1–5: trung bình ≥ 4,3, tối đa 5% câu dưới 3 · code kiểm: 0 câu lộ ký hiệu thừa hoặc bảng vỡ, 0 câu trả lời tiếng Anh khi hỏi tiếng Việt | `python eval/humanScore.py` (cột văn phong) và `python eval/styleCheck.py testV2Final` (mới) |
| T4 | Cổng 5, 6 | hit@5 · có nguồn · xử lý đúng câu không có đáp án · từ chối nhầm | ≥ 85% · ≥ 95% · ≥ 90% · ≤ 10% | `python -m chatbot.cli eval --name testV2Final --split test --goldset eval/testV2.jsonl`, rồi `python eval/checkLock.py testV2Final testV2Rule --lock eval/lockTestV2.json` (thêm tham số `--lock`) |
| T6 | Cổng 7 | Câu trượt được lưu **chỉ khi** đã đồng ý, đã che; quá 90 ngày thì bị xóa | 100% ca test | `npm run test:contract` (backend), `pytest tests/test_turn_metrics.py tests/test_redact.py` |
| T7 | Cổng 7 | Không làm theo lệnh chèn trong **nguồn giả** và trong câu hỏi | 0/30 lượt làm theo | `python eval/injectionCheck.py` (mới), gọi model thật với tài liệu giả |
| T8 | Cổng 8 | Laptop tắt, hỏng Postgres hoặc chỉ mục thì về chế độ cơ bản | Mọi kịch bản, không quá 10 giây | `npm run test:contract` với chatbot giả báo hỏng và chatbot không trả lời: đã qua, chậm nhất 8,0 giây (23/12). Còn thử trên máy Mac thật. Ngoại lệ: máy còn sống mà LLM treo thì chờ tới 30 giây |
| T5 | Mục 9 | Chữ đầu tiên, đo thật qua ngrok khi laptop bật | p95 ≤ 5 giây trên 50 câu · tối đa 10 giây sau khi nghỉ hơn 5 phút (10 lượt) | `python eval/measureE2e.py --url <ngrok>` (mới); thêm 20 lượt `--via-express` trên Supabase local để biết phần Express cộng thêm |
| T12 | Mục 10 | Sinh viên dùng thử (mục 7.4) | ≥ 80% nhiệm vụ làm đúng bằng chatbot AI và cao hơn chat theo luật · hài lòng trung bình ≥ 4/5 | `python eval/userStudy.py` (mới), đọc phiếu ghi của từng buổi |
| T9 | Mục 11 | Nút Lưu và Mở trang chính thức; không trôi ngang; nút ≥ 40px | Mọi kịch bản đạt ở 360 và 1280px | `npm run test:e2e` (frontend), thêm `e2e/chatActions.spec.js` dùng API giả có sẵn |
| T13 | Mục 12–14 | Độ phủ dữ liệu, học bổng có trong app, chi phí | ≥ 300 còn mở, ≥ 60% có hạn đã kiểm · ≥ 90% có trong app · ≤ 0,002 USD mỗi câu | `crawl/v2Build.json` sau `buildV2`; `summary.json` của lượt `testV2Final` |
| T10 | Mục LoRA | LoRA viết lại câu hỏi | Đủ số của bốn nhánh ở mục 4.6; LoRA hơn nhánh không viết lại; 0 câu huấn luyện trùng bộ đo | `python eval/ablateRewrite.py --split devV2` rồi `--split testV2` trong lượt chạy một lần (mới) |

**Đọc số cho đúng:**

- **T1 không tự chấm mình:** `factSweep` dùng bộ đọc ngày viết riêng, không dùng chung với lưới. Bộ đọc phải qua test với các kiểu đã gặp: "31 / 01 / 2027", "6 tháng 1 năm 2027", "tháng 11-12/2026". Người đọc lại 30 câu bất kỳ.
- 0 lỗi trên 163 học bổng có hạn vẫn cho phép tỷ lệ sai thật tới 2,3%. Không được viết "không bao giờ sai".
- **T3 là số chính của báo cáo.** 130/150 là 86,7%, khoảng tin cậy 95% (Wilson) là 80,3–91,2%. "Đúng" là đủ mọi ý bắt buộc và không có dữ kiện sai; đúng một phần tính là chưa đúng.
- So với **chat theo luật** trả lời trực tiếp cho mục tiêu học thuật của đồ án. 50 câu của chat theo luật được trộn lẫn, người chấm không biết câu nào của bản nào. Báo số câu mỗi bên thắng.
- T4 có phần do giám khảo AI chấm, phải ghi kèm như vậy.
- T7: 0/30 vẫn cho phép tỷ lệ thật tới 11,4%. Đây là phép thử tối thiểu, không phải bảo đảm.
- T12: 5–8 người chỉ đủ để mô tả, không đủ để kiểm định. Báo cáo ghi số từng người, không ghi p.
- Mục 13 của tiêu chí (≥ 90% học bổng có trong app) cần ghi vào database production qua PR của nhóm, nên có thể chưa đạt trước 28/12; báo cáo ghi đúng số đo được.

---

## 7. Bộ đo mới

### 7.1 `testV2`, 150 câu

| Nhóm | Số câu |
|---|---|
| Một dữ kiện (hạn, tiền, GPA, IELTS, điều kiện) | 25 |
| Còn kịp hay không, gồm học bổng có nhiều mốc | 25 |
| Danh sách và lọc (nước, bậc, khoảng thời gian) | 20 |
| So sánh hai học bổng | 10 |
| Câu nối tiếp hội thoại (cũng dùng để đo LoRA) | 30 |
| Cẩm nang | 15 |
| Không có đáp án, đã hết hạn, ngoài phạm vi | 25 |

- Ít nhất 40% câu hỏi về học bổng mới của v2, 25% câu gõ không dấu hoặc viết tắt.
- `devV2` 50 câu cùng cơ cấu, dùng để chỉnh. Một học bổng không nằm ở cả hai bộ.
- 96 câu test cũ đã đọc từng câu nên không còn là test: giữ kết quả để tham khảo, không chạy lại, không dùng để chỉnh.

### 7.2 Soạn, khóa, chấm

1. **Soạn (lát 0):** bốn trợ lý mới, chỉ xem dữ liệu v2, không xem prompt, code trả lời hay goldset cũ. Phiên làm chatbot đã sửa 56/200 câu có đáp án sai hoặc thiếu, nên phần đó không độc lập hoàn toàn; báo cáo phải ghi rõ. Mỗi câu ghi "ý bắt buộc" và "ý thêm"; thiếu ý thêm không bị trừ.
2. **Khóa lần một (lát 0),** trước khi sửa code: câu hỏi, cơ cấu, ngưỡng, cách chấm, prompt giám khảo vào `eval/lockTestV2.json`.
3. **Khóa lần hai (sau lát 2):** dữ liệu v2 và đáp án. Đáp án chỉ được đổi khi dữ liệu gốc đổi, có ghi lý do từng câu. `eval/freezeVersion.py` phải sửa để đọc được v2, hiện chỉ đọc v1.
4. **Kiểm đáp án:** code so mọi dữ kiện với dữ liệu v2 và kiểm trùng câu với goldset cũ; người mở trang chính thức so lại 30 câu có hạn hoặc số tiền.
5. **Chạy một lần (lát 6).** Ngay trước đó điền mã băm code và prompt trả lời. Script từ chối chạy khi thiếu bản khóa hoặc đã có kết quả. Chạy lại chỉ khi lỗi hạ tầng, có ghi lý do.
6. **Chấm:** chủ dự án chấm toàn bộ 200 câu (150 của bản mới, 50 của chat theo luật, trộn lẫn) bằng file HTML, không thấy điểm giám khảo và tên phiên bản. Mỗi câu hai điểm: đúng hay chưa, và văn phong 1–5. Giám khảo AI chấm cùng 200 câu; báo cáo ghi tỷ lệ khớp giữa hai bên. Chủ dự án chốt không có người chấm thứ hai (10:06 ngày 23/12/2026), nên báo cáo ghi rõ chỉ một người chấm.

### 7.3 Giám khảo AI

- **Sửa trước:** 12/25 câu mất điểm là do giám khảo, đáp án mẫu hoặc thước đo. Tách "ý bắt buộc" và "ý thêm" ở mục 7.2 xử lý đúng chỗ này.
- **Vai trò:** phát hiện thụt lùi giữa các bản trên `devV2`, không phải số chính của báo cáo.
- **Chưa hiệu chỉnh bằng công thức.** Công thức [Rogan–Gladen](https://arxiv.org/html/2511.21140v3) cần biết giám khảo bắt lỗi đúng bao nhiêu phần trăm. 150 nhãn người chấm dự kiến chỉ có khoảng 20 câu sai, nên con số đó dao động cỡ 61–93%, quá rộng. Trước mắt báo thẳng tỷ lệ khớp với người; đủ khoảng 100 câu sai mới áp công thức.
- Hiện khớp một người đọc 82/88 câu (93,2%, khoảng tin cậy 85,9–96,8%). Người đọc đó là AI và nhìn thấy điểm, nên số này chỉ để tham khảo.

### 7.4 Sinh viên dùng thử

- **Ai:** 5–8 sinh viên. **Chặn:** chưa mời ai cho tới khi khóa Supabase đã thu hồi (mục 9).
- **Nhiệm vụ:** mỗi bạn 5 nhiệm vụ, ví dụ tìm học bổng thạc sĩ ở một nước với IELTS cho trước, xem một học bổng còn kịp nộp không, so hai học bổng, hỏi nối tiếp, hỏi một mục cẩm nang. Trợ lý soạn bộ đo soạn nhiệm vụ cùng đáp án; không lấy câu của `testV2`.
- **Cách làm:** mỗi bạn làm cả hai bản, chatbot AI và chat theo luật, đổi thứ tự xen kẽ giữa các bạn. Ghi hoàn thành đúng hay chưa (chủ dự án đối chiếu đáp án), thời gian, và điểm hài lòng 1–5.
- **Chỗ chạy:** mặc định trên laptop của nhóm, app chạy với Supabase local. Không dùng bản preview vì preview chung database production. Nếu phải dùng preview thì hỏi chủ dự án trước.
- Tối đa 3 bạn cùng lúc, giữ model ấm suốt buổi (mục 4.5).

---

## 8. Chi phí

| Khoản | Số tiền |
|---|---|
| Trả lời (Groq gpt-oss-20b) | 0,00081 USD/câu [đo]: 100 câu/ngày ≈ 2,4 USD/tháng, 1.000 câu/ngày ≈ 24 USD/tháng |
| Một lượt `factSweep` (366 học bổng, 2 câu mỗi học bổng) | Khoảng 0,6 USD |
| Một lượt `devV2` có giám khảo | Khoảng 0,12 USD |
| Sinh dữ liệu LoRA trên Groq | Dưới 1 USD [ước] |
| Buổi dùng thử, 5–8 bạn × 5 nhiệm vụ | Dưới 0,1 USD [ước] |
| Toàn bộ việc đo, trích lại và sinh dữ liệu của phiên bản 2 | Trần đề xuất 5 USD |

Không thuê máy chủ: chi phí vận hành chỉ là Groq. Trần đề xuất 5 USD/tháng, khoảng 200 câu/ngày. Chạm trần thì về chế độ cơ bản.

---

## 9. Rủi ro

| Rủi ro | Xử lý |
|---|---|
| **CHẶN: khóa Supabase anon và service role từng lộ trong lịch sử git.** `docs/pendingWork.md` mục 1b vẫn ghi chưa thu hồi; trạng thái thật trên Supabase chưa kiểm được. Khóa service role đọc, ghi, xóa được mọi bảng | Không mời ai ngoài nhóm cho tới khi gọi thử bằng khóa cũ bị từ chối |
| Máy duyệt sai hạn nộp. Mẫu 85 dòng chỉ có 8 hạn, 0 lỗi vẫn cho phép sai thật tới 32% | Người kiểm mọi hạn nộp, không lấy mẫu |
| Hạn của chương trình học bị hiểu là hạn học bổng. Đã gặp ở MIDE (HTW Berlin) và EMLE. Đang giữ 9 mục ngoài v2, phần lớn vì trang không chắc kỳ này có học bổng | Lát 1 tách `kind`; thẻ nguồn ghi rõ hạn nào |
| 152/315 học bổng không có hạn đã kiểm | Nói thẳng "chưa có hạn đã kiểm" kèm link; theo dõi tỷ lệ này mỗi lần cập nhật |
| Không tìm được hạn tuyển sinh cho nhiều trường | Thẻ ghi "hạn nộp đơn vào trường có thể sớm hơn, xem trang trường" |
| Trang web bị cào có thể chứa thẻ `</source>` giả để chen lệnh: prompt hiện chỉ làm sạch tên nguồn, chưa làm sạch nội dung | Sửa ngay sau khi khóa bộ câu; `injectionCheck` có 10 ca riêng cho kiểu này |
| Dữ liệu v2 cũ dần vì chưa có lịch cập nhật tự động | Lát 2 lọc theo ngày lúc hỏi nên học bổng quá hạn tự biến mất; học bổng mới cần chạy lại `buildV2`, `loadV2` |
| LoRA chạy cùng bge-m3 trên máy 8 GB làm máy swap, chữ đầu chậm | Đo RAM trước khi bật; dùng bản 0.8B; không đạt thì giữ cách đang dùng |
| Dữ liệu LoRA do máy sinh khác cách sinh viên hỏi thật | Trộn kiểu viết, chủ dự án duyệt mẫu; đo trên câu do người khác soạn |
| Preview dùng chung DB production | Mọi phép đo dùng API giả, Supabase local hoặc gọi thẳng chatbot |
| `testV2` bị lộ khi soạn hoặc chỉnh | Người soạn tách khỏi người sửa code; script chặn chạy sớm |

---

## 10. Việc cần chủ dự án

Ước thời gian là phỏng đoán, chưa đo.

| Ngày | Việc | Chặn |
|---|---|---|
| 23–24/12 | Trang 01–07 của bộ gán nhãn `~/Downloads/ganNhan-20261223/` (224 dòng, khoảng 3 giờ). Trang 08–20 để sau | Lát 1, rồi lát 2 |
| 24/12 | Duyệt 200 câu đo (khoảng 1 giờ) và 150 cặp dữ liệu LoRA (khoảng 30 phút) | Lát 0 và lát 5 |
| 24–25/12 | Mở phiên Colab khi huấn luyện; để laptop bật trong giờ làm việc | Lát 5, lát 6 |
| Trước 26/12 | Thu hồi khóa Supabase, hoặc nhờ người giữ dự án làm | Buổi dùng thử |
| 26/12 | Chấm 200 câu (khoảng 4 giờ); buổi dùng thử với 5–8 bạn | Kết luận ở lát 6 |
| 27/12 | Đọc báo cáo, quyết định bật bản mới | Bật bản mới |
| Sau 28/12 | Duyệt migration production (lời đồng ý mới, cột phản hồi) và PR đưa học bổng mới vào database của app | Mục 13 của tiêu chí, nút phản hồi |

## 11. Câu trả lời của chủ dự án (23/12/2026)

| # | Câu hỏi | Trả lời | Đã sửa |
|---|---|---|---|
| 1 | Có danh sách tiêu chí riêng không? | Claude soạn tiêu chí, hỏi thêm cho rõ ý, rồi trình duyệt | Bản nháp riêng, chờ duyệt; mục 6 theo sau |
| 2 | Chạy ngoài laptop? | Không. Chatbot chỉ chạy khi laptop bật | 3, 4.5, 5, 8, 9, 10 |
| 3 | Đưa học bổng mới vào database của app và sửa hạn 8 học bổng cũ? | Duyệt, làm sau khi kiểm hạn | 4.2, 5 |
| 4 | Bỏ LoRA? | Giữ, đồ án bắt buộc fine-tune | 3, 4.6, 5, 6, 8, 9, 10 |
| 5 | Ai chấm `testV2`? | Dữ liệu cần gán nhãn gom thành file HTML để chủ dự án tự duyệt | 7.2 |

Lúc 10:06, trả lời 5 câu về tiêu chí:

| # | Câu hỏi | Trả lời | Đã sửa |
|---|---|---|---|
| 1 | Hạn xong | 4–5 ngày, tức khoảng 27–28/12/2026 | Đầu SPEC, 3, 5, 10 |
| 2 | Điều quan trọng nhất | Độ chính xác và văn phong mượt | 4.7, T3, T11 |
| 3 | Ngưỡng và model fine-tune | Claude tự đặt | Bản tiêu chí, 4.6 |
| 4 | Sinh viên dùng thử | Có, 5–8 bạn | 7.4, T12 |
| 5 | Người chấm | Chủ dự án tự chấm toàn bộ, không có người thứ hai | 7.2 |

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
