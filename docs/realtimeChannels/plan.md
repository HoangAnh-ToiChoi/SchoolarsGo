# PR 1: Kênh Realtime riêng tư (`channels/`)

Nguồn: issue #58 (phần Realtime) · `docs/websocket/` · migration `010_realtimeSignals.sql`.

## Đã chốt

| Câu hỏi | Chốt |
|---|---|
| Đường truyền | **Supabase Realtime** (không tự dựng server WebSocket). `channels/` chỉ đóng gói việc cấp vé |
| Hạn vé | **15 phút**, bằng `ACCESS_TTL_MS`. Thu hồi phiên thì tối đa 15 phút sau là hết nghe |
| Claim | Vé mang thêm `topic`; policy RLS đọc từ claim, không truy vấn bảng `users` |
| `aud` | 3 loại token có `aud` riêng; JWT cũ chưa có `aud` vẫn được chấp nhận tới hết 7 ngày rồi bỏ nhánh này |
| Kênh `scholarships` | Giữ public |
| Tên kênh | Giữ UUID ngẫu nhiên `users.realtime_topic` |
| Số migration | **022** (021 đã dùng cho khóa đăng nhập) |
| Khóa ký vé | **Hướng B**: dự án Supabase đang dùng khóa **ECC (P-256)**, HS256 chỉ còn là "Previously used". BE tự sinh cặp khóa ES256, nhập **khóa công khai** vào Standby Key, giữ khóa riêng để ký. Không dùng Legacy JWT Secret |

## Người dùng thấy gì

- Lan đăng nhập, có thông báo mới thì chuông nhảy ngay. Trải nghiệm này **không đổi**.
- Khác ở chỗ: người ngoài biết tên kênh `user:<uuid>` của Lan cũng không nghe được nữa, vì không có vé do BE ký.
- Phiên của Lan bị thu hồi thì không xin được vé mới (`auth` trả 401 `SESSION_REVOKED`). Chuông quay về tự làm mới theo chu kỳ như hiện nay.

## Hiện trạng

- FE nối Supabase Realtime bằng anon key (`ScholarGo-ui/src/utils/realtime.js`), nghe kênh `user:<users.realtime_topic>`.
- Tên kênh lấy qua `GET /notifications/channel` (`notification.service.getChannel`).
- Trigger phát bằng `realtime.send(..., false)`, tức kênh public. Kênh `scholarships` cũng public.
- PR 2 (auth) đã xong: `auth` kiểm phiên mỗi request, nên route cấp vé chỉ cần gắn `auth`, **không cần** `requireActive` riêng.

## Hướng làm

BE phát cho FE một **vé** `{ topic, token, expires_at }` qua một endpoint duy nhất. FE chỉ truyền vé vào hook, còn `setAuth`, `private: true` và xin vé mới đều giấu bên trong.

`ScholarGo-api/src/channels/` là **khối tự chứa** (như `ingestion/`): mọi thứ về kênh nằm ở đây, BE chính chỉ gọi qua `channels/index.js`. Bên trong vẫn giữ 3 lớp.

```
Lan mở app → FE xin vé: GET /channels/user (cookie, auth kiểm phiên)
          → routes → controller → channels.issueTicket(userId)
              ├─ models/channel.model.findUserTopic(userId)
              └─ services/ticket.service: ký vé ES256 { sub, topic, aud: 'authenticated' }
          → { topic, token, expires_at }
FE: realtime.setAuth(token) → channel(topic, { private: true })
Postgres: INSERT notifications → trigger → realtime.send('{}', 'notification', 'user:<topic>', true)
Supabase kiểm JWT + policy: realtime.topic() = 'user:' || (auth.jwt() ->> 'topic')
FE nhận tín hiệu → invalidateQueries → gọi lại API như cũ
```

Quy tắc ranh giới: BE chính gọi `channels/index.js` thì được; `channels/` **không** gọi ngược service của BE chính (cần dữ liệu thì dùng model của chính nó).

## Kiểm trước khi code

- [x] Supabase Dashboard → JWT Keys: khóa hiện tại là **ECC (P-256)**, HS256 chỉ còn "Previously used" (xoay 8 tháng trước). Nên chọn hướng B.
- [ ] Dashboard → "Create Standby Key": có nhập được **khóa của mình** không, và khóa standby (chưa là Current) có được dùng để xác minh token trong JWKS không. Nếu buộc phải xoay thành Current thì dừng lại bàn tiếp (đụng anon key đang chạy).
- [ ] Tab "Legacy JWT Secret": anon key của FE còn là HS256 không. Nếu còn thì **không revoke** khóa "Previous", FE đang nối realtime bằng nó.
- [ ] Sinh cặp khóa (khóa riêng không commit):
      `openssl ecparam -name prime256v1 -genkey -noout -out realtime-private.pem`
      rồi nhập vào Dashboard; `kid` Dashboard cấp là `REALTIME_SIGNING_KEY_ID`.

## Cấu trúc thư mục

```
ScholarGo-api/src/
  channels/                          ★ khối tự chứa, đọc index.js trước
    index.js                         ★ cửa duy nhất: issueTicket(userId)
    services/ticket.service.js       ★ issue(userId) → { topic, token, expires_at }; tự ký ES256 (không nhờ token.service của BE chính)
    models/channel.model.js          ★ findUserTopic(userId)  (chuyển từ notification.model.findRealtimeTopic)
    constants/channel.js             ★ USER_TOPIC_PREFIX, SCHOLARSHIPS_TOPIC, REALTIME_TOKEN_TTL_MS (= ACCESS_TTL_MS)
  routes/channels.routes.js          ★ GET /user (auth), tự nạp thành /channels
  controllers/channel.controller.js  ★ getUser(req, res): gọi channels.issueTicket(req.user.id)
  services/token.service.js          ✎ aud riêng cho access / refresh (token Realtime dùng aud 'authenticated' do Supabase đòi)
  services/notification.service.js   ✎ − getChannel
  controllers/notification.controller.js ✎ − getChannel
  routes/notifications.routes.js     ✎ − GET /notifications/channel
  models/notification.model.js       ✎ − findRealtimeTopic
  configs/supabase.js                ✎ + getRealtimeSigningKey() → { privateKey, keyId } hoặc null (thiếu thì không throw)
  constants/errors.js                ✎ nhóm channel: CHANNEL_NOT_FOUND (chuyển từ notification)
  docs/swagger/channels.paths.js     ★
docs/realtimeChannels/022_realtimePrivateChannels.sql        ★ chưa nằm trong ScholarGo-api/scripts/migrations/ (xem "Thứ tự triển khai")
ScholarGo-api/tests/contracts/channel.service.contract.test.js     ★
ScholarGo-api/.env.local.example, .env.production.example          ✎ + REALTIME_SIGNING_PRIVATE_KEY (PEM, xuống dòng viết \n), REALTIME_SIGNING_KEY_ID

ScholarGo-ui/src/
  services/channel.service.js        ★ getUser: () => api.get('/channels/user')
  hooks/useUserChannel.js            ★ query vé, refetchInterval = expires_at − khoảng an toàn
  hooks/useRealtimeSignal.js         ✎ nhận ticket { topic, token? } thay vì topic
  hooks/useNotifications.js          ✎ bỏ query kênh, dùng useUserChannel()
  services/notification.service.js   ✎ − getChannel
  (chỗ nghe kênh scholarships)        ✎ truyền { topic: 'scholarships' }
```

★ mới · ✎ sửa · − bỏ

## Việc BE

- [ ] `getRealtimeSigningKey()` đọc lúc ký, không đọc trong constructor, để server vẫn chạy khi chưa cấu hình biến này.
- [ ] `ticket.service` ký **ES256** với header `kid`: claim `sub`, `topic`, `role: 'authenticated'`, `aud: 'authenticated'`, `exp` = `REALTIME_TOKEN_TTL_MS`. Trả `{ token, expires_at }`. Khóa riêng khác hẳn `JWT_ACCESS_SECRET`.
- [ ] Thêm `aud` riêng cho access và refresh token; `verifyAccess` / `verifyRefresh` kiểm `aud`, **chấp nhận token cũ không có `aud`** tới hết 7 ngày kể từ ngày deploy rồi bỏ nhánh này (ghi comment ngày gỡ).
- [ ] `ticket.service.issue`: `findUserTopic` → ký vé. Không có khóa hoặc không có topic thì ném `CHANNEL_NOT_FOUND`.
- [ ] Migration 022: bật RLS trên `realtime.messages`; policy `SELECT` cho `authenticated` khi
      `extension = 'broadcast' AND realtime.topic() = 'user:' || (auth.jwt() ->> 'topic')`.
      Trigger thông báo đổi sang `realtime.send(..., true)`. Kênh `scholarships` giữ `false`.
- [ ] Contract test: `ticket.service.issue` (đủ vé, claim + `kid` đúng, verify được bằng khóa công khai / không topic / thiếu khóa) · `verifyAccess` / `verifyRefresh` với token cũ không `aud`.

## Việc FE

- [ ] `useRealtimeSignal(ticket, event, onSignal)`: có `token` thì `realtime.setAuth(token)` rồi `channel(topic, { config: { private: true } })`. Không có token thì là kênh public. Token mới về thì chỉ `setAuth` lại, không đăng ký lại kênh.
- [ ] `useUserChannel`: hàm tính `refetchInterval` từ `expires_at` để ở `helpers/` hoặc `utils/`, có test. Khoảng an toàn để trong constants.
- [ ] Kiểm: phiên bị thu hồi từ máy khác có đi tới `queryClient.clear()` để gỡ kênh không (`apiClient` đã gọi `sessionEnded` khi 401 `SESSION_REVOKED`). Đăng xuất bằng nút thì đã có (`useAuth.js`).

## Thứ tự triển khai

Trạng thái (03/12/2026): bước 1 và 2 đã làm trên máy (chưa commit), bước 3 còn chờ khóa ký.

1. ✅ BE: `/channels/user`, khối `channels/`, `aud` riêng; **đã gỡ** `/notifications/channel`.
2. ✅ FE: `useUserChannel`, `useRealtimeSignal` nhận vé; đã bỏ `getChannel`.
3. ⏳ Migration 022: file nằm ở `docs/realtimeChannels/022_realtimePrivateChannels.sql`, **cố ý ngoài** `ScholarGo-api/scripts/migrations/` vì railway tự chạy migration trước mỗi lần deploy (`--if-auto`). Chỉ chuyển vào thư mục migration (PR riêng) sau khi BE có khóa ký, khóa công khai đã nhập vào Supabase và FE mới đã lên. Bật kênh private trước thì FE cũ, chỉ có anon key, sẽ mất tín hiệu.
4. ✅ Kiểm RLS (vé có `role: authenticated` gọi được PostgREST/Storage), đã kiểm 03/12/2026: mọi bảng `public` có `auth_select = false` (Data API đã tắt, RLS bật, chưa có policy); bucket `documents` riêng tư, 0 policy. Khóa riêng ký được mọi claim nên vẫn giữ trong secret store, không commit.

## Xong khi

- [ ] Đăng nhập, có thông báo mới thì chuông nhảy ngay.
- [ ] Dùng anon key nghe kênh `user:…` thì không nhận được gì.
- [ ] Thu hồi phiên rồi gọi `/channels/user` thì nhận 401.
- [ ] `npm run lint` + `npm run test:contract` (BE), `npm run lint` + `npm run test` + `npm run build` (FE) đều qua.
