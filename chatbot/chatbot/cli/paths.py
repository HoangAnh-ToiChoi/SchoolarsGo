from pathlib import Path

# Thư mục dữ liệu chạy thật (đã .gitignore): dữ liệu xuất từ DB không bao giờ vào repo
DATA_DIR = Path(".data")
CHUNKS = DATA_DIR / "chunks.parquet"
VECTORS = DATA_DIR / "vectors.parquet"
REPORT = DATA_DIR / "prepare.report.json"
SCHOLARSHIPS = DATA_DIR / "scholarships.jsonl"
