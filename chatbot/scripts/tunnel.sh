#!/bin/zsh
# Mở tunnel ngrok domain tĩnh tới chatbot trên laptop (thiết kế mục 2, 7). Chạy sau `python -m chatbot.cli serve`.
# Cần: đã chạy `ngrok config add-authtoken <token>` một lần (người dùng tự làm), NGROK_DOMAIN trong chatbot/.env.
set -eu
cd "$(dirname "$0")/.."
# Chỉ lấy đúng NGROK_DOMAIN và CHATBOT_PORT, không nạp cả file .env vào shell
domain=${NGROK_DOMAIN:-$(sed -n 's/^NGROK_DOMAIN=//p' .env 2>/dev/null | tail -1)}
port=${CHATBOT_PORT:-$(sed -n 's/^CHATBOT_PORT=//p' .env 2>/dev/null | tail -1)}
port=${port:-8002}
if [ -z "$domain" ]; then
  echo "Thiếu NGROK_DOMAIN (vd. ten-ban.ngrok-free.dev) trong chatbot/.env" >&2
  exit 1
fi
# Chatbot chỉ nghe 127.0.0.1; ngrok là đường vào duy nhất từ Express, mọi request phải có chữ ký HMAC
exec ngrok http --url="$domain" "127.0.0.1:$port"
