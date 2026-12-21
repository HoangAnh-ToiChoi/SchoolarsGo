import re
from pathlib import Path

from chatbot.db.migrate import migration_files, run_migrations

COMPOSE = Path(__file__).resolve().parents[1] / "docker-compose.yml"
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
