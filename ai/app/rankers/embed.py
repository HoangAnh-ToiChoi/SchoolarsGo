import logging
import math
from collections.abc import Callable
from threading import Thread
from typing import TYPE_CHECKING

from app.cache import VectorCache
from app.rankers.base import Ranker, weighted_parts
from app.rankers.embed_model import BATCH, E5Model
from app.schemas import Profile, SimilarItem
from app.text import tokenize

if TYPE_CHECKING:
    import numpy as np

logger = logging.getLogger("scholarsgo.ai")

# e5 được huấn luyện với hai tiền tố này, bỏ đi thì kết quả kém hẳn
QUERY, PASSAGE = "query: ", "passage: "
# Cosine của e5 dồn trong khoảng hẹp: ánh xạ tuyến tính LOW → 0, HIGH → 1, số nằm trong tên model.
# Chọn từ ảnh chụp 25/12/2026 (284 học bổng, 10 hồ sơ), chưa có nhãn: hồ sơ với học bổng 0,73–0,87, hai học
# bổng với nhau tới 0,99
LOW, HIGH = 0.7, 1.0
# Từ điểm này (cosine khoảng 0,84, chừng 1–2% cặp gần nhất) mới viết lý do "gần với ngành"
NEAR_SCORE = 0.47


class EmbedRanker(Ranker):
    """Cosine giữa vector e5 của hồ sơ và của học bổng, hiểu được nghĩa giữa tiếng Việt và tiếng Anh."""

    name = f"embed-e5small-{LOW:.2f}-{HIGH:.2f}"

    def __init__(self, cache: VectorCache | None = None, load: Callable[[], E5Model] = E5Model) -> None:
        super().__init__(cache)
        self._model: E5Model | None = None
        # Nạp ở luồng phụ để /health trả lời được ngay
        Thread(target=self._load, args=(load,), daemon=True).start()

    @property
    def ready(self) -> bool:
        return self._model is not None

    def _load(self, load: Callable[[], E5Model]) -> None:
        # Thiếu thư viện, thiếu file hay file hỏng thì dịch vụ vẫn chạy với ready = false
        try:
            self._model = load()
        except Exception as error:
            logger.error("embed không nạp được model: %s (xem ai/README.md)", type(error).__name__)

    def _encode(self, texts: list[str]) -> "np.ndarray":
        with self._model.lock:
            return self._model.encode(texts)

    def prepare(self, items: list[SimilarItem]) -> None:
        """Mã hóa mục chưa có, ghi vào cache sau mỗi lô nhỏ: bên gọi bỏ cuộc thì lần sau dùng tiếp được."""
        missing = [item for item in items if self._cache.get(self._key(item)) is None]
        # Xếp theo độ dài để mỗi lô ít phần đệm
        missing.sort(key=lambda item: len(item.text))
        for start in range(0, len(missing), BATCH):
            with self._model.lock:
                # Request khác có thể vừa mã hóa xong các mục này trong lúc chờ khóa
                batch = [
                    item
                    for item in missing[start : start + BATCH]
                    if self._cache.get(self._key(item)) is None
                ]
                vectors = self._model.encode([PASSAGE + item.text for item in batch]) if batch else []
                for item, vector in zip(batch, vectors, strict=True):
                    self._cache.put(self._key(item), vector)

    def read_text(self, text: str) -> "np.ndarray":
        return self._encode([PASSAGE + text])[0]

    def read_profile(self, profile: Profile) -> "np.ndarray | None":
        parts = weighted_parts(profile)
        if not parts:
            return None
        vectors = self._encode([QUERY + text for text, _ in parts])
        total = sum(vector * weight for vector, (_, weight) in zip(vectors, parts, strict=True))
        return total / math.sqrt(total @ total)

    def score(self, left: "np.ndarray | None", right: "np.ndarray") -> float:
        if left is None:
            return 0.0
        return min(max((float(left @ right) - LOW) / (HIGH - LOW), 0.0), 1.0)

    def reason_words(self, profile: Profile, item: "np.ndarray", score: float) -> frozenset[str]:
        # Vector không cho biết từ nào trùng: đủ gần thì coi như khớp tên ngành, không nêu lý do kinh nghiệm
        return tokenize(profile.target.field or "") if score >= NEAR_SCORE else frozenset()
