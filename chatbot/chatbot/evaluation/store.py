"""Lưu tiến độ eval: mỗi giai đoạn một file JSONL trong eval/results/<tên lượt>/.

Chạy lại thì bỏ qua câu đã xong.
"""

import json
from pathlib import Path


class ConfigChanged(Exception):
    pass


def read_jsonl(path: Path) -> list[dict]:
    if not path.exists():
        return []
    return [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines() if line.strip()]


class RunStore:
    def __init__(self, folder: Path) -> None:
        self.folder = folder
        folder.mkdir(parents=True, exist_ok=True)

    def open_run(self, config: dict) -> None:
        """Cấu hình đổi giữa chừng thì dừng: không trộn số của hai cấu hình trong một lượt."""
        path = self.folder / "config.json"
        if path.exists():
            saved = json.loads(path.read_text(encoding="utf-8"))
            changed = sorted(key for key in config if key != "commit" and saved.get(key) != config[key])
            if changed:
                raise ConfigChanged(f"{self.folder.name}: cấu hình khác lần trước ở {', '.join(changed)}")
            return
        self.write_json("config.json", config)

    def write_json(self, name: str, data) -> None:
        text = json.dumps(data, ensure_ascii=False, indent=1, sort_keys=True)
        (self.folder / name).write_text(text + "\n", encoding="utf-8")

    def read_json(self, name: str):
        return json.loads((self.folder / name).read_text(encoding="utf-8"))

    def rows(self, stage: str) -> dict[str, dict]:
        # Câu lỗi chạy lại thì ghi thêm dòng mới: dòng cuối là kết quả hiện hành, dòng cũ giữ làm dấu vết
        return {row["id"]: row for row in read_jsonl(self.folder / f"{stage}.jsonl")}

    def append(self, stage: str, row: dict) -> None:
        with (self.folder / f"{stage}.jsonl").open("a", encoding="utf-8") as file:
            file.write(json.dumps(row, ensure_ascii=False) + "\n")
