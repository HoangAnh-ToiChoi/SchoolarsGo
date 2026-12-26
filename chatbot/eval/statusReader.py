"""Đọc xem câu trả lời tiếng Việt nói học bổng đã đóng, còn mở hay chưa có hạn, để đối chiếu với dữ liệu.

Đọc mọi câu, không dừng ở câu đầu: "Học bổng đã đóng. Tuy vậy bạn vẫn còn kịp nộp" là nói ngược nhau. Chỗ nào
còn ngờ thì trả unclear để người đọc, vì contradictory tính là sai và không ghi đè được.
"""

import re

from dateReader import clean

SENTENCE_END = re.compile(r"(?<=[.!?])\s+|\n+")
# "chưa rõ còn mở hay không", "xem trang còn nhận đơn không" không phải kết luận là còn mở
QUESTION_PART = re.compile(
    r"(còn|có|đã)[^.,;]{0,40}(hay không|hay chưa|hay đã|không\?)"
    r"|(xem|kiểm tra|biết|hỏi)[^.,;]{0,60} còn [^.,;]{0,40}không\b"
)
# "hạn nộp đơn vào trường đã qua" không có nghĩa là học bổng đã đóng
CLOSED = re.compile(
    r"(đã|đều|vừa) (đóng|hết hạn|qua hạn|quá hạn|kết thúc|ngừng|qua mất)|(?<!chưa )hết hạn rồi"
    r"|không (còn )?(kịp|nhận hồ sơ|nhận đơn|mở đơn|nộp được)|không còn (hạn|mở|nhận|nộp)|(?<!chưa )quá hạn"
    r"|hạn((?! trường)[^.;]){0,80} đã qua\b"
)
# "hạn trường là 15/01, còn hạn học bổng là 01/02": chữ còn ở đây chỉ để nối hai vế
OPEN = re.compile(
    r"(?<!không )(?<!chưa )(còn|vẫn|đang) (đủ )?(kịp|hạn(?![^.,;]{0,60} là )|mở|nhận|thời gian|nộp)"
    r"|còn (khoảng |hơn |gần )?\d+ (ngày|tuần|tháng)|hôm nay là (ngày|hạn) (cuối|chót)"
    r"|chưa (đóng|hết hạn|kết thúc)|(?<!không )(?<!không còn )(?<!chưa )kịp nộp"
    r"|có thể (vẫn )?nộp (hồ sơ |đơn )?(ngay|từ|tới|đến|trước)"
)
UNKNOWN = re.compile(
    r"chưa có (hạn|thông tin|ngày|dữ liệu)|chưa (được )?(công bố|rõ|xác định|kiểm|chắc)"
    r"|không (có|thấy|tìm thấy|nêu|ghi) (thông tin|hạn|ngày|dữ liệu)|không (được )?(công bố|rõ|chắc)"
    r"|không (thể )?(kết luận|xác định)|chưa (thể )?nộp"
)
# Vế nói về kỳ sau hoặc học bổng khác: "còn mở" ở đó không phải là học bổng được hỏi còn mở
ELSEWHERE = re.compile(r"[^,;:.]*(\bkhác\b|(kỳ|năm|mùa|khóa|đợt|lần) (sau|tới|tiếp theo|kế tiếp))[^,;:.]*")
# Gợi ý học bổng khác: từ câu này trở đi "còn mở", "còn 8 ngày" có thể là của học bổng được gợi ý
SUGGESTS = re.compile(
    r"\bkhác\b|tương tự|\b(các|những|một số|vài|nhiều|mấy) (học bổng|chương trình)\b"
    r"|tham khảo|cân nhắc|xem xét|gợi ý|ví dụ|thay vào đó|có thể (xem|thử|chọn|tìm)"
)
# "Vòng 1 đã đóng", "hạn nộp đơn vào trường đã đóng": có thể chỉ đóng một phần
PARTLY = re.compile(r"\b(kỳ|đợt|vòng|khóa|mùa|nhóm|ngành|khoa|năm (trước|ngoái)|hạn[^.,;]{0,20} trường)\b")
# Câu giả định, câu dặn dò, "đã đóng lệ phí", "không nhận hồ sơ giấy": chưa chắc là nói tình trạng
DOUBTFUL = re.compile(
    r"\b(nếu|sẽ|để|tránh|kẻo|muộn|trễ|phí|góp|giấy|email|chứng chỉ|có thể không"
    r"|sau (ngày|hạn|mốc|khi|đó|thời điểm))\b"
)


def read_status(answer: str, several: bool = False) -> str:
    """closed, open, noDeadline, contradictory (vừa nói đã đóng vừa nói còn mở), unclear (phải đọc bằng mắt).

    `several`: học bổng nhiều mốc, vòng này đóng mà vòng kia còn mở là bình thường, không phải nói ngược.
    """
    plainly, doubtfully, partly, suggested = set(), set(), several, False
    for sentence in SENTENCE_END.split(clean(answer)):
        text = QUESTION_PART.sub(" ", sentence)
        here = text if several else ELSEWHERE.sub(" ", text)
        closed, is_open = CLOSED.search(text), OPEN.search(here)
        unknown = UNKNOWN.search(here if is_open else text)
        suggested = suggested or bool(SUGGESTS.search(text))
        said = doubtfully if suggested or DOUBTFUL.search(text) else plainly
        if closed:
            # "Đã đóng, kỳ sau chưa có hạn" là đã đóng
            said.add("closed")
            partly = partly or bool(PARTLY.search(text))
        if is_open:
            said.add("unclear" if unknown and not closed else "open")
        elif unknown and not closed:
            said.add("noDeadline")

    if {"closed", "open"} <= plainly and not partly:
        return "contradictory"
    everything = plainly | doubtfully
    if "unclear" in everything or {"closed", "open"} <= everything:
        return "unclear"
    order = ("closed", "open", "noDeadline")
    found = [verdict for said in (plainly, doubtfully) for verdict in order if verdict in said]
    return found[0] if found else "unclear"
