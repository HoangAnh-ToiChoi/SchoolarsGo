import { randomUUID } from 'node:crypto';

import { getRankConfig } from '~/configs/rank.config.js';
import { RANK_MAX_ITEMS } from '~/constants/rank.js';
import { rankResponseSchema, similarResponseSchema } from '~/validations/rank.validation.js';

/**
 * Chỗ duy nhất BE biết dịch vụ AI (docs/rankContract.md). Mọi hàm trả `null` khi AI tắt, quá giờ, HTTP lỗi
 * hoặc response sai hợp đồng: nơi gọi dùng cách chấm theo luật (phương án 0), người dùng không thấy lỗi.
 */
class RankClient {
  isEnabled() {
    return getRankConfig().enabled;
  }

  /** items đã dựng bằng toRankItem(..., { withRequirements: true }). Trả { model, results, skipped } hoặc null. */
  async rank(profile, items, { limit, explain = true }) {
    const parts = this.#chunk(items);
    const bodies = parts.map(part => ({ profile, items: part, options: { limit: Math.min(limit, part.length), explain } }));

    return this.#runParts('/v1/rank', bodies, rankResponseSchema, limit);
  }

  /** item, candidates đã dựng bằng toRankItem(...). Trả { model, results } hoặc null. */
  async similar(item, candidates, { limit }) {
    const parts = this.#chunk(candidates);
    const bodies = parts.map(part => ({ item, candidates: part, options: { limit: Math.min(limit, part.length) } }));

    return this.#runParts('/v1/similar', bodies, similarResponseSchema, limit);
  }

  // Hợp đồng nhận tối đa 200 mục mỗi lần: chia lô, gửi song song, gộp theo điểm. Một lô lỗi thì coi như AI lỗi
  async #runParts(path, bodies, schema, limit) {
    const config = getRankConfig();
    if (!config.enabled || bodies.length === 0) return null;

    const responses = await Promise.all(bodies.map(body => this.#post(config, path, body, schema)));
    if (responses.includes(null)) {
      this.#wake(config);
      return null;
    }

    const sentIds = new Set(bodies.flatMap(body => (body.items ?? body.candidates).map(item => item.id)));
    return this.#merge(responses, limit, sentIds);
  }

  // Chỉ nhận id đã gửi đi, mỗi id một lần: AI lỗi / bị thay không chèn được học bổng lạ vào gợi ý hay thông báo
  #merge(responses, limit, sentIds) {
    const seen = new Set();
    const results = responses.flatMap(response => response.results).filter(result => {
      if (!sentIds.has(result.id) || seen.has(result.id)) return false;
      seen.add(result.id);
      return true;
    });
    const sorted = results.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
    const skipped = responses.flatMap(response => response.skipped ?? []);

    return { model: responses[0].model, results: sorted.slice(0, limit), skipped };
  }

  // try/catch có chủ ý: lỗi mạng / quá giờ có cách xử lý tiếp là trả null cho nơi gọi dùng dự phòng
  async #post(config, path, body, schema) {
    try {
      const response = await fetch(`${config.url}${path}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-internal-key': config.key, 'x-request-id': randomUUID() },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(config.timeoutMs),
        // Không theo redirect: header x-internal-key không được đi sang host khác
        redirect: 'error',
      });
      if (!response.ok) return this.#fail(path, `HTTP ${response.status}`);

      const json = await response.json();
      const parsed = schema.safeParse(json);
      return parsed.success ? parsed.data : this.#fail(path, 'response sai hợp đồng');
    } catch (err) {
      return this.#fail(path, err.name === 'TimeoutError' ? 'quá giờ' : err.message);
    }
  }

  // Chỉ ghi đường dẫn + lý do, không ghi body (có dữ liệu hồ sơ)
  #fail(path, reason) {
    console.warn(`[Rank] ${path} lỗi (${reason}), dùng cách chấm theo luật`);
    return null;
  }

  // Space ngủ thì request đầu chậm: gọi /health không chờ để lần sau AI đã thức
  #wake(config) {
    const healthUrl = `${config.url}/health`;
    // Đánh thức thất bại cũng không sao: lần gọi sau vẫn có dự phòng
    fetch(healthUrl, { signal: AbortSignal.timeout(config.timeoutMs) }).catch(() => null);
  }

  #chunk(items) {
    const parts = [];
    for (let start = 0; start < items.length; start += RANK_MAX_ITEMS) {
      parts.push(items.slice(start, start + RANK_MAX_ITEMS));
    }

    return parts;
  }
}

export default new RankClient();
