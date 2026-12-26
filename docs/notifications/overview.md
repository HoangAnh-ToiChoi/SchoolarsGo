# Thông báo ScholarsGo: đọc nhanh

Bản này để hiểu và đi trình bày. Bảng, API, hằng số, tên class nằm ở [`spec.md`](spec.md).

## Có ba luồng, mỗi luồng một lịch

| Luồng | Khi nào chạy | Báo cho ai | Báo gì |
|---|---|---|---|
| **Học bổng mới** | 8:00 sáng Chủ nhật | Người đang theo dõi bộ lọc, người bật "hợp hồ sơ" | Học bổng mới thêm trong tuần (mức 1 và mức 2) |
| **Nhắc hạn nộp** | Kiểm tra 2:00 sáng, gửi mail 8:00 sáng mỗi ngày | Người đã lưu học bổng hoặc có đơn đang nháp | Học bổng còn 7 ngày, rồi còn 1 ngày |
| **Mời quay lại** | 8:00 sáng mỗi ngày | Người vắng đủ 3 ngày liền, và lần nữa khi vắng đủ 14 ngày | Tối đa 3 học bổng đang mở hợp thói quen của họ (mức 3) |

Thông báo nào cũng hiện ở chuông. Có mail kèm theo hay không là do người dùng chọn.

## Người dùng thấy gì

**Lan theo dõi bộ lọc "Nhật Bản · Thạc sĩ".** Thứ Tư, admin thêm một học bổng Nhật. Lan chưa thấy gì. Sáng Chủ nhật, chuông của Lan có dòng "Học bổng mới khớp 'Thạc sĩ · Nhật Bản'" và hộp thư có một mail "Học bổng mới".

**Lan lưu học bổng MEXT còn 5 ngày.** Chuông có dòng nhắc ngay lúc lưu. 8:00 sáng hôm sau, mail nhắc hạn tới, ghi đúng số ngày còn lại hôm đó. Khi còn 1 ngày, Lan được nhắc thêm lần nữa. Nộp đơn rồi thì hết nhắc.

**Lan bận, 3 ngày không vào web.** 8:00 sáng, Lan nhận mail "Học bổng bạn có thể quan tâm" với tối đa 3 học bổng. Lan vẫn chưa quay lại thì tới ngày 14 có thêm một mail với học bổng khác, rồi thôi hẳn cho đợt vắng này.

Trong **Hồ sơ → Cài đặt thông báo**, mỗi loại có ba lựa chọn:

- **Mail + chuông**
- **Chỉ chuông**
- **Tắt**

Mặc định, nhắc hạn, khớp bộ lọc và mời quay lại là "Mail + chuông". "Hợp hồ sơ" mặc định tắt: phải tự bật và đồng ý cho AI đọc hồ sơ.

## Mức 1: khớp bộ lọc

Người dùng tự đặt bộ lọc, ví dụ nước, bậc học, mức tài trợ. Học bổng phải khớp **mọi** tiêu chí mới được báo. Luật khớp giống hệt lúc lọc ở trang chủ, không có AI.

## Mức 2: qua hai cửa

Mỗi học bổng mới phải qua hai cửa thì mới tới tay người dùng.

**Cửa 1, luật cứng.** So năm điều kiện: bậc học, GPA, IELTS, quốc tịch, tuổi. Chắc chắn trượt một điều kiện là loại ngay. Thiếu thông tin thì ghi "chưa rõ" và cho đi tiếp, vì loại nhầm một học bổng tốt tệ hơn là để người dùng tự kiểm tra.

| Hồ sơ của Minh | Học bổng yêu cầu | Kết quả cửa 1 |
|---|---|---|
| GPA 3.4 | GPA từ 3.0 | Đạt |
| IELTS 6.0 | IELTS từ 6.5 | Trượt, loại luôn |
| Chưa khai năm sinh | Dưới 30 tuổi | Chưa rõ, đi tiếp |

**Cửa 2, AI chấm điểm.** Học bổng còn lại được AI so với ngành, kinh nghiệm và mục tiêu trong hồ sơ. Lấy từ 0.35 điểm trở lên, điểm cao đứng trước, tối đa 5 học bổng mỗi tuần, kèm lý do.

Con số **0.35 không có nghĩa là "hợp 35%"**. Đó là điểm để xếp hạng học bổng này với học bổng kia, và ngưỡng đang đặt tạm cho tới khi có số liệu thí nghiệm.

Nói gọn: cửa 1 trả lời "có được nộp không", cửa 2 trả lời "nên xem cái nào trước".

## Mức 3: mời quay lại

Hệ thống nhìn lại 30 ngày hành vi: xem 1 điểm, tìm 1 điểm, lưu 3 điểm, tạo đơn 5 điểm, bấm "Không quan tâm" trừ 3 điểm. Hành vi càng cũ càng nhẹ, 7 ngày giảm một nửa, tính tới lúc họ rời web chứ không giảm thêm trong lúc vắng. Giá trị nhiều điểm nhất ở mỗi mục (nước, ngành, bậc, mức tài trợ, trường) được coi là thói quen.

Mức này xét **mọi học bổng đang mở còn ít nhất 7 ngày tới hạn** (hoặc chưa rõ hạn), không chỉ học bổng mới, trừ những cái người dùng đã được báo, đã mở xem trong 30 ngày qua, đã lưu hoặc đã có đơn. Lượt xem vẫn tính vào thói quen, chỉ là không mời lại đúng học bổng đó. Muốn được gửi phải qua hai chốt:

- Người dùng có ít nhất 5 điểm hành vi. Người mới dùng, hoặc chỉ xem giúp bạn 3–4 cái, thì chưa đoán.
- Học bổng khớp ít nhất 3/5 thói quen (nước, ngành, bậc, mức tài trợ, trường; chưa ghi trường thì lấy đơn vị cấp) và 2/5 hồ sơ (nước, ngành, bậc mong muốn, lĩnh vực và kỹ năng trong CV). Mới có ít mục thói quen thì cần khớp quá nửa số mục đang có. Khai ít thì cần khớp một nửa số đã khai, chưa khai gì thì chỉ xét thói quen. Không cái nào đạt thì không gửi. Khớp nhiều tiêu chí hơn đứng trước, bằng nhau thì ưu tiên khớp thói quen.

## Chống làm phiền

- Một học bổng chỉ báo một lần cho mỗi người. Khớp cả bộ lọc lẫn hồ sơ thì tính là khớp bộ lọc.
- Mức 1 và mức 2 cùng có kết quả thì gộp chung **một mail**.
- Mức 1 và mức 2 cộng lại tối đa 10 thông báo mỗi tuần. Hết chỗ thì mức 2 bị cắt trước.
- Mời quay lại: mỗi đợt vắng tối đa hai mail (ngày 3 và ngày 14), nhiều nhất một mail mỗi tuần. Vắng quá 30 ngày thì thôi.
- Mail gợi ý có link hủy, bấm là chuyển sang "Chỉ chuông", không cần đăng nhập. Mail nhắc hạn vẫn gửi, vì đó là việc người dùng tự đặt.

## Mail đi qua hàng đợi

Giống quán ăn: bếp không chạy ra giao từng món mà đặt lên quầy, người phục vụ lấy ra giao. Ba luồng trên chỉ ghi mail vào bảng `email_outbox`. Mỗi phút có một việc nền lấy mail trong đó ra gửi.

Gửi lỗi thì thử lại sau 1, 5, 30 rồi 120 phút, đủ 5 lần thì đánh dấu lỗi. Server tắt giữa chừng thì mail vẫn nằm trong bảng, bật lại gửi tiếp.

## Admin mô phỏng thế nào

Trang Thông báo của admin có ba nút, đúng ba luồng ở trên, chạy code thật nhưng **chỉ cho tài khoản admin đang bấm**:

- **Báo học bổng mới:** coi các học bổng đang mở mà admin chưa được báo là học bổng vừa thêm. Nút này bỏ qua số thông báo đã nhận trong tuần để bấm thử được nhiều lần (mỗi lượt vẫn tối đa 10). Học bổng khớp bộ lọc được xét trước; đã báo hết thì gửi lại chính chúng.
- **Nhắc hạn nộp:** tua tới 1 ngày trước hạn của học bổng gần nhất admin đã lưu mà chưa gửi mail nhắc mốc này.
- **Nghỉ 3 ngày, mời quay lại:** coi như admin vừa vắng 3 ngày. Chọn học bổng đúng luật của lịch thật: không cái nào khớp đủ thì không gửi; khớp đủ nhưng đã báo hết thì gửi lại chính các học bổng đó để bấm lại được nhiều lần.

Bấm xong có câu báo tạo được gì, hoặc vì sao không tạo ("bạn chưa bật bộ lọc theo dõi nào", "mốc này đã nhắc bạn rồi"…). Sinh viên khác không nhận gì, và học bổng không bị đánh dấu đã xét nên Chủ nhật vẫn báo bình thường.

Bấm "Mô phỏng cả 3" ra ba mail riêng: "[Test] Học bổng mới", "[Test] Học bổng sắp tới hạn", "[Test] Học bổng bạn có thể quan tâm". Không có học bổng phù hợp thì hai nút đầu bốc ngẫu nhiên 5 học bổng đang mở; nút mời quay lại không gửi và báo lý do, để mail luôn đúng luật. Mail chạy theo lịch thật không có nhãn [Test].

Nút **Gửi hàng đợi mail** thì khác: nó gửi ngay mọi mail thật đang chờ, thay vì đợi tới phút kế tiếp.

## Câu thầy có thể hỏi

- *Sao không báo ngay khi có học bổng mới?* Học bổng được kéo về rải rác cả tuần. Báo ngay thì một tuần nhận cả chục mail lẻ, nên gom lại một lần vào sáng Chủ nhật. Việc gấp là hạn nộp thì có luồng riêng, chạy mỗi ngày.
- *AI quyết định hết à?* Không. Mức 1 và cửa 1 của mức 2 là luật, giải thích được từng dòng. AI chỉ xếp thứ tự phần còn lại.
- *AI hỏng thì sao?* Mức 1 vẫn báo bình thường. Tuần đó thiếu gợi ý hợp hồ sơ.
- *Mức 3 khác trang "Dành cho bạn" chỗ nào?* Cùng nhìn vào hành vi 30 ngày và hồ sơ. Trang kia chấm điểm để xếp thứ tự, thấp cũng hiện được. Mức 3 đếm tiêu chí khớp, thiếu là không gửi, vì mail làm phiền hơn một thẻ trên trang.
- *Gửi trùng thì sao?* Bảng `notifications` có ràng buộc UNIQUE theo người, học bổng và mốc nhắc, nên chạy lại bao nhiêu lần cũng chỉ một dòng.
