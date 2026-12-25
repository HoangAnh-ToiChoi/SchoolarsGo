# Quy trình làm việc ScholarsGo (người + Claude)

File này gom lại **cách team đưa một việc từ yêu cầu tới `dev`**, và **cách Claude ("ghost") làm việc trong repo**. Mục đích là để người mới, hoặc AI mới, đọc một lần là làm đúng.

- Luật code chi tiết nằm ở `CLAUDE.md` và `docs/frontendRules/frontendRules.md`. Đó là nguồn luật duy nhất, file này không chép lại.
- Bảng chi tiết từng hook, agent, skill nằm ở `docs/harness.md`. File này chỉ giải thích chúng ghép với nhau thế nào.

**Mục lục:** [1. Bức tranh](#1-bức-tranh-ba-lớp-gác) · [2. Vòng đời một việc](#2-vòng-đời-một-việc) · [3. Git](#3-git-nhánh-commit-pr) · [4. Ghost làm việc thế nào](#4-ghost-làm-việc-thế-nào) · [5. Công thức hay dùng](#5-công-thức-hay-dùng) · [6. Muốn X thì gọi gì](#6-muốn-x-thì-gọi-gì) · [7. Mang sang project khác](#7-mang-sang-project-khác) · [8. Câu hỏi vấn đáp](#8-câu-hỏi-vấn-đáp)

---

## 1. Bức tranh: ba lớp gác

Nôm na như quán ăn: có **sổ quy định** của quán, có **camera** tự báo khi ai làm sai, và có **bếp trưởng** nếm món trước khi ra bàn.

| Lớp | Là gì | Nằm ở | Chạy khi nào |
|---|---|---|---|
| **Luật** | Quy ước viết code, quy trình git | `CLAUDE.md`, `docs/frontendRules/frontendRules.md` | Người và AI đọc trước khi làm |
| **Máy gác** (hook + CI) | Script tự kiểm những gì máy dò được | `.claude/hooks/`, `.github/workflows/ci.yml` | Tự chạy: mỗi lần sửa file, mỗi lệnh git, lúc Claude kết thúc lượt, mỗi PR |
| **Người gác** (agent + skill) | Reviewer chuyên trách và lệnh đóng gói quy trình | `.claude/agents/`, `.claude/skills/` | Khi gõ lệnh (`/verify`, `/review-diff`…) hoặc Claude tự gọi khi hợp |

Máy chỉ bắt được lỗi "nhìn chữ là thấy", ví dụ `select('*')`, mã màu `#fff`, `console.log`, file quá dài. Lỗi cần hiểu nghiệp vụ thì để agent review: phân quyền `user_id`, N+1, 4 trạng thái màn hình…

### Hook chạy ở đâu trong một phiên Claude

```
Mở phiên ──► sessionContext   báo nhánh hiện tại, cảnh báo nếu đang ở dev/main
   │
Claude chạy lệnh Bash ──► guardBash     CHẶN: commit trên dev/main, --no-verify, force-push dev,
   │                                     merge vào dev thiếu --no-ff, git add .env
   │
Claude sửa file ──► guardFiles          CHẶN sửa .env*, vendor/; HỎI khi sửa eslint/prettier, migration đã commit
                 └► checkConventions    báo vi phạm MỚI trong file vừa sửa (file legacy không bị nhắc lỗi cũ)
   │
Claude định báo xong ──► stopGate       quét mọi file đã đổi + "service mới phải có test",
                                         "helper FE mới phải có .test.js"; còn lỗi thì bắt sửa (chặn 1 lần)
```

Giống middleware Express: request (thao tác của Claude) phải đi qua từng lớp, lớp nào `return` lỗi thì dừng ở đó.

### CI trên GitHub (lưới cuối, áp cho cả code viết tay)

Mỗi PR vào `dev`/`main`:
- **backend:** `npm ci` → lint → `test:contract` → `test:ingestion`
- **frontend:** `npm ci` → lint → `npm test` → build
- **harness:** test luật của hook + `ciConventions.mjs`, tức là chạy đúng bộ luật của `stopGate` trên các file PR đã đổi.

> Phần CI chạy test thật và job harness thuộc PR #59 (`fix/ciPipeline`). Chưa merge thì CI trên dev vẫn chỉ lint + build.

---

## 2. Vòng đời một việc

```
 Yêu cầu
   │  mơ hồ? → hỏi lại. Rõ → làm luôn
   ▼
 Tạo nhánh từ dev        feat/… fix/… refactor/… docs/… chore/…
   ▼
 Viết code               /new-endpoint · /new-page · /new-migration (hoặc làm tay)
   │                     hook checkConventions báo lỗi ngay mỗi lần lưu
   ▼
 Tự kiểm                 /verify  → lint + build + test theo phần đã đổi, checklist CLAUDE.md 1.3
   ▼
 Review                  /review-diff dev → be-reviewer + fe-reviewer + security-reviewer chạy song song
   ▼
 Commit                  type: mô tả ngắn (tiếng Việt)
   ▼
 Đưa lên                 /ship-dev → push nhánh → mở PR vào dev (mặc định) hoặc merge --no-ff
   ▼
 CI xanh + người duyệt   → merge PR vào dev
   ▼
 Định kỳ                 dev → main (xem docs/release.md) · build:pages → nhánh gh-pages (bản demo)
```

Ba điểm hay quên:
1. **Sửa lỗi FE xong phải ghi thành quy tắc** vào "Nhật ký quy tắc" của `frontendRules.md`, để trang khác không lặp lại lỗi đó.
2. **Migration phải chạy trước khi deploy backend mới** nếu code mới đọc cột mới (ví dụ `013`, `014`, `015` trong các PR Đợt 2).
3. **Tài liệu lệch code thì code là đúng.** Sửa tài liệu theo code, không làm ngược lại.

---

## 3. Git: nhánh, commit, PR

### Nhánh

| Nhánh | Vai trò | Luật |
|---|---|---|
| `main` | Bản ổn định | Không commit, không push thẳng |
| `dev` | Nơi gom việc của team | Không commit thẳng, không force-push. Chỉ nhận merge `--no-ff` hoặc PR |
| `feat/…` `fix/…` `refactor/…` `docs/…` `chore/…` | Mỗi việc một nhánh, tách từ `dev` | Tên camelCase sau dấu `/`: `fix/uploadSafety` |
| `gh-pages` | Bản demo FE build sẵn | Chỉ đẩy `ScholarGo-ui/dist/` sau `npm run build:pages` |

Trên remote còn nhánh cũ `feature/…` và `update_auth/…` từ trước khi chốt quy ước. Nhánh mới dùng đúng bảng trên.

### Commit

`type: mô tả ngắn` bằng tiếng Việt, type là `feat | fix | refactor | style | docs | test | perf | chore`. Có thể thêm phạm vi: `feat(be): …`, `refactor(fe): …`.
Ví dụ thật trong repo: `fix: kéo học bổng không ghi đè admin, khóa chống trùng đúng hơn (R08, R09)`.

Mã `R0x` / `R3x` trong tiêu đề trỏ tới mục tương ứng trong `docs/pendingWork.md` (PR #54) để biết lỗi nào đã sửa.

### PR xếp chồng (cách nhóm đang làm Đợt 2)

Khi nhiều việc phụ thuộc nhau, mỗi PR mở trên nền PR trước, giống tầng nhà:

```
dev ─► #59 ciPipeline ─┬─► #60 schemaBaseline ─┬─► #63 uploadSafety
                       │                        │
                       └─► #61 feHelperTests ───┴─► #62 dependencies ─┬─► #64 ingestionGuard
                                                                      └─► #65 backendHardening
dev ─► #57 jwtSecretGuard   (độc lập)
dev ─► #54 pendingWork      (chỉ tài liệu)
```

- **Ưu điểm:** review từng phần nhỏ, không phải đợi PR trước merge mới làm tiếp.
- **Nhược điểm:** GitHub tính số dòng của cả chồng, nên PR trên cùng trông rất to. Muốn xem phần **riêng** của một PR thì so với PR nằm dưới nó (xem mục 5).
- **Merge theo thứ tự từ dưới lên:** #57, #54 → #59 → #60, #61 → #62 → #63, #64, #65.

### Cấm (hook `guardBash` chặn sẵn)

Commit hay merge thẳng trên `dev`, force-push `dev`, commit thẳng `main`, `--no-verify`, commit `.env`, khóa API, dữ liệu cá nhân.

---

## 4. Ghost làm việc thế nào

"Ghost" là tên Claude tự xưng trong repo này, theo cấu hình cá nhân của sếp. Phần dưới là **luật ghost tự giữ**. Người dùng Claude khác có thể chép sang `CLAUDE.md` riêng.

### 4.1 Đọc đúng lời giao việc

| Sếp nói | Ghost làm | Ghost **không** làm |
|---|---|---|
| "review / đánh giá / kiểm tra / quét / so sánh" | Đọc, chạy lệnh chỉ đọc (`git diff`, `git fetch`, lint, build), báo kết quả | Sửa code. Muốn sửa thì hỏi trước |
| "tạo file / viết tài liệu" | Chỉ tạo hoặc sửa đúng file đó | Sửa code, tách file "tiện tay" |
| "sửa / làm / áp dụng" | Đúng phạm vi được nêu | Lan sang trang hoặc việc khác |
| "không pull / không merge" | Dùng `git fetch` + ref riêng để soi | `git pull`, `merge`, `checkout` nhánh người khác |

Việc khó hoàn tác (xóa, push, merge, hoàn tác code) chỉ làm khi được yêu cầu rõ. Đổi nhiều file thì cất bằng `git stash`, không xóa.

### 4.2 Thứ tự làm một việc

1. **Lập danh sách bước** (task list hiện dưới tin nhắn) để sếp theo dõi.
2. **Tra cấu trúc trước, đọc file sau.** Câu hỏi kiểu "ai gọi hàm này", "đổi cái này vỡ gì" thì hỏi CodeGraph (`codegraph_*`) trước. Chỉ dùng `grep`/đọc file cho chữ cụ thể: chuỗi, comment, log.
3. **Mơ hồ thì hỏi một câu có lựa chọn**, không đoán. Ví dụ "đóng gói" có thể là tài liệu, bộ mang sang repo khác hoặc trang web, nên phải hỏi.
4. **Làm**, để hook báo lỗi ngay khi lưu file.
5. **Bằng chứng trước khẳng định:** chỉ nói "xong", "PASS" khi đã chạy lệnh và thấy kết quả. Chưa kiểm được thì ghi thẳng "chưa kiểm".
6. **Báo lại ngắn:** kết luận trước, chi tiết sau. Kèm việc còn dở và câu hỏi cho bước tiếp.

### 4.3 Việc nặng thì chia cho agent

| Tình huống | Gọi |
|---|---|
| Vừa sửa backend | `be-reviewer` |
| Vừa sửa frontend | `fe-reviewer` |
| Đụng auth, upload, route mới, LLM, ingestion, cấu hình | `security-reviewer` |
| Service mới chưa có test | `be-test-writer` |
| Review trước PR | `/review-diff`: gọi song song các agent trên rồi tự kiểm lại phát hiện nghiêm trọng trước khi báo |

Agent chỉ đọc và báo. Ghost gộp kết quả, kiểm lại, rồi hỏi sếp có sửa không.

### 4.4 Giới hạn tự đặt

- Không đọc `.env*` (bị `deny` trong `.claude/settings.json`), không in secret ra chat.
- Không chạy migration hay script lên DB thật khi chưa được yêu cầu. `migrate.js` và `seedAdmin.js` đòi `--allow-remote` khi không phải localhost.
- Không tự merge PR, không bật auto-merge.
- Commit chỉ khi được bảo. Đang ở `dev` thì tạo nhánh trước.

### 4.5 Cách nói chuyện

Xưng "ghost", gọi người dùng là "sếp". Câu ngắn, mỗi đoạn một ý. Giải thích bằng ví dụ đời thường hoặc so với thứ sếp đã biết: React, Express, nginx, pm2. Chỉ viết bản dài (như file này) khi được yêu cầu.

---

## 5. Công thức hay dùng

### Soi PR mà không pull

```bash
git fetch origin --prune                                   # chỉ tải thông tin, không đụng code đang chạy
git fetch origin pull/65/head:refs/remotes/pr/65            # gắn PR #65 thành ref pr/65 (kể cả PR từ fork)
git log --oneline origin/dev..pr/65                         # PR có những commit nào
git diff --stat origin/dev...pr/65                          # đổi file nào (3 chấm = so với điểm tách nhánh)
git diff pr/62...pr/65                                      # phần RIÊNG của #65 khi nó xếp trên #62
git merge-base --is-ancestor pr/60 pr/62 && echo "62 chứa 60"
```

### Kiểm code trên máy có bị đụng không

```bash
git status --short                                          # file đang sửa dở
git diff --name-only origin/dev...pr/62 | grep package-lock # PR có đụng file mình đang sửa không
```

Trùng thì `git stash` trước khi kéo về.

### Chạy kiểm tra như CI

```bash
cd ScholarGo-api  && npm run lint && npm run test:contract && npm run test:ingestion
cd ScholarGo-ui && npm run lint && npm test && npm run build
node --test .claude/hooks/tests/*.test.mjs                  # ở gốc repo
node .claude/hooks/ciConventions.mjs origin/dev             # luật CLAUDE.md trên file đã đổi (có từ PR #59)
```

---

## 6. Muốn X thì gọi gì

| Muốn | Gõ / gọi |
|---|---|
| Thêm API | `/new-endpoint <nhóm> <method> <đường dẫn> — mô tả` |
| Thêm trang FE | `/new-page <tênTrang> — mô tả` |
| Thêm bảng, cột, index | `/new-migration <tênMigration> — mô tả` |
| Kiểm trước khi báo xong | `/verify` |
| Review trước PR | `/review-diff dev` |
| Đưa nhánh vào dev | `/ship-dev` (chỉ chạy khi người gõ) |
| Xem PR khác đổi gì | Nhờ ghost "so sánh PR #N với máy, không pull" (mục 5) |
| Tắt hook tạm trên một máy | `"disableAllHooks": true` trong `.claude/settings.local.json` (không commit) |

---

## 7. Mang sang project khác

Bộ `.claude/` chỉ phụ thuộc Node, chép được sang repo khác:

1. Chép `.claude/hooks/`, `.claude/agents/`, `.claude/skills/`, `.claude/settings.json`.
2. Sửa luật cho hợp repo mới:
   - `hooks/lib/conventions.mjs`: luật code.
   - `hooks/lib/gitPolicy.mjs`: tên nhánh được bảo vệ.
   - `hooks/lib/filePolicy.mjs`: file cấm sửa.
3. Sửa đường dẫn mẫu trong từng `SKILL.md` và agent (ví dụ `saved.*`, `pages/deadlines/`).
4. Viết `CLAUDE.md` mới cho repo đó: hook chỉ là máy gác, luật gốc vẫn ở `CLAUDE.md`.
5. Chạy `node --test .claude/hooks/tests/*.test.mjs` để chắc luật còn đúng.

---

## 8. Câu hỏi vấn đáp

**Hỏi: Có CLAUDE.md rồi, sao còn cần hook?**
Vì AI và người đều quên. CLAUDE.md là luật, hook là camera. Hook bắt lỗi ngay lúc lưu file, không đợi tới lúc review.

**Hỏi: Hook với CI khác nhau chỗ nào?**
Hook chạy trên máy, trong phiên Claude, nên code viết tay ngoài Claude thì hook không thấy. CI chạy trên GitHub cho **mọi** PR. `ciConventions.mjs` dùng chung bộ luật với `stopGate`, nên tay hay AI đều qua một cổng.

**Hỏi: Hook báo lỗi ở file cũ thì sao?**
Không báo. Hook so với bản trước (`HEAD` hoặc nhánh gốc) và chỉ nhắc **vi phạm mới**, nên file legacy không làm phiền mãi. File legacy vượt ngưỡng dòng thì nhắc tách khi sửa tới.

**Hỏi: Sao phải `merge --no-ff` vào dev?**
Để luôn có một commit merge đánh dấu "nhánh X vào dev lúc này". Cần gỡ thì revert đúng một commit. Fast-forward sẽ trộn commit của nhánh thẳng vào dev, mất mốc đó.

**Hỏi: PR xếp chồng có rủi ro gì?**
Merge lệch thứ tự hoặc sửa PR dưới mà quên cập nhật PR trên là dễ conflict. Vì vậy phải merge từ dưới lên, và soi phần riêng bằng `git diff <PR dưới>...<PR trên>`.

**Hỏi: Làm sao biết AI không "bịa" là đã chạy test?**
Luật "bằng chứng trước khẳng định" trong `/verify`: báo PASS phải kèm kết quả lệnh. `stopGate` cũng tự quét lại lúc Claude kết thúc, và CI kiểm lần cuối trên GitHub.
