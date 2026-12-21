import chatAiService from '~/services/chatAi.service.js';
import chatAiTurnService from '~/services/chatAiTurn.service.js';
import { openSse } from '~/utils/sse.js';

class ChatAiController {
  async getStatus(req, res) {
    const data = await chatAiService.getStatus(req.user.id);
    return res.success(data);
  }

  // Lỗi hội thoại / lượt đang chạy ném ở startTurn, trước khi mở SSE, nên vẫn là response lỗi chuẩn
  async sendMessage(req, res) {
    const turn = await chatAiService.startTurn(req.user.id, req.body);
    const stream = openSse(res);

    await chatAiTurnService.run(turn, stream);
    stream.end();
  }

  async listConversations(req, res) {
    const data = await chatAiService.listConversations(req.user.id);
    return res.success(data);
  }

  async getConversation(req, res) {
    const data = await chatAiService.getConversation(req.user.id, req.params.id);
    return res.success(data);
  }

  async deleteConversation(req, res) {
    await chatAiService.deleteConversation(req.user.id, req.params.id);
    return res.success(null, 'Đã xóa hội thoại.');
  }

  async setConsent(req, res) {
    const data = await chatAiService.setConsent(req.user.id, req.body);
    return res.success(data);
  }
}

export default new ChatAiController();
