"""Vẽ sơ đồ minh chứng (matplotlib, không cần graphviz). Chạy: uv run --with matplotlib python diagrams.py <thư mục ra>."""
import sys
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch, FancyArrowPatch

OUT = sys.argv[1] if len(sys.argv) > 1 else "."
INK = "#27272A"; MUTED = "#71717A"; LINE = "#A1A1AA"
DONE = "#E0E7FF"; DONE_EDGE = "#4F46E5"; TODO = "#F4F4F5"; ZONE = "#FAFAFA"
plt.rcParams["font.family"] = "DejaVu Sans"


def canvas(w, h):
    fig, ax = plt.subplots(figsize=(w, h), dpi=200)
    ax.set_xlim(0, w * 10); ax.set_ylim(0, h * 10); ax.axis("off")
    return fig, ax


def box(ax, x, y, w, h, text, done=True, size=8.5, bold=False):
    ax.add_patch(FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0.4,rounding_size=1.2",
                                fc=DONE if done else TODO, ec=DONE_EDGE if done else LINE,
                                lw=1.1, ls="-" if done else (0, (4, 3))))
    ax.text(x + w / 2, y + h / 2, text, ha="center", va="center", fontsize=size, color=INK,
            weight="bold" if bold else "normal", linespacing=1.3)
    return (x, y, w, h)


def zone(ax, x, y, w, h, title):
    ax.add_patch(FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0.6,rounding_size=2", fc=ZONE, ec=LINE, lw=0.8))
    ax.text(x + 1.5, y + h - 2.2, title, ha="left", va="top", fontsize=9.5, color=INK, weight="bold")


def arrow(ax, a, b, label="", side="h", color=INK, dashed=False, lsize=7):
    ax_, ay, aw, ah = a; bx, by, bw, bh = b
    if side == "h":
        p, q = (ax_ + aw, ay + ah / 2), (bx, by + bh / 2)
        if bx < ax_: p, q = (ax_, ay + ah / 2), (bx + bw, by + bh / 2)
    else:
        p, q = (ax_ + aw / 2, ay), (bx + bw / 2, by + bh)
        if by > ay: p, q = (ax_ + aw / 2, ay + ah), (bx + bw / 2, by)
    ax.add_patch(FancyArrowPatch(p, q, arrowstyle="-|>", mutation_scale=9, color=color, lw=0.9,
                                 ls=(0, (4, 3)) if dashed else "-", shrinkA=2, shrinkB=2))
    if label:
        ax.text((p[0] + q[0]) / 2, (p[1] + q[1]) / 2 + 1.2, label, ha="center", va="bottom", fontsize=lsize, color=MUTED)


def legend(ax, x, y):
    box(ax, x, y, 10, 3.2, "đã chạy", True, 7)
    box(ax, x + 12, y, 13, 3.2, "kế hoạch (Phần 2–5)", False, 7)


def save(fig, name):
    fig.savefig(f"{OUT}/{name}.png", bbox_inches="tight", facecolor="white")
    plt.close(fig)


# 1. Kiến trúc tổng
fig, ax = canvas(13, 8.2)
zone(ax, 1, 46, 40, 33, "Web đã deploy")
fe = box(ax, 3, 64, 14, 7, "FE /chat (Vercel)\nReact, SSE", False)
ex = box(ax, 20.5, 64, 18, 7, "Express /chatAi\n(Railway)\nauth · ký HMAC", False, 8)
sb = box(ax, 11, 50, 22, 7, "Supabase Postgres\nscholarships · hội thoại", True)
arrow(ax, fe, ex, "SSE"); arrow(ax, sb, ex, "", "v")
zone(ax, 46, 22, 46, 57, "Laptop M2 8 GB (Docker có giới hạn RAM)")
api = box(ax, 50, 64, 18, 7, "FastAPI /v1/chat\nLangGraph (mock)", True)
oll = box(ax, 71, 64, 18, 7, "Ollama ≤ 4B Q4\nLLM_BASE_URL", False)
emb = box(ax, 50, 50, 18, 7, "bge-m3 + reranker\n(MPS)", False)
qd = box(ax, 71, 50, 18, 7, "Qdrant v1.20\n149 điểm · 768m", True)
pg = box(ax, 71, 36, 18, 7, "Postgres 16 local\n4 bảng · 384m", True)
cli = box(ax, 50, 36, 18, 7, "CLI chatbot\nprepare · load · search", True)
arrow(ax, api, oll); arrow(ax, api, emb, "", "v"); arrow(ax, emb, qd); arrow(ax, cli, qd, "")
ax.text(70, 44, "load", fontsize=7, color=MUTED)
arrow(ax, cli, pg, "")
ax.text(68.5, 40.6, "migrate", fontsize=7, color=MUTED, ha="center")
ng = box(ax, 40.2, 64.5, 6.6, 6, "ngrok\nHMAC", False, 7)
arrow(ax, ex, api, "")
gf = box(ax, 50, 22.5, 18, 7, "Grafana (Phần 2/3)\nđọc log chat Postgres", False)
zone(ax, 1, 4, 40, 36, "Chạy theo đợt / dịch vụ ngoài")
col = box(ax, 3, 25, 17, 8, "Colab Pro (T4)\nencode bge-m3 ✓\ntrích programs · LoRA", True, 8)
hf = box(ax, 23, 25, 16, 8, "Hugging Face\ndataset riêng tư\nscholarsgoRag", True)
gq = box(ax, 4, 9, 16, 7, "Groq gpt-oss-120b\ngiám khảo eval", False)
lf = box(ax, 23, 9, 16, 7, "Langfuse Cloud\ntrace đã che PII", False)
arrow(ax, col, hf, "")
ax.add_patch(FancyArrowPatch((39.5, 29), (50, 39.5), arrowstyle="<|-|>", mutation_scale=9, color=INK, lw=0.9, shrinkA=2, shrinkB=2))
ax.text(44, 31, "hub push / pull", fontsize=7, color=MUTED, ha="center")
ax.add_patch(FancyArrowPatch((33.5, 52), (50, 40), arrowstyle="-|>", mutation_scale=9, color=INK, lw=0.9, shrinkA=2, shrinkB=2))
ax.text(43, 47.5, "export JSONL\n(chỉ đọc)", fontsize=7, color=MUTED, ha="center")
legend(ax, 71, 26)
save(fig, "01-kienTruc")

# 2. Lineage
fig, ax = canvas(13, 6.4)
row1 = [("Supabase\nscholarships\n111 dòng", True), ("exportScholarships.js\nchỉ đọc · cột công khai", True),
        ("scholarships.jsonl\n111 dòng", True), ("lọc còn mở\n(onlyOpen)\n89", True), ("clean()\nNFC · HTML ẩn · rác\n29 needs_review", True)]
xs = [2, 27.5, 53, 78.5, 104]
b1 = [box(ax, x, 46, 21, 11, t, d, 7.8) for x, (t, d) in zip(xs, row1)]
for a, b in zip(b1, b1[1:]): arrow(ax, a, b)
row2 = [("chunk\n89 keyInfo + 60 summary\n= 149", True), ("chunks.parquet\n→ HF ac4ed360", True), ("Colab T4\nbge-m3 @5617a9f6\ndense 1024 + sparse", True),
        ("vectors.parquet\n149 × 1024\n→ HF 5e29b819", True), ("Qdrant scholarsgo\n149 điểm\nhybrid RRF k=60", True)]
b2 = [box(ax, x, 24, 21, 11, t, d, 7.8) for x, (t, d) in zip(xs, row2)]
for a, b in zip(b2, b2[1:]): arrow(ax, a, b)
ax.add_patch(FancyArrowPatch((114.5, 46), (12.5, 35), connectionstyle="arc3,rad=0.0", arrowstyle="-|>", mutation_scale=9, color=INK, lw=0.9))
hb = box(ax, 2, 3, 21, 9, "handbook/*.md\n5 bài (còn trống)", False, 7.8)
arrow(ax, hb, b2[0], "", "v")
qy = box(ax, 53, 3, 21, 9, "smokeQueries.txt\n10 câu → Colab\nqueries.parquet", True, 7.8)
sm = box(ax, 104, 3, 21, 9, "smokeSearch\n8/9 đúng top-3", True, 7.8)
arrow(ax, qy, sm, "e7e6aabf"); arrow(ax, b2[4], sm, "", "v")
save(fig, "02-lineage")

# 3. ERD
fig, ax = canvas(13, 9.6)

def table(x, y, title, cols, w=27, done=True):
    h = 3.4 * (len(cols) + 1) + 1
    ax.add_patch(FancyBboxPatch((x, y - h), w, h, boxstyle="round,pad=0.3,rounding_size=1", fc="white", ec=DONE_EDGE if done else LINE, lw=1.1))
    ax.add_patch(FancyBboxPatch((x, y - 4.2), w, 4.2, boxstyle="round,pad=0.3,rounding_size=1", fc=DONE if done else TODO, ec=DONE_EDGE if done else LINE, lw=1.1))
    ax.text(x + 1.2, y - 2.1, title, fontsize=8.5, weight="bold", va="center", color=INK)
    for i, c in enumerate(cols):
        ax.text(x + 1.2, y - 6 - 3.4 * i, c, fontsize=7, va="center", color=INK, family="DejaVu Sans Mono")
    return (x, y - h, w, h)

s = table(2, 92, "scholarships (bản chép)", ["PK id uuid", "slug, title, provider", "country  [idx]", "degree  [idx]", "deadline timestamp [idx]",
          "min_gpa, min_ielts", "summary, eligibility,", "requirements, benefits", "source_url, application_url", "is_active, admin_locked_at",
          "updated_at [idx], synced_at"], 31)
p = table(46, 92, "programs (Phần 4)", ["PK id uuid", "FK scholarship_id [idx]", "university, program_name", "degree, tuition, currency", "intake, min_ielts, min_gpa",
          "deadline, requirements", "source_url, crawled_at", "extract_model", "needs_review, reviewed_at"], 31, False)
q = table(90, 92, "question_samples", ["PK id bigint identity", "text_masked (đã che PII)", "created_at", "— không có user_id —"], 31)
st = table(90, 68, "sync_state", ["PK key text", "value text", "updated_at"], 31)
ax.add_patch(FancyArrowPatch((46, 84), (33, 84), arrowstyle="-|>", mutation_scale=9, color=INK, lw=0.9))
ax.text(39.5, 85, "N : 1", fontsize=7, color=MUTED, ha="center")
sb = table(90, 44, "Supabase · chat_messages (012)", ["PK id uuid", "FK user_id → users [idx]", "role user|assistant", "content text",
           "created_at [idx user_id, created_at]"], 31)
pr = table(90, 18, "Supabase · profiles (025)", ["FK user_id → users", "ai_consent boolean", "… (không gửi sang laptop)"], 31)
ax.text(90, 46.5, "Supabase (migration 012, 025), chỉ tham chiếu", fontsize=8, color=MUTED)
ax.text(2, 94.5, "Postgres local (chatbot/…/001_init.sql)", fontsize=8, color=MUTED)
ax.text(46, 50.5, "Vector store", fontsize=8, color=MUTED)
qp = table(46, 48, "Qdrant · collection scholarsgo", ["id = uuid5(chunkId)", "vector dense 1024 · Cosine", "vector sparse (bge-m3)",
           "payload: chunkId, kind, text,", "title, url, scholarshipId [idx],", "country [idx], degree [idx], kind [idx]",
           "deadline, sourceUrl, updatedAt, cleanVersion"], 44)
ax.add_patch(FancyArrowPatch((46, 44), (33, 56), connectionstyle="arc3,rad=0.2", arrowstyle="-|>", mutation_scale=9, color=MUTED, lw=0.8, ls=(0, (4, 3))))
ax.text(39.5, 49, "payload.scholarshipId\n→ scholarships.id", fontsize=6.5, color=MUTED, ha="center")
save(fig, "03-erd")

# 4. DAG pipeline dữ liệu
fig, ax = canvas(13.6, 6.2)
steps = [("migrate\n(laptop)", 98, 46), ("export\n(laptop, chỉ đọc)", 2, 22), ("prepare\nclean + chunk", 22, 22), ("hub push\nchunks", 42, 22),
         ("hub pull\n(Colab)", 62, 30), ("encode\nbge-m3", 80, 38), ("encodeQueries", 80, 22), ("hub push\nvectors + queries", 98, 30),
         ("hub pull + load\n(laptop)", 118, 30), ("smokeSearch", 118, 10)]
B = {n: box(ax, x, y, 15, 9, n, True, 7.6) for n, x, y in steps}
k = list(B)
for a, b in [(1, 2), (2, 3), (3, 4), (4, 5), (4, 6), (5, 7), (6, 7), (7, 8), (8, 9)]:
    arrow(ax, B[k[a]], B[k[b]])
arrow(ax, B[k[0]], B[k[8]])
ax.text(2, 2, "Điều phối bằng CLI (python -m chatbot.cli …), không dùng Airflow (quyết định 21/12: RAM M2 8 GB). Mỗi bước chạy lại được.",
        fontsize=7.5, color=MUTED)
save(fig, "04-dagPipeline")

# 5. DAG LangGraph
fig, ax = canvas(13, 4.6)
q_ = box(ax, 2, 20, 13, 8, "queue\n(≤ 3 chờ)"); u = box(ax, 19, 20, 14, 8, "understand\nviết lại + ý định"); r = box(ax, 37, 20, 11, 8, "route")
g = box(ax, 55, 38, 14, 6, "greeting", True, 7.5); o = box(ax, 55, 30, 14, 6, "outOfScope", True, 7.5)
sq = box(ax, 55, 18, 14, 6, "sql", True, 7.5); rg = box(ax, 55, 6, 14, 6, "rag\nhybrid + rerank", True, 7.5)
ge = box(ax, 80, 20, 15, 8, "generate\ntrích [n] · SSE token"); d = box(ax, 100, 20, 12, 8, "done")
arrow(ax, q_, u); arrow(ax, u, r)
for t in (g, o, sq, rg): arrow(ax, r, t); arrow(ax, t, ge)
arrow(ax, ge, d)
ax.text(57, 1, "hybrid = sql ∥ rag chạy song song rồi gộp ở generate", fontsize=7.5, color=MUTED)
ax.text(2, 1, "Sự kiện SSE: mode · queue · step · token · sources · done · error", fontsize=7.5, color=MUTED)
save(fig, "05-langgraph")
print("ok")
