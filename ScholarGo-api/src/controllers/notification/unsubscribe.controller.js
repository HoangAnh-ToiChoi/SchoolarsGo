import { confirmPage, resultPage } from '~/utils/notification/unsubscribePage.js';
import preferenceService from '~/services/notification/preference.service.js';

// Ngoại lệ có chủ ý của quy ước res.success: hai route này mở thẳng từ hộp thư trong trình duyệt nên trả trang HTML, không trả JSON
class UnsubscribeController {
  async showPage(req, res) {
    return res.type('html').send(confirmPage(String(req.query.token ?? '')));
  }

  // Một bấm từ trang xác nhận hoặc POST "List-Unsubscribe=One-Click" của Gmail / Outlook (token trên URL)
  async unsubscribe(req, res) {
    const done = await preferenceService.unsubscribe(String(req.query.token ?? ''));
    return res.type('html').send(resultPage(done));
  }
}

export default new UnsubscribeController();
