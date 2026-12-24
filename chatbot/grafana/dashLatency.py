"""Dashboard 1: độ trễ từng khâu (hiểu câu hỏi, tra bảng, tìm tài liệu, xếp hạng lại, viết)."""

from dashKit import (
    CODE,
    LIVE,
    LIVE_CAUTION,
    LIVE_DONE,
    LIVE_FAILED,
    LIVE_TIMED,
    PERCENTILES,
    RUN_TIMED,
    VARIANT_COLORS,
    bars,
    dashboard,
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

RUN_STAGES = """(1, 'Hiểu câu hỏi', understand_ms), (2, 'Tra bảng (SQL)', sql_ms),
  (3, 'Tìm tài liệu (RAG)', rag_ms), (4, 'Xếp hạng lại', rerank_ms), (5, 'Viết câu trả lời', generate_ms)"""
# Số 0 trong latency_ms là khâu không chạy ở lượt đó (vd. RERANK=none): bỏ ra, không kéo phân vị về 0
LIVE_STAGES = """(1, 'Hiểu câu hỏi', NULLIF((latency_ms->>'understand')::float8, 0)),
  (2, 'Tra bảng (SQL)', NULLIF((latency_ms->>'sql')::float8, 0)),
  (3, 'Tìm tài liệu (RAG)', NULLIF((latency_ms->>'rag')::float8, 0)),
  (4, 'Xếp hạng lại', NULLIF((latency_ms->>'rerank')::float8, 0)),
  (5, 'Viết câu trả lời', NULLIF((latency_ms->>'generate')::float8, 0))"""
# Cả lượt của một câu trong lượt đo, đúng công thức turn_ms: tra bảng và tìm tài liệu chạy song song
RUN_TOTAL = """understand_ms + greatest(coalesce(sql_ms, 0), coalesce(rag_ms, 0) + coalesce(rerank_ms, 0))
  + coalesce(generate_ms, 0)"""
# Thiếu retrieve.jsonl thì không có sql_ms, rag_ms: không tính được cả lượt, để trống thay vì ra số thấp giả
HAS_RETRIEVAL = "(canned OR sql_ms IS NOT NULL OR rag_ms IS NOT NULL)"
STAGE_NOTE = """Phân vị theo hạng gần nhất (percentile_disc): luôn là một giá trị đã đo. Không tính lượt lỗi
và lượt dính 429. Khâu không chạy ở một câu thì câu đó không vào mẫu của khâu ấy."""
OFFICIAL = "Số chính thức của lượt đo, chép từ summary.json (bảng eval_scores)."
BRANCH = """CASE scope WHEN 'all' THEN 'Tất cả' WHEN 'rag' THEN 'Có tìm tài liệu (RAG)'
         WHEN 'sql' THEN 'Chỉ tra bảng (SQL)' ELSE 'Câu trả lời mẫu' END"""
BRANCH_ORDER = "array_position(ARRAY['all', 'rag', 'sql', 'canned'], scope)"


def stage_sql(source: str, stages: str, where: str, detail: bool) -> str:
    """p50, p95 của từng khâu. `detail` thêm số lượt và giá trị chậm nhất cho bảng đứng cạnh biểu đồ."""
    p50 = "percentile_disc(0.5) WITHIN GROUP (ORDER BY stage.ms)"
    p95 = "percentile_disc(0.95) WITHIN GROUP (ORDER BY stage.ms)"
    numbers = f'{p50} AS "p50", {p95} AS "p95"'
    if detail:
        numbers = f"""count(stage.ms) AS "Số lượt có khâu này", {p50} AS "p50 (ms)", {p95} AS "p95 (ms)",
       max(stage.ms) AS "Chậm nhất (ms)\""""
    return f"""SELECT stage.name AS "Khâu", {numbers}
FROM {source}
CROSS JOIN LATERAL (VALUES {stages}) AS stage(position, name, ms)
WHERE {where}
GROUP BY stage.position, stage.name ORDER BY stage.position"""


def official(metric: str) -> str:
    return f"SELECT value FROM eval_scores WHERE run = '$run' AND metric = '{metric}' AND scope = 'all'"


def run_stats() -> list[dict]:
    excluded = (
        "SELECT count(*) FROM eval_turns WHERE run = '$run' AND (rate_limited > 0 OR error IS NOT NULL)"
    )
    return [
        stat(
            "Tới chữ đầu tiên, p50",
            official("firstTokenP50"),
            f"{OFFICIAL} Một nửa số câu có chữ đầu tiên trong thời gian này, tính từ lúc nhận câu hỏi.",
            unit="ms",
        ),
        stat(
            "Tới chữ đầu tiên, p95",
            official("firstTokenP95"),
            f"{OFFICIAL} 95% số câu có chữ đầu tiên trong thời gian này.",
            unit="ms",
        ),
        stat(
            "Cả lượt, p50",
            official("totalP50"),
            f"{OFFICIAL} Từ lúc nhận câu hỏi tới lúc viết xong câu trả lời.",
            unit="ms",
        ),
        stat(
            "Cả lượt, p95",
            official("totalP95"),
            f"{OFFICIAL} 95% số câu trả lời xong trong thời gian này.",
            unit="ms",
        ),
        stat(
            "Số câu tính độ trễ",
            "SELECT n FROM eval_scores WHERE run = '$run' AND metric = 'totalP50' AND scope = 'all'",
            "Số câu có mặt trong bốn phân vị bên trái.",
        ),
        stat(
            "Câu bị loại khỏi phân vị",
            excluded,
            """Câu lỗi hoặc dính 429 (phải chờ Groq). Thời gian chờ đó không phải độ trễ của chatbot nên không
            tính vào phân vị.""",
        ),
    ]


def run_panels() -> list[dict]:
    by_branch = f"""SELECT {BRANCH} AS "Nhánh trả lời", max(n) AS "Số câu",
       max(value) FILTER (WHERE metric = 'firstTokenP50') AS "Chữ đầu p50 (ms)",
       max(value) FILTER (WHERE metric = 'firstTokenP95') AS "Chữ đầu p95 (ms)",
       max(value) FILTER (WHERE metric = 'totalP50') AS "Cả lượt p50 (ms)",
       max(value) FILTER (WHERE metric = 'totalP95') AS "Cả lượt p95 (ms)"
FROM eval_scores
WHERE run = '$run' AND metric IN ('firstTokenP50', 'firstTokenP95', 'totalP50', 'totalP95')
GROUP BY scope ORDER BY {BRANCH_ORDER}"""
    branch_bars = f"""SELECT {BRANCH} AS "Nhánh trả lời",
       max(value) FILTER (WHERE metric = 'totalP50') AS "p50",
       max(value) FILTER (WHERE metric = 'totalP95') AS "p95"
FROM eval_scores WHERE run = '$run' AND metric IN ('totalP50', 'totalP95')
GROUP BY scope ORDER BY {BRANCH_ORDER}"""
    spread = f'SELECT {RUN_TOTAL} AS "Cả lượt" FROM eval_turns WHERE {RUN_TIMED} AND {HAS_RETRIEVAL}'
    slowest = f"""SELECT question_id AS "Mã câu", {kind_label()} AS "Loại câu", intent AS "Ý định",
       ({RUN_TOTAL}) AS "Cả lượt (ms)", understand_ms AS "Hiểu (ms)", sql_ms AS "SQL (ms)",
       rag_ms AS "RAG (ms)", rerank_ms AS "Rerank (ms)", generate_ms AS "Viết (ms)"
FROM eval_turns WHERE {RUN_TIMED} AND {HAS_RETRIEVAL}
ORDER BY 4 DESC NULLS LAST LIMIT 5"""
    return [
        row("Lượt đo có kiểm soát: $run"),
        run_table(),
        *run_stats(),
        bars(
            "Độ trễ từng khâu: p50 và p95",
            stage_sql("eval_turns", RUN_STAGES, RUN_TIMED, detail=False),
            "Khâu",
            f"""Tính từ từng câu của lượt đo (bảng eval_turns). {STAGE_NOTE} Tra bảng và tìm tài liệu chạy
            song song nên cộng các cột lại không ra thời gian cả lượt.""",
            w=10,
            unit="ms",
            overrides=PERCENTILES,
        ),
        table(
            "Bảng số của từng khâu",
            stage_sql("eval_turns", RUN_STAGES, RUN_TIMED, detail=True),
            f"""Cùng số với biểu đồ bên trái, thêm số câu và giá trị chậm nhất. {STAGE_NOTE} Dòng trống: lượt
            đo không chạy khâu đó (RERANK=none), hoặc thư mục kết quả thiếu retrieve.jsonl.""",
            w=14,
            h=8,
        ),
        bars(
            "Cả lượt theo nhánh trả lời: p50 và p95",
            branch_bars,
            "Nhánh trả lời",
            f"{OFFICIAL} Câu có tìm tài liệu đi thêm khâu RAG nên chậm hơn câu chỉ tra bảng.",
            w=10,
            unit="ms",
            overrides=PERCENTILES,
        ),
        table(
            "Bảng số theo nhánh trả lời",
            by_branch,
            OFFICIAL,
            w=14,
            h=8,
            overrides=[override("Nhánh trả lời", custom__width=190)],
        ),
        histogram(
            "Phân bố thời gian cả lượt của từng câu",
            spread,
            """Mỗi cột là số câu có thời gian cả lượt rơi vào một khoảng 250 ms. Cả lượt = hiểu câu hỏi +
            nhánh chậm hơn giữa tra bảng và tìm tài liệu + viết câu trả lời (công thức của eval). Trống khi
            thư mục kết quả thiếu retrieve.jsonl.""",
            bucket=250,
            w=9,
            unit="ms",
        ),
        table(
            "5 câu chậm nhất",
            slowest,
            """Câu nào kéo dài đuôi phân bố và chậm ở khâu nào: hiểu câu hỏi, tra bảng (SQL), tìm tài liệu
            (RAG), xếp hạng lại, viết câu trả lời. Chỉ có mã câu, không có chữ của câu hỏi. Trống khi thư mục
            kết quả thiếu retrieve.jsonl.""",
            w=15,
            h=8,
            overrides=[
                override("Loại câu", custom__width=272),
                override("Mã câu", custom__width=66),
                override("Ý định", custom__width=62),
            ],
        ),
    ]


def live_panels() -> list[dict]:
    first = "(latency_ms->>'firstToken')::float8"
    total = "(latency_ms->>'total')::float8"
    timed = f"FILTER (WHERE {LIVE_DONE})"
    by_code = f"""SELECT {CODE} AS "Bản code", variant AS "Variant", count(*) AS "Số lượt",
       count(*) FILTER (WHERE {LIVE_FAILED}) AS "Lượt không xong",
       count(*) FILTER (WHERE rate_limited > 0) AS "Lượt dính 429",
       percentile_disc(0.5) WITHIN GROUP (ORDER BY {first}) {timed} AS "Chữ đầu p50 (ms)",
       percentile_disc(0.95) WITHIN GROUP (ORDER BY {first}) {timed} AS "Chữ đầu p95 (ms)",
       percentile_disc(0.5) WITHIN GROUP (ORDER BY {total}) {timed} AS "Cả lượt p50 (ms)",
       percentile_disc(0.95) WITHIN GROUP (ORDER BY {total}) {timed} AS "Cả lượt p95 (ms)",
       to_char(min(created_at) AT TIME ZONE 'Asia/Ho_Chi_Minh', 'DD/MM HH24:MI') AS "Dòng đầu",
       to_char(max(created_at) AT TIME ZONE 'Asia/Ho_Chi_Minh', 'DD/MM HH24:MI') AS "Dòng cuối"
FROM turn_metrics WHERE {LIVE}
GROUP BY 1, 2 ORDER BY 1, 2"""
    points = f"""SELECT created_at AS time, variant AS metric, {first} AS value
FROM turn_metrics WHERE {LIVE_TIMED} AND latency_ms ? 'firstToken' ORDER BY 1"""
    return [
        row("Lượt chat thật trên laptop (bảng turn_metrics)"),
        note("Cách đọc phần lượt chat thật", LIVE_CAUTION, h=4),
        table(
            "Lượt chat thật theo bản code và variant",
            by_code,
            """Mỗi dòng là một nhóm lượt chat thật. Lượt không xong: có mã lỗi, hoặc dừng trước sự kiện
            done nên không có ý định. Phân vị không tính lượt không xong và lượt dính 429. Nhóm chỉ có vài
            lượt thì p50, p95 chỉ để tham khảo: xem cột Số lượt trước khi đọc.""",
            h=5,
        ),
        bars(
            "Độ trễ từng khâu của lượt chat thật: p50 và p95",
            stage_sql("turn_metrics", LIVE_STAGES, LIVE_TIMED, detail=False),
            "Khâu",
            f"Tính từ cột latency_ms của các lượt đang lọc. {STAGE_NOTE}",
            w=10,
            unit="ms",
            overrides=PERCENTILES,
        ),
        table(
            "Bảng số từng khâu của lượt chat thật",
            stage_sql("turn_metrics", LIVE_STAGES, LIVE_TIMED, detail=True),
            f"Cùng số với biểu đồ bên trái. {STAGE_NOTE}",
            w=14,
            h=8,
        ),
        timeseries(
            "Thời gian tới chữ đầu tiên của từng lượt",
            points,
            """Mỗi điểm là một lượt chat thật, màu theo variant. Không nối đường vì các lượt thưa. Không vẽ
            lượt không xong và lượt dính 429.""",
            w=24,
            unit="ms",
            overrides=VARIANT_COLORS,
        ),
    ]


def build() -> dict:
    return dashboard(
        "chatbotLatency",
        "1. Độ trễ theo từng khâu",
        "Độ trễ của chatbot theo từng khâu: lượt đo có kiểm soát (eval_*) và lượt chat thật (turn_metrics).",
        [run_variable("run", "Lượt đo", "testV2Final"), variant_variable()],
        [*run_panels(), *live_panels()],
    )
