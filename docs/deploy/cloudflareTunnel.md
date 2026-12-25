# Cloudflare Tunnel cho ScholarsGo (B14)

Để làm gì: đưa 3 dịch vụ đang chạy ở máy (FE, BE, AI) ra Internet qua 3 địa chỉ `app.`, `api.`, `ai.` mà không mở cổng router. Nôm na giống nginx reverse proxy, chỉ khác là "cổng vào" nằm ở Cloudflare, máy mình chủ động nối ra.

**Trạng thái:** mới có cấu hình mẫu và tài liệu. Chưa chạy vì cần tài khoản Cloudflare và một domain đã trỏ về Cloudflare. Ai có tài khoản thì làm theo các bước dưới.

## Các bước

```bash
# 1. Cài cloudflared (Windows: winget install Cloudflare.cloudflared) rồi đăng nhập, sinh cert.pem
cloudflared tunnel login

# 2. Tạo tunnel, sinh file khóa <TUNNEL_ID>.json (KHÔNG commit, đã .gitignore)
cloudflared tunnel create scholarsgo

# 3. Trỏ 3 tên miền về tunnel
cloudflared tunnel route dns scholarsgo app.<DOMAIN>
cloudflared tunnel route dns scholarsgo api.<DOMAIN>
cloudflared tunnel route dns scholarsgo ai.<DOMAIN>

# 4. Chép cloudflared/config.example.yml thành cloudflared/config.yml, điền TUNNEL_ID, DOMAIN, đường dẫn file khóa
cloudflared tunnel --config cloudflared/config.yml run scholarsgo
```

Chạy lâu dài: dùng `cloudflared service install` (Windows service) hoặc pm2 `pm2 start cloudflared -- tunnel --config cloudflared/config.yml run scholarsgo`.

## Biến môi trường phải đổi theo

| Nơi | Biến | Giá trị |
|---|---|---|
| backend | `CORS_ORIGINS` | thêm `https://app.<DOMAIN>` |
| backend | `FRONTEND_URL` | `https://app.<DOMAIN>` (link trong email) |
| backend | `TRUST_PROXY` | `1` (Cloudflare là 1 lớp proxy, để rate limit đọc đúng IP người dùng) |
| backend | `COOKIE_SAME_SITE` | `lax` đủ: `app.` và `api.` cùng site `<DOMAIN>` nên cookie đăng nhập vẫn đi kèm |
| backend | `RANK_URL` | `https://ai.<DOMAIN>` (hoặc `http://localhost:8000` nếu BE và AI cùng máy, nhanh hơn) |
| frontend | `VITE_API_BASE_URL` | `https://api.<DOMAIN>/api` |
| ai | `RANK_KEY` | giống `RANK_KEY` của backend |

## Xong khi

Đăng nhập ở `https://app.<DOMAIN>` được, F5 vẫn còn phiên (cookie đi qua `api.`), trang Gợi ý trả `meta.source = "ai"` khi AI chạy.

## Nên / không nên

- **Mặc định không mở `ai.` ra Internet:** BE và AI cùng máy thì đặt `RANK_URL=http://localhost:8000` và xóa dòng `ai.` khỏi `ingress`. `x-internal-key` là lớp bảo vệ duy nhất của AI; lộ khóa là ai cũng gọi được. Bắt buộc phải mở thì thêm Cloudflare Access (service token) và tắt `/docs`, `/openapi.json` của FastAPI.
- Không commit `cert.pem`, `<TUNNEL_ID>.json`, `config.yml` (đã có trong `.gitignore`).
- Không mở thêm host khác trong `ingress`; dòng cuối `http_status:404` chặn mọi host lạ.
