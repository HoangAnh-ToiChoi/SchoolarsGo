import { BEARER_AUTH, DATE_TIME, UNAUTHORIZED, envelope, jsonResponse } from './shared.js';

const ticketBody = envelope({
  type: 'object',
  properties: {
    topic: { type: 'string', example: 'user:6f1c0c1e-0000-4000-8000-000000000000' },
    token: { type: 'string', description: 'JWT ES256 ngắn hạn; FE đưa vào realtime.setAuth và mở kênh private' },
    expires_at: DATE_TIME,
  },
});

const channelPaths = {
  '/api/channels/user': {
    get: {
      summary: 'Vé nghe kênh Realtime riêng của người dùng',
      description: 'Vé sống 15 phút. Thu hồi phiên thì không xin được vé mới. Chưa có kênh hoặc chưa cấu hình khóa ký thì 404, FE tự làm mới theo chu kỳ.',
      tags: ['Channels'],
      security: BEARER_AUTH,
      responses: {
        200: jsonResponse('Vé { topic, token, expires_at }', ticketBody),
        401: UNAUTHORIZED,
        404: { description: 'CHANNEL_NOT_FOUND' },
      },
    },
  },
};

export { channelPaths };
