from pathlib import Path
from typing import Protocol

MIGRATIONS_DIR = Path(__file__).resolve().parent / "migrations"


class Executor(Protocol):
    def execute(self, query: str) -> object: ...


def migration_files(directory: Path = MIGRATIONS_DIR) -> list[Path]:
    # Tên 00N_ten.sql: sắp theo tên là đúng thứ tự
    return sorted(directory.glob("*.sql"))


def run_migrations(connection: Executor, files: list[Path]) -> list[str]:
    """Chạy lại mọi file mỗi lần: file nào cũng idempotent nên không cần bảng ghi phiên bản."""
    for path in files:
        connection.execute(path.read_text(encoding="utf-8"))
    return [path.name for path in files]
