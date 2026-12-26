"""Dựng app/rankers/tfidfIdf.json: mỗi từ có trong bao nhiêu tiêu đề học bổng của bản v2.

Chạy trong ai/: uv run python -m scripts.build_idf
Dùng tiêu đề trong chatbot/eval/v2Facts.json vì đa số bản v2 chưa có tóm tắt và ngành. Dựng lại thì điểm của
mọi học bổng đổi: tăng số trong `TfidfRanker.name` để bên gọi biết.
"""

import json
from collections import Counter
from pathlib import Path

from app.rankers.tfidf import IDF_FILE, roots

FACTS = Path(__file__).resolve().parents[2] / "chatbot" / "eval" / "v2Facts.json"


def build(titles: list[str]) -> dict:
    counts = Counter(word for title in titles for word in set(roots(title)))
    return {"documents": len(titles), "counts": dict(sorted(counts.items()))}


if __name__ == "__main__":
    facts = json.loads(FACTS.read_text(encoding="utf-8"))
    corpus = build([row["title"] for row in facts["scholarships"]])
    IDF_FILE.write_text(json.dumps(corpus, ensure_ascii=False, indent=0) + "\n", encoding="utf-8")
    print(f"{corpus['documents']} tiêu đề, {len(corpus['counts'])} từ")
