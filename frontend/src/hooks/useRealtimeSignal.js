import { useEffect, useRef } from 'react';

import { getRealtimeClient } from '~/utils/realtime';

/**
 * Nghe một tín hiệu Broadcast của Supabase Realtime (DB phát qua trigger, migration 010 / 022).
 * `ticket` = `{ topic, token? }`: có `token` (vé BE ký) thì là kênh riêng tư, không có thì là kênh công khai.
 * Tín hiệu chỉ báo "có thay đổi": nơi dùng tự gọi lại API. Không có ticket hoặc realtime tắt thì không làm gì.
 * Vé mới về (token đổi) thì chỉ gia hạn quyền, không đăng ký lại kênh.
 */
export function useRealtimeSignal(ticket, event, onSignal) {
  const topic = ticket?.topic ?? null;
  const token = ticket?.token ?? null;
  const isPrivate = Boolean(token);

  const handlerRef = useRef(onSignal);
  const tokenRef = useRef(token);
  const clientRef = useRef(null);

  useEffect(() => {
    handlerRef.current = onSignal;
  }, [onSignal]);

  useEffect(() => {
    tokenRef.current = token;
    if (token) clientRef.current?.setAuth(token);
  }, [token]);

  useEffect(() => {
    const clientPromise = topic ? getRealtimeClient() : null;
    if (!clientPromise) return undefined;

    let client = null;
    let channel = null;
    let cancelled = false;
    let authed = false;

    clientPromise.then(async function subscribe(realtime) {
      if (cancelled) return;
      clientRef.current = realtime;
      client = realtime;
      // Kênh riêng tư phải có quyền trước khi tham gia. Đánh dấu ngay khi gọi, để hủy giữa chừng vẫn trả anon key
      if (tokenRef.current) {
        authed = true;
        await realtime.setAuth(tokenRef.current);
      }
      if (cancelled) return;

      channel = realtime
        .channel(topic, { config: { private: isPrivate } })
        .on('broadcast', { event }, (message) => handlerRef.current(message.payload ?? {}))
        .subscribe();
    });

    return () => {
      cancelled = true;
      if (!client) return;
      if (channel) client.removeChannel(channel);
      // Hết dùng kênh riêng (đăng xuất, đổi người) thì bỏ vé khỏi kết nối dùng chung, về lại anon key
      if (authed) client.setAuth(null);
    };
  }, [topic, event, isPrivate]);
}
