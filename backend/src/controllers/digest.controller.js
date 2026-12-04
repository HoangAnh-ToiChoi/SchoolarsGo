import weeklyDigestService from '~/services/weeklyDigest.service.js';
import { confirmPage, resultPage } from '~/utils/unsubscribePage.js';

// Ngoại lệ có chủ ý của quy ước res.success: hai route này mở thẳng từ hộp thư trong trình duyệt nên trả trang HTML, không trả JSON
class DigestController {
  async unsubscribePage(req, res) {
    return res.type('html').send(confirmPage(String(req.query.token ?? '')));
  }

  // Một bấm từ trang xác nhận hoặc POST "List-Unsubscribe=One-Click" của Gmail / Outlook (token trên URL)
  async unsubscribe(req, res) {
    const done = await weeklyDigestService.unsubscribe(String(req.query.token ?? ''));
    return res.type('html').send(resultPage(done));
  }
}

export default new DigestController();
