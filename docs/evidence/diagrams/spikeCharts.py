"""Biểu đồ spike T9 vẽ từ file thật: <spike>.json + <spike>-memory.csv (chatbot/.data/).

uv run --with matplotlib python spikeCharts.py <thư mục ảnh> <spike-….json> [<spike-….json> …]
Mỗi model chạy một tiến trình riêng nên có một file JSON / CSV mỗi model; biểu đồ RAM nối các CSV theo thứ tự.
"""

import csv
import json
import sys
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt

COLORS = ["#4F46E5", "#B54708", "#067647", "#3F3F46"]


def short(model: str) -> str:
    return model.split(":")[0] + " " + model.split(":")[1].split("-")[0]


def ttft_chart(report: dict, out: Path) -> None:
    models = report["models"]
    fig, ax = plt.subplots(figsize=(8, 3.6), dpi=200)
    keys = [("prefillS", "Prefill (server)"), ("e2eTtftS", "Tới chữ đầu (cả lượt)"), ("totalS", "Sinh xong")]
    width = 0.26
    for i, (key, label) in enumerate(keys):
        p50 = [m["summary"][key]["p50"] for m in models]
        p95 = [m["summary"][key]["p95"] for m in models]
        xs = [j + (i - 1) * width for j in range(len(models))]
        ax.bar(xs, p50, width, color=COLORS[i], label=f"{label} p50")
        ax.scatter(xs, p95, color="#111", marker="_", s=200, zorder=3)
    ax.axhline(8, color="#B42318", ls="--", lw=1)
    ax.text(-0.45, 8.6, "ngưỡng tới chữ đầu p95 = 8 s", color="#B42318", fontsize=7)
    ax.set_xticks(range(len(models)), [short(m["model"]) for m in models])
    ax.set_ylabel("giây (cột p50, gạch đen p95)")
    ax.legend(fontsize=7, frameon=False)
    ax.spines[["top", "right"]].set_visible(False)
    fig.tight_layout()
    fig.savefig(out / "06-spikeTtft.png")


def ram_chart(memory_csvs: list[Path], out: Path) -> None:
    rows, offset = [], 0.0
    for path in memory_csvs:
        part = list(csv.DictReader(path.open(encoding="utf-8")))
        for row in part:
            row["t"] = float(row["t"]) + offset
        offset = part[-1]["t"] if part else offset
        rows += part

    def col(name):
        return [float(r[name]) / 1024 if r[name] not in ("", "None") else None for r in rows]

    t = [float(r["t"]) / 60 for r in rows]
    fig, ax = plt.subplots(figsize=(8, 3.6), dpi=200)
    for name, label, color in [("ollamaMb", "Ollama", COLORS[0]), ("pythonMb", "Python (bge-m3)", COLORS[1]),
                               ("swapUsedMb", "Swap đã dùng (cả máy)", "#B42318")]:
        ax.plot(t, col(name), label=label, color=color, lw=1.2)
    start = None
    for r, x in zip(rows, t, strict=True):
        phase = r["phase"].split("|")[0]
        if phase != start and phase not in ("idle", "start", "encoder"):
            ax.axvline(x, color="#999", lw=0.6, ls=":")
            ax.text(x, ax.get_ylim()[1] * 0.98 if ax.get_ylim()[1] else 1, short(phase) if ":" in phase else phase,
                    fontsize=6.5, rotation=90, va="top", color="#555")
        start = phase
    ax.set_xlabel("phút từ lúc bắt đầu")
    ax.set_ylabel("GB")
    ax.legend(fontsize=7, frameon=False, loc="lower right")
    ax.spines[["top", "right"]].set_visible(False)
    fig.tight_layout()
    fig.savefig(out / "07-spikeRam.png")


if __name__ == "__main__":
    out, paths = Path(sys.argv[1]), [Path(arg) for arg in sys.argv[2:]]
    reports = [json.loads(path.read_text(encoding="utf-8")) for path in paths]
    ttft_chart({"models": [model for report in reports for model in report["models"]]}, out)
    ram_chart([path.with_name(path.stem + "-memory.csv") for path in paths], out)
    print("ok")
