"""Tải model e5 đúng revision đã ghim, chỉ hai file cần dùng (khoảng 490 MB).

Chạy trong ai/: uv run --extra embed python -m scripts.download_embed
"""

from app.rankers.embed_model import MODEL_FILE, REPO, REVISION, TOKENIZER_FILE, model_path

if __name__ == "__main__":
    print(f"{REPO} @ {REVISION}")
    for name in (TOKENIZER_FILE, MODEL_FILE):
        print(model_path(name, download=True))
