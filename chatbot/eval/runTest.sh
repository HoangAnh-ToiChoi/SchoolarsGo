#!/bin/zsh
# Chạy bộ test đúng một lần theo lockTest.json. Đứt giữa chừng thì chạy lại lệnh này: chỉ làm câu còn thiếu.
cd ${0:a:h}/.. || exit 1
export CHATBOT_MODE=live HF_HUB_OFFLINE=1
cli() { uv run --no-sync --env-file .env python -m chatbot.cli "$@" }
say() { date "+%Y-%m-%d %H:%M:%S $1" }
missing() { [ "$(sort -u -t'"' -k4,4 eval/results/testFinal/$1.jsonl 2>/dev/null | wc -l)" -lt $2 ] }
if [ "$1" = retrieval ]; then
  say "bắt đầu testFinal"
  missing understand 96 && { cli eval --name testFinal --split test --variant none --stages understand || exit $? }
  say "xong hiểu câu hỏi"
  missing retrieve 96 && { cli eval --name testFinal --split test --variant none --stages retrieve || exit $? }
  say "xong truy xuất"
else
  missing generate 96 && { cli eval --name testFinal --split test --variant none --stages generate || exit $? }
  cli eval --name testFinal --split test --variant none --stages judge || exit $?
  say "xong testFinal"
  [ -f eval/results/testRule/generate.jsonl ] || cli evalRule --name testRule --split test || exit $?
  cli eval --name testRule --split test --system rule --variant none --stages judge || exit $?
  say "xong testRule"
fi
