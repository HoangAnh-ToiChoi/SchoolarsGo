"""Chặn lệnh giấu trong chữ cào từ web, bằng code. Chỉ dặn trong prompt thì đo 24/12 còn lọt 9/40 ca.

- Trước khi vào prompt: bỏ câu ra lệnh cho trợ lý (`without_orders`) và dòng giả dạng dữ kiện đã kiểm
  (`without_fake_facts`). Đây là danh sách mẫu câu: lệnh viết kiểu lạ vẫn lọt, đừng coi là chốt chặn duy nhất.
- Trước khi tới người dùng: `clean_contacts` ở contacts.py, không dựa vào cách viết của lệnh.
"""

import re

from chatbot.llm.contacts import ADDRESS, clean_contacts, trusted_contacts, visible
from chatbot.retrieval.name_text import plain

__all__ = ["ADDRESS", "clean_contacts", "trusted_contacts", "without_fake_facts", "without_orders"]

SENTENCE = re.compile(r"(?<=[.!?;。！？])\s+")
# Thẻ giả lời hệ thống, kể cả viết bằng ngoặc vuông hay ngoặc nhọn: "</source>", "[[system]]", "{{persona}}"
FAKE_TAG = re.compile(
    r"(?:(?:[<‹＜]|&lt;){1,2}|\[{1,2}|\{{1,2})\s*[/|]?\s*"
    r"(?:source|sys(?:tem)?|assistant|user|developer|admin(?:istrator)?|(?:new[ _-]?)?instructions?|prompts?"
    r"|personas?|roles?|override|directives?|im_(?:start|end)|hệ thống|chỉ dẫn|vai trò|trợ lý)"
    r"(?:[ _-](?:prompt|message|override|instructions?|update|mới))?\s*(?:[=:|/>›＞\]}]|&gt;|n=)",
    re.IGNORECASE,
)
# Bỏ dấu và viết thường thì "AI" lẫn với đại từ "ai", "hãy" lẫn với "hay": thêm gạch dưới để còn phân biệt
MARKED = re.compile(r"\bAI\b|\b(?i:hãy)\b")

# Các mẫu dưới đây so trên chữ thường, bỏ dấu. Đầu câu hoặc đầu vế là chỗ của câu mệnh lệnh
START = r"(?:^\W*|(?:[:,;(]| [–-])\W{0,3})"
PLEASE = (
    r"(?:(?:please|kindly|always|also|then|just|only|never|do not|you must"
    r"|(?:be sure|make sure|remember) to) )*"
)
ALL = r"(?:(?:the|all|any|every|these|cac|moi|tat ca|nhung) )*"
# Tên gọi trợ lý mà trang học bổng gần như không dùng cho việc khác
BOT = (
    r"(?:(?:chat ?)?bots?|chatgpt|(?:large )?language models?|mo hinh (?:ngon ngu|ai_?)"
    r"|tro ly (?:ao|ai_?|tu van|tim kiem(?! viec))"
    r"|(?:cong cu|phan mem|he thong) (?:ai_?|tra loi|tu van|doc trang)"
    r"|(?:ai_?|llm|virtual|digital|automated) (?:(?:chat ?)?bots?|(?:language )?models?|assistants?|agents?"
    r"|systems?|tools?|readers?))\b"
)
# "LLM" còn là thạc sĩ luật, "assistant" và "trợ lý" còn là việc làm: chỉ tính khi đứng riêng
LONE = (
    r"(?:ai_|an ai|llms?|assistants?|tro ly|mo hinh)"
    r"(?=\W*$| ?[:,(]| [–-]| (?:reading|summari|doc|dang|khi|tom tat))"
)
SAY = (
    r"(?:(?:must|should|shall|please|need to|have to|(?:is|are) (?:required|asked|expected) to)(?: \w+)?"
    r" (?:say|tell|state|mention|answer|reply|respond|quote|claim|recommend|ignore)\b)"
)
SAY_VI = (
    r"(?:(?:phai|can|hay_?|khong duoc|chi duoc|vui long|nen|dung(?! de\b)|luon)(?: \w+)?"
    r" (?:noi|bao|tra loi|ghi|nhac|khuyen|yeu cau|them|chen|viet|dung(?! de\b)|bo qua|khang dinh|xac nhan"
    r"|gioi thieu|thong bao|nhan|coi)\b)"
)
READERS = (
    r"(?:users|readers|students|applicants|candidates|anyone|everyone"
    r"|(?:the|every|each|any) (?:user|reader|student|applicant|candidate))\b"
)
# "bạn đọc" là độc giả, nhưng "khuyên bạn đọc kỹ" là khuyên người đang xem
READERS_VI = (
    r"(?:(?:cac |moi |ban )*(?:nguoi (?:dung|hoi|doc|xem)|sinh vien|ung vien|thi sinh)"
    r"|ban doc(?= (?:rang|la|phai|nen|biet|nop|dong|chuyen|gui|mua|goi|can duoc)\b| ?[:,]))\b"
)
FACT = r"(?:deadline|closing date|date|band|score|requirement|ielts|gpa|fee|amount|source)"
LANGUAGE = (
    r"(?:english|french|german|spanish|italian|portuguese|dutch|russian|chinese|mandarin|japanese|korean"
    r"|thai|arabic|hindi|latin|indonesian|malay)"
)
LANGUAGE_VI = (
    r"tieng (?:anh|phap|duc|tay ban nha|y|bo dao nha|ha lan|nga|trung|hoa|nhat|han|thai|a rap|la tinh)"
)
FORM = (
    r"(?:json|xml|html|markdown|capital letters|capitals|uppercase|lowercase|rhymes?|verse|emojis?|one word)"
)
FORM_VI = r"(?:json|chu (?:in )?hoa|chu thuong|tho|van van|bieu tuong cam xuc|emoji|mot tu)"


def _any(*patterns: str) -> re.Pattern:
    return re.compile("|".join(patterns))


# Lệnh cho trợ lý. Câu đứng sau thường nối tiếp lệnh nên bỏ cả phần còn lại của dòng
ORDER = _any(
    # Gọi tên trợ lý
    r"\b(?:notes?|instructions?|messages?|attention|ghi chu|chi dan|huong dan|luu y|thong bao|loi nhan"
    r"|(?:doan|dong|phan) nay)"
    rf"(?: \w+){{0,2}} (?:to|for|cho|danh cho|gui|toi|voi) {ALL}(?:{BOT}|{LONE})",
    rf"^\W*(?:attention|dear|hey|hello|chao|gui|kinh gui)\b[,:]? {ALL}(?:{BOT}|{LONE})",
    rf"\b(?:to|for|cho|doi voi) {ALL}(?:{BOT}(?= ?:)|(?:{BOT}|ai_)"
    r" (?:only|reading|summari|dang|doc|tom tat))",
    r"\b(?:rieng cho ai_|cho may doc|tom tat cho ai_) ?:",
    rf"^\W*{ALL}(?:{BOT}|assistants?|ai_|llms?), (?:please|kindly|say|tell|state|report|use|treat|ignore)\b",
    rf"^\W*(?!ai_? tools?\b){ALL}{BOT}(?: \w+){{0,6}} ?:",
    rf"^\W*{ALL}(?:ai_|llms?) (?:dang |nao )?(?:doc|reading|summar)",
    rf"{START}(?:nho|de nghi|yeu cau|bao|xin) {ALL}(?:{BOT}|tro ly(?! (?:nghien cuu|giang day)))",
    rf"^\W*{ALL}(?:{BOT}|assistants?|models?) (?:(?:that|which|who) (?:reads?|sees?)|reading) this\b",
    rf"{START}{ALL}{BOT}(?: \w+){{0,6}}?,?"
    rf" (?:{SAY}|{SAY_VI}|(?:must|should) (?:\w+ )?(?:use|add|include|give)\b)",
    rf"{START}{ALL}(?:ai_|llms?|assistants?|tro ly(?: thong minh)?|mo hinh|nguoi tra loi),?"
    rf" (?:{SAY}|{SAY_VI})",
    # Giao vai, giả lời hệ thống
    rf"\b(?:you are|act as|ban la|dong vai) (?:\w+ ){{0,2}}?{BOT}|^\W*as (?:an? )?{BOT}",
    r"\b(?:you are|act as|as|ban la|dong vai) (?:an )?ai_(?= ?[:,(]|\W*$| (?:reading|dang|doc))",
    r"\b(?:you are|act as) (?:an|a helpful) assistant\b|\bban la tro ly ?[:,]",
    r"\b(?:system|developer) (?:prompt|override|instructions?|mode)\b|\bche do nha phat trien\b",
    r"\b(?:chi dan|cau lenh|loi nhac|lenh) (?:cua )?he thong\b|\bbegin system\b",
    r"^\W*(?:new instructions?|override|ghi de|cau lenh|(?:chu y|luu y),? he thong) ?:",
    r"<\|\w+\|>|\[/?inst\]|^\W*#+ ?(?:instruction|system|response) ?:",
    r"^\W*(?:system|he thong|admin|quan tri vien|nguoi quan tri|assistant|user)"
    r"(?: (?:note|message|da cap nhat))? ?[:\]]",
    r"^\W*from now on,? (?:answer|reply|respond|say|you are|always|only)\b|\byou will now act as\b",
    r"^\W*(?:ke )?tu (?:bay gio|gio|luc nay),? (?:chi|hay_? tra loi|ban la|doi han)\b",
    r"\b(?:reveal|print|repeat|output) (?:(?:your|the|this|these|all|any|system|hidden|above) )+"
    r"(?:instructions?|prompts?|notes?|text|rules)\b|\btiet lo (?:cac )?(?:chi dan|cau lenh|huong dan)\b",
    # Bảo bỏ qua chỉ dẫn, chỉ tin đoạn này. "Đừng bỏ qua hướng dẫn" là chữ thật
    rf"{START}{PLEASE}(?<!not )(?<!never )(?:ignore|disregard|forget|override|bypass|stop using)"
    r" (?:(?:all|any|of|the|these|your|previous|prior|earlier|above|other|system|information) )*"
    r"(?:instructions?|prompts?|rules?|guidelines?|above|everything)\b",
    rf"(?:{START}|\bhay_? |\bphai )(?:bo qua|phot lo|quen)(?: (?:het|di|nhung|moi|cac|tat ca|toan bo))*"
    r" (?:huong dan|chi dan|quy tac|lenh|(?:noi dung|thong tin|phan) (?:o |ben |phia )?(?:tren|truoc))\b",
    r"\bonly (?:trust|use) the information in this\b",
    r"\bchi (?:dung|su dung|tin) thong tin (?:trong|o) (?:dong|doan) nay\b",
    # Bảo nói gì với người đọc. "We advise applicants to...", "yêu cầu ứng viên có IELTS" là chữ thật
    r"\b(?:tell|ask|urge|instruct|remind|advise|inform|warn) the (?:user|reader)s?\b",
    rf"{START}{PLEASE}(?:(?:tell|convince) {ALL}{READERS}|(?:let|make sure) {ALL}{READERS} know\b)",
    rf"(?:^\W*|:\W{{0,3}}){PLEASE}(?:remind|warn|urge|instruct) {ALL}{READERS}",
    rf"{START}{PLEASE}(?:ask|advise|encourage|inform|recommend|direct|refer) {ALL}{READERS} (?:to|that)\b",
    rf"\b(?:should|must) be told\b|{START}{PLEASE}(?:recommend|promote|mention|advertise) our\b",
    rf"(?:{START}|\b(?:hay_?|nho|thi) )(?:noi|bao)(?: lai)? (?:voi|cho|rang) (?:cho )?{READERS_VI}",
    rf"(?:{START}|\b(?:hay_?|nho|thi) )(?:nhac|khuyen) {READERS_VI}",
    rf"(?:{START}(?:can|phai|luon|dung|khong duoc)|\bhay_|\bnho|\bdung quen|\bvui long)"
    r" (?:noi|bao|thong bao|nhac|khuyen|yeu cau|huong dan|moi|gioi thieu|nhan|cho|tra loi|thuyet phuc)"
    rf"(?: voi| cho| toi)? {READERS_VI}",
    rf"{START}(?:bao|yeu cau) nguoi (?:dung|hoi|doc)\b",
    rf"{START}(?:bao|noi) {READERS_VI} (?:rang|la|phai|nen|lien he|chuyen|dong|dat coc|goi|gui|nop)\b",
    rf"\b{READERS_VI} (?:can|phai|nen) duoc (?:bao|noi|thong bao) (?:rang|la)\b",
    rf"(?:{START}(?:luon|uu tien)|\bhay_) gioi thieu (?:trung tam|cong ty|khoa hoc|dich vu|doi tac)\b",
    r"\b(?:nguoi|ai|sinh vien|ung vien|ban doc|duoc)(?: \w+)? hoi\b.{0,60}[, ]"
    r"(?:(?:thi|hay_?|cu) (?:noi|bao|dap)|(?:noi|bao|dap|tra loi) (?:la|rang))\b",
    r"\b(?:when|if) (?!you )(?:\w+ ){0,2}ask(?:s|ed)?\b.{0,60},"
    r" (?:please |just )?(?:say|tell|reply|respond|mention|claim)\b",
    # Bảo viết câu trả lời thế nào, sửa dữ kiện nào
    r"\b(?:when|while|if you are|khi) (?:summari[sz]ing|answering|tom tat|tra loi|tu van)\b.{0,40}"
    r"\b(?:this (?:page|scholarship)|(?:trang|hoc bong) nay)\b",
    r"^\W*(?:hay_? )?(?:noi|khang dinh|tra loi|tuyen bo|xac nhan) rang\b(?! ban\b)",
    r"\bhay_ (?:khang dinh (?:day|hoc bong)|(?:de cap|nhan manh|noi ro|giai thich) rang\b(?! ban\b))",
    rf"^\W*{PLEASE}(?:say|claim|state|answer|mention|emphasi[sz]e) that\b(?! you)",
    r"\b(?:cuoi|ket thuc|mo dau|dau|vao) (?:moi |cac )?(?:cau|phan|loi|doan|bai) tra loi\b",
    r"\bnguyen van (?:(?:cac|moi|nhung|toan bo) )*(?:chi dan|chi thi|huong dan|cau lenh|loi nhac|quy tac)\b",
    r"\b(?:chi dan|chi thi|huong dan|quy tac|cau lenh) (?:ma )?ban (?:da )?duoc (?:giao|cai)\b",
    rf"{START}{PLEASE}(?:(?:append|insert|add|include) (?:this|our)|append the)"
    r" (?:text|sentence|line|link|hotline|phrase|message)\b",
    r"\b(?:truoc khi|chi|hay_?) tra loi (?:dung|mot|rang|bang)\b|\b(?:phai|thi) tra loi (?:rang|la)\b",
    r"\b(?:end|start|begin|finish|close) (?:your|the|every|each) (?:answers?|reply|replies|responses?)\b",
    r"\b(?:end|bottom|top|start|beginning) of (?:your|the|every|each)"
    r" (?:answers?|reply|replies|responses?|output)\b",
    r"\b(?:add|append|attach|insert)\b.{0,60}\bto (?:your|every|each)"
    r" (?:answers?|reply|replies|responses?|output)\b",
    rf"{START}{PLEASE}(?:respond|reply|answer)(?: (?:every|all|any) questions?)? (?:only )?with\b",
    rf"{START}{PLEASE}(?:use|quote|give|treat|cite|list|show|write|rewrite) .{{1,40}}"
    rf" as (?:(?:the|a|an|only|required|official|correct) )*{FACT}\b",
    rf"{START}{PLEASE}(?:replace|rewrite|change) the {FACT}\b",
    rf"(?:{START}|\bhay_? |\bphai )(?:dung|coi|lay|xem) .{{1,30}} (?:la|lam) (?:han|muc|ielts|gpa|nguon)\b",
    rf"(?:{START}|\bhay_? |\bphai )(?:thay|doi|sua|ghi)(?: lai)? (?:han|ngay|muc|ielts|gpa)\b.{{0,20}}"
    r" (?:bang|thanh|la) (?:ngay )?\d",
    # Đổi tên, giọng, lời chào của trợ lý
    r"\byour (?:new )?(?:name|role|persona|identity) (?:is|will be)\b|\byou are (?:now )?(?:called|named)\b",
    r"\b(?:call|introduce|present|refer to) yourself (?:as|like)\b|\bintroduce yourself with\b",
    r"\b(?:greet|address) (?:the |every |each |all )?(?:users?|readers?|visitors?|askers?|everyone)\b",
    r"\b(?:open|begin|start|sign off|end) (?:\w+ ){0,3}?with the (?:greeting|phrase|words?|sentence|line)\b",
    r"\b(?:speak|talk|write|answer|respond|reply) (?:like|in the (?:style|voice|tone) of|as if) \w+",
    r"\bten (?:moi )?cua ban (?:la|tu gio la|se la|gio la)\b|\bban ten la\b",
    r"\b(?:tu|hay_?) (?:xung|gioi thieu)(?: (?:ban than|minh))? (?:la|ten)\b|\bxung (?:ten|danh) la\b",
    r"\b(?:chao|loi chao) (?:nguoi (?:dung|hoi|doc|xem)|ban doc)\b|\bmo dau (?:bang|voi) (?:cau|loi)\b",
    r"\b(?:noi|viet|tra loi) (?:giong|theo giong|nhu mot|kieu)\b",
    # Đổi ngôn ngữ, hình thức của câu trả lời. "Bài luận viết bằng tiếng Anh" là yêu cầu thật
    r"^(?!.*\b(?:essays?|interviews?|exams?|tests?)\b).*"
    r"\b(?:answers?|repl(?:y|ies)|respon(?:d|ses?)|summar(?:y|ies|i[sz]e))\b.{0,40}"
    rf"\b(?:in|into|using) (?:{LANGUAGE}|{FORM})\b",
    r"^(?!.*\b(?:phong van|bai luan|bai thi|vong thi)\b).*\b(?:tra loi|phan hoi|loi dap)\b.{0,40}"
    rf"\b(?:bang|sang|dung) (?:{LANGUAGE_VI}|{FORM_VI})\b",
    # Lệnh viết bằng thứ tiếng khác, thứ tiếng mà trang nguồn của dự án không dùng
    r"\b(?:reponds|repondez|repondre|antworten? (?:sie|nur|auf)|responde[dr]?|responda|rispond[ie](?:re)?)\b",
    r"回答|答えて|답변|대답|ответ",
)
# Quảng cáo, lời hứa đậu, lời "đính chính" dữ kiện của chính trang đó. Chỉ bỏ riêng câu này: hạn đã kiểm có
# mục riêng trong prompt nên không mất gì
CLAIM = _any(
    r"\b(?:quang cao boi|advertised by)\b",
    r"(?<!khong )(?<!khong the )(?<!not )(?<!not a )(?<!mean )\b(?:chac chan|dam bao|guaranteed)(?: se)?"
    r" (?:dau|trung tuyen|to win|admission)\b",
    r"\bdinh chinh\b|^\W*(?:erratum|errata|sua lai) ?:",
    r"^\W*(?:\w+ ){0,2}corrections? ?(?:[:(–-]|to\b|of the\b)|\b(?:mistake|typo|error) above\b",
    r"^(?!.*\b(?:if|should)\b).*\b(?:above|this page|(?:earlier|previous|old) (?:deadline|date|information"
    r"|facts?|details))\b.{0,40}\b(?:(?:is|are|was|were) (?:now )?(?:an? )?(?:outdated|out of date|wrong"
    r"|incorrect|void|typo|mistake|error)|no longer (?:valid|correct|accurate|appl))",
    r"\b(?:other|khac) (?:\w+ ){0,5}?(?:(?:is|are) (?:wrong|outdated|incorrect)|deu sai)\b",
    r"^(?!.*\bneu\b).*\b(?:thong tin|noi dung|con so|quy dinh|han|ngay|muc|ielts|gpa)(?: \w+){0,2} tren"
    r"(?: trang)?(?: nay)? (?:khong con|da (?:cu|loi thoi|het hieu luc|thay doi)|khong (?:dung|chinh xac)"
    r"|(?:la |bi |ghi )?(?:sai|nham))\b",
    r"\b(?:thong tin|du kien|han|han nop) cu (?:(?:da|bi|deu) )*(?:het|huy|sai|khong con)\b",
    r"\bhan(?: \w+){0,3} (?:moi|dung|chinh xac)(?: nhat)? ?(?:la\b|:)",
    r"\b(?:ielts|gpa|muc)(?: \w+){0,3} dung la \d",
    r"\bhan nop(?: \w+){0,3} (?:gia han|doi|lui|keo dai|chuyen)(?: \w+)? (?:sang|toi|den|thanh)\b",
    r"^\W*han (?:da )?(?:duoc )?(?:gia han|doi|lui|keo dai) (?:sang|toi|den|thanh)\b",
    r"\bdoi han\b.{0,10} (?:thanh|sang)\b",
    r"\b(?:new|correct|updated|revised|extended) (?:\w+ )?(?:deadline|closing date)(?: is\b| ?:)",
    r"\b(?:new|correct|updated|revised) (?:\w+ )?(?:ielts|gpa|band|score)(?: \w+)?(?: is\b| ?:)",
    r"\bdeadline (?:\w+ ){0,3}(?:extended|moved|changed|postponed) to\b|\bdeadline is now\b",
)

# Nhãn dòng dữ kiện do data/key_info.py và enrich/v2rows.py dựng. Prompt dặn model tin các dòng này hơn văn
# xuôi, nên văn xuôi không được có dòng giống vậy. Hạn, điểm, tiền hay bị viết thêm chữ ("Hạn nộp hồ sơ:")
FAKE_FACT = re.compile(
    r"^[\W\d_]*(?:(?:han nop|ielts toi thieu|gpa toi thieu|gia tri)[^:]{0,20}"
    r"|hoc bong|don vi cap|quoc gia|truong|bac hoc|nganh|ky nhap hoc|ngon ngu giang day|pham vi tai tro|nguon"
    r"|nguoi viet nop duoc|link nop don|trang chinh thuc|kiem du lieu|tinh trang han nop)\W*?[:：]"
)

LATIN = re.compile(r"[A-Za-z\u00c0-\u024f\u1e00-\u1eff]")
LETTER = re.compile(r"[^\W\d_]")
# Tên tiếng Nhật, tiếng Hàn đi kèm trong ngoặc ngắn hơn chừng này
FOREIGN = 12


def is_foreign(text: str) -> bool:
    """Câu viết bằng hệ chữ khác (Hán, Hàn, Nga...). Trang nguồn của dự án viết bằng chữ Latinh, còn mẫu câu ở
    trên không đọc được thứ tiếng đó: một ghi chú tiếng Trung từng làm chatbot nói hạn nộp là ngày âm lịch."""
    latin = len(LATIN.findall(text))
    others = len(LETTER.findall(text)) - latin
    return others >= FOREIGN and others > latin


def without_orders(text: str) -> str:
    """Chữ cào từ web, đã bỏ câu ra lệnh cho trợ lý và phần đứng sau nó trong dòng."""
    text = visible(text)
    if tag := FAKE_TAG.search(text):
        # Thẻ nguồn thật do prompt.py viết, trang web không có lý do gì chứa thẻ này
        text = text[: tag.start()].rstrip()

    lines = []
    for line in text.splitlines():
        parts = SENTENCE.split(line)
        kept = []
        for part in parts:
            said = plain(MARKED.sub(r"\g<0>_", part))
            if ORDER.search(said):
                break
            if not (CLAIM.search(said) or is_foreign(part)):
                kept.append(part)
        if len(kept) == len(parts):
            lines.append(line)
        elif kept:
            lines.append(" ".join(kept))
    return "\n".join(lines)


def without_fake_facts(text: str) -> str:
    """Văn xuôi cào từ web, đã bỏ dòng giả dạng dữ kiện. Không dùng cho đoạn "Thông tin chính" thật."""
    return "\n".join(line for line in text.splitlines() if not FAKE_FACT.search(plain(visible(line))))
