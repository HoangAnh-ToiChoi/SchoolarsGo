"""Đọc RAM trên macOS cho spike: footprint tiến trình, swap, mức memory pressure, docker stats.

`phys_footprint` là số cột "Memory" của Activity Monitor; khác RSS ở chỗ tính cả bộ nhớ Metal / MPS.
"""

import ctypes
import re
import subprocess
import sys

MIB = 1024 * 1024
# kern.memorystatus_vm_pressure_level: 1 bình thường (xanh), 2 cảnh báo (vàng), 4 nguy cấp (đỏ)
PRESSURE_NAMES = {1: "xanh", 2: "vàng", 4: "đỏ"}
PRESSURE_RED = 4
UNIT_MIB = {"B": 1 / MIB, "KiB": 1 / 1024, "MiB": 1.0, "GiB": 1024.0, "kB": 1000 / MIB, "MB": 1e6 / MIB}
SWAP_USED = re.compile(r"used = ([\d.]+)M")
DOCKER_MEM = re.compile(r"^([\d.]+)\s*([A-Za-z]+)")
# Chỉ ghi các biến cấu hình này của `ollama serve` (không ghi biến môi trường khác của tiến trình)
OLLAMA_SETTINGS = (
    "OLLAMA_NUM_PARALLEL",
    "OLLAMA_MAX_LOADED_MODELS",
    "OLLAMA_CONTEXT_LENGTH",
    "OLLAMA_FLASH_ATTENTION",
    "OLLAMA_KV_CACHE_TYPE",
    "OLLAMA_KEEP_ALIVE",
)


class _RusageInfoV2(ctypes.Structure):
    _fields_ = (
        [("uuid", ctypes.c_uint8 * 16)]
        + [
            (field, ctypes.c_uint64)
            for field in ("user", "system", "idle", "interrupt", "pageins", "wired", "resident", "footprint")
        ]
        + [("rest", ctypes.c_uint64 * 10)]
    )


def footprint_mb(pid: int) -> float | None:
    if sys.platform != "darwin":
        return None
    info = _RusageInfoV2()
    libproc = ctypes.CDLL("/usr/lib/libproc.dylib")
    if libproc.proc_pid_rusage(pid, 2, ctypes.byref(info)) != 0:
        return None
    return info.footprint / MIB


def parse_swap_used_mb(text: str) -> float | None:
    found = SWAP_USED.search(text)
    return float(found.group(1)) if found else None


def parse_docker_mem_mb(usage: str) -> float | None:
    """'141MiB / 768MiB' → 141.0 (chỉ phần đang dùng)."""
    found = DOCKER_MEM.match(usage.strip())
    if not found or found.group(2) not in UNIT_MIB:
        return None
    return float(found.group(1)) * UNIT_MIB[found.group(2)]


def parse_docker_stats(output: str) -> dict[str, float]:
    """Dòng 'tên|141MiB / 768MiB' → {'qdrant': 141.0, 'postgres': …} theo đuôi tên container compose."""
    result = {}
    for line in output.splitlines():
        name, _, usage = line.partition("|")
        service = re.sub(r"-\d+$", "", name.strip()).rsplit("-", 1)[-1]
        if (value := parse_docker_mem_mb(usage)) is not None:
            result[service] = value
    return result


def _run(command: list[str], timeout: float) -> str:
    try:
        return subprocess.run(command, capture_output=True, text=True, timeout=timeout, check=False).stdout
    except (OSError, subprocess.TimeoutExpired):
        return ""


def read_swap_used_mb() -> float | None:
    return parse_swap_used_mb(_run(["sysctl", "-n", "vm.swapusage"], 2))


def read_pressure_level() -> int | None:
    text = _run(["sysctl", "-n", "kern.memorystatus_vm_pressure_level"], 2).strip()
    return int(text) if text.isdigit() else None


def read_free_percent() -> int | None:
    found = re.search(r"free percentage: (\d+)%", _run(["memory_pressure", "-Q"], 5))
    return int(found.group(1)) if found else None


def read_docker_mb() -> dict[str, float]:
    # Mất ~2 s mỗi lần: MemorySampler gọi ở luồng riêng, không chặn nhịp 1 s
    return parse_docker_stats(
        _run(["docker", "stats", "--no-stream", "--format", "{{.Name}}|{{.MemUsage}}"], 10)
    )


def is_ollama_process(name: str, cmdline: list[str]) -> bool:
    """`ollama serve` và tiến trình chạy model. Ollama 0.40 chạy model bằng `llama-server`
    (libexec/lib/ollama/), bản cũ hơn là `ollama runner`; không tính lệnh `ollama pull`."""
    if name == "llama-server" and any("ollama" in part for part in cmdline[:1]):
        return True
    return name == "ollama" and bool({"serve", "runner"} & set(cmdline))


def ollama_pids() -> list[int]:
    import psutil

    pids = []
    for process in psutil.process_iter(["name", "cmdline", "exe"]):
        cmdline = process.info.get("cmdline") or [process.info.get("exe") or ""]
        if is_ollama_process(process.info.get("name") or "", cmdline):
            pids.append(process.pid)
    return pids


def ollama_env() -> dict[str, str]:
    """Biến OLLAMA_* của tiến trình `ollama serve` đang chạy (ghi vào minh chứng; không có khóa bí mật)."""
    serve = [pid for pid in ollama_pids() if "serve" in _run(["ps", "-o", "args=", "-p", str(pid)], 2)]
    if not serve:
        return {}
    words = _run(["ps", "eww", "-o", "command=", "-p", str(serve[0])], 2).split()
    pairs = (word.split("=", 1) for word in words if "=" in word)
    return {key: value for key, value in pairs if key in OLLAMA_SETTINGS}
