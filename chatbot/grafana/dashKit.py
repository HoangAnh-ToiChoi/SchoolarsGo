"""Khung dựng 4 dashboard minh chứng: một nơi giữ nguồn dữ liệu, màu và kiểu panel, để bốn bảng trông như một.

Sửa dashboard: sửa file dash*.py rồi chạy `uv run python grafana/buildDashboards.py`. Không sửa tay file JSON
trong dashboards/ (trừ chatbot.json, bản tổng quan viết tay từ trước).
"""

DATASOURCE = {"type": "grafana-postgresql-datasource", "uid": "chatbotPostgres"}
# Màu cho giao diện sáng (ảnh minh chứng in ra giấy). Giữ đúng thứ tự này khi một biểu đồ có nhiều chuỗi:
# hai màu đứng cạnh nhau vẫn tách được với người mù màu đỏ – lục
BLUE, ORANGE, AQUA, YELLOW, MAGENTA = "#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac"
# Hai phân vị của cùng một số đo: cùng một màu, nhạt là p50, đậm là p95
P50, P95 = "#84b9f3", "#1b64be"
PASSED, FAILED = "#0aac23", "#dc3c3d"
# Lượt chat thật trong khoảng thời gian đang xem. Chọn "All" thì bỏ variant có tiền tố invalid: (lượt đo hỏng)
LIVE = "$__timeFilter(created_at) AND variant IN ($variant)"
# Lượt không hoàn tất: có mã lỗi, hoặc không tới sự kiện done nên intent trống (bản tổng quan chatbot.json
# cũng nhận ra lượt lỗi ghi trước migration 004 bằng intent trống)
LIVE_FAILED = "(error_code IS NOT NULL OR intent IS NULL)"
# Phân vị độ trễ chỉ tính lượt hoàn tất và không phải chờ vì Groq trả 429, giống chatbot/evaluation/score.py
LIVE_DONE = f"rate_limited = 0 AND NOT {LIVE_FAILED}"
LIVE_TIMED = f"{LIVE} AND {LIVE_DONE}"
RUN_TIMED = "run = '$run' AND rate_limited = 0 AND error IS NULL"
INTENT = """CASE intent WHEN 'sql' THEN 'sql: tra bảng' WHEN 'rag' THEN 'rag: tìm tài liệu'
  WHEN 'hybrid' THEN 'hybrid: cả hai' WHEN 'outOfScope' THEN 'outOfScope: ngoài phạm vi'
  WHEN 'greeting' THEN 'greeting: chào hỏi' ELSE coalesce(intent, '(trống)') END"""
# Bảng không ghi mã commit: code v2 luôn ghi wrong_days (migration 010), dòng cũ hơn để trống cột này
CODE = "CASE WHEN wrong_days IS NULL THEN 'v1' ELSE 'v2' END"
SYSTEM = "CASE system WHEN 'rule' THEN 'Chat theo luật' ELSE 'Chatbot RAG' END"
# Chữ dùng chung cho ô "Cách đọc" của phần lượt chat thật ở cả bốn dashboard
LIVE_CAUTION = """Lượt chat thật do chatbot trên laptop ghi vào bảng turn_metrics, lọc theo khoảng thời gian
và variant ở góc trên. **Đây không phải số của riêng bản v2 đang demo:** bảng trộn nhiều bản code. Bảng không
ghi mã commit, nên cột *Bản code* suy ra từ cột wrong_days: code v2 luôn ghi cột này (migration 010), dòng cũ
hơn để trống. Số v2 đủ mẫu nằm ở phần lượt đo. Dòng có variant bắt đầu bằng `invalid:` (lượt đo hỏng vì
máy thiếu RAM, README mục 38) không hiện ở đây.

Giờ là giờ của Postgres trong Docker lúc ghi. Đồng hồ đó từng chậm khoảng 13 giờ (đo 19:40 ngày 24/12/2026)
và đã khớp khi kiểm lại lúc 02:49 ngày 25/12/2026, nên giờ của các dòng cũ có thể lệch. Không cộng bù."""
# Dùng ở mọi panel đếm lượt dính 429 của turn_metrics
LIMITED_SINCE = """Cột rate_limited có từ migration 004: dòng ghi trước đó mang giá trị mặc định 0, tức là
chưa ghi, không phải đã đo và không dính."""
NO_NUMBER = "Chưa có số"
WIDTH = 24


def kind_label(column: str = "kind") -> str:
    """Nhãn loại câu của bộ 200 câu v2, cùng chữ với trang duyệt câu hỏi; loại của bộ câu cũ hiện nguyên mã.

    `column` là kind của eval_turns, hoặc scope của eval_scores (ở đó 'all' là cả bộ câu).
    """
    return f"""CASE {column} WHEN 'oneFact' THEN 'Hỏi một dữ kiện'
  WHEN 'stillOpen' THEN 'Còn kịp nộp hay không' WHEN 'listQuery' THEN 'Danh sách và lọc'
  WHEN 'compare' THEN 'So sánh hai học bổng' WHEN 'followUp' THEN 'Câu hỏi nối tiếp'
  WHEN 'handbook' THEN 'Cẩm nang' WHEN 'noAnswer' THEN 'Không có đáp án hoặc ngoài phạm vi'
  WHEN 'all' THEN 'Cả bộ câu' ELSE coalesce({column}, 'chưa phân loại') END"""


def kind_order(column: str = "kind") -> str:
    """Thứ tự loại câu như trang duyệt câu hỏi, cả bộ câu đứng đầu; loại của bộ câu cũ xếp sau theo mã."""
    kinds = "'all', 'oneFact', 'stillOpen', 'listQuery', 'compare', 'followUp', 'handbook', 'noAnswer'"
    return f"array_position(ARRAY[{kinds}], {column}) NULLS LAST, {column}"


def one_line(text: str) -> str:
    """Chữ viết nhiều dòng trong code cho dễ đọc, vào JSON thành một dòng."""
    return " ".join(text.split())


def fixed(color: str) -> dict:
    return {"mode": "fixed", "fixedColor": color}


def override(field: str, **properties) -> dict:
    """Đổi cách hiện một cột. Tên dạng /mẫu/ khớp theo biểu thức chính quy; `custom__width` = custom.width."""
    matcher = "byRegexp" if field.startswith("/") else "byName"
    values = [{"id": key.replace("__", "."), "value": value} for key, value in properties.items()]
    return {"matcher": {"id": matcher, "options": field}, "properties": values}


# Cột mili giây trong bảng giữ một chữ số lẻ như file kết quả; cột tỷ lệ 0–1 hiện thành phần trăm
MS_COLUMNS = override("/\\(ms\\)$/", decimals=1)
SHARE_COLUMNS = override("/\\(%\\)$/", unit="percentunit", decimals=1)
# Màu theo thực thể, giống nhau ở cả bốn dashboard: hai phân vị, và hai variant đang có trong turn_metrics
PERCENTILES = [override("p50", color=fixed(P50)), override("p95", color=fixed(P95))]
VARIANT_COLORS = [override("baseline", color=fixed(BLUE)), override("noRerank", color=fixed(ORANGE))]


def when_empty(item: dict, text: str = NO_NUMBER) -> dict:
    """Panel không có dòng nào thì ghi còn thiếu gì, thay cho chữ "No data" mặc định của Grafana."""
    config = item["fieldConfig"]
    # Grafana lấy chữ báo trống từ mặc định của panel; ô trống trong bảng có dòng vẫn giữ dấu gạch
    if "noValue" in config["defaults"]:
        config["overrides"] = [*config["overrides"], override("/.*/", noValue=config["defaults"]["noValue"])]
    config["defaults"]["noValue"] = text
    return item


def target(sql: str, time_series: bool) -> dict:
    return {
        "refId": "A",
        "datasource": DATASOURCE,
        "editorMode": "code",
        "format": "time_series" if time_series else "table",
        "rawQuery": True,
        "rawSql": sql,
    }


def panel(kind: str, title: str, sql: str, w: int, h: int, description: str, **parts) -> dict:
    """Panel có một truy vấn. `parts` phải có defaults, overrides và options của loại panel đó."""
    return {
        "type": kind,
        "title": title,
        "description": one_line(description),
        "datasource": DATASOURCE,
        "gridPos": {"w": w, "h": h},
        "targets": [target(sql, parts.pop("time_series", False))],
        "fieldConfig": {"defaults": parts.pop("defaults"), "overrides": parts.pop("overrides") or []},
        **parts,
    }


def stat(
    title: str,
    sql: str,
    description: str,
    w: int = 4,
    h: int = 4,
    unit: str = "none",
    decimals: int | None = None,
    text: bool = False,
    names: bool = False,
    overrides: list[dict] | None = None,
) -> dict:
    """Con số lớn. Câu SQL trả một dòng, mỗi cột một ô (`names=True` để hiện tên cột dưới số).

    `text=True` khi có cột chữ (vd. "139/150"). Truy vấn không ra dòng nào thì ô ghi "Chưa có số", không
    ghi 0.
    """
    defaults = {"unit": unit, "noValue": NO_NUMBER, "color": fixed("text")}
    if decimals is not None:
        defaults["decimals"] = decimals
    options = {
        "reduceOptions": {"calcs": ["lastNotNull"], "fields": "/.*/" if text else "", "values": False},
        "colorMode": "none",
        "graphMode": "none",
        "justifyMode": "center",
        "orientation": "auto",
        "textMode": "value_and_name" if names else "value",
        "wideLayout": False,
    }
    if names:
        # Cỡ chữ tự động thu tên cột của ô thấp còn vài pixel; ô cao 3 phải ghim cả cỡ số kẻo số chạm đáy
        options["text"] = {"titleSize": 14, "valueSize": 32} if h <= 3 else {"titleSize": 14}
    return panel(
        "stat", title, sql, w, h, description, defaults=defaults, options=options, overrides=overrides
    )


def bars(
    title: str,
    sql: str,
    x: str,
    description: str,
    w: int = 12,
    h: int = 8,
    unit: str = "none",
    decimals: int | None = None,
    horizontal: bool = False,
    stacked: bool = False,
    legend: bool = True,
    overrides: list[dict] | None = None,
    top: float | None = None,
) -> dict:
    """Cột theo nhóm: cột `x` là tên nhóm, mỗi cột số còn lại là một chuỗi. `top` chốt đỉnh trục (tỷ lệ: 1).

    Một chuỗi thì tắt chú giải (`legend=False`); nhiều chuỗi thì đổi màu từng chuỗi bằng `overrides`.
    """
    defaults = {
        "unit": unit,
        "min": 0,
        "color": fixed(BLUE),
        "custom": {"fillOpacity": 90, "lineWidth": 0, "gradientMode": "none", "axisBorderShow": False},
    }
    if decimals is not None:
        defaults["decimals"] = decimals
    if top is not None:
        defaults["max"] = top
    options = {
        "xField": x,
        "orientation": "horizontal" if horizontal else "vertical",
        "stacking": "normal" if stacked else "none",
        "showValue": "always",
        "text": {"valueSize": 12},
        "barWidth": 0.7,
        "groupWidth": 0.75,
        "barRadius": 0.1,
        "xTickLabelSpacing": 0,
        "legend": {"showLegend": legend, "displayMode": "list", "placement": "bottom", "calcs": []},
        "tooltip": {"mode": "multi", "sort": "none"},
    }
    return panel(
        "barchart", title, sql, w, h, description, defaults=defaults, options=options, overrides=overrides
    )


def timeseries(
    title: str,
    sql: str,
    description: str,
    w: int = 12,
    h: int = 8,
    unit: str = "none",
    decimals: int | None = None,
    style: str = "points",
    stacked: bool = False,
    overrides: list[dict] | None = None,
) -> dict:
    """Theo thời gian; `style` là points, line hoặc bars. SQL trả cột time, metric (tên chuỗi), value.

    Mặc định mỗi lượt một điểm: lượt chat thật thưa, nối đường sẽ vẽ ra xu hướng không có thật.
    """
    custom = {
        "drawStyle": style,
        "lineWidth": 2 if style == "line" else 0,
        "fillOpacity": 85 if style == "bars" else 0,
        "showPoints": "never" if style == "bars" else "always",
        "pointSize": 8,
        "spanNulls": True,
        "axisBorderShow": False,
        # Trục đứng chỉ có số ngắn thì rất hẹp, nhãn giờ đầu tiên của trục ngang bị cắt mất nửa
        "axisWidth": 60,
        "stacking": {"mode": "normal" if stacked else "none", "group": "A"},
    }
    defaults = {"unit": unit, "min": 0, "color": {"mode": "palette-classic"}, "custom": custom}
    if decimals is not None:
        defaults["decimals"] = decimals
    options = {
        "legend": {"showLegend": True, "displayMode": "list", "placement": "bottom", "calcs": []},
        "tooltip": {"mode": "multi", "sort": "none"},
    }
    parts = {"defaults": defaults, "options": options, "overrides": overrides, "time_series": True}
    return panel("timeseries", title, sql, w, h, description, **parts)


def table(
    title: str, sql: str, description: str, w: int = WIDTH, h: int = 7, overrides: list[dict] | None = None
) -> dict:
    """Bảng số: chỗ đọc được từng giá trị chính xác bên cạnh biểu đồ. Cao h = 2 + số dòng (tối thiểu 4)."""
    custom = {"align": "auto", "cellOptions": {"type": "auto"}, "filterable": False, "minWidth": 60}
    parts = {
        "defaults": {"noValue": "—", "custom": custom},
        "options": {"showHeader": True, "cellHeight": "sm"},
        "overrides": [MS_COLUMNS, SHARE_COLUMNS, *(overrides or [])],
    }
    return panel("table", title, sql, w, h, description, **parts)


def histogram(
    title: str, sql: str, description: str, bucket: float, w: int = 12, h: int = 8, unit: str = "none"
) -> dict:
    defaults = {"unit": unit, "color": fixed(BLUE), "custom": {"fillOpacity": 85, "lineWidth": 1}}
    options = {
        "bucketSize": bucket,
        "combine": False,
        "legend": {"showLegend": False, "displayMode": "list", "placement": "bottom", "calcs": []},
        "tooltip": {"mode": "single", "sort": "none"},
    }
    return panel(
        "histogram", title, sql, w, h, description, defaults=defaults, options=options, overrides=None
    )


def note(title: str, markdown: str, w: int = WIDTH, h: int = 3) -> dict:
    """Ô chữ: nguồn số, hoặc số nào chưa có nguồn và còn thiếu gì. Đoạn văn cách nhau một dòng trống."""
    content = "\n\n".join(one_line(paragraph) for paragraph in markdown.split("\n\n"))
    return {
        "type": "text",
        "title": title,
        "gridPos": {"w": w, "h": h},
        "options": {"mode": "markdown", "content": content},
    }


def row(title: str) -> dict:
    return {"type": "row", "title": title, "collapsed": False, "gridPos": {"w": WIDTH, "h": 1}, "panels": []}


def run_table(runs: str = "'$run'") -> dict:
    """Lượt đo đang xem được đo trên bản code, bản dữ liệu, model nào: số nào cũng phải kèm nguồn gốc này."""
    sql = f"""SELECT run AS "Lượt đo", {SYSTEM} AS "Hệ thống", split AS "Bộ câu", questions AS "Số câu",
       commit_hash AS "Commit", coalesce(data_version, 'v1') AS "Bản dữ liệu",
       CASE WHEN system <> 'rule' THEN corpus_chunks END AS "Số đoạn tài liệu",
       CASE system WHEN 'rule' THEN 'không gọi model' ELSE model END AS "Model trả lời",
       CASE system WHEN 'rule' THEN 'không dùng' ELSE rerank END AS "Xếp hạng lại",
       judge_model AS "Model chấm", to_char(price_date, 'DD/MM/YYYY') AS "Bảng giá ngày"
FROM eval_runs WHERE run IN ({runs}) ORDER BY system, run"""
    description = """Nguồn gốc của lượt đo, chép từ config.json và summary.json của lượt
    (eval/results/<lượt>/). Commit là bản code lúc mở lượt đo; số câu và ngày bảng giá lấy từ summary.json;
    lượt cũ chưa ghi bản dữ liệu thì hiện v1. Chat theo luật không gọi model, không dùng đoạn tài liệu hay
    khâu xếp hạng lại. Số của lượt đo là số của bản code và bản dữ liệu ghi ở đây, không phải của bản đang
    chạy."""
    wide = [override("Model trả lời", custom__width=175), override("Model chấm", custom__width=160)]
    return table("Lượt đo đang xem", sql, description, h=4 if "," not in runs else 5, overrides=wide)


def pass_fail(field: str) -> dict:
    """Cột đúng / sai của Postgres hiện thành chữ Đạt / Trượt có màu: chữ mang nghĩa, màu chỉ đỡ thêm."""
    mapping = {
        "true": {"text": "Đạt", "color": PASSED, "index": 0},
        "false": {"text": "Trượt", "color": FAILED, "index": 1},
    }
    return override(
        field, mappings=[{"type": "value", "options": mapping}], custom__cellOptions={"type": "color-text"}
    )


def variant_variable() -> dict:
    query = "SELECT DISTINCT variant FROM turn_metrics WHERE variant NOT LIKE 'invalid:%'"
    return {
        "name": "variant",
        "label": "Variant",
        "type": "query",
        "datasource": DATASOURCE,
        "query": f"{query} ORDER BY 1",
        "definition": f"{query} ORDER BY 1",
        "refresh": 2,
        "multi": True,
        "includeAll": True,
        # "All" chèn nguyên câu này vào IN (…): bảng chưa có dòng nào thì panel báo trống, không lỗi cú pháp
        "allValue": query,
        "current": {"selected": True, "text": ["All"], "value": ["$__all"]},
    }


def run_variable(name: str, label: str, default: str, where: str = "true") -> dict:
    """Ô chọn một lượt đo trong eval_runs, hiện kèm tên hệ thống. Trong SQL dùng '$tên'."""
    query = (
        f"SELECT {SYSTEM} || ' · ' || run AS __text, run AS __value FROM eval_runs WHERE {where} ORDER BY run"
    )
    text = f"{'Chat theo luật' if 'Rule' in default else 'Chatbot RAG'} · {default}"
    return {
        "name": name,
        "label": label,
        "type": "query",
        "datasource": DATASOURCE,
        "query": query,
        "definition": query,
        "refresh": 1,
        "multi": False,
        "includeAll": False,
        "current": {"selected": True, "text": text, "value": default},
    }


def place(panels: list[dict]) -> list[dict]:
    """Xếp panel từ trái sang phải, hết 24 cột thì xuống hàng; dòng tiêu đề nhóm (row) luôn mở hàng mới."""
    x = y = line = 0
    placed = []
    for number, item in enumerate(panels, start=1):
        size = item["gridPos"]
        if item["type"] == "row" or x + size["w"] > WIDTH:
            x, y, line = 0, y + line, 0
        placed.append({**item, "id": number, "gridPos": {"x": x, "y": y, **size}})
        x, line = x + size["w"], max(line, size["h"])
    return placed


def dashboard(uid: str, title: str, description: str, variables: list[dict], panels: list[dict]) -> dict:
    return {
        "uid": uid,
        "title": title,
        "description": description,
        "tags": ["chatbot", "minhChung"],
        # Giờ Việt Nam cố định: ảnh chụp ở máy nào cũng ra cùng một trục thời gian
        "timezone": "Asia/Ho_Chi_Minh",
        "editable": False,
        "graphTooltip": 1,
        "refresh": "",
        "schemaVersion": 41,
        # 30 ngày: lượt chat thật ghi vài ngày trước buổi trình bày vẫn nằm trong khoảng mặc định
        "time": {"from": "now-30d", "to": "now"},
        "templating": {"list": variables},
        "panels": place(panels),
    }
