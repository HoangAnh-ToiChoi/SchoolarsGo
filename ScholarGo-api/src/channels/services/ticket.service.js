import jwt from 'jsonwebtoken';

import channelModel from '~/channels/models/channel.model.js';
import {
  REALTIME_ALGORITHM, REALTIME_AUDIENCE, REALTIME_ROLE, REALTIME_TOKEN_TTL_MS, USER_TOPIC_PREFIX,
} from '~/channels/constants/channel.js';
import { getRealtimeSigningKey } from '~/configs/supabase.js';
import { AppError, channel } from '~/constants/errors.js';

class TicketService {
  /**
   * Vé nghe kênh riêng của người dùng. Tín hiệu không mang dữ liệu: FE nhận xong gọi lại API.
   * Gọi sau `auth` nên phiên đã được kiểm; thiếu khóa hoặc chưa có kênh thì FE rơi về tự làm mới theo chu kỳ.
   */
  async issue(userId) {
    const signingKey = getRealtimeSigningKey();
    if (!signingKey) throw new AppError(channel.NOT_FOUND);

    const userTopic = await channelModel.findUserTopic(userId);
    if (!userTopic) throw new AppError(channel.NOT_FOUND);

    const topic = `${USER_TOPIC_PREFIX}${userTopic}`;
    // exp tính theo giây; expires_at lấy từ chính exp để FE và Supabase thấy cùng một mốc
    const exp = Math.floor((Date.now() + REALTIME_TOKEN_TTL_MS) / 1000);
    const token = this.#sign({ userId, topic, exp, signingKey });
    const expiresAt = new Date(exp * 1000).toISOString();

    return { topic, token, expires_at: expiresAt };
  }

  // Lưu ý: role 'authenticated' khiến vé cũng gọi được PostgREST/Storage của Supabase. Bảng public phải bật RLS
  // và không cấp quyền cho authenticated (docs/realtimeChannels/plan.md, mục "Thứ tự triển khai" bước 4).
  // Policy RLS trên realtime.messages so `topic` trong vé với tên kênh đang nghe (migration 022)
  #sign({ userId, topic, exp, signingKey }) {
    const claims = { sub: userId, topic, role: REALTIME_ROLE, exp };
    const options = { algorithm: REALTIME_ALGORITHM, keyid: signingKey.keyId, audience: REALTIME_AUDIENCE };

    return jwt.sign(claims, signingKey.privateKey, options);
  }
}

export default new TicketService();
