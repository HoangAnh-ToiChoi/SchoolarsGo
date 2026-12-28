# Email thông minh: bản chốt để báo cáo và demo

Chốt ngày 26/12/2026. Bản này gom luật, ví dụ, kết quả test và các bước bấm. Giải thích dài hơn ở [`overview.md`](overview.md), chi tiết kỹ thuật ở [`spec.md`](spec.md).

## Nói trong 30 giây

ScholarsGo có ba loại mail. Mail **học bổng mới** dựa trên bộ lọc người dùng theo dõi. Mail **nhắc hạn** dựa trên học bổng họ đã lưu hoặc đang làm đơn. Mail **mời quay lại** dựa trên thói quen: người dùng vắng 3 ngày (và lần nữa khi vắng 14 ngày) thì hệ thống xem lại 30 ngày họ đã xem, tìm, lưu gì, rồi gửi tối đa 3 học bổng hợp với họ. Không có học bổng nào đủ hợp thì không gửi.

## Luật của ba loại mail

| Mail | Lịch thiết kế | Gửi khi | Số học bổng |
|---|---|---|---|
| Học bổng mới | 8:00 Chủ nhật | Khớp mọi tiêu chí của bộ lọc đang theo dõi, hoặc hợp hồ sơ (cần bật riêng) | Tối đa 10 mỗi tuần |
| Nhắc hạn nộp | 8:00 mỗi ngày | Học bổng đã lưu hoặc đơn nháp còn 7 ngày, rồi còn 1 ngày | Các học bổng tới mốc |
| Mời quay lại | 8:00 mỗi ngày | Vắng 3 ngày hoặc 14 ngày, và có học bổng đạt luật 10 tiêu chí | Tối đa 3 |

Mỗi loại có ba lựa chọn trong Hồ sơ: mail + chuông, chỉ chuông, tắt.

## Luật 10 tiêu chí của mail mời quay lại

### Bước 1: tìm thói quen

| Hành động | Điểm |
|---|---|
| Xem chi tiết | 1 |
| Tìm kiếm | 1 |
| Lưu | 3 |
| Tạo đơn | 5 |
| Bấm "Không quan tâm" | −3 |

Chỉ tính 30 ngày trước lúc rời web, cứ 7 ngày điểm giảm một nửa. Trong lúc vắng thì điểm giữ nguyên, nên mail ngày 14 dùng cùng mốc với mail ngày 3. Tổng dưới 5 điểm thì chưa gửi: người chỉ xem giúp bạn thường dừng ở 3–4 lượt xem. Ở mỗi mục, giá trị nhiều điểm nhất được coi là thói quen.

### Bước 2: đếm tiêu chí khớp

| Thói quen, cần 3/5 | Hồ sơ, cần 2/5 |
|---|---|
| Nước hay xem | Nước mong muốn |
| Ngành hay xem | Ngành mong muốn |
| Bậc học hay xem | Bậc mong muốn |
| Mức tài trợ hay xem | Lĩnh vực trong CV |
| Trường hoặc đơn vị cấp hay xem | Kỹ năng trong CV |

Học bổng phải đạt **cả hai cột**. Học bổng **không ghi ngành** hoặc **không rõ nước** (nhiều nước, ghi "International") thì bỏ qua tiêu chí đó, không tính là trượt; trống ngành thì kỹ năng trong CV cũng bỏ qua nếu bài không nhắc tới. Số tiêu chí cần khớp tính lại theo các mục còn so được, nhưng luôn cần ít nhất 2 thói quen khớp (người mới có 1 thói quen thì cần 1). Mức tài trợ và trường không ghi thì vẫn tính là không khớp. (Đổi ngày 27/12/2026: trước đây trống là trượt, nên người có CV mất mail mà người chưa có CV lại nhận được.)

Ngành mong muốn và lĩnh vực trong CV tính là khớp khi học bổng ghi đúng ngành, ngành gần (phần mềm với Computer Science) hoặc khối rộng chứa ngành đó (phần mềm với STEM). Chỉ chung một chữ như Software Engineering với Mechanical Engineering thì không khớp. (Đổi ngày 28/12/2026; ngành hay xem vẫn so theo chữ.)

Người dùng mới có vài mục thói quen thì cần khớp quá nửa số mục đang có: có 1 mục cần 1, có 2–3 mục cần 2, có 4–5 mục cần 3. Ví dụ Lan chỉ tìm "Nhật thạc sĩ" thì học bổng phải đúng cả Nhật lẫn Master.

Người dùng khai chưa đủ hồ sơ thì cần khớp một nửa số mục đã khai (làm tròn lên, tối đa 2). Chưa khai gì thì chỉ xét thói quen.

### Bước 3: chọn học bổng để gửi

- Bỏ học bổng đã báo, đã xem trong 30 ngày, đã lưu, đã có đơn hoặc chắc chắn trượt điều kiện.
- Bỏ học bổng còn dưới 7 ngày tới hạn, vì không kịp làm hồ sơ. Chưa rõ hạn thì vẫn xét.
- Khớp nhiều tiêu chí hơn đứng trước. Bằng nhau thì ưu tiên cái khớp thói quen nhiều hơn.
- Mỗi đợt vắng tối đa hai mail: khi vắng 3 ngày và khi vắng 14 ngày, cách nhau ít nhất 7 ngày, học bổng không trùng. Vắng quá 30 ngày thì thôi hẳn tới khi họ quay lại.
- Đã hiện trên chuông mà lỗi trước khi xếp mail thì lượt chạy sau gửi bù, trong vòng 2 ngày.

## Ví dụ minh họa: Lan

Lan hay xem học bổng **Nhật, Computer Science, Master, toàn phần, Đại học Tokyo**. Hồ sơ Lan ghi muốn đi **Đức, Computer Science, Master**; CV có lĩnh vực **Software** và kỹ năng **Python**.

| Học bổng | Thói quen | Hồ sơ | Kết quả |
|---|---|---|---|
| A: Nhật, Computer Science, Master, toàn phần, Đại học Kyoto | 4/5 | 3/5 | **Gửi**, khớp 7/10 |
| B: Đức, Computer Science, Master, bán phần, TU Munich | 2/5 | 4/5 | Không gửi, thiếu thói quen |
| C: Nhật, Medicine, Master, toàn phần, Đại học Osaka | 3/5 | 1/5 | Không gửi, thiếu hồ sơ |

Học bổng B đúng nước Lan muốn nhưng vẫn không vào mail này, vì gần đây Lan không quan tâm kiểu học bổng đó. Nếu Lan theo dõi bộ lọc "Đức", mail học bổng mới sẽ lo phần này.

## Kết quả test

### Mail thật đã nhận trong Gmail

Bấm bằng tài khoản admin lúc 4:04–4:05 ngày 26/12/2026. Bấm riêng từng nút, sau đó bấm "Mô phỏng cả 3": nhận đủ **6/6 mail**.

Tài khoản này theo dõi bộ lọc Trung Quốc + Master, hồ sơ khai Nhật + Computer Science + Master, chưa có CV. Vì thiếu 2 mục CV nên tổng chỉ còn 8 tiêu chí.

| Mail | Bấm riêng | Bấm cả 3 |
|---|---|---|
| Học bổng mới | Schwarzman Scholars, Chinese Government Scholarships, Equity Initiative Fellowship: đều khớp bộ lọc | Gửi lại 3 học bổng trên và Huazhong CSC đã báo trước đó |
| Sắp tới hạn | Eiffel (hạn 31/12/2026), đã lưu | Oxford Pershing Square (hạn 7/1/2027), đã lưu |
| Có thể quan tâm | KU Leuven, TaiwanICDF: đều khớp 5/8 | Gửi lại Swedish Institute, NL Scholarship, KAIST: đều khớp 5/8 |

Lượt bấm trước đó, lúc 3:59, mail học bổng mới bị bốc ngẫu nhiên vì nút bỏ sót học bổng nằm ngoài 50 cái đầu danh sách. Lỗi này đã sửa, và 6 mail ở bảng trên là kết quả sau khi sửa.

### Test tự động

| Kiểm tra | Kết quả |
|---|---|
| So luật 10 tiêu chí trên 2.800 cặp thói quen và hồ sơ, mỗi cặp với 360 học bổng | 0 trường hợp lệch |
| Trường hợp riêng (thiếu CV, thiếu điểm, tắt mail…) | 16/16 đạt |
| So tên ngành | 35/35 đạt |
| Gọi mời quay lại 3 lần cùng lúc | Mỗi người vẫn chỉ có 1 mail |
| Ba loại mail với nhiều người dùng giả | Đúng email và đúng học bổng của từng người |
| Bộ test backend | 506/506 đạt |
| Bộ test trang admin | Giao diện 28/28, backend 20/20 |

### Chưa kiểm bằng mail thật

- **Mail do lịch 8:00 tự gửi.** Lịch đã bật trên Supabase từ 26/12/2026 và backend trả 200, nhưng chưa có mail nào do lịch gửi (xem [`doiChieuBaoCao.md`](doiChieuBaoCao.md)). Khi trình bày, nói rõ đang dùng nút mô phỏng.
- **Nhắc hạn gửi lại** khi mọi học bổng đã lưu đều được nhắc rồi. Phần này mới qua test tự động.

## Các bước bấm khi demo

### Chuẩn bị

1. Bật web sinh viên (cổng 5173), API (cổng 3000), backend admin (3001) và trang admin (5174) trên cùng máy trình bày.
2. Ở web sinh viên, kiểm tra tài khoản demo:
   - Đang theo dõi một bộ lọc có học bổng khớp.
   - Đã lưu ít nhất một học bổng còn hạn.
   - Đã khai mục tiêu và có từ 5 điểm hành vi, ví dụ lưu 2 học bổng trong hôm đó.
   - Ba loại thông báo đang để "Mail + chuông".
3. Đăng nhập trang admin bằng chính email sẽ mở cho thầy xem. Mail mô phỏng chỉ gửi về tài khoản đang bấm.
4. Bấm thử trước giờ trình bày và chụp lại mail để dự phòng mất mạng.

### Trình bày

1. Mở web sinh viên, cho thầy xem bộ lọc, học bổng đã lưu và mục tiêu trong Hồ sơ.
2. Mở trang admin, vào **Thông báo**.
3. Bấm **Báo học bổng mới**. Trong Gmail, tìm mục "Khớp bộ lọc bạn theo dõi".
4. Bấm **Nhắc hạn nộp**. Mail ghi "Còn 1 ngày tới hạn" vì nút tua tới 1 ngày trước hạn thật.
5. Bấm **Nghỉ 3 ngày, mời quay lại**. Chỉ vào một học bổng và đếm từng tiêu chí khớp.
6. Muốn nhanh thì bấm **Mô phỏng cả 3** thay cho bước 3 đến 5.

### Dễ vấp

| Gặp | Làm |
|---|---|
| Không thấy mail học bổng mới | Mở tab **Quảng cáo** trong Gmail |
| Mở mail ra thấy nội dung cũ | Gmail gộp mail cùng tiêu đề, kéo xuống mail dưới cùng |
| Bấm link trong mail không mở được | Link trỏ về `localhost:5173`, chỉ mở trên máy đang chạy web |
| Mail ghi "bốc ngẫu nhiên" | Tài khoản chưa có dữ liệu phù hợp, kiểm tra lại bộ lọc hoặc học bổng đã lưu |
| Nút mời quay lại báo không tạo gì | Chưa đủ 5 điểm hoặc không có học bổng đạt luật, đọc câu lý do trên màn hình |

## Câu thầy có thể hỏi

**Em khai muốn đi Nhật, sao mail gửi Thụy Điển?**
Học bổng Thụy Điển khớp ngành, bậc và mức tài trợ hay xem (3/5), khớp cả ngành và bậc trong hồ sơ (2/3). Nước là một tiêu chí, không phải điều kiện bắt buộc. Người chỉ muốn một nước thì theo dõi bộ lọc nước đó.

**Sao cần cả thói quen lẫn hồ sơ?**
Thói quen cho biết gần đây họ quan tâm gì, nhưng có thể lệch nếu họ tìm giúp bạn. Hồ sơ giữ gợi ý bám vào mục tiêu của chính họ.

**Sao chọn mốc 3 và 2?**
Đây là mốc nhóm tự đặt: thói quen phải khớp quá nửa, vì mail này dựa chủ yếu vào thói quen. Nhóm chưa có số liệu người dùng thật để chứng minh đây là mốc tốt nhất.

**Mail này có dùng AI không?**
Mail mời quay lại không dùng AI. Hệ thống đếm tiêu chí theo luật nên giải thích được từng học bổng. AI chỉ dùng cho phần "hợp hồ sơ" của mail học bổng mới, và phần đó không chạy trong lần test này.

**Mail có gửi nhầm người không?**
Mail lấy địa chỉ từ tài khoản của người được gợi ý. Test với nhiều người dùng giả đều đúng người. Nút admin chỉ gửi cho tài khoản đang bấm.

## Code nằm ở đâu

| Việc | File |
|---|---|
| Luật 10 tiêu chí | [`comebackMatch.service.js`](../../ScholarGo-api/src/services/notification/comebackMatch.service.js) |
| Chọn người và học bổng để mời | [`comeback.service.js`](../../ScholarGo-api/src/services/notification/comeback.service.js) |
| Mốc 3/5, 2/5, 5 điểm, 3 ngày, 14 ngày | [`notificationMatching.js`](../../ScholarGo-api/src/constants/notificationMatching.js) |
| Điểm từng hành động | [`forYou.js`](../../ScholarGo-api/src/constants/forYou.js) |
| Ba nút mô phỏng | [`simulation.service.js`](../../ScholarGo-api/src/services/notification/simulation.service.js) |
| Lịch trên Supabase | [`035_backendCron.sql`](../../ScholarGo-api/scripts/migrations/035_backendCron.sql) |
