# Hệ thống thông báo ScholarsGo — đọc nhanh

Bản này để đọc hiểu và đi trình bày. Chi tiết kỹ thuật (bảng, API, hằng số, test) ở [`spec.md`](spec.md).

## Một câu tóm tắt

- Mọi thông báo đi chung **một luồng**: có sự kiện → các bộ so khớp tìm ai cần biết → ghi vào hộp thông báo (chuông) → gửi qua kênh người dùng đã chọn.
- Câu để nói khi vấn đáp: **"Chuông báo ngay, mail gửi theo kênh người dùng chọn, mọi mail đi qua hàng đợi có thử lại."**

## Người dùng thấy gì

- **Chuông** ở góc phải: mọi thông báo đều hiện ở đây, có chấm đỏ khi có cái mới (realtime, không cần tải lại trang).
- Mỗi thông báo ghi rõ **vì sao** mình nhận được:
  - Khớp bộ lọc: "Khớp bộ lọc bạn theo dõi: Úc · Thạc sĩ"
  - Hợp hồ sơ: "GPA 3.5 đạt yêu cầu 3.0 · Ngành CNTT khớp…"
  - Theo thói quen: "💡 Vì bạn hay xem học bổng Nhật Bản" + nút **Không quan tâm**
  - Nhắc hạn: "Còn 7 ngày: MEXT 2027 (đơn đang nháp)"
- **Hồ sơ → Cài đặt thông báo**: mỗi loại thông báo chọn một trong 4 kênh:
  - **Mail ngay**: hiện ở chuông và gửi mail liền
  - **Gom mail thứ Hai**: hiện ở chuông, cuối tuần gom vào một mail tóm tắt (8h sáng thứ Hai)
  - **Chỉ chuông**: không gửi mail
  - **Tắt**: không báo
- Mặc định: nhắc hạn = Mail ngay · khớp bộ lọc = Gom mail thứ Hai · theo thói quen = Gom mail thứ Hai · hợp hồ sơ = Tắt (phải tự bật và đồng ý cho AI đọc hồ sơ).

## 4 loại thông báo (4 bộ so khớp)

- **Nhắc hạn** (chạy 7h sáng mỗi ngày)
  - Học bổng đã lưu hoặc đơn đang nháp
  - Nhắc đúng 3 mốc: còn **14, 7, 1 ngày**; đơn đã nộp thì thôi nhắc
- **Mức 1 · Khớp bộ lọc** (chạy mỗi giờ, khi có học bổng mới vào hệ thống)
  - Học bổng mới khớp bộ lọc người dùng đang theo dõi
  - Người dùng tự chọn theo dõi tối đa **1 / 3 / 5** bộ lọc; đủ rồi thì bộ lọc cũ nhất bị thay
- **Mức 2 · Hợp hồ sơ** (cùng lượt mỗi giờ)
  - Bước 1 — luật cứng: loại học bổng trượt điều kiện (GPA, IELTS, bậc học, quốc tịch, tuổi…)
  - Bước 2 — AI xếp hạng phần còn lại theo hồ sơ (ngành, kinh nghiệm, CV), kèm lý do
  - Chỉ chạy khi người dùng bật và **đồng ý cho AI** đọc hồ sơ
- **Mức 3 · Có thể bạn quan tâm** (cùng lượt mỗi giờ) — kiểu YouTube
  - Dùng lại bộ chấm điểm của trang "Dành cho bạn": điểm từ hành vi 30 ngày (xem 1 · tìm 1 · lưu 3 · nộp đơn 5)
  - Chia vào 4 nhóm: quốc gia 35% · mức tài trợ 25% · trường 20% · bậc học 20%; ai xem dồn vào một giá trị thì nhóm đó nặng lên
  - Hành vi cũ nhẹ dần (giảm một nửa sau mỗi 7 ngày)
  - Bấm **Không quan tâm** = điểm âm, lần sau ít gợi ý kiểu đó hơn

## Chống spam (5 cái chốt)

- **Đủ dữ liệu mới gợi ý**: mức 3 chỉ chạy khi người dùng có đủ hành vi (≥ 10 điểm) — người mới không bị đoán bừa
- **Ngưỡng điểm cao**: mức 3 chỉ báo học bổng điểm ≥ 0.6, mức 2 chỉ báo khi AI chấm ≥ ngưỡng
- **Không báo trùng**: một học bổng chỉ báo một lần cho một người, theo mức cao nhất (bộ lọc > hồ sơ > thói quen)
- **Ngân sách tuần**: mỗi người tối đa **10** thông báo "học bổng mới"/tuần, tính chung cả 3 mức; riêng mức 2 tối đa 5, mức 3 tối đa 3
- **Kênh nhẹ cho gợi ý đoán**: mức 3 mặc định không gửi mail ngay

## Mail đi như thế nào (hàng đợi)

- Không gửi mail trực tiếp nữa: mọi mail được **ghi vào hàng đợi** (`email_outbox`) trước
- Mỗi phút một worker lấy mail trong hàng đợi ra gửi
- Gửi lỗi (mạng, Brevo chậm) → **tự thử lại** sau 1 phút, 5 phút, 30 phút, 2 giờ; quá 5 lần thì đánh dấu lỗi
- Server tắt giữa chừng không mất mail; chạy nhiều server không gửi trùng (khóa từng dòng khi lấy ra)
- Mail tóm tắt thứ Hai cũng đi qua hàng đợi

## Admin thấy gì (trang Thông báo)

- **Mô phỏng** (thay nút demo cũ, chạy đúng code thật cho tài khoản admin đang đăng nhập):
  - "Giả lập học bổng mới": đưa các học bổng thật đang mở qua đủ 3 bộ so khớp như thể vừa được thêm vào
  - "Tua tới hạn": giả lập hôm nay là 1 ngày trước hạn của học bổng admin đã lưu
  - "Gửi mail tóm tắt": chạy mail tóm tắt cho riêng admin
  - "Gửi hàng đợi ngay": không chờ worker mỗi phút
- **Nhật ký gửi mail**: gửi cho ai, loại mail, trạng thái (chờ / đã gửi / lỗi), số lần thử, lỗi gì
- **Hiệu quả từng mức**: số đã báo, tỉ lệ bấm mở, số "Không quan tâm" — trả lời được bằng số câu "gợi ý theo thói quen có hiệu quả không?"

## Câu hỏi vấn đáp hay gặp

- *Sao không gửi mail mọi thứ?* → Người dùng tự chọn kênh; mặc định chỉ việc gấp (nhắc hạn) mới mail ngay, còn lại gom một mail/tuần để không spam.
- *Mức 2 có phải AI quyết hết?* → Không. Luật cứng lọc trước (giải thích được), AI chỉ xếp hạng phần còn lại.
- *Mức 3 khác mức 1 thế nào?* → Mức 1 người dùng chủ động khai bộ lọc; mức 3 hệ thống tự đoán từ hành vi, nên có ngưỡng cao, ngân sách nhỏ và nút "Không quan tâm".
- *Mail gửi lỗi thì sao?* → Nằm trong hàng đợi, tự thử lại theo thời gian chờ tăng dần; admin xem được trong Nhật ký gửi.
- *Demo có phải dữ liệu giả?* → Không. Mô phỏng chỉ đổi "thời điểm" hoặc coi học bổng thật là mới; mọi bước so khớp, chấm điểm, gửi mail là code thật.
