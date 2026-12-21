"""6 lượt lịch sử giả (12 tin) cho spike: cùng cỡ với lịch sử Express gửi kèm (tối đa 6 lượt).

Mỗi câu hỏi xoay vòng thứ tự lượt để phần đầu prompt khác nhau: Ollama không dùng lại KV cache của câu trước,
prefill đo được là trường hợp xấu (nhiều người dùng, mỗi người một lịch sử).
"""

from chatbot.schemas.chat import Turn

TURNS: tuple[tuple[str, str], ...] = (
    (
        "Mình đang học năm cuối ngành Khoa học máy tính, GPA 3.4/4, IELTS 6.5. Mình muốn tìm học bổng"
        " thạc sĩ ở châu Âu, ưu tiên toàn phần. Bạn gợi ý giúp mình nên bắt đầu từ đâu?",
        "Với GPA 3.4/4 và IELTS 6.5, bạn đủ điều kiện nộp nhiều chương trình thạc sĩ ở châu Âu. Bạn "
        "nên bắt đầu bằng ba việc: liệt kê các nước có học bổng chính phủ (Thụy Điển, Hà Lan, "
        "Hungary), xác định hạn nộp của từng chương trình vì nhiều học bổng đóng từ tháng 1 đến tháng"
        " 2, và chuẩn bị bộ hồ sơ chung gồm bảng điểm dịch thuật, CV theo mẫu Europass, thư giới "
        "thiệu và bài luận động lực. Học bổng toàn phần thường cạnh tranh cao, nên bạn cần chứng minh"
        " kinh nghiệm nghiên cứu hoặc dự án thực tế liên quan tới ngành [1].",
    ),
    (
        "Thư giới thiệu thì nên xin ai? Mình có thầy hướng dẫn khóa luận và quản lý ở chỗ thực tập.",
        "Bạn nên xin cả hai. Thầy hướng dẫn khóa luận nói được về năng lực học thuật, khả năng nghiên"
        " cứu và cách bạn giải quyết vấn đề; quản lý ở chỗ thực tập nói được về kỹ năng làm việc "
        "nhóm, tinh thần trách nhiệm và kết quả công việc cụ thể. Hãy gửi cho người viết bản tóm tắt "
        "thành tích, mô tả chương trình bạn nộp và hạn chót, và nhắc họ trước ít nhất ba tuần. Nhiều "
        "học bổng yêu cầu thư gửi trực tiếp từ email của người giới thiệu qua cổng nộp hồ sơ, nên bạn"
        " cần xin địa chỉ email chính thức của họ [2].",
    ),
    (
        "Bài luận động lực nên dài bao nhiêu và viết những gì?",
        "Thông thường bài luận động lực dài từ 500 đến 1000 từ, tùy chương trình. Nội dung nên có bốn"
        " phần: lý do bạn chọn ngành và chương trình này, kinh nghiệm học tập và dự án đã chuẩn bị "
        "cho bạn, kế hoạch học tập trong thời gian du học, và mục tiêu nghề nghiệp sau khi tốt "
        "nghiệp, đặc biệt là đóng góp cho Việt Nam. Tránh kể lại CV; mỗi đoạn nên có ví dụ cụ thể với"
        " số liệu. Hội đồng học bổng chính phủ thường đánh giá cao ứng viên có kế hoạch quay về đóng "
        "góp cho cộng đồng [1].",
    ),
    (
        "IELTS 6.5 của mình có đủ không hay nên thi lại lên 7.0?",
        "Phần lớn chương trình thạc sĩ ở châu Âu yêu cầu IELTS 6.5, không kỹ năng nào dưới 6.0, nên "
        "điểm hiện tại của bạn đủ để nộp. Tuy vậy một số chương trình cạnh tranh hoặc ngành cần viết "
        "nhiều yêu cầu 7.0. Nếu còn hơn ba tháng trước hạn nộp và kỹ năng Viết của bạn dưới 6.5, thi "
        "lại có thể giúp hồ sơ mạnh hơn. Bạn nên kiểm tra yêu cầu tiếng Anh của từng chương trình cụ "
        "thể trên trang tuyển sinh chính thức [3].",
    ),
    (
        "Nếu được học bổng thì có cần chứng minh tài chính khi xin visa không?",
        "Nếu học bổng toàn phần chi trả học phí và sinh hoạt phí đủ mức cơ quan di trú yêu cầu, thư "
        "trao học bổng thường được dùng thay cho chứng minh tài chính. Nếu học bổng chỉ chi một phần,"
        " bạn cần chứng minh phần còn thiếu bằng sổ tiết kiệm hoặc thư bảo lãnh. Mức sinh hoạt phí "
        "tối thiểu khác nhau theo nước, ví dụ Thụy Điển tính theo tháng cho cả thời gian lưu trú. Bạn"
        " nên xem hướng dẫn trên trang cơ quan di trú của nước đó trước khi nộp hồ sơ visa [2].",
    ),
    (
        "Cảm ơn bạn. Giờ mình muốn xem cụ thể vài học bổng còn mở.",
        "Được, bạn cho mình biết thêm nước hoặc bậc học bạn quan tâm nhất nhé. Mình sẽ tìm các học "
        "bổng còn mở, kèm hạn nộp, yêu cầu IELTS và GPA nếu có, và đường dẫn tới trang chi tiết trên "
        "ScholarsGo để bạn đọc kỹ điều kiện trước khi nộp. Lưu ý một số học bổng chỉ ghi thông tin "
        "tóm tắt, bạn nên kiểm tra lại trên trang chính thức của nhà tài trợ vì điều kiện có thể thay"
        " đổi theo từng năm [1].",
    ),
)


def history_for(offset: int) -> list[Turn]:
    start = offset % len(TURNS)
    rotated = TURNS[start:] + TURNS[:start]
    return [
        Turn(role=role, content=content)
        for question, answer in rotated
        for role, content in (("user", question), ("assistant", answer))
    ]
