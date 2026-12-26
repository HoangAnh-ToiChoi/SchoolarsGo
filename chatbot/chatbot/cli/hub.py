import argparse
from pathlib import Path

from huggingface_hub import HfApi, snapshot_download

from chatbot.cli.paths import DATA_DIR
from chatbot.config.settings import get_settings, require

PATTERNS = ["*.parquet", "*.json"]


def run(args: argparse.Namespace) -> None:
    # Dataset riêng tư trao đổi parquet laptop ↔ Colab; token đọc từ HF_TOKEN (Colab Secrets / .env)
    repo = require(get_settings().hf_dataset_repo, "HF_DATASET_REPO")
    if args.action == "push":
        HfApi().upload_folder(
            repo_id=repo, repo_type="dataset", folder_path=args.dir, allow_patterns=PATTERNS
        )
    else:
        snapshot_download(repo_id=repo, repo_type="dataset", local_dir=args.dir, revision=args.revision)
    print(f"hub {args.action}: {repo} ↔ {args.dir}")


def register(commands: argparse._SubParsersAction) -> None:
    parser = commands.add_parser("hub", help="đẩy / kéo thư mục dữ liệu với dataset HF riêng tư")
    parser.add_argument("action", choices=["push", "pull"])
    parser.add_argument("--dir", type=Path, default=DATA_DIR)
    parser.add_argument("--revision")
    parser.set_defaults(handler=run)
