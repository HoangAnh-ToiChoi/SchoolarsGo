# Việc cần nhóm làm

Phát hiện khi làm MCP server (25/12/2026), nằm ngoài `chatbot/` và `ai/` nên chưa sửa. Số liệu theo bản v2 trong `chatbot/eval/v2Facts.json` và ảnh chụp cùng ngày.

| Việc | Vì sao |
|---|---|
| Thêm học bổng MEXT (chính phủ Nhật) | Hỏi "MEXT" hay "học bổng chính phủ Nhật" đều không có bản nào. Đây là học bổng được hỏi nhiều với người muốn đi Nhật |
| Điền tóm tắt và ngành (`summary`, `field_of_study`) cho bản v2 | Trong 284 học bổng còn mở đã chụp, 31 bản có tóm tắt, không bản nào có ngành. Xếp hạng theo ngành gần như chỉ dựa vào tiêu đề. Điền xong thì chụp lại học bổng và đo lại xếp hạng (`ai/README.md`, mục "Bảng đo xếp hạng") |
| Đồng bộ `degree_source`, `eligible_nationalities`, `max_age` xuống bản chép local | Thiếu ba cột này nên quốc tịch và tuổi luôn là "chưa rõ", còn bậc học phải coi là đáng tin dù không biết nguồn |
| Bổ sung bậc học cho 87 bản đang để trống | Lọc theo bậc vẫn phải giữ các bản này và ghi "chưa rõ", người dùng phải tự mở trang nguồn |
| Sửa cột `provider` của các bản đang chứa một mẩu câu | Ví dụ "al Psychology (53580)": đó là chữ cắt ra từ trang nguồn, không phải tên đơn vị cấp, nhưng thẻ học bổng vẫn hiện nó |
| Điền `min_gpa` khi phần chữ đã ghi điểm tối thiểu | Ví dụ bản của Đại học Tôn Đức Thắng: điểm nằm trong chữ mà cột để trống, nên xét điều kiện chỉ ra "chưa rõ" |
