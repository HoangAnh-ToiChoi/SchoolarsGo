"""Model e5 chạy bằng ONNX. Tải một lần: uv run --extra embed python -m scripts.download_embed

File này là chỗ duy nhất cần nhóm tùy chọn `embed`, và chỉ import thư viện khi thật sự nạp model.
"""

from threading import Lock
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    import numpy as np

REPO = "intfloat/multilingual-e5-small"
REVISION = "614241f622f53c4eeff9890bdc4f31cfecc418b3"
MODEL_FILE, TOKENIZER_FILE = "onnx/model.onnx", "onnx/tokenizer.json"
MAX_TOKENS = 512
PAD = "<pad>"
# Lô nhỏ để giữ RAM thấp, và để lượt bị bỏ giữa chừng không mất nhiều
BATCH = 16
# M2 có 4 nhân nhanh; nhiều luồng hơn thì tranh nhân với chatbot
THREADS = 4


def model_path(name: str, download: bool = False) -> str:
    """Đường dẫn file trong bộ nhớ đệm của Hugging Face, đúng revision. Mặc định không bao giờ ra mạng."""
    from huggingface_hub import hf_hub_download

    return hf_hub_download(REPO, name, revision=REVISION, local_files_only=not download)


class E5Model:
    def __init__(self) -> None:
        import onnxruntime
        from tokenizers import Padding, Tokenizer, Truncation

        self._tokenizer = Tokenizer.from_file(model_path(TOKENIZER_FILE)).compile()
        self._padding = Padding(pad_id=self._tokenizer.token_to_id(PAD), pad_token=PAD)
        self._truncation = Truncation(max_length=MAX_TOKENS)

        options = onnxruntime.SessionOptions()
        options.intra_op_num_threads = THREADS
        # Vùng nhớ đệm của onnxruntime giữ mức cao nhất từng dùng, không trả lại máy
        options.enable_cpu_mem_arena = False
        self._session = onnxruntime.InferenceSession(
            model_path(MODEL_FILE), options, providers=["CPUExecutionProvider"]
        )
        self._inputs = {each.name for each in self._session.get_inputs()}
        # Hai lô chạy cùng lúc thì RAM tăng gấp đôi mà không nhanh hơn
        self.lock = Lock()

    def encode(self, texts: list[str]) -> "np.ndarray":
        """Vector đã chuẩn hóa, mỗi dòng một đoạn. `texts` đã có tiền tố; người gọi giữ `lock`."""
        import numpy as np

        encodings = self._tokenizer.encode_batch(texts, padding=self._padding, truncation=self._truncation)
        ids = np.array([each.ids for each in encodings], dtype=np.int64)
        mask = np.array([each.attention_mask for each in encodings], dtype=np.int64)
        feeds = {"input_ids": ids, "attention_mask": mask, "token_type_ids": np.zeros_like(ids)}
        (hidden, *_) = self._session.run(
            None, {name: value for name, value in feeds.items() if name in self._inputs}
        )

        # Trung bình chỉ trên token thật, bỏ phần đệm
        weights = mask[..., None].astype(np.float32)
        pooled = (hidden * weights).sum(axis=1) / weights.sum(axis=1)
        return pooled / np.linalg.norm(pooled, axis=1, keepdims=True)
