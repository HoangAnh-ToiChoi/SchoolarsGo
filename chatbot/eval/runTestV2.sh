#!/bin/bash
# Chạy testV2 đúng một lần theo lockTestV2.json, rồi chat theo luật trên cùng câu và dữ liệu.
# Từ chối khi chưa khóa lần hai hoặc bộ câu khác bản khóa. Đứt giữa chừng thì chạy lại: chỉ làm câu còn thiếu.
cd "$(dirname "$0")/.." || exit 1
export CHATBOT_MODE=live HF_HUB_OFFLINE=1 DATA_VERSION=v2
SET="--split test --variant none --goldset eval/testV2.jsonl"

cli() {
  uv run --no-sync --env-file .env python -m chatbot.cli "$@"
}
say() {
  date "+%Y-%m-%d %H:%M:%S $1"
}
stop() {
  echo "$1"
  exit 1
}

uv run --no-sync python eval/lockQuestions.py check || exit 1
grep -q '"finalRun"' eval/lockTestV2.json || stop "Chưa khóa lần hai: chạy lockQuestions.py final"
[ -f eval/results/check-testV2Final.json ] && stop "testV2 đã chạy xong một lần, không chạy lại"

# Mỗi giai đoạn một tiến trình để máy 8 GB nhả bge-m3 trước khi gọi LLM. $SET cố ý để tách thành nhiều tham số
for stage in understand retrieve generate judge; do
  say "testV2Final: $stage"
  cli eval --name testV2Final $SET --stages $stage > /dev/null || exit $?
done
[ -f eval/results/testV2Rule/generate.jsonl ] || cli evalRule --name testV2Rule $SET || exit $?
say "testV2Rule: judge"
cli eval --name testV2Rule $SET --system rule --stages judge > /dev/null || exit $?
uv run --no-sync python eval/checkLock.py testV2Final testV2Rule --lock eval/lockTestV2.json
uv run --no-sync python eval/styleCheck.py testV2Final --goldset eval/testV2.jsonl
say "xong"
