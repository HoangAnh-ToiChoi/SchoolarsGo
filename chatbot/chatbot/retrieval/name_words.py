"""Chữ không đủ để nhận ra một học bổng, chia theo lý do."""

LINK_WORDS = frozenset("a an and at by for from in of on or the to with".split())
# Có ở gần như mọi câu hỏi và mọi tiêu đề: bỏ hẳn, không cộng điểm
GENERIC = LINK_WORDS | frozenset(
    "academic admission amount annual application applications apply available award awards bachelor "
    "benefits best bsc college complete cost country coverage criteria date deadline degree doctoral each "
    "eligibility eligible fee fees fellow fellows fellowship fellowships financial free full fully fund "
    "funded funding gpa grant grants guide how i ielts information institute international list llm ma "
    "master masters mba minimum month msc new next nominated number open opportunity partial per phd "
    "postgraduate program programme programmes programs requirement requirements scholar scholars "
    "scholarship scholarships school score stipend student students studies study support tuition "
    "undergraduate universities university updated vietnam vietnamese what when which who year years your "
    # Âm tiết tiếng Việt không dấu, có cả trong câu hỏi lẫn tiêu đề tiếng Việt
    "anh bao cao cho chi du gia giao hay hoa khi khoa minh nam qua quan sau sinh tham thi trao trong "
    "trung".split()
)
# Từ thường gặp trong tên của nhiều học bổng: có cộng điểm, nhưng một mình nó không phải là tên. Hỏi "Orange
# Knowledge Programme" thì học bổng chỉ trùng chữ "Knowledge" là học bổng khác
COMMON = frozenset(
    "asia asian bank business culture data development economics education energy engineering environment "
    "environmental europe european excellence excellent foreign foundation future global government "
    "graduate health innovation joint knowledge law leader leaders leadership management merit national "
    "network policy professional professionals public regional research science sciences security social "
    "society stem sustainability sustainable technology training women world young youth".split()
)
