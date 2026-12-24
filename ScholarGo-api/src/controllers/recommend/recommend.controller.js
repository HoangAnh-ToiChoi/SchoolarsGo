import recommendService from '~/services/recommend/recommend.service.js';
import { RANK_SOURCE } from '~/constants/rank.js';

class RecommendController {
  async recommend(req, res) {
    const data = await recommendService.recommend(req.user.id, req.body.top_n);
    // Cả danh sách cùng một nguồn chấm (AI hoặc luật dự phòng): ghi ra meta để FE / log biết AI có chạy
    const source = data[0]?.match_source ?? RANK_SOURCE.RULES;
    return res.success(data, 'OK', { source });
  }
}

export default new RecommendController();
