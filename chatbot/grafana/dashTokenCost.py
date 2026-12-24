"""Dashboard 2: token và chi phí của lượt đo (theo bước, theo loại câu, mọi lượt đo) và của lượt chat thật."""

from dashKit import (
    BLUE,
    CODE,
    INTENT,
    LIVE,
    LIVE_CAUTION,
    ORANGE,
    SYSTEM,
    bars,
    dashboard,
    fixed,
    histogram,
    kind_label,
    note,
    override,
    row,
    run_table,
    run_variable,
    stat,
    table,
    timeseries,
    variant_variable,
)

# Token vào luôn xanh, token ra luôn cam ở mọi panel của dashboard này
TOKEN_COLORS = [override("Token vào", color=fixed(BLUE)), override("Token ra", color=fixed(ORANGE))]
# Chi phí mỗi câu cỡ 0,001 USD: cột tiền trong bảng giữ 5 chữ số lẻ để không ra $0.00
USD_COLUMNS = override("/USD/", unit="currencyUSD", decimals=5)
COUNT_COLUMNS = override("/^Token /", unit="locale", decimals=0)
# Nhãn loại câu dài nhất là "Không có đáp án hoặc ngoài phạm vi"
WIDE_KIND = override("Loại câu", custom__width=270)
STEP = """CASE scope WHEN 'understand' THEN 'Hiểu câu hỏi' WHEN 'generate' THEN 'Viết câu trả lời'
       ELSE 'Chấm điểm' END"""
STEP_ORDER = "array_position(ARRAY['understand', 'generate', 'judge'], scope)"
# Hai bước phục vụ người dùng; bước chấm chỉ có khi đo
ANSWERING = "scope IN ('understand', 'generate')"
PRICED = """Chi phí = số token × giá niêm yết trong chatbot/telemetry/pricing.py (ngày bảng giá ở bảng Lượt đo
đang xem), không phải số trên hóa đơn Groq."""
OFFICIAL = "Số chính thức của lượt đo, chép từ summary.json (bảng eval_scores)."
CODE_WRITTEN = """Câu trả lời do code dựng, không gọi model viết: câu danh sách của chatbot
(chatbot/llm/answer.py), và mọi câu không phải câu mẫu của chat theo luật. File kết quả không ghi riêng điều
này: lệnh nạp nhận ra bằng hai dấu hiệu cùng lúc, bước viết không ghi token nào và xong dưới 50 ms."""
USES_MODEL = "(SELECT system FROM eval_runs WHERE run = '$run') <> 'rule'"
LIVE_COST = """Cột cost_usd có từ migration 005. Dòng ghi trước đó để trống và dashboard không tính lại: chi
phí ở đây chỉ là của các lượt có ghi, còn số token thì lượt nào cũng có."""


def official(metric: str) -> str:
    return f"SELECT value FROM eval_scores WHERE run = '$run' AND metric = '{metric}' AND scope = 'all'"


def answering_tokens(metric: str) -> str:
    # Chat theo luật không gọi model: tổng bằng 0 là "không có token để đếm", để trống thay vì ghi 0
    return f"""SELECT NULLIF(sum(value), 0) FROM eval_scores
WHERE run = '$run' AND metric = '{metric}' AND {ANSWERING}"""


def run_stats() -> list[dict]:
    # Lượt chưa chạy bước viết thì cột code_written trống ở mọi câu: để trống ô, không ghi 0
    by_code = """SELECT CASE WHEN count(code_written) > 0 THEN count(*) FILTER (WHERE code_written) END
FROM eval_turns WHERE run = '$run'"""
    complete = """SELECT count(t.tokens_in) || '/' || count(*) FROM eval_turns t JOIN eval_runs r USING (run)
WHERE t.run = '$run' AND r.system <> 'rule' HAVING count(*) > 0"""
    return [
        stat(
            "Chi phí mỗi câu trả lời",
            official("perAnswerUsd"),
            f"""{OFFICIAL} Bằng chi phí hai bước hiểu câu hỏi và viết câu trả lời chia cho số câu, không gồm
            model chấm (chatbot/evaluation/cost.py). Trống khi một trong hai bước không có số token.
            {PRICED}""",
            unit="currencyUSD",
            decimals=5,
        ),
        stat(
            "Chi phí cả lượt đo",
            official("totalUsd"),
            f"""{OFFICIAL} Tổng các bước lượt này có chạy (hiểu câu hỏi, viết câu trả lời, chấm điểm bằng giám
            khảo AI), tính cả lần chạy lại. Trống khi có bước đã chạy mà không ghi được số token. {PRICED}""",
            unit="currencyUSD",
            decimals=4,
        ),
        stat(
            "Token vào (hiểu + viết)",
            answering_tokens("tokensIn"),
            f"""{OFFICIAL} Token gửi lên model ở hai bước phục vụ người dùng, không gồm model chấm. Câu mẫu
            và câu trả lời do code dựng không gọi model ở bước viết nên không có token ở bước đó. Chat theo
            luật không gọi model nên để trống.""",
            unit="locale",
        ),
        stat(
            "Token ra (hiểu + viết)",
            answering_tokens("tokensOut"),
            f"""{OFFICIAL} Token model sinh ra ở hai bước phục vụ người dùng, không gồm model chấm. Câu mẫu
            và câu trả lời do code dựng không gọi model ở bước viết nên không có token ở bước đó. Chat theo
            luật không gọi model nên để trống.""",
            unit="locale",
        ),
        stat(
            "Câu do code dựng",
            by_code,
            f"""Tính từ từng câu (bảng eval_turns). {CODE_WRITTEN} Các câu này chỉ tốn token ở bước hiểu câu
            hỏi; summary.json đếm chúng vào số dòng không ghi token của bước viết. Lượt đo chưa chạy bước viết
            thì để trống.""",
        ),
        stat(
            "Câu có đủ số token",
            complete,
            """Tính từ từng câu (bảng eval_turns): số câu biết đủ số token của mọi bước có gọi model, trên
            tổng số câu. Câu mẫu và câu do code dựng chỉ gọi model ở bước hiểu câu hỏi. Câu thiếu là câu có
            bước gọi model mà API không trả số token; các panel theo từng câu bên dưới không tính những câu
            đó. Chat theo luật không gọi model nên để trống.""",
            text=True,
        ),
    ]


def run_panels() -> list[dict]:
    by_step_bars = f"""SELECT {STEP} AS "Bước", value AS "USD"
FROM eval_scores WHERE run = '$run' AND metric = 'usd'
ORDER BY {STEP_ORDER}"""
    # Chat theo luật vẫn ghi dòng hiểu / viết nhưng không gọi model: không coi các dòng đó là lần gọi
    called = "s.scope = 'judge' OR r.system <> 'rule'"
    usd = "max(s.value) FILTER (WHERE s.metric = 'usd')"
    by_step = f"""SELECT {STEP} AS "Bước",
       CASE WHEN s.scope = 'judge' THEN r.judge_model WHEN r.system = 'rule' THEN 'không gọi model'
            ELSE r.model END AS "Model",
       CASE WHEN {called} THEN max(s.n) END AS "Số dòng",
       NULLIF(max(s.value) FILTER (WHERE s.metric = 'tokensIn'), 0) AS "Token vào",
       NULLIF(max(s.value) FILTER (WHERE s.metric = 'tokensOut'), 0) AS "Token ra",
       {usd} AS "Chi phí (USD)",
       {usd} / sum({usd}) OVER () AS "Tỷ trọng (%)",
       CASE WHEN {called} THEN max(s.value) FILTER (WHERE s.metric = 'noTokens') END AS "Không ghi token"
FROM eval_scores s JOIN eval_runs r USING (run)
WHERE s.run = '$run' AND s.metric IN ('tokensIn', 'tokensOut', 'usd', 'noTokens')
GROUP BY s.scope, r.system, r.model, r.judge_model
ORDER BY array_position(ARRAY['understand', 'generate', 'judge'], s.scope)"""
    kind_bars = f"""SELECT {kind_label()} AS "Loại câu", round(avg(tokens_in)) AS "Token vào",
       round(avg(tokens_out)) AS "Token ra"
FROM eval_turns WHERE run = '$run' AND tokens_in IS NOT NULL
GROUP BY kind ORDER BY avg(tokens_in) DESC"""
    # Chat theo luật không gọi model: cột Đủ token để trống, không ghi 0 như thể câu nào cũng thiếu số
    by_kind = f"""SELECT {kind_label()} AS "Loại câu", count(*) AS "Số câu",
       CASE WHEN {USES_MODEL} THEN count(tokens_in) END AS "Đủ token",
       round(avg(tokens_in)) AS "Token vào TB", round(avg(tokens_out)) AS "Token ra TB",
       avg(cost_usd)::float8 AS "Mỗi câu (USD)", sum(cost_usd)::float8 AS "Tổng (USD)"
FROM eval_turns WHERE run = '$run'
GROUP BY kind ORDER BY avg(tokens_in) DESC NULLS LAST"""
    spread = """SELECT cost_usd::float8 AS "Chi phí mỗi câu" FROM eval_turns
WHERE run = '$run' AND cost_usd IS NOT NULL"""
    costliest = f"""SELECT question_id AS "Mã câu", {kind_label()} AS "Loại câu", intent AS "Ý định",
       tokens_in AS "Token vào", tokens_out AS "Token ra", cost_usd::float8 AS "Chi phí (USD)"
FROM eval_turns WHERE run = '$run' AND cost_usd IS NOT NULL
ORDER BY cost_usd DESC LIMIT 5"""
    per_turn = """Tính từ từng câu (bảng eval_turns): token và chi phí của bước hiểu cộng bước viết, không gồm
    model chấm. Chỉ tính câu có đủ số token."""
    return [
        row("Lượt đo có kiểm soát: $run"),
        run_table(),
        *run_stats(),
        bars(
            "Chi phí theo bước",
            by_step_bars,
            "Bước",
            f"""{OFFICIAL} {PRICED} Bước chấm điểm do giám khảo AI (model chấm) làm và chỉ chạy khi đo,
            người dùng thật không tốn bước này. Bước lượt này không chạy thì không có cột; cột trống là bước
            có chạy nhưng không có số token (chat theo luật không gọi model).""",
            w=10,
            unit="currencyUSD",
            decimals=4,
            legend=False,
        ),
        table(
            "Token và chi phí theo bước",
            by_step,
            f"""{OFFICIAL} Cùng số với biểu đồ bên trái. Số dòng: số dòng kết quả của bước, tính cả dòng
            của lần chạy lại; bước viết không tính câu mẫu. Không ghi token: số dòng mà bước đó không ghi
            token nào (noTokens). Ở bước viết đó là câu trả lời do code dựng không gọi model, hoặc lần gọi mà
            API không trả số token: so với ô Câu do code dựng ở trên. Lần gọi hỏng phải chạy lại
            không được ghi dòng nào, nên chi phí ở đây chưa gồm các lần đó. {PRICED}""",
            w=14,
            h=8,
            overrides=[
                USD_COLUMNS,
                COUNT_COLUMNS,
                override("Bước", custom__width=120),
                override("Model", custom__width=160),
                override("Số dòng", custom__width=80),
                override("Chi phí (USD)", custom__width=115),
                override("Tỷ trọng (%)", custom__width=100),
                override("Không ghi token", custom__width=120),
            ],
        ),
        bars(
            "Token trung bình mỗi câu theo loại câu",
            kind_bars,
            "Loại câu",
            f"{per_turn} Token vào gồm câu hỏi, chỉ dẫn và các đoạn nguồn đưa cho model.",
            w=10,
            h=9,
            unit="locale",
            horizontal=True,
            overrides=TOKEN_COLORS,
        ),
        table(
            "Bảng số theo loại câu",
            by_kind,
            f"""{per_turn} Cột Đủ token là số câu được tính trung bình; loại câu có ít câu đủ token thì trung
            bình chỉ đại diện cho các câu đó. Chat theo luật không gọi model nên các cột token và chi phí để
            trống.""",
            w=14,
            h=9,
            overrides=[
                USD_COLUMNS,
                COUNT_COLUMNS,
                WIDE_KIND,
                override("/^(Số câu|Đủ token)$/", custom__width=85),
            ],
        ),
        # Trục ngang ghi số trần, đơn vị ở tên panel: nhãn đầu trục "$0.00025" dài hơn lề trái, mất ký hiệu $
        histogram(
            "Phân bố chi phí mỗi câu (USD)",
            spread,
            f"Mỗi cột là số câu có chi phí rơi vào một khoảng 0,00025 USD. {per_turn} {PRICED}",
            bucket=0.00025,
            w=10,
        ),
        table(
            "5 câu tốn nhất",
            costliest,
            f"Câu nào kéo dài đuôi phân bố bên trái. Chỉ có mã câu, không có chữ của câu hỏi. {per_turn}",
            w=14,
            h=8,
            overrides=[USD_COLUMNS, COUNT_COLUMNS, WIDE_KIND],
        ),
    ]


def all_runs_panels() -> list[dict]:
    counted = """SELECT count(s.value) || '/' || count(*)
FROM eval_runs r LEFT JOIN eval_scores s ON s.run = r.run AND s.metric = 'totalUsd' AND s.scope = 'all'
HAVING count(*) > 0"""
    # Lượt dùng lại kết quả một bước của lượt khác (file jsonl giống hệt) có cùng số token và chi phí ở bước
    # đó: tiền chỉ trả một lần nên chỉ cộng một lần
    paid_once = """SELECT sum(usd) FROM (
  SELECT DISTINCT scope, tokens_in, tokens_out, usd FROM (
    SELECT run, scope, max(value) FILTER (WHERE metric = 'tokensIn') AS tokens_in,
           max(value) FILTER (WHERE metric = 'tokensOut') AS tokens_out,
           max(value) FILTER (WHERE metric = 'usd') AS usd
    FROM eval_scores WHERE metric IN ('tokensIn', 'tokensOut', 'usd') GROUP BY run, scope
  ) stage WHERE usd IS NOT NULL
) once"""
    step_usd = "max(s.value) FILTER (WHERE s.metric = 'usd' AND s.scope = '{}')"
    runs = f"""SELECT r.run AS "Lượt đo", {SYSTEM} AS "Hệ thống",
       to_char(r.price_date, 'DD/MM/YYYY') AS "Bảng giá ngày", r.questions AS "Số câu",
       max(s.value) FILTER (WHERE s.metric = 'perAnswerUsd') AS "Mỗi câu (USD)",
       {step_usd.format("understand")} AS "Hiểu (USD)",
       {step_usd.format("generate")} AS "Viết (USD)",
       {step_usd.format("judge")} AS "Chấm (USD)",
       max(s.value) FILTER (WHERE s.metric = 'totalUsd') AS "Cả lượt (USD)"
FROM eval_runs r LEFT JOIN eval_scores s
  ON s.run = r.run AND s.metric IN ('perAnswerUsd', 'usd', 'totalUsd')
GROUP BY r.run, r.system, r.questions, r.price_date
ORDER BY 9 DESC NULLS LAST, 1"""
    # Thanh vẽ ngay trong ô Cả lượt: bảng tự làm biểu đồ, mỗi lượt một dòng, thanh và số không lệch hàng.
    # fieldMinMax để thanh dài theo riêng cột này; thiếu nó Grafana lấy đỉnh chung của mọi cột số (Số câu)
    total_bar = override(
        "Cả lượt (USD)",
        min=0,
        fieldMinMax=True,
        color=fixed(BLUE),
        custom__cellOptions={"type": "gauge", "mode": "basic", "valueDisplayMode": "text"},
    )
    return [
        row("Mọi lượt đo đã nạp (không theo ô Lượt đo)"),
        stat(
            "Tổng chi phí mọi bước có số token, bước dùng lại tính một lần",
            paid_once,
            f"""Cộng ba cột Hiểu, Viết, Chấm của bảng bên dưới, kể cả ở lượt không có tổng (ví dụ bước chấm
            của lượt chat theo luật). Lượt đo dùng lại kết quả một bước của lượt khác thì bước đó có cùng số
            token và chi phí ở cả hai dòng của bảng, ở đây chỉ tính một lần. Lần gọi hỏng phải chạy lại không
            được ghi, nên số thực chi trên hóa đơn Groq có thể cao hơn. {PRICED}""",
            w=12,
            unit="currencyUSD",
            decimals=4,
        ),
        stat(
            "Số lượt có tổng trên số lượt đã nạp",
            counted,
            """Lượt đo không có tổng khi một bước đã chạy mà không ghi được số token: chat theo luật (không
            gọi model), lượt cũ chưa ghi token của giám khảo AI, hoặc lượt chưa có phần chi phí trong
            summary.json. Các lượt đó nằm cuối bảng bên dưới.""",
            w=12,
            text=True,
        ),
        # Đang nạp 34 lượt: cao 2 + số dòng để ảnh chụp thấy đủ mọi lượt; nạp thêm lượt thì bảng cuộn
        table(
            "Chi phí của từng lượt đo",
            runs,
            f"""{OFFICIAL} Mỗi dòng một lượt trong eval_runs, xếp từ tốn nhất; thanh là chi phí cả lượt. Ba
            cột Hiểu, Viết, Chấm là chi phí từng bước. Ô bước để trống: lượt không chạy bước đó, hoặc bước
            có chạy nhưng không ghi được số token. Cả lượt là tổng các bước đã chạy, để trống khi có bước
            đã chạy mà thiếu số token; chỉ so hai lượt với nhau khi chúng chạy cùng các bước. Lượt dùng lại
            kết quả một bước của lượt khác vẫn ghi chi phí bước đó ở dòng của mình, nên cộng cả cột sẽ tính
            lặp: tổng đúng là ô bên trên. {PRICED}""",
            h=36,
            overrides=[
                USD_COLUMNS,
                total_bar,
                override("Lượt đo", custom__width=170),
                override("/^(Hệ thống|Bảng giá ngày)$/", custom__width=130),
                override("Số câu", custom__width=80),
                override("/^(Mỗi câu|Hiểu|Viết|Chấm) \\(USD\\)$/", custom__width=130),
            ],
        ),
    ]


def live_stats() -> list[dict]:
    recorded = f"""SELECT count(cost_usd) || '/' || count(*) FROM turn_metrics WHERE {LIVE}
HAVING count(*) > 0"""
    source = "Tính từ các lượt chat thật đang lọc (bảng turn_metrics), kể cả lượt lỗi và lượt dính 429."
    return [
        stat("Số lượt", f"SELECT count(*) FROM turn_metrics WHERE {LIVE}", source),
        stat(
            "Token vào",
            f"SELECT sum(tokens_in) FROM turn_metrics WHERE {LIVE}",
            f"{source} Tổng token gửi lên model ở mọi bước của lượt.",
            unit="locale",
        ),
        stat(
            "Token ra",
            f"SELECT sum(tokens_out) FROM turn_metrics WHERE {LIVE}",
            f"{source} Tổng token model sinh ra ở mọi bước của lượt.",
            unit="locale",
        ),
        stat(
            "Lượt có ghi chi phí",
            recorded,
            f"Số lượt có cost_usd trên số lượt đang lọc. {LIVE_COST}",
            text=True,
        ),
        stat(
            "Chi phí đã ghi",
            f"SELECT sum(cost_usd)::float8 FROM turn_metrics WHERE {LIVE}",
            f"""Tổng cost_usd của các lượt có ghi, không phải của mọi lượt đang lọc. cost_usd tính lúc ghi
            theo bảng giá chatbot/telemetry/pricing.py. {LIVE_COST}""",
            unit="currencyUSD",
            decimals=5,
        ),
        stat(
            "Chi phí mỗi lượt có ghi",
            f"SELECT avg(cost_usd)::float8 FROM turn_metrics WHERE {LIVE}",
            f"Trung bình cost_usd trên các lượt có ghi. {LIVE_COST}",
            unit="currencyUSD",
            decimals=5,
        ),
    ]


def live_panels() -> list[dict]:
    by_code = f"""SELECT {CODE} AS "Bản code", variant AS "Variant", count(*) AS "Số lượt",
       round(avg(tokens_in)) AS "Token vào TB", round(avg(tokens_out)) AS "Token ra TB",
       sum(tokens_in) AS "Token vào", sum(tokens_out) AS "Token ra",
       count(cost_usd) AS "Lượt có chi phí", sum(cost_usd)::float8 AS "Tổng (USD)",
       avg(cost_usd)::float8 AS "Mỗi lượt (USD)"
FROM turn_metrics WHERE {LIVE}
GROUP BY 1, 2 ORDER BY 1, 2"""
    intent_bars = f"""SELECT {INTENT} AS "Ý định", round(avg(tokens_in)) AS "Token vào",
       round(avg(tokens_out)) AS "Token ra"
FROM turn_metrics WHERE {LIVE}
GROUP BY 1 ORDER BY count(*) DESC, 1"""
    by_intent = f"""SELECT {INTENT} AS "Ý định", count(*) AS "Số lượt",
       round(avg(tokens_in)) AS "Token vào TB", round(avg(tokens_out)) AS "Token ra TB",
       count(cost_usd) AS "Lượt có chi phí", avg(cost_usd)::float8 AS "Mỗi lượt (USD)"
FROM turn_metrics WHERE {LIVE}
GROUP BY 1 ORDER BY count(*) DESC, 1"""
    points = f"""SELECT created_at AS time, tokens_in AS "Token vào", tokens_out AS "Token ra"
FROM turn_metrics WHERE {LIVE} ORDER BY 1"""
    every_turn = """Tính từ các lượt chat thật đang lọc (bảng turn_metrics), kể cả lượt lỗi và lượt dính 429:
    lượt model không trả lời được thì token bằng 0."""
    return [
        row("Lượt chat thật trên laptop (bảng turn_metrics)"),
        note("Cách đọc phần lượt chat thật", f"{LIVE_CAUTION}\n\n{LIVE_COST}", h=6),
        *live_stats(),
        table(
            "Token và chi phí theo bản code và variant",
            by_code,
            f"""{every_turn} Mỗi dòng là một nhóm lượt. Hai cột USD chỉ tính lượt có ghi chi phí: xem cột Lượt
            có chi phí trước khi đọc.""",
            h=6,
            overrides=[USD_COLUMNS, COUNT_COLUMNS],
        ),
        bars(
            "Token trung bình mỗi lượt theo ý định",
            intent_bars,
            "Ý định",
            f"{every_turn} Ý định là kết quả bước hiểu câu hỏi; (trống) là lượt không hoàn tất.",
            w=10,
            unit="locale",
            overrides=TOKEN_COLORS,
        ),
        table(
            "Bảng số theo ý định",
            by_intent,
            f"""{every_turn} Cột USD chỉ tính lượt có ghi chi phí. Nhóm chỉ có vài lượt thì trung bình chỉ để
            tham khảo.""",
            w=14,
            h=8,
            overrides=[USD_COLUMNS, COUNT_COLUMNS, override("Ý định", custom__width=215)],
        ),
        timeseries(
            "Token của từng lượt",
            points,
            f"""Mỗi lượt chat thật là hai điểm: token vào và token ra. Không nối đường vì các lượt thưa.
            {every_turn}""",
            w=24,
            unit="locale",
            overrides=TOKEN_COLORS,
        ),
    ]


def build() -> dict:
    return dashboard(
        "chatbotTokenCost",
        "2. Token và chi phí",
        "Token và chi phí LLM: lượt đo có kiểm soát (eval_*) và lượt chat thật (turn_metrics).",
        [run_variable("run", "Lượt đo", "testV2Final"), variant_variable()],
        # Bảng mọi lượt đo dài nhất nên đứng cuối: hai phần đầu vừa một ảnh chụp
        [*run_panels(), *live_panels(), *all_runs_panels()],
    )
