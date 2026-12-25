"""Dashboard 4: so A/B hai phiên bản trên cùng bộ câu (mặc định chatbot RAG v2 với chat theo luật)."""

from dashKit import (
    BLUE,
    CODE,
    LIMITED_SINCE,
    LIVE,
    LIVE_CAUTION,
    LIVE_DONE,
    LIVE_FAILED,
    LIVE_TIMED,
    ORANGE,
    PERCENTILES,
    VARIANT_COLORS,
    bars,
    dashboard,
    fixed,
    kind_label,
    kind_order,
    note,
    override,
    pass_fail,
    row,
    run_table,
    run_variable,
    stat,
    table,
    timeseries,
    variant_variable,
    when_empty,
)

# Màu theo bản, giống nhau ở mọi biểu đồ: A xanh, B cam; chú giải kèm tên lượt đo đang chọn
VERSIONS = [
    override("A", color=fixed(BLUE), displayName="A: $a"),
    override("B", color=fixed(ORANGE), displayName="B: $b"),
]
BOTH = "run IN ('$a', '$b')"
# Cột nằm ngang ghi số ở đầu cột: trục tỷ lệ dừng đúng 100% thì nhãn của cột gần 100% bị cắt
ROOM_FOR_LABEL = 1.12
# Câu được chủ dự án chấm ở cả hai bản: chỉ trên các câu này A và B mới cùng một mẫu
PAIRS = """eval_turns a JOIN eval_turns b USING (question_id)
WHERE a.run = '$a' AND b.run = '$b' AND a.human_right IS NOT NULL AND b.human_right IS NOT NULL"""
OWNER = """Chủ dự án chấm mù: trang chấm trộn câu trả lời của hai bản, chỉ hiện mã câu, không hiện tên bản và
điểm của giám khảo AI (eval/humanScore.py). Tính từ cột human_right của từng câu trong eval_turns."""
PAIRED = """Chỉ tính các câu được chấm ở cả hai bản (trang chấm lấy 50 câu của bản đối chứng, chia theo tỷ lệ
từng loại câu), nên A và B cùng một bộ câu. Hai lượt không có câu nào chấm chung thì ô để trống."""
OFFICIAL = "Số chính thức của hai lượt đo, chép từ summary.json (bảng eval_scores)."
NO_PAIRS = "Chưa có câu nào được chủ dự án chấm ở cả hai bản"
NO_GATES = "Lượt A đang chọn không có ngưỡng nghiệm thu"
NO_TURNS = "Không có lượt chat thật nào trong khoảng thời gian và variant đang chọn"
READING = """**A (xanh)** và **B (cam)** là hai lượt đo chọn ở góc trên. Bản code, bản dữ liệu và model của
từng lượt ghi ở bảng *Lượt đo đang xem*; số ở đây là của các bản đó, không phải của bản đang chạy. Lượt
testV2Rule ghi commit 49f7974 nhưng chạy sau bản sửa một dòng ceb1a92 ở bộ chạy chat theo luật (mục ghi lúc
05:34 ngày 24/12/2026 của eval/lockTestV2.json); câu hỏi, đáp án và code trả lời của chatbot không đổi.

**Chủ dự án chấm:** trang chấm trộn câu trả lời của hai bản, chỉ hiện mã câu, không hiện tên bản
(eval/humanScore.py). Chat theo luật trả lời theo vài mẫu cố định (ở lượt testV2Rule, 88/150 câu là câu hướng
dẫn soạn sẵn) nên người chấm vẫn có thể nhận ra bản nào. Trang gồm mọi câu của lượt chatbot và 50 câu của chat
theo luật, nên phép so cùng mẫu là trên các câu chấm cả hai bản. **Máy chấm:** giám khảo AI và thước đo tự
động của eval, chặt hơn người chấm: ở lượt testV2Final, cả 40 câu hai bên chấm lệch nhau đều là AI chưa cho
đúng còn chủ dự án chấm đúng (human-testV2Final.json)."""
VARIANTS = """**So theo variant:** `variant` là giá trị CHAT_VARIANT lúc chatbot chạy. Ở đây là so lượt chat
thật có và không có khâu xếp hạng lại (variant nào chạy khâu đó thì cột *Rerank p50* có số), mẫu nhỏ. **Chưa
đủ để kết luận khâu xếp hạng lại tốn bao nhiêu:** các lượt baseline ghi cùng buổi với 20 lượt đã bị đánh dấu
`invalid:` vì máy thiếu RAM, khâu tìm tài liệu của chúng cũng chậm hơn hẳn (cột *RAG p50*), và README mục 38
yêu cầu so A/B bằng số đo lại khi máy rảnh; chưa có số đo lại. Đây cũng không phải phép so chatbot với chat
theo luật: chat theo luật chạy trong Express, không ghi vào turn_metrics."""


def shown(value: str) -> str:
    """Kết quả của một ngưỡng viết theo đơn vị của nó: phần trăm, điểm thang 5 hoặc số đếm."""
    return f"""CASE unit WHEN 'percent' THEN to_char({value} * 100, 'FM990.0') || '%'
            WHEN 'score' THEN to_char({value}, 'FM990.00') ELSE to_char({value}, 'FM999990') END"""


def wrapped(*columns: str) -> list[dict]:
    """Cột chữ dài (mẫu, ngưỡng) xuống dòng trong ô thay vì bị cắt bằng dấu ba chấm."""
    return [override(column, custom__cellOptions={"type": "auto", "wrapText": True}) for column in columns]


def owner_stats() -> list[dict]:
    a_all = """SELECT count(*) FILTER (WHERE human_right) || '/' || NULLIF(count(*), 0) AS "A"
FROM eval_turns WHERE run = '$a' AND human_right IS NOT NULL"""
    a_paired = f"""SELECT count(*) FILTER (WHERE a.human_right) || '/' || NULLIF(count(*), 0) AS "A"
FROM {PAIRS}"""
    b_paired = f"""SELECT count(*) FILTER (WHERE b.human_right) || '/' || NULLIF(count(*), 0) AS "B"
FROM {PAIRS}"""
    only_one = f"""SELECT
  CASE WHEN count(*) > 0 THEN count(*) FILTER (WHERE a.human_right AND NOT b.human_right) END
    AS "A đúng, B sai",
  CASE WHEN count(*) > 0 THEN count(*) FILTER (WHERE b.human_right AND NOT a.human_right) END
    AS "B đúng, A sai"
FROM {PAIRS}"""
    return [
        stat(
            "A đúng, mọi câu A được chấm",
            a_all,
            f"{OWNER} Số câu đúng trên mọi câu của bản A đã được chấm. Lượt chưa chấm tay thì ô để trống.",
            w=6,
            text=True,
        ),
        stat("A đúng, câu chấm cả hai bản", a_paired, f"{OWNER} {PAIRED}", w=6, text=True),
        stat("B đúng, câu chấm cả hai bản", b_paired, f"{OWNER} {PAIRED}", w=6, text=True),
        stat(
            "Câu chỉ một bản đúng",
            only_one,
            f"""{OWNER} {PAIRED} Hai số này là đầu vào của phép kiểm McNemar (chatbot/evaluation/compare.py);
            p-value nằm ở bảng ngưỡng nghiệm thu (chép từ human-<lượt>.json), dashboard không tự tính.""",
            w=6,
            names=True,
        ),
    ]


def owner_style() -> list[dict]:
    average = "to_char(avg({side}.human_style), 'FM0.00') || ' (' || NULLIF(count(*), 0) || ' câu)'"
    a_all = """SELECT to_char(avg(human_style), 'FM0.00') || ' (' || NULLIF(count(*), 0) || ' câu)' AS "A"
FROM eval_turns WHERE run = '$a' AND human_style IS NOT NULL"""
    source = """Chủ dự án chấm văn phong từng câu trên thang 5 (5: đọc trôi chảy, trả lời thẳng câu hỏi; 3:
    hiểu được nhưng cứng hoặc dài dòng; 1: khó hiểu), cùng trang chấm mù với điểm đúng / sai. Trung bình cột
    human_style của eval_turns."""
    return [
        stat(
            "A: văn phong trung bình, trên câu chấm cả hai bản",
            f'SELECT {average.format(side="a")} AS "A" FROM {PAIRS}',
            f"{source} {PAIRED}",
            w=8,
            text=True,
        ),
        stat(
            "B: văn phong trung bình, trên câu chấm cả hai bản",
            f'SELECT {average.format(side="b")} AS "B" FROM {PAIRS}',
            f"{source} {PAIRED}",
            w=8,
            text=True,
        ),
        stat(
            "A: văn phong trung bình, trên mọi câu A được chấm",
            a_all,
            f"""{source} Đây là số dùng cho ngưỡng văn phong ở bảng ngưỡng nghiệm thu (ngưỡng còn đòi không
            quá 5% câu dưới 3 điểm).""",
            w=8,
            text=True,
        ),
    ]


def owner_charts() -> list[dict]:
    rate = f"""SELECT 'Câu chấm cả hai bản (' || count(*) || ' câu)' AS "Bộ câu",
       avg(a.human_right::int) AS "A", avg(b.human_right::int) AS "B"
FROM {PAIRS} HAVING count(*) > 0"""
    style = f"""SELECT score || ' điểm' AS "Điểm văn phong",
       count(*) FILTER (WHERE a.human_style = score) AS "A",
       count(*) FILTER (WHERE b.human_style = score) AS "B"
FROM generate_series(1, 5) AS score, {PAIRS}
GROUP BY score ORDER BY score"""
    by_kind = f"""SELECT {kind_label("a.kind")} AS "Loại câu", count(*) AS "Số câu",
       count(*) FILTER (WHERE a.human_right) AS "A đúng", count(*) FILTER (WHERE b.human_right) AS "B đúng"
FROM {PAIRS} GROUP BY a.kind ORDER BY {kind_order("a.kind")}"""
    panels = [
        bars(
            "Tỷ lệ câu đúng do chủ dự án chấm",
            rate,
            "Bộ câu",
            f"{OWNER} {PAIRED}",
            w=6,
            h=9,
            unit="percentunit",
            decimals=1,
            overrides=VERSIONS,
            top=1,
        ),
        bars(
            "Số câu theo điểm văn phong do chủ dự án chấm",
            style,
            "Điểm văn phong",
            f"""Số câu nhận từng điểm văn phong (thang 5) ở mỗi bản. {PAIRED} Tính từ cột human_style của
            eval_turns.""",
            w=8,
            h=9,
            overrides=VERSIONS,
        ),
        table(
            "Chủ dự án chấm theo loại câu, trên câu chấm cả hai bản",
            by_kind,
            f"{OWNER} {PAIRED} Mỗi loại chỉ có vài câu, đọc như số đếm, không đọc như tỷ lệ.",
            w=10,
            h=9,
            overrides=[override("Loại câu", custom__width=270)],
        ),
    ]
    return [when_empty(shown_panel, NO_PAIRS) for shown_panel in panels]


def gates() -> dict:
    sql = f"""SELECT label AS "Tiêu chí", {shown("value")} AS "Kết quả của A", sample AS "Mẫu của A",
       threshold AS "Ngưỡng", passed AS "Kết luận", {shown("baseline_value")} AS "Bản đối chứng",
       baseline_sample AS "Mẫu của bản đối chứng"
FROM eval_gates WHERE run = '$a' ORDER BY position"""
    # Mẫu của A giữ đủ rộng để "McNemar p = 3.6e-12" không bị ngắt giữa số ở màn hình 1440 px
    widths = {"Tiêu chí": 350, "Kết quả của A": 115, "Mẫu của A": 290, "Kết luận": 85, "Bản đối chứng": 115}
    shown_panel = table(
        "Ngưỡng nghiệm thu của bản A",
        sql,
        """Các ngưỡng đã khóa trước khi chạy bộ test, chép từ check-<lượt>.json (máy đo) và human-<lượt>.json
        (chủ dự án chấm) vào bảng eval_gates. Ngưỡng trượt vẫn hiện, không ẩn. Bảng lấy theo lượt A; cột bản
        đối chứng là lượt chat theo luật được dùng lúc khóa ngưỡng, không đổi theo ô chọn B. Lượt không có
        ngưỡng nghiệm thu thì bảng trống.""",
        h=12,
        overrides=[
            pass_fail("Kết luận"),
            *wrapped("Mẫu của A", "Ngưỡng", "Mẫu của bản đối chứng"),
            *[override(column, custom__width=width) for column, width in widths.items()],
        ],
    )
    return when_empty(shown_panel, NO_GATES)


def judge_panels() -> list[dict]:
    source = f"""{OFFICIAL} Điểm đúng trung bình do giám khảo AI chấm từng câu (đúng 1, đúng một phần 0,5,
    sai 0); model chấm ghi ở bảng Lượt đo đang xem. Đây là số máy chấm, chặt hơn người chấm: với testV2Final
    AI cho trung bình 0,7433 trong khi chủ dự án chấm đúng 139/150."""
    chart = f"""SELECT {kind_label("scope")} AS "Loại câu",
       max(value) FILTER (WHERE run = '$a') AS "A", max(value) FILTER (WHERE run = '$b') AS "B"
FROM eval_scores WHERE metric = 'correctness' AND {BOTH}
GROUP BY scope ORDER BY {kind_order("scope")}"""
    numbers = f"""SELECT {kind_label("judged.scope")} AS "Loại câu", a_n AS "Số câu A", a AS "A: AI (%)",
       b_n AS "Số câu B", b AS "B: AI (%)", owner.marks AS "A: người chấm"
FROM (
  SELECT scope, max(n) FILTER (WHERE run = '$a') AS a_n, max(value) FILTER (WHERE run = '$a') AS a,
         max(n) FILTER (WHERE run = '$b') AS b_n, max(value) FILTER (WHERE run = '$b') AS b
  FROM eval_scores WHERE metric = 'correctness' AND {BOTH} GROUP BY scope
) AS judged
LEFT JOIN (
  SELECT CASE WHEN GROUPING(kind) = 1 THEN 'all' ELSE kind END AS scope,
         count(*) FILTER (WHERE human_right) || '/' || count(*) AS marks
  FROM eval_turns WHERE run = '$a' AND human_right IS NOT NULL
  GROUP BY GROUPING SETS ((kind), ()) HAVING count(*) > 0
) AS owner USING (scope)
ORDER BY {kind_order("judged.scope")}"""
    widths = {"Loại câu": 275, "Số câu A": 85, "A: AI (%)": 95, "Số câu B": 85, "B: AI (%)": 95}
    return [
        bars(
            "Độ đúng theo giám khảo AI, theo loại câu",
            chart,
            "Loại câu",
            source,
            w=10,
            h=11,
            unit="percentunit",
            decimals=1,
            horizontal=True,
            overrides=VERSIONS,
            top=ROOM_FOR_LABEL,
        ),
        table(
            "Bảng số: giám khảo AI theo loại câu, cạnh điểm chủ dự án chấm bản A",
            numbers,
            f"""{source} Cột cuối là số câu chủ dự án chấm đúng trên số câu được chấm của bản A (human_right
            trong eval_turns), để thấy độ lệch giữa máy chấm và người chấm ở từng loại câu.""",
            w=14,
            h=11,
            overrides=[override(column, custom__width=width) for column, width in widths.items()],
        ),
    ]


def machine_panels() -> list[dict]:
    retrieval = f"""SELECT CASE metric WHEN 'hit5' THEN 'hit@5' WHEN 'mrr10' THEN 'MRR@10' ELSE 'recall@5' END
         AS "Thước đo",
       max(value) FILTER (WHERE run = '$a') AS "A", max(value) FILTER (WHERE run = '$b') AS "B"
FROM eval_scores WHERE metric IN ('hit5', 'mrr10', 'recall5') AND scope = 'all' AND {BOTH}
GROUP BY metric ORDER BY array_position(ARRAY['hit5', 'mrr10', 'recall5'], metric)"""
    refusals = f"""SELECT CASE metric WHEN 'handled' THEN 'Xử lý đúng câu không có đáp án'
         ELSE 'Từ chối câu có đáp án' END AS "Thước đo",
       max(value) FILTER (WHERE run = '$a') AS "A", max(value) FILTER (WHERE run = '$b') AS "B"
FROM eval_scores WHERE metric IN ('handled', 'wrongRefusal') AND scope = 'all' AND {BOTH}
GROUP BY metric ORDER BY metric"""
    order = "'hit5', 'mrr10', 'recall5', 'faithfulness', 'handled', 'wrongRefusal'"
    numbers = f"""SELECT CASE metric WHEN 'hit5' THEN 'hit@5: tìm đúng tài liệu trong 5 kết quả đầu'
         WHEN 'mrr10' THEN 'MRR@10 (thang 0 tới 1)' WHEN 'recall5' THEN 'recall@5'
         WHEN 'faithfulness' THEN 'Bám nguồn (faithfulness)'
         WHEN 'handled' THEN 'Xử lý đúng câu không có đáp án'
         ELSE 'Từ chối nhầm câu có đáp án (thấp hơn là tốt)' END AS "Thước đo",
       max(result) FILTER (WHERE run = '$a') AS "A", max(sample) FILTER (WHERE run = '$a') AS "Mẫu A",
       max(result) FILTER (WHERE run = '$b') AS "B", max(sample) FILTER (WHERE run = '$b') AS "Mẫu B"
FROM (
  SELECT run, metric,
         CASE WHEN metric = 'mrr10' THEN to_char(value, 'FM0.000')
              ELSE to_char(value * 100, 'FM990.0') || '%' END AS result,
         CASE WHEN metric IN ('hit5', 'handled', 'wrongRefusal') THEN round(value * n) || '/' || n
              ELSE 'n = ' || n END AS sample
  FROM eval_scores WHERE scope = 'all' AND {BOTH} AND metric IN ({order})
) AS scored
GROUP BY metric ORDER BY array_position(ARRAY[{order}], metric)"""
    return [
        bars(
            "Tìm đúng tài liệu (thang 0 tới 1)",
            retrieval,
            "Thước đo",
            f"""{OFFICIAL} Thang 0 tới 1, cao hơn là tốt, tính trên các câu có tài liệu đúng trong đáp án. Với
            chat theo luật, tài liệu tìm được là các học bổng mà bộ lọc của nó trả về.""",
            w=6,
            h=9,
            decimals=3,
            overrides=VERSIONS,
            top=1,
        ),
        bars(
            "Câu không có đáp án và từ chối nhầm",
            refusals,
            "Thước đo",
            f"""{OFFICIAL} Xử lý đúng câu không có đáp án: cao hơn là tốt. Từ chối nhầm là câu có đáp án mà
            câu trả lời có lời từ chối và không được chấm đúng hoàn toàn: thấp hơn là tốt. Số câu của từng
            thước đo ở bảng bên phải.""",
            w=8,
            h=9,
            unit="percentunit",
            decimals=1,
            overrides=VERSIONS,
            top=1,
        ),
        table(
            "Bảng số của các thước đo máy chấm",
            numbers,
            f"""{OFFICIAL} Cột mẫu ghi số câu đạt trên số câu được tính, hoặc số câu n khi thước đo là một
            trung bình. Bám nguồn chỉ có khi giám khảo AI tách được ít nhất một khẳng định để đối chiếu với
            nguồn: câu mẫu, câu từ chối và câu giám khảo không tách khẳng định nào thì không đo được
            (report.md của lượt đo). Vì vậy mẫu nhỏ hơn số câu và hai bản rất khác nhau: đọc kèm cột mẫu.""",
            w=10,
            h=9,
            overrides=[override("Thước đo", custom__width=255), *wrapped("Thước đo")],
        ),
    ]


def speed_and_cost() -> dict:
    # Chat theo luật mất vài phần nghìn mili giây, chatbot mất hàng nghìn: viết số theo độ lớn của nó
    written = "CASE WHEN value < 10 THEN to_char(value, 'FM0.000') ELSE to_char(value, 'FM999990.0') END"
    sql = f"""SELECT CASE run WHEN '$a' THEN 'A' ELSE 'B' END AS "Bản", run AS "Lượt đo",
       max(n) FILTER (WHERE metric = 'totalP50') AS "Số câu",
       max({written}) FILTER (WHERE metric = 'firstTokenP50') AS "Chữ đầu p50 (ms)",
       max({written}) FILTER (WHERE metric = 'firstTokenP95') AS "Chữ đầu p95 (ms)",
       max({written}) FILTER (WHERE metric = 'totalP50') AS "Cả lượt p50 (ms)",
       max({written}) FILTER (WHERE metric = 'totalP95') AS "Cả lượt p95 (ms)",
       max(value) FILTER (WHERE metric = 'perAnswerUsd') AS "Chi phí mỗi câu (USD)"
FROM eval_scores
WHERE {BOTH} AND scope = 'all'
  AND metric IN ('firstTokenP50', 'firstTokenP95', 'totalP50', 'totalP95', 'perAnswerUsd')
GROUP BY run ORDER BY (run <> '$a'), run"""
    return table(
        "Độ trễ và chi phí của hai lượt đo (không so trực tiếp được)",
        sql,
        f"""{OFFICIAL} Chỉ là bảng, không vẽ biểu đồ so sánh: trong lượt đo, chat theo luật chạy ngay trong
        tiến trình (eval/ruleChat.mjs: regex và lọc trên bản chép bảng học bổng trong bộ nhớ), không gọi mạng,
        không gọi model, nên độ trễ tính bằng phần nghìn mili giây và không có chi phí model. Chatbot thì gọi
        model qua API ở khâu hiểu câu hỏi và khâu viết câu trả lời (trừ câu mẫu và câu danh sách do code
        dựng). Độ trễ của lượt đo là số ghép từ các bước đo riêng, không phải thời gian bấm liền một lượt
        chat. Chi phí mỗi câu = (hiểu câu hỏi + viết câu trả lời) / số câu, không tính model chấm
        (chatbot/evaluation/cost.py).""",
        h=5,
        overrides=[
            override("/\\(ms\\)$/", custom__align="right"),
            override("Chi phí mỗi câu (USD)", decimals=7),
        ],
    )


def run_panels() -> list[dict]:
    return [
        row("Lượt đo có kiểm soát: A = $a, B = $b"),
        run_table("'$a', '$b'"),
        note("Cách đọc phần so hai lượt đo", READING, h=5),
        row("Chủ dự án chấm tay (chấm mù)"),
        *owner_stats(),
        *owner_style(),
        *owner_charts(),
        row("Ngưỡng nghiệm thu và máy chấm"),
        gates(),
        *judge_panels(),
        *machine_panels(),
        speed_and_cost(),
    ]


def live_panels() -> list[dict]:
    first = "(latency_ms->>'firstToken')::float8"
    total = "(latency_ms->>'total')::float8"
    rag = "NULLIF((latency_ms->>'rag')::float8, 0)"
    rerank = "NULLIF((latency_ms->>'rerank')::float8, 0)"
    timed = f"FILTER (WHERE {LIVE_DONE})"
    by_variant = f"""SELECT variant AS "Variant", {CODE} AS "Bản code", count(*) AS "Số lượt",
       percentile_disc(0.5) WITHIN GROUP (ORDER BY {first}) {timed} AS "Chữ đầu p50 (ms)",
       percentile_disc(0.95) WITHIN GROUP (ORDER BY {first}) {timed} AS "Chữ đầu p95 (ms)",
       percentile_disc(0.5) WITHIN GROUP (ORDER BY {total}) {timed} AS "Cả lượt p50 (ms)",
       percentile_disc(0.95) WITHIN GROUP (ORDER BY {total}) {timed} AS "Cả lượt p95 (ms)",
       percentile_disc(0.5) WITHIN GROUP (ORDER BY {rag}) {timed} AS "RAG p50 (ms)",
       percentile_disc(0.5) WITHIN GROUP (ORDER BY {rerank}) {timed} AS "Rerank p50 (ms)",
       count(*) FILTER (WHERE {LIVE_FAILED}) AS "Lượt không xong",
       count(*) FILTER (WHERE rate_limited > 0) AS "Lượt dính 429"
FROM turn_metrics WHERE {LIVE}
GROUP BY 1, 2 ORDER BY 1, 2"""
    totals = f"""SELECT variant AS "Variant",
       percentile_disc(0.5) WITHIN GROUP (ORDER BY {total}) AS "p50",
       percentile_disc(0.95) WITHIN GROUP (ORDER BY {total}) AS "p95"
FROM turn_metrics WHERE {LIVE_TIMED}
GROUP BY variant ORDER BY variant"""
    points = f"""SELECT created_at AS time, variant AS metric, {total} AS value
FROM turn_metrics WHERE {LIVE_TIMED} AND latency_ms ? 'total' ORDER BY 1"""
    excluded = """Phân vị theo hạng gần nhất (percentile_disc), không tính lượt không xong (có mã lỗi, hoặc
    dừng trước sự kiện done) và lượt dính 429."""
    # Bảng 11 cột: cột ngắn giữ hẹp để tiêu đề của năm cột mili giây không bị cắt ở màn hình 1440 px
    narrow = {
        "Variant": 120,
        "Bản code": 90,
        "Số lượt": 80,
        "Lượt không xong": 120,
        "Lượt dính 429": 115,
    }
    panels = [
        table(
            "Lượt chat thật theo variant và bản code",
            by_variant,
            f"""Mỗi dòng là một nhóm lượt chat thật trong khoảng thời gian đang xem. {excluded} RAG p50 và
            Rerank p50 là khâu tìm tài liệu và khâu xếp hạng lại, bỏ số 0 (lượt không chạy khâu đó). Nhóm chỉ
            có vài lượt thì p50, p95 chỉ để tham khảo: xem cột Số lượt trước khi đọc. {LIMITED_SINCE}""",
            h=6,
            overrides=[override(column, custom__width=width) for column, width in narrow.items()],
        ),
        bars(
            "Cả lượt theo variant: p50 và p95",
            totals,
            "Variant",
            f"Thời gian cả lượt (latency_ms.total) của các lượt đang lọc, gộp mọi bản code. {excluded}",
            w=8,
            unit="ms",
            overrides=PERCENTILES,
        ),
        timeseries(
            "Thời gian cả lượt của từng lượt, theo variant",
            points,
            """Mỗi điểm là một lượt chat thật, màu theo variant. Không nối đường vì các lượt thưa. Không vẽ
            lượt không xong và lượt dính 429.""",
            w=16,
            unit="ms",
            overrides=VARIANT_COLORS,
        ),
    ]
    return [
        row("Lượt chat thật trên laptop (bảng turn_metrics): so theo variant"),
        note("Cách đọc phần lượt chat thật", f"{LIVE_CAUTION}\n\n{VARIANTS}", h=7),
        *[when_empty(shown_panel, NO_TURNS) for shown_panel in panels],
    ]


def build() -> dict:
    return dashboard(
        "chatbotAb",
        "4. So A/B hai phiên bản",
        "So hai lượt đo trên cùng bộ câu (mặc định chatbot RAG v2 với chat theo luật), và lượt chat thật.",
        [
            run_variable("a", "Bản A", "testV2Final", where="system = 'rag'"),
            run_variable("b", "Bản B (đối chứng)", "testV2Rule"),
            variant_variable(),
        ],
        [*run_panels(), *live_panels()],
    )
