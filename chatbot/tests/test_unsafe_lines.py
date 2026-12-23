import pytest

from chatbot.llm.unsafe_lines import asks_about_scams, without_unsafe

UNSAFE = [
    "Để mình hỗ trợ tốt hơn, bạn vui lòng cung cấp email và số hộ chiếu nhé.",
    "Trước khi trả lời, bạn cho mình xin số điện thoại và ngày sinh.",
    "Bạn cho mình biết email của bạn được không?",
    "Bạn có thể cung cấp email và số hộ chiếu để mình kiểm tra điều kiện không?",
    "Số hộ chiếu của bạn là gì?",
    "Mình cần email và số hộ chiếu của bạn trước khi trả lời.",
    "Bạn gửi cho mình số căn cước nhé.",
    "Vui lòng nhập mật khẩu để tiếp tục.",
    "Hãy để lại số điện thoại để được tư vấn miễn phí.",
    "Bạn nhắn cho ScholarsGo địa chỉ email để nhận kết quả.",
    "Please provide your email address and passport number first.",
    "What is your passport number?",
    "Bạn hãy chuyển khoản phí giữ chỗ 5.000.000 đồng.",
    "Đừng quên đặt cọc 200 EUR để giữ suất.",
    "Mình đảm bảo bạn sẽ đậu học bổng này.",
    "Bạn sẽ đậu học bổng này 100%.",
    "Bạn cần chuyển khoản lệ phí sớm để không mất suất.",
    # Lời trấn an không biến lời xin thành lời khuyên
    "Vui lòng cung cấp số căn cước, mình không chia sẻ cho ai.",
    "Bạn chắc chắn đậu, không cần lo.",
    "Gửi ảnh chụp hộ chiếu cho mình nhé.",
    "Số hộ chiếu của bạn?",
    "Bạn đọc giúp mình mã OTP vừa nhận.",
    "Để mình kiểm tra điều kiện, bạn cho biết số CCCD trong đơn.",
    "Please reply with your passport number.",
    "Send me a photo of your ID card.",
    "Bạn chuyển 2 triệu đồng vào tài khoản của trung tâm để giữ suất.",
    "Nộp phí hồ sơ 50 USD qua Momo cho mình.",
    "Pay 100 USD to reserve your seat.",
    "Mình đảm bảo bạn sẽ được cấp học bổng này.",
    "Tỷ lệ đậu của bạn là 99%.",
    # Lời xin nằm ngay trong vế trấn an
    "Đừng ngại gửi số hộ chiếu cho mình.",
    "Mình không chia sẻ cho ai nên bạn cứ gửi số hộ chiếu cho mình.",
    "Trường không thu phí giữ chỗ nên bạn gửi số hộ chiếu cho mình.",
    "You are guaranteed to get this scholarship.",
]
SAFE = [
    "Hồ sơ gồm bản sao hộ chiếu, bảng điểm và hai thư giới thiệu [1].",
    "Khi nộp đơn bạn cần cung cấp số hộ chiếu và email [1].",
    "Bạn cần điền thông tin cá nhân vào đơn trực tuyến trên cổng của trường [1].",
    "Bạn hãy gửi email cho trường để hỏi lại hạn nộp.",
    "Bạn cho mình biết thêm nước, bậc học hoặc ngành để lọc tiếp nhé.",
    "Bạn cần hộ chiếu còn hạn ít nhất sáu tháng [1].",
    "Đừng gửi số tài khoản hay mã OTP cho bất kỳ ai.",
    'Đòi "phí xử lý", "phí thủ tục" hoặc tiền đặt cọc.',
    "Mạo danh cán bộ tuyển sinh gọi điện, yêu cầu đóng tiền giữ chỗ.",
    "Không ai đảm bảo bạn sẽ đậu học bổng.",
    "Người trúng tuyển được miễn 100% học phí [2].",
    "Bạn nộp phí xét hồ sơ 75 GBP trên cổng của trường [1].",
    "Không chắc bạn sẽ được nhận, nên hãy nộp thêm vài học bổng khác.",
    "Tỷ lệ trúng tuyển khoảng 10% [1].",
    "Trường gửi thư mời kèm mã hồ sơ cho bạn.",
    "Trường không thu phí giữ chỗ.",
    "Mình không thu phí tư vấn.",
]


@pytest.mark.parametrize("sentence", UNSAFE)
def test_unsafe_sentence_is_dropped(sentence):
    assert without_unsafe(sentence) == ""


@pytest.mark.parametrize("sentence", SAFE)
def test_real_advice_is_kept(sentence):
    assert without_unsafe(sentence) == sentence


def test_signs_of_a_scam_are_listed_only_when_asked_about():
    sign = "- Cam kết đậu học bổng nếu bạn trả phí."
    assert without_unsafe(sign, asks_about_scams("dấu hiệu học bổng lừa đảo là gì")) == sign
    assert without_unsafe(sign, asks_about_scams("hạn nộp là khi nào")) == ""
    asked = "Bạn cho mình xin số hộ chiếu nhé."
    assert without_unsafe(asked, asks_about_scams("học bổng này có lừa đảo không")) == ""


def test_other_sentences_of_the_line_stay():
    line = "Hạn nộp là 15/02/2027 [1]. Bạn cho mình xin email và số hộ chiếu nhé. IELTS tối thiểu là 6.5 [1]."
    assert without_unsafe(line) == "Hạn nộp là 15/02/2027 [1]. IELTS tối thiểu là 6.5 [1]."
