"""Dashboard 3: số lần gọi tool (tra bảng SQL, tìm tài liệu RAG) và kết quả của từng lượt."""

from dashKit import (
    CODE,
    INTENT,
    LIMITED_SINCE,
    LIVE,
    LIVE_CAUTION,
    LIVE_FAILED,
    VARIANT_COLORS,
    bars,
    dashboard,
    kind_label,
    kind_order,
    note,
    override,
    row,
    run_table,
    run_variable,
    stat,
    table,
    timeseries,
    variant_variable,
    when_empty,
)

RUN = "run = '$run'"
# Lượt đo không có sql_ms, rag_ms ở câu nào (thư mục kết quả thiếu retrieve.jsonl, hoặc là bản chat theo luật)
# thì không biết câu nào gọi tool: số về tool phải để trống chứ không được ra 0
HAS_TOOLS = f"EXISTS (SELECT 1 FROM eval_turns WHERE {RUN} AND (sql_ms IS NOT NULL OR rag_ms IS NOT NULL))"
# Luật của chatbot/evaluation/score.py (handled_rate): câu không có đáp án được tính là xử lý đúng khi có lời
# từ chối, hoặc thuộc loại stale / noAnswer và được giám khảo chấm đúng hoàn toàn
HANDLED = "(refused OR (kind IN ('stale', 'noAnswer') AND correctness = 1))"
TOOLS = """Tool là hai công cụ đồ thị gọi sau bước hiểu câu hỏi: tra bảng học bổng (SQL) và tìm tài liệu
(RAG)."""
RUN_TOOLS = f"""{TOOLS} Lượt đo không ghi số lần gọi: một câu được tính là có gọi tool nào khi câu đó có
thời gian của tool ấy (sql_ms, rag_ms trong eval_turns, lấy từ retrieve.jsonl). Ghi "Chưa có số" khi thư mục
kết quả thiếu retrieve.jsonl, và ở lượt đo của bản chat theo luật vì bản đó không đi qua hai tool này."""
COUNTED = "Đếm từ từng câu của lượt đo (bảng eval_turns)."
# Chat theo luật không gọi model: số đếm về model (dự phòng, 429) của lượt đó là "không áp dụng", không phải 0
USES_MODEL = f"(SELECT system FROM eval_runs WHERE {RUN}) <> 'rule'"
OFFICIAL = "Số chính thức của lượt đo, chép từ summary.json (bảng eval_scores): số câu và tỷ lệ."
LAPTOP_ONLY = """Chỉ là phần nhìn thấy từ laptop (bảng turn_metrics, các lượt đang lọc), không phải tỷ lệ rơi
về chế độ cơ bản."""
BASIC_MODE = """**Dashboard này chưa tính được tỷ lệ lượt rơi về chế độ cơ bản.** Trả lời bằng chế độ cơ bản
là quyết định của Express (`ScholarGo-api/src/services/chat/chatAiTurn.service.js`), không phải của chatbot
trên laptop.
Dấu vết duy nhất được lưu là cột `mode` (`ai` hoặc `basic`) của bảng `chat_ai_messages` trên Supabase. Lý do
rơi (`noConsent`, `offline`, `busy`, `dailyLimit`) chỉ gửi cho giao diện trong sự kiện `mode`, không lưu vào
bảng nào. Chatbot trên laptop không có cấu hình hay khóa Supabase, và Grafana chỉ đọc Postgres local bằng role
`grafana_reader`.

**Laptop không thể thấy** các lượt sau: người dùng chưa bật trợ lý AI hoặc đã hết 60 lượt AI trong 24 giờ,
hoặc trợ lý AI bị tắt trong cấu hình Express (Express không gọi laptop); laptop tắt hoặc mất kết nối; laptop
từ chối yêu cầu trước khi vào lượt vì hàng đợi đầy, đã chạm trần số lượt trong 24 giờ, sai chữ ký hoặc sai
dữ liệu gửi lên (chưa có dòng `turn_metrics` nào được ghi).

**Phần laptop đếm được** là các ô bên dưới: lượt không hoàn tất và lượt không phát ra chữ nào. Lượt đi qua
Express mà laptop không ra chữ nào (hỏng, hoặc chưa ra chữ khi hết hạn chờ của Express) thì Express trả lời
bằng chế độ cơ bản, nhưng đó chỉ là một phần của số lượt rơi về chế độ cơ bản.

**Còn thiếu để có số:** một bản xuất số đếm theo ngày và theo `mode` của các tin `role = 'assistant'` trong
`chat_ai_messages`, do người có quyền đọc Supabase chạy, nạp vào một bảng Postgres local mà `grafana_reader`
đọc được. Bản xuất đó chỉ đếm được tin còn lại: xóa hội thoại là xóa cứng tin nhắn, và lượt lưu hỏng không để
lại dòng nào. Muốn tách theo lý do thì phải lưu thêm lý do: hiện chưa có cột nào giữ."""


def run_count(expression: str, known: str = "true") -> str:
    """Một số đếm trên các câu của lượt đo; `known` sai thì trả NULL để ô ghi "Chưa có số" thay vì 0."""
    return f"SELECT CASE WHEN {known} THEN {expression} END FROM eval_turns WHERE {RUN}"


def live_count(expression: str) -> str:
    """Một số đếm trên các lượt đang lọc; không có lượt nào thì trả NULL để ô ghi "Chưa có số" thay vì 0."""
    return f"SELECT CASE WHEN count(*) > 0 THEN {expression} END FROM turn_metrics WHERE {LIVE}"


def official(metric: str) -> str:
    """Số chính thức dạng "21/28" kèm tỷ lệ: value là tỷ lệ, n là mẫu số trong summary.json.

    Lượt đo chưa chấm vẫn có dòng nhưng value trống: bỏ dòng đó để cả ô ghi một chữ "Chưa có số".
    """
    return f"""SELECT round(value * n)::int || '/' || n AS "Số câu", value AS "Tỷ lệ"
FROM eval_scores WHERE {RUN} AND metric = '{metric}' AND scope = 'all' AND value IS NOT NULL"""


def count_bars(title: str, sql: str, x: str, description: str, w: int = 12, horizontal: bool = False) -> dict:
    """Cột đếm một chuỗi. decimals=0 để trục chỉ ghi số nguyên, không ghi vạch 2,5 hay 7,5 cho số đếm."""
    return when_empty(bars(title, sql, x, description, w=w, decimals=0, horizontal=horizontal, legend=False))


def run_stats() -> list[dict]:
    # Lượt chưa chạy bước viết thì cả hai cột trống ở mọi câu: để trống ô, không ghi 0
    wrote = "CASE WHEN count(canned) > 0 THEN count(*) FILTER (WHERE {}) END"
    not_by_model = f"""SELECT {wrote.format("canned")} AS "Câu mẫu",
       {wrote.format("code_written")} AS "Code dựng"
FROM eval_turns WHERE {RUN}"""
    tiles = [
        ("Số câu", run_count("count(*)"), f"{COUNTED} Mọi câu đã chạy bước hiểu câu hỏi."),
        ("Câu gọi tra bảng (SQL)", run_count("count(sql_ms)", HAS_TOOLS), f"Số câu có gọi SQL. {RUN_TOOLS}"),
        (
            "Câu gọi tìm tài liệu (RAG)",
            run_count("count(rag_ms)", HAS_TOOLS),
            f"Số câu có gọi RAG. {RUN_TOOLS}",
        ),
        (
            "Tổng số lần gọi tool",
            run_count("count(sql_ms) + count(rag_ms)", HAS_TOOLS),
            f"Số câu gọi SQL cộng số câu gọi RAG. {RUN_TOOLS}",
        ),
        (
            "Câu trả lời không qua model viết",
            not_by_model,
            f"""{COUNTED} Câu mẫu: câu soạn sẵn (generate.jsonl, cột canned), ở chatbot RAG là câu chào và
            câu ngoài phạm vi, ở bản chat theo luật là câu hướng dẫn cố định. Code dựng: câu trả lời danh sách
            do code dựng từ kết quả tra bảng (chatbot/llm/answer.py), ở chat theo luật là mọi câu còn lại;
            lệnh nạp nhận ra bằng hai dấu hiệu cùng lúc, bước viết không ghi token nào và xong dưới 50 ms.
            Lượt đo chưa chạy bước viết thì ghi "Chưa có số".""",
        ),
        (
            "Hiểu câu hỏi bằng dự phòng",
            run_count("count(*) FILTER (WHERE understand_fallback)", USES_MODEL),
            f"""{COUNTED} Câu mà bước hiểu câu hỏi bằng model hỏng nên phải phân loại bằng từ khóa
            (understand.jsonl, cột fallback). Chat theo luật không có bước này nên ghi "Chưa có số".""",
        ),
        (
            "Câu lỗi",
            run_count("count(error)", "count(canned) > 0"),
            f"""{COUNTED} Câu mà bước viết câu trả lời báo lỗi (generate.jsonl, cột error). Lượt đo chưa chạy
            bước viết thì ghi "Chưa có số".""",
        ),
        (
            "Câu dính 429",
            run_count("count(*) FILTER (WHERE rate_limited > 0)", USES_MODEL),
            f"""{COUNTED} Câu có ít nhất một lần Groq trả 429 trong lần chạy được ghi lại, ở bước hiểu câu hỏi
            hoặc bước viết. Lần chạy bị dừng vì hết hạn mức rồi chạy lại thì không được ghi, nên 0 nghĩa là
            không có 429 trong các lần chạy đã ghi. Chat theo luật không gọi model nên ghi "Chưa có số".""",
        ),
    ]
    # Ô có hai số (câu mẫu, code dựng) thì hiện tên từng số; các ô còn lại chỉ có một số
    return [
        stat(title, sql, description, w=6, h=3, names=sql is not_by_model)
        for title, sql, description in tiles
    ]


def refusal_stats() -> list[dict]:
    tiles = [
        (
            "Xử lý đúng câu không có đáp án",
            official("handled"),
            f"""{OFFICIAL} Câu không có đáp án được tính là xử lý đúng khi câu trả lời có lời từ chối, hoặc
            câu thuộc loại noAnswer (hay loại stale của bộ câu cũ) và được giám khảo AI chấm đúng hoàn toàn,
            tức nói đúng tình trạng. Câu không có đáp án thuộc loại khác mà trả lời đúng nhưng không từ chối
            thì không được tính. Lượt đo cũ chưa có thước đo này thì ghi "Chưa có số".""",
        ),
        (
            "Có lời từ chối ở câu không có đáp án",
            official("refused"),
            f"""{OFFICIAL} Chỉ đếm câu có lời từ chối: giám khảo AI ghi refused khi câu trả lời nói rõ không
            có dữ liệu, học bổng không còn mở hoặc câu hỏi ngoài phạm vi; câu mẫu thì tính theo ý định
            outOfScope. Hẹp hơn "xử lý đúng" ở ô bên trái.""",
        ),
        (
            "Từ chối nhầm câu có đáp án",
            official("wrongRefusal"),
            f"""{OFFICIAL} Câu có đáp án mà câu trả lời có lời từ chối và không được chấm đúng hoàn toàn.
            Càng thấp càng tốt.""",
        ),
    ]
    share = [override("Tỷ lệ", unit="percentunit", decimals=1)]
    return [
        stat(title, sql, description, w=8, text=True, names=True, overrides=share)
        for title, sql, description in tiles
    ]


def run_panels() -> list[dict]:
    combos = f"""SELECT CASE WHEN sql_ms IS NOT NULL AND rag_ms IS NOT NULL
              THEN 'Tra bảng + tìm tài liệu (2 tool)'
         WHEN sql_ms IS NOT NULL THEN 'Chỉ tra bảng SQL (1 tool)'
         WHEN rag_ms IS NOT NULL THEN 'Chỉ tìm tài liệu RAG (1 tool)'
         ELSE 'Không gọi tool (0)' END AS "Tool đã gọi",
       count(*) AS "Số câu"
FROM eval_turns WHERE {RUN} AND {HAS_TOOLS}
GROUP BY 1 ORDER BY min((sql_ms IS NOT NULL)::int + (rag_ms IS NOT NULL)::int), 1"""
    intents = f"""SELECT {INTENT} AS "Ý định", count(*) AS "Số câu"
FROM eval_turns WHERE {RUN} GROUP BY intent ORDER BY 2 DESC, 1"""
    by_kind = f"""SELECT {kind_label()} AS "Loại câu", count(*) AS "Số câu",
       CASE WHEN {HAS_TOOLS} THEN count(sql_ms) END AS "Gọi SQL",
       CASE WHEN {HAS_TOOLS} THEN count(rag_ms) END AS "Gọi RAG",
       CASE WHEN count(canned) > 0 THEN count(*) FILTER (WHERE canned) END AS "Câu mẫu",
       CASE WHEN count(canned) > 0 THEN count(*) FILTER (WHERE code_written) END AS "Code dựng",
       CASE WHEN count(refused) > 0 THEN count(*) FILTER (WHERE refused) END AS "Từ chối"
FROM eval_turns WHERE {RUN}
GROUP BY kind ORDER BY {kind_order()}"""
    by_answer = f"""SELECT CASE WHEN expect_refusal THEN 'Không có đáp án' ELSE 'Có đáp án' END AS "Nhóm câu",
       CASE WHEN refused IS NULL THEN 'Giám khảo chưa chấm'
            WHEN expect_refusal AND refused THEN 'Có lời từ chối'
            WHEN expect_refusal AND {HANDLED} THEN 'Không từ chối, nói đúng tình trạng'
            WHEN expect_refusal THEN 'Không từ chối, chưa xử lý đúng'
            WHEN refused AND correctness = 1 THEN 'Có lời từ chối, vẫn được chấm đúng hoàn toàn'
            WHEN refused THEN 'Có lời từ chối, không được chấm đúng hoàn toàn'
            ELSE 'Trả lời, không có lời từ chối' END AS "Câu trả lời",
       count(*) AS "Số câu",
       CASE WHEN refused IS NULL THEN 'không đo được'
            WHEN expect_refusal AND {HANDLED} THEN 'xử lý đúng'
            WHEN expect_refusal THEN 'chưa xử lý đúng'
            WHEN refused AND correctness IS DISTINCT FROM 1 THEN 'từ chối nhầm'
            ELSE '—' END AS "Số chính thức tính là"
FROM eval_turns WHERE {RUN} AND expect_refusal IS NOT NULL
GROUP BY expect_refusal, 2, 4 ORDER BY expect_refusal DESC, 3 DESC, 2"""
    return [
        row("Lượt đo có kiểm soát: $run"),
        run_table(),
        *run_stats(),
        count_bars(
            "Số tool mỗi câu",
            combos,
            "Tool đã gọi",
            f"""Mỗi cột là số câu của lượt đo đã gọi đúng tổ hợp tool đó. {RUN_TOOLS} Ở bản v2, câu nào cần
            tra cứu cũng tra bảng; câu có ý định rag hoặc hybrid, và câu sql tra bảng không ra học bổng nào,
            thì tìm thêm tài liệu.""",
        ),
        count_bars(
            "Ý định sau bước hiểu câu hỏi",
            intents,
            "Ý định",
            f"""Bước hiểu câu hỏi xếp mỗi câu vào một ý định, từ đó đồ thị chọn tool. {COUNTED} Cột intent
            chép từ understand.jsonl. Bản chat theo luật không phân loại ý định: ở lượt đo của bản đó,
            outOfScope chỉ nghĩa là trả câu hướng dẫn cố định, mọi câu còn lại ghi sql.""",
            horizontal=True,
        ),
        *refusal_stats(),
        table(
            "Nhánh xử lý theo loại câu",
            by_kind,
            f"""{COUNTED} Chia theo loại câu của bộ câu hỏi. {RUN_TOOLS} Cột Code dựng đếm câu trả lời do
            code dựng, không gọi model viết (xem ô Câu trả lời không qua model viết). Cột Từ chối đếm câu có
            lời từ chối (cờ refused do giám khảo AI ghi; câu mẫu tính theo ý định outOfScope). Trong bảng, ô
            chưa có số ghi dấu gạch.""",
            w=13,
            h=9,
            overrides=[override("Loại câu", custom__width=265)],
        ),
        when_empty(
            table(
                "Câu trả lời có lời từ chối hay không, theo từng câu",
                by_answer,
                """Tính từ từng câu của lượt đo (eval_turns: expect_refusal, refused, correctness, kind) theo
                luật hiện hành của chatbot/evaluation/score.py. Cộng các dòng "xử lý đúng" ra tử số của ô Xử
                lý đúng câu không có đáp án; dòng "từ chối nhầm" ra tử số của ô Từ chối nhầm. Lượt đo cũ có
                summary.json tính theo luật trước (mọi lời từ chối ở câu có đáp án đều là nhầm) nên ô số
                chính thức của lượt đó có thể lớn hơn bảng này.""",
                w=11,
                h=9,
                overrides=[
                    override("Nhóm câu", custom__width=133),
                    override("Số câu", custom__width=62),
                    override("Số chính thức tính là", custom__width=150),
                ],
            )
        ),
    ]


def live_stats() -> list[dict]:
    tiles = [
        (
            "Số lượt",
            f"SELECT count(*) FROM turn_metrics WHERE {LIVE}",
            "Số lượt chat thật đang lọc (mỗi lượt một dòng turn_metrics).",
        ),
        (
            "Lượt có gọi tool",
            live_count("count(*) FILTER (WHERE tool_calls > 0)"),
            f"Số lượt có cột tool_calls lớn hơn 0. {TOOLS}",
        ),
        (
            "Tổng số lần gọi tool",
            live_count("sum(tool_calls)"),
            f"""Tổng cột tool_calls của các lượt đang lọc: mỗi lần node sql hoặc rag chạy cộng 1
            (chatbot/telemetry/metrics.py). {TOOLS}""",
        ),
        (
            "Lượt không hoàn tất",
            live_count(f"count(*) FILTER (WHERE {LIVE_FAILED})"),
            f"""Lượt có mã lỗi (error_code giữ tên lớp lỗi, ví dụ LlmLimited khi hết hạn mức LLM), hoặc lượt
            dừng trước sự kiện done nên không có ý định: bị ngắt, hoặc lượt lỗi ghi trước khi có cột
            error_code (migration 004). Chia theo mã ở bảng Lượt không hoàn tất theo mã lỗi. {LAPTOP_ONLY}""",
        ),
        (
            "Lượt dính 429",
            live_count("count(*) FILTER (WHERE rate_limited > 0)"),
            f"Lượt có ít nhất một lần LLM trả 429 (cột rate_limited). {LIMITED_SINCE} {LAPTOP_ONLY}",
        ),
        (
            "Lượt không ra chữ nào",
            live_count("count(*) FILTER (WHERE NOT latency_ms ? 'firstToken')"),
            f"""Lượt mà latency_ms không có firstToken: laptop không phát sự kiện token nào. Lượt như vậy
            đi qua Express thì được trả lời bằng chế độ cơ bản (chatAiTurn.service.js). Lượt chỉ phát khoảng
            trắng vẫn có firstToken dù Express cũng coi là chưa có chữ, nên ô này có thể đếm thiếu.
            {LAPTOP_ONLY}""",
        ),
    ]
    return [stat(title, sql, description) for title, sql, description in tiles]


def error_table() -> dict:
    errors = f"""SELECT coalesce(error_code, 'không có mã lỗi') AS "Mã lỗi", count(*) AS "Số lượt",
       count(*) FILTER (WHERE NOT latency_ms ? 'firstToken') AS "Chưa ra chữ nào",
       to_char(max(created_at) AT TIME ZONE 'Asia/Ho_Chi_Minh', 'DD/MM HH24:MI') AS "Lần gần nhất"
FROM turn_metrics WHERE {LIVE} AND {LIVE_FAILED}
GROUP BY error_code ORDER BY 2 DESC, 1"""
    errors_by_code = table(
        "Lượt không hoàn tất theo mã lỗi",
        errors,
        """Lượt không hoàn tất, gom theo tên lớp lỗi (error_code). Dòng "không có mã lỗi": lượt dừng trước sự
        kiện done mà không ghi mã, tức bị ngắt hoặc là lượt lỗi ghi trước migration 004. Cột Chưa ra chữ nào:
        lượt dừng trước chữ đầu tiên; lượt như vậy đi qua Express thì được trả lời bằng chế độ cơ bản. Không
        có dòng nào nghĩa là mọi lượt trong khoảng thời gian và variant đang xem đều hoàn tất.""",
        w=10,
        h=6,
    )
    # Bảng không có dòng là tin tốt: nói rõ bằng chữ, không để một dấu gạch
    return when_empty(errors_by_code, "Mọi lượt trong khoảng đang xem đều hoàn tất")


def tool_points() -> dict:
    points = f"""SELECT created_at AS time, variant AS metric, tool_calls AS value
FROM turn_metrics WHERE {LIVE} ORDER BY 1"""
    chart = timeseries(
        "Số lần gọi tool của từng lượt",
        points,
        """Mỗi điểm là một lượt chat thật, màu theo variant, độ cao là số lần gọi tool của lượt đó. Không
        nối đường vì các lượt thưa. Các lượt sát giờ nhau chồng lên nhau: số đếm chính xác ở bảng phía
        trên.""",
        w=24,
        h=7,
        decimals=0,
        overrides=VARIANT_COLORS,
    )
    return when_empty(chart)


def live_panels() -> list[dict]:
    per_turn = f"""SELECT tool_calls || ' tool' AS "Số tool trong lượt", count(*) AS "Số lượt"
FROM turn_metrics WHERE {LIVE} GROUP BY tool_calls ORDER BY tool_calls"""
    intents = f"""SELECT {INTENT} AS "Ý định", count(*) AS "Số lượt"
FROM turn_metrics WHERE {LIVE} GROUP BY intent ORDER BY 2 DESC, 1"""
    outcomes = f"""SELECT CASE outcome WHEN 'answered' THEN 'Đã trả lời'
         WHEN 'noAnswer' THEN 'Trả lời là chưa có thông tin' WHEN 'noDocs' THEN 'Không có nguồn nào'
         WHEN 'outOfScope' THEN 'Câu hỏi ngoài phạm vi' WHEN 'limited' THEN 'Hết hạn mức LLM'
         WHEN 'error' THEN 'Lỗi giữa chừng' WHEN 'aborted' THEN 'Bị ngắt trước khi xong'
         ELSE coalesce(outcome, 'Chưa ghi (dòng trước migration 005)') END AS "Kết quả lượt",
       coalesce(outcome, '—') AS "Mã", count(*) AS "Số lượt",
       CASE WHEN outcome IS NULL THEN '—'
            WHEN outcome IN ('noAnswer', 'noDocs', 'outOfScope', 'limited', 'error') THEN 'có'
            ELSE 'không' END AS "Đáng xem lại"
FROM turn_metrics WHERE {LIVE} GROUP BY outcome ORDER BY 3 DESC, 2"""
    by_code = f"""SELECT {CODE} AS "Bản code", variant AS "Variant", count(*) AS "Số lượt",
       count(*) FILTER (WHERE tool_calls = 0) AS "0 tool", count(*) FILTER (WHERE tool_calls = 1) AS "1 tool",
       count(*) FILTER (WHERE tool_calls >= 2) AS "Từ 2 tool", sum(tool_calls) AS "Tổng lần gọi",
       count(*) FILTER (WHERE latency_ms ? 'sql') AS "Lượt có SQL",
       count(*) FILTER (WHERE latency_ms ? 'rag') AS "Lượt có RAG"
FROM turn_metrics WHERE {LIVE}
GROUP BY 1, 2 ORDER BY 1, 2"""
    return [
        row("Lượt chat thật trên laptop (bảng turn_metrics)"),
        note("Cách đọc phần lượt chat thật", LIVE_CAUTION, h=5),
        note("Tỷ lệ rơi về chế độ cơ bản: chưa có nguồn số", BASIC_MODE, h=8),
        *live_stats(),
        count_bars(
            "Số tool mỗi lượt",
            per_turn,
            "Số tool trong lượt",
            f"""Mỗi cột là số lượt chat thật có đúng chừng đó lần gọi tool (cột tool_calls). {TOOLS} Lượt 0
            tool là lượt không tra cứu: câu ngoài phạm vi, câu chào, hoặc lượt dừng trước bước tra cứu.""",
            w=7,
        ),
        count_bars(
            "Ý định của lượt chat thật",
            intents,
            "Ý định",
            """Cột intent của các lượt đang lọc. Chatbot chỉ ghi ý định ở sự kiện done cuối lượt, nên
            (trống) là lượt không hoàn tất.""",
            w=7,
            horizontal=True,
        ),
        when_empty(
            table(
                "Kết quả lượt (cột outcome)",
                outcomes,
                """Chatbot tự xếp loại mỗi lượt bằng luật nhanh (chatbot/telemetry/outcome.py), không thay
                giám khảo của lượt đo. Trả lời là chưa có thông tin: đoạn đầu câu trả lời nói chưa có thông
                tin, dữ liệu hoặc không tìm thấy. Không có nguồn nào: lượt không trả về nguồn trích dẫn. Bị
                ngắt trước khi xong: lượt không tới sự kiện done và không có mã lỗi. Cột Đáng xem lại theo
                danh sách FAILED trong file đó. Dòng ghi trước migration 005 chưa có cột này.""",
                w=10,
                h=8,
                overrides=[override("Kết quả lượt", custom__width=270)],
            )
        ),
        when_empty(
            table(
                "Số tool mỗi lượt theo bản code và variant",
                by_code,
                """Mỗi dòng là một nhóm lượt chat thật. tool_calls chỉ có tổng số lần gọi; hai cột cuối tách
                SQL và RAG theo việc lượt đó có thời gian của node sql, rag trong latency_ms.""",
                w=14,
                h=6,
            )
        ),
        error_table(),
        tool_points(),
    ]


def build() -> dict:
    return dashboard(
        "chatbotToolCalls",
        "3. Số lần gọi tool và kết quả lượt",
        "Số lần gọi tool và kết quả lượt: lượt đo có kiểm soát (eval_*) và lượt chat thật (turn_metrics).",
        [run_variable("run", "Lượt đo", "testV2Final"), variant_variable()],
        [*run_panels(), *live_panels()],
    )
