"""precision@5 của từng phương án và chọn mặc định theo quy tắc ở docs/build/mcpServer/spec.md mục 4.6.

Chạy trong ai/:
  uv run python experiments/report.py --top5 experiments/top5.json --labels experiments/labels.json
"""

import argparse
import json
import sys
from pathlib import Path

TOP = 5
NOTE = (
    "Nhãn do AI (Claude) gán trên {profiles} hồ sơ giả, chủ dự án chấp nhận dùng nguyên bản, chưa soát từng "
    "dòng. Khoảng 19 trong 125 dòng là ngành gần chứ không trùng nên số đo còn nhiễu: đổi một nhãn là trung "
    "bình đổi {step:.2f}. Chỉ dùng để chọn mặc định, không phải chất lượng ngoài thực tế."
)

Hits = dict[str, dict[str, int]]


def read_json(path: Path) -> dict:
    return json.loads(path.read_text(encoding="utf-8"))


def missing_labels(top5: dict, labels: dict) -> list[str]:
    """Chưa có nhãn khác với không phù hợp: tính lẫn thì phương án lạ nhất bị trừ điểm oan."""
    shown = {
        (profile, key) for ranked in top5.values() for profile, keys in ranked.items() for key in keys[:TOP]
    }
    return sorted(
        f"{profile}/{key}" for profile, key in shown if not isinstance(labels.get(profile, {}).get(key), bool)
    )


def count_hits(top5: dict, labels: dict) -> Hits:
    return {
        method: {profile: sum(labels[profile][key] for key in keys[:TOP]) for profile, keys in ranked.items()}
        for method, ranked in top5.items()
    }


def pick_default(hits: Hits) -> str:
    """`embed` khi trung bình hơn `rules` ít nhất 0,1 và không hồ sơ nào kém quá 0,2.

    So bằng số bản phù hợp (số nguyên) vì 0.6 - 0.5 của số thực nhỏ hơn 0.1."""
    embed, rules = hits["embed"], hits["rules"]
    # 0,1 trung bình = nửa bản mỗi hồ sơ; 0,2 = một bản
    enough = 2 * (sum(embed.values()) - sum(rules.values())) >= len(rules)
    no_big_loss = all(rules[profile] - embed[profile] <= 1 for profile in rules)
    return "embed" if enough and no_big_loss else "tfidf"


def build_report(top5: dict, labels: dict) -> dict:
    hits = count_hits(top5, labels)
    profiles = len(hits["rules"])
    return {
        "precision": {
            method: {profile: count / TOP for profile, count in counts.items()}
            for method, counts in hits.items()
        },
        "mean": {method: sum(counts.values()) / (TOP * len(counts)) for method, counts in hits.items()},
        "default": pick_default(hits),
        "note": NOTE.format(profiles=profiles, step=1 / (TOP * profiles)),
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="precision@5 từ file top5 và file nhãn")
    parser.add_argument("--top5", type=Path, required=True)
    parser.add_argument("--labels", type=Path, required=True)
    args = parser.parse_args()
    top5, labels = read_json(args.top5), read_json(args.labels)

    if len({frozenset(ranked) for ranked in top5.values()}) != 1:
        sys.exit("Các phương án phải có cùng bộ hồ sơ")
    if missing := missing_labels(top5, labels):
        sys.exit(f"{len(missing)} học bổng chưa có nhãn: {', '.join(missing)}")
    print(json.dumps(build_report(top5, labels), ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
