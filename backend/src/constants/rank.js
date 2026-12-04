// Hằng số gọi dịch vụ AI xếp hạng (docs/rankContract.md, ai/app/schemas.py)

// Giới hạn của hợp đồng: tối đa 200 items / candidates mỗi lần, text 2.000 ký tự, experience / bio 1.000 ký tự
const RANK_MAX_ITEMS = 200;
const RANK_TEXT_MAX = 2000;
const RANK_PROFILE_TEXT_MAX = 1000;
// Ghép title + summary + field_of_study thành text gửi AI (giống contracts/rank/rankRequest.json)
const RANK_TEXT_SEPARATOR = ' · ';
const RANK_ANY_DEGREE = 'Any';

// Nguồn kết quả, trả ở meta.source để FE / người đọc log biết AI có chạy không
const RANK_SOURCE = Object.freeze({ AI: 'ai', RULES: 'rules' });

// Gợi ý: số ứng viên đầu bảng (theo luật) gửi AI chấm lại, vừa một lô
const RECOMMEND_RANK_POOL = 200;

// Học bổng tương tự: số kết quả, số ứng viên gửi AI, cache trong bộ nhớ theo id
const SIMILAR_LIMIT = 6;
const SIMILAR_CANDIDATE_LIMIT = 200;
const SIMILAR_CACHE_MS = 60 * 60 * 1000;
// Kết quả dự phòng theo luật (AI đang lỗi) giữ ngắn hơn: AI hồi lại thì sớm có kết quả AI
const SIMILAR_RULES_CACHE_MS = 5 * 60 * 1000;
const SIMILAR_CACHE_MAX = 500;

export {
  RANK_MAX_ITEMS, RANK_TEXT_MAX, RANK_PROFILE_TEXT_MAX, RANK_TEXT_SEPARATOR, RANK_ANY_DEGREE, RANK_SOURCE,
  RECOMMEND_RANK_POOL, SIMILAR_LIMIT, SIMILAR_CANDIDATE_LIMIT, SIMILAR_CACHE_MS, SIMILAR_RULES_CACHE_MS, SIMILAR_CACHE_MAX,
};
