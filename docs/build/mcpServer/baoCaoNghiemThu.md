# Báo cáo nghiệm thu MCP server ScholarsGo

Ngày 26/12/2026 · nhánh `feat/mcpServer`, gốc `595dfdcb`, chưa push, chưa mở PR. Spec: `spec.md` cùng thư mục. Test nghiệm thu do Tester viết ở commit `53dac1f7`, không đổi từ đó.

> Báo cáo này ghi lại lần nghiệm thu trên nhánh `feat/mcpServer` (commit `c79841b9`). Sau đó nhánh được gom với các nhánh chatbot khác và gộp code mới của nhóm: `backend/` và `frontend/` nay là `ScholarGo-api/` và `ScholarGo-ui/`, và test nghiệm thu được cập nhật đường dẫn (mốc mới `b8b3c553`). Mã commit, tên thư mục và số test bên dưới là của thời điểm nghiệm thu.

## Kết quả

- 26/26 tiêu chí đạt, sau 5 vòng sửa. Hai việc chưa ai thử vì cần tài khoản của chủ dự án: thêm URL vào giao diện Claude (thuộc AC-18) và mở Claude Desktop (thuộc AC-26).
- Review toàn bộ diff tìm ra 1 lỗi blocking mà test không bắt được (thẻ báo còn hạn cho bậc học đã hết hạn). Lỗi đã sửa ở vòng 5; lượt đọc lại không còn lỗi blocking.
- Cách xếp hạng mặc định là `tfidf`. `embed` không đạt quy tắc ở spec 4.6.

| Vòng sửa | Sửa gì |
|---|---|
| 1 | Tên chung của nhiều học bổng trả thẳng một bản; tên nước tiếng Việt không nhận ra bị báo "0 học bổng"; ghi chú nói quá |
| 2 | Tên chỉ là ngành ("học bổng y khoa") hoặc kèm sai nước ra thẳng một học bổng |
| 3 | Tên viết tắt ngắn ("SI", "nus") và tên kèm nước gõ không dấu không tìm thấy |
| 4 | Chữ chỉ bậc học thu cả nhóm thành một bản ("học bổng thạc sĩ DAAD"); chữ chung gõ không dấu không tìm thấy |
| 5 | Sau review: thẻ báo còn hạn cho bậc đã hết hạn; chữ viết tắt chỉ trùng chữ cái đầu; bậc trong tên khác bậc của học bổng; dòng dữ liệu hỏng; lọc liên hệ trong tên |

## 1. Tiêu chí và bằng chứng

"Thật": server chạy bằng `.env.mcp` trên Postgres của chatbot (cổng 5433), gọi bằng MCP client. "Test": test nghiệm thu với Postgres tạm (cổng 5434). Tester kiểm chứng lần cuối ở `de2d8fb4`; phần tunnel thử ở `774e06fc`, từ đó `http_server.py`, `quota.py`, `limits.py` không đổi.

| Mã | Kết quả | Bằng chứng |
|---|---|---|
| AC-1 | đạt | Thật, stdio: đủ 3 công cụ, đều `readOnlyHint = true`; stdout chỉ có thông điệp MCP (test) |
| AC-2 | đạt | 128 tổ hợp lọc khớp phép đếm độc lập trên dữ liệu gốc; `UK`, `Anh`, `United Kingdom` đều ra 154 bản (36 đúng nước) |
| AC-3 | đạt | 369 bản đang bật = 195 open, 106 unknown, 58 closed, 10 reopening; tìm không lọc ra 301 = 195 + 106; 13 bản tắt không xem được; hạn đúng hôm nay vẫn mở (test) |
| AC-4 | đạt | Test; đối chiếu `unknownCriteria` với cột gốc trên dữ liệu thật |
| AC-5 | đạt | 369/369 tên đầy đủ ra đúng bản ở 4 kiểu gõ; tên chung ra `candidates`; Fulbright, MEXT báo không tìm thấy; 10.423 cụm lấy từ tiêu đề: 0 ra nhầm bản |
| AC-6 | đạt | 369 bản × 4 hồ sơ: cột trống luôn là `unknown`, 0 sai |
| AC-7 | đạt | 213 ca chung với backend, file chuẩn sinh từ code backend bằng Node; test xanh |
| AC-8 | đạt | 369 bản: link nguồn, ngày cập nhật khớp gốc; `deadline = null` luôn kèm câu nói rõ |
| AC-9 | đạt | Test hợp đồng; `git diff 595dfdcb -- contracts/` trống |
| AC-10 | đạt | Test; 10 hồ sơ chạy lại qua công cụ thật ra đúng top 5 đã khóa (10/10) |
| AC-11 | đạt | Test; thật: điểm giảm dần, không bản nào có `fail`, không quá 3 lý do (thực tế thấy tối đa 1) |
| AC-12 | đạt | Test; thật: 265 đến 301 ứng viên vẫn `rankedBy = score` |
| AC-13 | đạt | Tắt `ai/` giữa phiên: lượt sau trả trong 0,2 giây, `rankedBy = deadline`, có lời báo |
| AC-14 | đạt | `/health` báo false rồi true; chưa sẵn sàng thì `/v1/rank` trả 503; đúng revision `614241f6`; chạy pytest với `HF_HOME` trống không tải gì |
| AC-15 | đạt | MacBook M2 8 GB, 25/12/2026, 2 lô × 200 mục: maximum resident set size 929 MiB, peak memory footprint 1,15 GiB. Không nạp bge-m3 |
| AC-16 | đạt | Trang có 125 dòng cho 10 hồ sơ (9 đến 16 dòng mỗi hồ sơ), chưa ô nào chọn sẵn, không có tên phương án, xuất được file |
| AC-17 | đạt | Tester tự tính lại 40 ô, khớp `report.py`; mặc định `tfidf` đúng quy tắc. Nhãn do AI gán (mục 2) |
| AC-18 | đạt | Cả 3 công cụ qua HTTP cục bộ và qua quick tunnel, không khóa (tunnel mở 93 giây rồi tắt). Chưa thử: thêm URL trong giao diện Claude |
| AC-19 | đạt | Cổng 8010 và 8001 chỉ nghe 127.0.0.1; qua tunnel `/`, `/health`, `/v1/rank`, `/docs` đều 404; tắt tunnel thì URL trả 530 |
| AC-20 | đạt | Ghi, xóa, truncate, drop, tạo bảng đều bị Postgres từ chối (thử trên 5434); trên 5433 role chỉ SELECT được `v2.scholarships`; thiếu `MCP_DATABASE_URL` thì dừng với mã 1 |
| AC-21 | đạt | Đúng 30 lượt / IP và 120 lượt / phút thì bị chặn, đợi 57 giây gọi lại được; body 70.000 byte trả 413; batch trả 400 |
| AC-22 | đạt | 40 lượt cùng lúc từ 160.79.104.10: 24 chạy, 16 nhận "thử lại sau", không bị chặn theo IP; test đo không quá 4 lượt chạy cùng lúc |
| AC-23 | đạt | Giá trị đánh dấu gửi qua tunnel và 38 lượt sai ở vòng cuối: 0 lần xuất hiện trong log của MCP, `ai/` và cloudflared |
| AC-24 | đạt | Test chèn lệnh ở tiêu đề, tóm tắt, điều kiện, ghi chú hạn; `dataNotice` có mặt ở cả ba công cụ |
| AC-25 | đạt | `chatbot/`: ruff sạch, 2525 test đạt, 87 bỏ qua (test cũ cần `DATABASE_URL`); `ai/`: ruff sạch, 104 đạt; không đổi gì ngoài `chatbot/`, `ai/`, `docs/build/mcpServer/` |
| AC-26 | đạt | README có ba cách nối, cách bật / tắt và đường đi của dữ liệu; lệnh stdio chạy được. Chưa thử: mở Claude Desktop |

## 2. precision@5

10 hồ sơ giả, 125 dòng nhãn (68 phù hợp, 57 không). Cấu hình bốn phương án khóa ở commit `9d258984`, trước khi có nhãn.

| Hồ sơ | mock | tfidf | embed | Phương án 0 (luật backend) |
|---|---|---|---|---|
| p01 data science, thạc sĩ | 0,8 | 0,8 | 0,8 | 0,6 |
| p02 public health, Anh | 0,8 | 0,6 | 0,8 | 0,8 |
| p03 computer science, Nhật | 0,6 | 0,6 | 0,6 | 0,8 |
| p04 mechanical engineering, Đức | 0,2 | 0,2 | 0,4 | 0,0 |
| p05 economics, tiến sĩ | 0,4 | 0,4 | 0,0 | 0,8 |
| p06 business administration, Úc | 0,8 | 0,8 | 0,8 | 1,0 |
| p07 international law, Pháp | 0,4 | 0,8 | 0,8 | 0,4 |
| p08 environmental science, Hà Lan | 0,2 | 0,6 | 1,0 | 1,0 |
| p09 biotechnology, Hàn Quốc | 0,6 | 0,6 | 0,6 | 0,8 |
| p10 education, thạc sĩ | 0,8 | 0,8 | 0,4 | 0,4 |
| **Trung bình** | **0,56** | **0,62** | **0,62** | **0,66** |

- Quy tắc: `embed` thành mặc định khi trung bình hơn phương án 0 ít nhất 0,1 và không hồ sơ nào kém quá 0,2. Thực tế `embed` kém 0,04 về trung bình và kém 0,8 ở p05, nên mặc định là `tfidf`.
- Nhãn do AI (Claude) gán, chủ dự án chấp nhận dùng nguyên bản, chưa soát từng dòng. Khoảng 19 dòng là ngành gần chứ không trùng. Đổi một nhãn thì trung bình đổi 0,02.
- Quy tắc "Erasmus Mundus ghi Europe là đúng nước" ảnh hưởng lớn: bỏ quy tắc này thì `tfidf` còn 0,40, `embed` 0,32, phương án 0 vẫn 0,66. Mặc định không đổi.
- Chỉ 31/284 học bổng trong ảnh chụp có tóm tắt, không bản nào có ngành, nên cả bốn phương án gần như chỉ chấm tiêu đề. Bảng này dùng để chọn mặc định, không phải thước đo chất lượng ngoài thực tế.

## 3. Cách nối vào Claude

Chi tiết ở `chatbot/README.md`, mục "MCP server". Thay `/duong/dan/…` bằng đường dẫn trên máy:

```bash
# Claude Code
claude mcp add scholarsgo -- uv run --directory /duong/dan/chatbot --env-file .env.mcp python -m chatbot.cli mcp

# Dịch vụ xếp hạng cho công cụ gợi ý (để chạy ở một cửa sổ riêng)
cd /duong/dan/ai && uv run --no-sync --env-file ../chatbot/.env.mcp uvicorn app.main:create_app_from_env --factory --host 127.0.0.1 --port 8001
```

Claude Desktop: Settings → Developer → Edit Config, thêm khối dưới rồi mở lại app.

```json
{ "mcpServers": { "scholarsgo": {
  "command": "/duong/dan/uv",
  "args": ["run", "--directory", "/duong/dan/chatbot", "--env-file", ".env.mcp", "python", "-m", "chatbot.cli", "mcp"]
} } }
```

Qua URL (Claude trên web, điện thoại), chạy trong `chatbot/`, mỗi lệnh một cửa sổ:

```bash
uv run --env-file .env.mcp python -m chatbot.cli mcp --http --port 8010
cloudflared tunnel --url http://127.0.0.1:8010 --http-host-header 127.0.0.1:8010
```

Lấy địa chỉ `https://….trycloudflare.com` mà `cloudflared` in ra, thêm `/mcp` vào cuối, rồi dán vào Claude: Settings → Connectors → Add custom connector, không cần đăng nhập.

- Không bật `ai/` thì công cụ gợi ý vẫn trả lời, xếp theo hạn nộp và nói rõ như vậy.
- URL không có khóa và đổi sau mỗi lần bật: ai có địa chỉ cũng gọi được (chỉ đọc học bổng). Dùng xong thì Ctrl+C ở cả hai cửa sổ và gỡ connector.
- Dữ liệu người dùng đi qua Claude (Anthropic) và Cloudflare trước khi tới máy này. Server không lưu, log không ghi tham số hay IP.
- Role `mcp_reader` có 5 kết nối, mỗi tiến trình MCP dùng tới 4: chạy cùng lúc Claude Desktop, Claude Code và bản HTTP thì lúc đông có lượt báo "thử lại sau".

## 4. Lỗi minor còn lại

Không lỗi nào dưới đây chặn nghiệm thu. Mục có chữ "dữ liệu thật" là gặp được với dữ liệu hiện tại.

**Hạn nộp trên thẻ**

1. Gates Cambridge (dữ liệu thật): thẻ báo "còn nhận hồ sơ; hạn 06/01/2027" mà không có LƯU Ý, trong khi phạm vi của mốc ghi "một số khóa đã đóng ngày 08/12/2026". LƯU Ý chỉ bật khi có từ hai mốc. Sửa ở dữ liệu là đủ (`viecChoNhom.md`).
2. RTP Úc (dữ liệu thật): hai mốc chỉ là của khoa Y, Đại học Melbourne, nhưng thẻ hiện 31/01/2027 như hạn chung.
3. 5 bản chưa mở nhận đơn vẫn ghi "còn nhận hồ sơ" (dữ liệu thật): Nitori (mở từ 17/02/2027), IMARC, IMAgein, ARURCOHE, Sophia New Student. Ngày mở chỉ thấy ở `getScholarship`.
4. Hỏi "Emile Boutmy thạc sĩ" bằng tên mà không kèm hồ sơ: thẻ vẫn hiện 13/01/2027 với LƯU Ý chung, vì bậc nêu trong tên chưa được dùng cho thẻ.
5. Chưa bản thật nào mắc: phạm vi ghi "đại học và sau đại học" hoặc "ứng viên có bằng cử nhân" có thể bị đọc thiếu hoặc thừa bậc Đại học, làm thẻ ẩn nhầm hạn còn hiệu lực; hạn nộp vào trường riêng theo bậc chưa được xét.

**Tìm theo tên**

6. "tiến sỹ", "thạc sỹ", "nghiên cứu sinh" không được hiểu là bậc học (dữ liệu thật): "leeds tiến sỹ" ra thẳng học bổng thạc sĩ của Leeds, "NTU thạc sỹ" ra thẳng bản tiến sĩ.
7. "AIT" ra một lựa chọn là ARES kèm lời báo chưa chắc, trong khi học bổng do AIT cấp có tên AIT ở đơn vị cấp chứ không ở tiêu đề. "nus", "hkpfs" cũng thành một lựa chọn cần xác nhận, vì chỉ trùng chữ cái đầu.
8. Không tìm thấy dù có trong dữ liệu: "học bổng chính phủ Hungary / Thái Lan / Ba Lan / Đan Mạch / New Zealand" (gõ tên tiếng Anh thì ra), "ICDF", "SISGP", "học bổng Viện Thụy Điển", "Đề án 89 Úc", và tên kèm chữ không dấu ngoài tên ("han nop", "dieu kien").
9. "học bổng thạc sĩ KAIST" ra 2 trong 4 bản KAIST; "JAPAN STUDY SUPPORT Scholarships Nhật Bản" ra một lựa chọn sai (học bổng này đã đóng).
10. Ra thẳng dù chưa chắc: "play" (RE_PLAY), và 11 cụm trùng phần đầu tiêu đề như "jasso cho sinh viên". Ngành viết tiếng Anh ("computer science") ra một lựa chọn kèm lời báo chưa chắc thay vì "không tìm thấy".

**Dữ liệu và xếp hạng**

11. Quốc tịch và tuổi luôn là "chưa rõ" vì bản dữ liệu local thiếu cột; 87 bản không ghi bậc; `provider` của vài bản là mảnh câu.
12. `embed` xếp kém khi ngành viết tiếng Việt (mô tả công cụ đã yêu cầu Claude gửi tiếng Anh); lần chấm đầu của `embed` sát trần 5 giây, cần chạy lệnh làm nóng sau khi bật `ai/`.
13. `rank_snapshot.py` giữ một thẻ cho mỗi học bổng, mà câu về hạn giờ phụ thuộc bậc của hồ sơ. Chỉ ảnh hưởng khi dựng lại trang gán nhãn.

**Vận hành và an toàn**

14. Role `mcp_reader` còn quyền TEMP mặc định của Postgres (tạo được bảng tạm nếu có mật khẩu của role).
15. Giới hạn 5 kết nối của role: 2 tiến trình MCP cùng bị gọi dồn thì 13/72 lượt báo "thử lại", 3 tiến trình thì 42/108; gọi lại là được.
16. URL công khai không khóa: ai có địa chỉ cũng dùng hết được trần chung 120 lượt / phút; một máy có cả IPv4 và IPv6 được 60 lượt / phút; nhiều request gửi body nhỏ giọt có thể chiếm chỗ vài giây (mới là nghi ngờ, chưa thử).
17. Client đời cũ ngắt giữa chừng thì lượt gọi chạy nốt tối đa 15 giây; kết nối gửi header dở dang không có hạn giờ; câu SQL chỉ có hạn giờ ở phía Postgres.
18. Nếu mọi dòng dữ liệu đều hỏng thì công cụ báo "không có học bổng" thay vì báo lỗi; hỏng một phần thì tổng số thiếu mà không có ghi chú. Hiện không dòng nào hỏng.
19. Bộ lọc tên có thể sửa nhầm tiêu đề kiểu "Booking.com …" hoặc mở đầu bằng "Học bổng:". Hiện 0 bản bị ảnh hưởng.
20. `id` chứa ký tự NUL báo "chưa đọc được dữ liệu" thay vì đầu vào sai; tìm theo tên với 200 ký tự cố ý mất tới 0,63 giây CPU.
21. Test nghiệm thu tính "hôm nay" một lần lúc bắt đầu: lượt chạy đi qua 0 giờ thì một test đỏ giả.

## 5. Điều cần chủ dự án quyết định

1. **Thử trong Claude:** thêm URL vào Claude và mở Claude Desktop là hai việc chưa ai thử được.
2. **Push và PR:** nhánh chưa push. Nhánh còn thiếu 2 commit sửa luật harness đã có trên `upstream/dev`, nên merge trước khi mở PR. `.claude/settings.json` đang có thay đổi chưa commit do cài plugin, không thuộc nhánh này.
3. **Dữ liệu rồi đo lại:** bổ sung tóm tắt và ngành cho học bổng, sau đó chụp lại và đo lại bốn cách xếp hạng (đã thống nhất làm sau). Các việc khác cho nhóm nằm ở `viecChoNhom.md`.
4. **Nhãn precision@5:** nhãn do AI gán. Cần quyết có soát lại trước khi dùng số đo cho việc khác ngoài chọn mặc định hay không.
5. **Luật backend (phương án 0):** đang cao nhất (0,66) nhưng quy tắc chỉ cho chọn giữa `embed` và `tfidf`. Đề nghị giữ `tfidf` và xét lại sau khi đo lại.
6. **Role `mcp_reader`:** để nguyên quyền TEMP và giới hạn 5 kết nối, hay nâng giới hạn nếu muốn chạy nhiều bản cùng lúc.
7. **Lỗi minor:** có mở việc sửa tiếp không. Đáng làm trước: mục 6 ("tiến sỹ"), mục 4 (bậc trong tên), mục 3 (ngày mở nhận đơn).
8. **Phép kiểm hạn theo bậc của Tester:** ba script nằm ở thư mục tạm của phiên Tester, mất khi máy khởi động lại. Cần quyết có giữ lại để dò dữ liệu sau lần nạp tới hay không.

## 6. Kiểm tra cuối của Planner

Chạy trên code của commit `1dd1bc65`; các commit sau đó chỉ đổi tài liệu.

- `chatbot/`: `ruff check`, `ruff format --check` sạch; pytest 2525 đạt, 87 bỏ qua (chạy tách: 2234 ngoài nghiệm thu, 291 nghiệm thu).
- `ai/`: ruff sạch; pytest 104 đạt, 0 bỏ qua (chạy với `--no-sync` để giữ nhóm tùy chọn `embed`).
- `git diff 53dac1f7 -- chatbot/tests/acceptance ai/tests/acceptance` trống; `contracts/`, `backend/`, `frontend/` không đổi so với `595dfdcb`.
- Server thật qua stdio và HTTP cục bộ: cả ba công cụ trả lời; chỉ nghe 127.0.0.1; `/`, `/health`, `/docs`, `/v1/rank`, `/mcp/` trả 404; 33 thẻ đã xem đều có link nguồn, hạn và ngày cập nhật; log không có chữ người dùng nhập.
- Quét 369 học bổng thật qua bước dựng thẻ với 4 lựa chọn bậc: 0 lỗi; 301 thẻ đang mở, 15 thẻ mang LƯU Ý về mốc hạn.
