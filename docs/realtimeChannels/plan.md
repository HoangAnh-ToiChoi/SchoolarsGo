# PR 1: Kênh Realtime riêng tư (`channels`)

Nguồn: issue #58 (phần Realtime) · `docs/websocket/` · migration `010_realtimeSignals.sql`.

## Người dùng thấy gì

- Lan đăng nhập, có thông báo mới thì chuông nhảy ngay. Trải nghiệm này **không đổi**.
- Khác ở chỗ: người ngoài biết tên kênh `user:<uuid>` của Lan cũng không nghe được nữa, vì không có vé do BE ký.
- Phiên của Lan bị thu hồi thì không xin được vé mới. Chuông quay về tự làm mới theo chu kỳ như hiện nay.

## Hiện trạng

- FE nối Supabase Realtime bằng anon key (`frontend/src/utils/realtime.js`), nghe kênh `user:<users.realtime_topic>`.
- Tên kênh lấy qua `GET /notifications/channel` (`notification.service.getChannel`).
- Trigger phát bằng `realtime.send(..., false)`, tức kênh public. Kênh `scholarships` cũng public.

## Hướng làm

BE phát cho FE một **vé** `{ topic, token, expires_at }` qua một endpoint duy nhất. FE chỉ truyền vé vào hook, còn `setAuth`, `private: true` và xin vé mới đều giấu bên trong.

## Kiểm trước khi code

- [ ] Supabase Dashboard → JWT Keys: dự án dùng **secret HS256 (legacy)** hay **signing key bất đối xứng**? Nếu là bất đối xứng thì BE không tự ký được, dừng lại bàn hướng khác.

## Cấu trúc thư mục

```
backend/src/
  routes/channels.routes.js          ★ GET /channels/user (auth), tự nạp thành /channels
  controllers/channel.controller.js  ★ getUser(req, res): truyền req.user.id + req.user.sid
  services/channel.service.js        ★ getUser(userId, sessionId) → { topic, token, expires_at }
  models/channel.model.js            ★ findUserTopic(userId)  (chuyển từ notification.model.findRealtimeTopic)
  services/token.service.js          ✎ + signRealtime({ userId }); aud riêng cho access / refresh / realtime
  services/session.service.js        ✎ + requireActive(sessionId)   (dùng chung với PR 2)
  models/session.model.js            ✎ + findActiveWithUser(sessionId)   (dùng chung với PR 2)
  services/notification.service.js   ✎ − getChannel
  controllers/notification.controller.js ✎ − getChannel
  routes/notifications.routes.js     ✎ − GET /notifications/channel
  models/notification.model.js       ✎ − findRealtimeTopic
  configs/supabase.js                ✎ + getSupabaseJwtSecret()  (thiếu thì trả null, không throw)
  constants/channel.js               ★ USER_TOPIC_PREFIX, SCHOLARSHIPS_TOPIC, REALTIME_TOKEN_TTL
  constants/errors.js                ✎ nhóm channel: CHANNEL_NOT_FOUND (chuyển từ notification)
  docs/swagger/channels.paths.js     ★
backend/scripts/migrations/0NN_realtimePrivateChannels.sql   ★ số kế tiếp (hiện tại là 021)
backend/tests/contracts/channel.service.contract.test.js     ★
backend/.env.local.example, .env.production.example          ✎ + SUPABASE_JWT_SECRET

frontend/src/
  services/channel.service.js        ★ getUser: () => api.get('/channels/user')
  hooks/useUserChannel.js            ★ query vé, refetchInterval = expires_at − khoảng an toàn
  hooks/useRealtimeSignal.js         ✎ nhận ticket { topic, token? } thay vì topic
  hooks/useNotifications.js          ✎ bỏ query kênh, dùng useUserChannel()
  services/notification.service.js   ✎ − getChannel
  (chỗ nghe kênh scholarships)        ✎ truyền { topic: 'scholarships' }
```

★ mới · ✎ sửa · − bỏ

## Việc BE

- [ ] `getSupabaseJwtSecret()` đọc lúc ký, không đọc trong constructor, để server vẫn chạy khi chưa cấu hình biến này.
- [ ] `signRealtime({ userId })`: claim `sub`, `role: 'authenticated'`, `aud: 'authenticated'`, `exp` = 1 giờ. Trả `{ token, expires_at }`. Không dùng chung secret với `JWT_ACCESS_SECRET`.
- [ ] Thêm `aud` riêng cho access và refresh token; `verifyAccess` / `verifyRefresh` kiểm `aud`.
- [ ] `sessionService.requireActive(sessionId)`: phiên chưa `revoked_at`, chưa hết hạn, user còn `is_active`. Sai thì ném `SESSION_REVOKED`.
- [ ] `channelService.getUser`: `Promise.all([requireActive, findUserTopic])` → `signRealtime`. Không có secret hoặc không có topic thì ném `CHANNEL_NOT_FOUND`.
- [ ] Migration: bật RLS trên `realtime.messages`; policy `SELECT` cho `authenticated` khi
      `realtime.topic() = 'user:' || (select realtime_topic from users where id = auth.uid())`.
      Trigger thông báo đổi sang `realtime.send(..., true)`. Kênh `scholarships` giữ `false`.
- [ ] Contract test: `signRealtime` (claim đúng, thiếu secret) · `requireActive` (sống / thu hồi / bị khóa) · `getUser` (đủ vé / không topic / phiên chết).

## Việc FE

- [ ] `useRealtimeSignal(ticket, event, onSignal)`: có `token` thì `realtime.setAuth(token)` rồi `channel(topic, { config: { private: true } })`. Không có token thì là kênh public. Token mới về thì chỉ `setAuth` lại, không đăng ký lại kênh.
- [ ] `useUserChannel`: hàm tính `refetchInterval` từ `expires_at` để ở `helpers/` hoặc `utils/`, có test. Khoảng an toàn để trong constants.
- [ ] Kiểm: phiên bị thu hồi từ máy khác (refresh lỗi) có đi tới `queryClient.clear()` để gỡ kênh không. Đăng xuất bằng nút thì đã có (`useAuth.js`).

## Thứ tự triển khai

1. Merge BE trước. `/channels/user` chạy song song với `/notifications/channel` cũ, tạm giữ endpoint cũ.
2. Merge FE, chuyển sang `/channels/user`, rồi bỏ endpoint cũ ở BE.
3. **Cuối cùng** mới chạy migration. Bật kênh private trước thì FE cũ, chỉ có anon key, sẽ mất tín hiệu.

## Xong khi

- [ ] Đăng nhập, có thông báo mới thì chuông nhảy ngay.
- [ ] Dùng anon key nghe kênh `user:…` thì không nhận được gì.
- [ ] Thu hồi phiên rồi gọi `/channels/user` thì nhận 401.
- [ ] `npm run lint` + `npm run test:contract` (BE), `npm run lint` + `npm run test` + `npm run build` (FE) đều qua.
