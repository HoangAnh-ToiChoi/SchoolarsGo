import re
from pathlib import Path

from chatbot.db.migrate import MIGRATIONS_DIR, migration_files, run_migrations

COMPOSE = Path(__file__).resolve().parents[1] / "docker-compose.yml"
GRAFANA_COMPOSE = COMPOSE.with_name("docker-compose.grafana.yml")
DATASOURCE = COMPOSE.with_name("grafana") / "provisioning" / "datasources" / "chatbotPostgres.yml"
REQUIRED_TABLES = {"scholarships", "programs", "question_samples", "sync_state", "turn_metrics"}


class RecordingConnection:
    def __init__(self) -> None:
        self.queries: list[str] = []

    def execute(self, query: str) -> None:
        self.queries.append(query)


def all_sql() -> str:
    return "\n".join(path.read_text(encoding="utf-8") for path in migration_files())


def test_files_are_numbered_and_sorted():
    names = [path.name for path in migration_files()]
    assert names == sorted(names)
    assert all(re.fullmatch(r"\d{3}_[a-zA-Z]+\.sql", name) for name in names)


def test_creates_required_tables():
    created = set(re.findall(r"CREATE TABLE IF NOT EXISTS (\w+)", all_sql()))
    assert REQUIRED_TABLES <= created


def test_every_statement_is_rerunnable():
    sql = re.sub(r"--[^\n]*", "", all_sql())
    assert not re.search(r"\bDROP\b", sql, re.IGNORECASE)
    for statement in re.findall(r"CREATE (?:UNIQUE )?(?:TABLE|INDEX)[^\n]*", sql):
        assert "IF NOT EXISTS" in statement, statement


def test_runner_executes_every_file_in_order():
    connection = RecordingConnection()
    applied = run_migrations(connection, migration_files())
    assert applied == [path.name for path in migration_files()]
    assert len(connection.queries) == len(applied)


def test_compose_limits_memory_and_binds_localhost():
    compose = COMPOSE.read_text(encoding="utf-8")
    assert compose.count("mem_limit:") == 2
    assert re.findall(r'"(\S+):\d+:\d+"', compose) == ["127.0.0.1", "127.0.0.1"]


def test_grafana_is_opt_in_and_secrets_come_from_env():
    # File riêng: thiếu biến GRAFANA_* không làm hỏng compose chính
    assert "grafana" not in COMPOSE.read_text(encoding="utf-8")
    compose = GRAFANA_COMPOSE.read_text(encoding="utf-8")
    assert "profiles: [grafana]" in compose and "mem_limit: 320m" in compose
    assert re.findall(r'"(\S+):\d+:\d+"', compose) == ["127.0.0.1"]
    assert "${GRAFANA_ADMIN_PASSWORD:?" in compose and "${GRAFANA_DB_PASSWORD:?" in compose


def test_grafana_loads_only_the_postgres_datasource():
    # Mỗi datasource cài sẵn chạy thành một tiến trình riêng: để nguyên 15 cái thì Grafana vượt 320 MB
    compose = GRAFANA_COMPOSE.read_text(encoding="utf-8")
    disabled = re.search(r'GF_PLUGINS_DISABLE_PLUGINS: "([^"]+)"', compose).group(1)
    plugins = re.sub(r"\\\s+", "", disabled).split(",")
    used = re.search(r"type: (\S+)", DATASOURCE.read_text(encoding="utf-8")).group(1)
    assert len(plugins) == 14 and used == "grafana-postgresql-datasource" and used not in plugins


def test_grafana_reader_only_selects_turn_metrics():
    sql = (MIGRATIONS_DIR / "003_grafanaReader.sql").read_text(encoding="utf-8")
    grants = re.findall(r"GRANT (\w+) ON (?:SCHEMA )?(\S+) TO", sql)
    assert grants == [("USAGE", "%I"), ("SELECT", "turn_metrics")]


def test_grafana_reader_never_reads_question_text():
    later = (MIGRATIONS_DIR / "005_turnOutcome.sql").read_text(encoding="utf-8")
    assert re.findall(r"GRANT (\w+) ON (\S+) TO grafana_reader", later) == [("SELECT", "index_runs")]
    # Bốn bảng eval_* chỉ có mã câu và con số (test_load_results kiểm), không có chữ câu hỏi hay câu trả lời
    results = (MIGRATIONS_DIR / "011_evalResults.sql").read_text(encoding="utf-8")
    grants = re.findall(r"GRANT (\w+) ON (\S+) TO grafana_reader", results)
    assert grants == [("SELECT", f"eval_{name}") for name in ("runs", "turns", "scores", "gates")]
