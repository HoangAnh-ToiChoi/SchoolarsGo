"""Lấy mẫu RAM mỗi giây ra CSV trong lúc spike chạy, và tóm tắt đỉnh RAM / swap / pressure theo pha."""

import csv
import math
import os
import threading
import time
from collections.abc import Callable
from dataclasses import dataclass, field
from pathlib import Path

from chatbot.spike import probes

COLUMNS = (
    "t",
    "phase",
    "pythonMb",
    "ollamaMb",
    "qdrantMb",
    "postgresMb",
    "swapUsedMb",
    "pressureLevel",
    "freePercent",
)


@dataclass
class Probes:
    """Hàm đọc từng số; test thay bằng hàm giả. Mặc định đọc máy thật (macOS)."""

    python_mb: Callable[[], float | None] = lambda: probes.footprint_mb(os.getpid())
    ollama_mb: Callable[[], float | None] = lambda: _sum_footprint(probes.ollama_pids())
    swap_used_mb: Callable[[], float | None] = probes.read_swap_used_mb
    pressure_level: Callable[[], int | None] = probes.read_pressure_level
    free_percent: Callable[[], int | None] = probes.read_free_percent
    docker_mb: Callable[[], dict[str, float]] = probes.read_docker_mb


def _sum_footprint(pids: list[int]) -> float | None:
    values = [value for pid in pids if (value := probes.footprint_mb(pid)) is not None]
    return sum(values) if values else None


@dataclass
class MemorySampler:
    path: Path
    probes: Probes = field(default_factory=Probes)
    interval: float = 1.0
    phase: str = "start"
    rows: list[dict] = field(default_factory=list)

    def __post_init__(self) -> None:
        self._stop = threading.Event()
        self._docker: dict[str, float] = {}
        self._threads: list[threading.Thread] = []
        self._started = time.monotonic()

    def sample(self) -> dict:
        row = {
            "t": round(time.monotonic() - self._started, 2),
            "phase": self.phase,
            "pythonMb": self.probes.python_mb(),
            "ollamaMb": self.probes.ollama_mb(),
            "qdrantMb": self._docker.get("qdrant"),
            "postgresMb": self._docker.get("postgres"),
            "swapUsedMb": self.probes.swap_used_mb(),
            "pressureLevel": self.probes.pressure_level(),
            "freePercent": self.probes.free_percent(),
        }
        self.rows.append(row)
        return row

    def __enter__(self) -> "MemorySampler":
        self._docker = self.probes.docker_mb()
        for target in (self._sample_loop, self._docker_loop):
            thread = threading.Thread(target=target, daemon=True)
            thread.start()
            self._threads.append(thread)
        return self

    def __exit__(self, *exc) -> None:
        self._stop.set()
        for thread in self._threads:
            thread.join(timeout=15)
        self.sample()
        self.write()

    def _sample_loop(self) -> None:
        while not self._stop.is_set():
            self.sample()
            self._stop.wait(self.interval)

    def _docker_loop(self) -> None:
        while not self._stop.is_set():
            self._docker = self.probes.docker_mb() or self._docker
            self._stop.wait(self.interval)

    def write(self) -> None:
        self.path.parent.mkdir(parents=True, exist_ok=True)
        with self.path.open("w", newline="", encoding="utf-8") as handle:
            writer = csv.DictWriter(handle, fieldnames=COLUMNS)
            writer.writeheader()
            writer.writerows(self.rows)


def _peak(rows: list[dict], column: str) -> float | None:
    values = [row[column] for row in rows if row.get(column) is not None]
    return max(values) if values else None


def phase_rows(rows: list[dict], model: str) -> list[dict]:
    # Pha "model" và "model|parallel" cùng thuộc một model
    return [row for row in rows if str(row["phase"]).split("|")[0] == model]


def memory_summary(rows: list[dict], baseline_swap_mb: float | None) -> dict:
    """Đỉnh RAM từng phần, swap tăng so với đầu pha, mức pressure cao nhất trong các dòng đã chọn."""
    swaps = [row["swapUsedMb"] for row in rows if row.get("swapUsedMb") is not None]
    start_swap = baseline_swap_mb if baseline_swap_mb is not None else (swaps[0] if swaps else None)
    docker = [(row.get("qdrantMb") or 0) + (row.get("postgresMb") or 0) for row in rows]
    totals = [
        (row.get("pythonMb") or 0)
        + (row.get("ollamaMb") or 0)
        + (row.get("qdrantMb") or 0)
        + (row.get("postgresMb") or 0)
        for row in rows
    ]
    levels = [row["pressureLevel"] for row in rows if row.get("pressureLevel") is not None]
    frees = [row["freePercent"] for row in rows if row.get("freePercent") is not None]
    return {
        "samples": len(rows),
        "pythonPeakMb": _peak(rows, "pythonMb"),
        "ollamaPeakMb": _peak(rows, "ollamaMb"),
        "qdrantPeakMb": _peak(rows, "qdrantMb"),
        "postgresPeakMb": _peak(rows, "postgresMb"),
        "dockerPeakMb": max(docker) if docker else None,
        "stackPeakMb": max(totals) if totals else None,
        "swapStartMb": start_swap,
        "swapPeakMb": max(swaps) if swaps else None,
        "swapGrowthMb": (max(swaps) - start_swap) if swaps and start_swap is not None else math.nan,
        "pressureMax": max(levels) if levels else None,
        "freePercentMin": min(frees) if frees else None,
    }
