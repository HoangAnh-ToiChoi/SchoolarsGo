import { AppError, scholarship as scholarshipErrors } from '~/constants/errors.js';
import { FOR_YOU_DEFAULT_LIMIT } from '~/constants/forYou.js';
import { EXPIRING_SAVED_DAYS } from '~/constants/scholarship.js';
import { addDays, vnToday } from '~/utils/deadline.js';
import savedModel from '~/models/saved/saved.model.js';
import scholarshipModel from '~/models/scholarship/scholarship.model.js';
import forYouService from '~/services/forYou/forYou.service.js';
import interactionService from '~/services/interaction/interaction.service.js';

const PAGE_SIZE = 20;
const MAX_LIMIT = 50;
const COUNTRIES_TTL_MS = 10 * 60 * 1000; // 10 minutes

class ScholarshipService {
  #countriesCache = null;
  #countriesCachedAt = 0;

  // Người đã đăng nhập tìm "Nhật" → tín hiệu cho forYou. Ghi lỗi chỉ mất một tín hiệu, không làm hỏng danh sách
  async #recordSearch(userId, search) {
    if (!userId || !search) return;
    await interactionService.recordSearch(userId, search).catch(() => null);
  }

  #guardFound(entity) {
    if (!entity) throw new AppError(scholarshipErrors.NOT_FOUND);
  }

  // Trang chi tiết nhận id (UUID) hoặc slug (chữ thường, số, gạch ngang — xem migration 004)
  #parseIdOrSlug(value) {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value || '');
    const isSlug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value || '') && value.length <= 120;
    if (!isUuid && !isSlug) throw new AppError(scholarshipErrors.INVALID_ID);

    return { isUuid };
  }

  async getAll(filters = {}, userId = null) {
    const page = Math.max(1, Number(filters.page) || 1);
    const limit = Math.min(MAX_LIMIT, Math.max(1, Number(filters.limit) || PAGE_SIZE));
    const offset = (page - 1) * limit;

    const isPersonalized = Boolean(userId) && filters.personalized === 'true';
    const [{ data, total, extraMeta }] = await Promise.all([
      isPersonalized
        ? this.#findPersonalized(filters, limit, offset, userId)
        : scholarshipModel.findAll(filters, limit, offset, userId),
      this.#recordSearch(userId, filters.search),
    ]);
    const totalPages = Math.ceil(total / limit);

    return {
      data,
      meta: { page, limit, total, totalPages, ...extraMeta },
    };
  }

  // Trang Khám phá trong một lần gọi: danh sách đã xếp + số học bổng đã lưu sắp hết hạn cho banner
  async #findPersonalized(filters, limit, offset, userId) {
    const today = vnToday();
    const dayAfterWindow = addDays(today, EXPIRING_SAVED_DAYS + 1);

    const [list, expiringSaved] = await Promise.all([
      this.#listForYouFirst(filters, limit, offset, userId),
      savedModel.countByDeadline(userId, today, dayAfterWindow),
    ]);
    return { ...list, extraMeta: { expiring_saved: expiringSaved } };
  }

  /** Học bổng hợp nhất đứng đầu, hết thì nối danh sách thường; học bổng đã ở phần đầu không hiện lại ở trang nào. */
  async #listForYouFirst(filters, limit, offset, userId) {
    // Trang đầu: hai phần chạy song song. `limit` dòng đầu bỏ đi phần trùng vẫn đủ lấp trang
    if (offset === 0) {
      const [picks, list] = await Promise.all([
        this.#pickForYou(filters, userId),
        scholarshipModel.findAll(filters, limit, 0, userId),
      ]);
      const pickedIds = new Set(picks.map(item => item.id));
      const rest = list.data.filter(item => !pickedIds.has(item.id));
      return { data: [...picks, ...rest].slice(0, limit), total: list.total };
    }

    // Trang sau: phải biết phần đầu gồm những gì mới tính được danh sách thường bắt đầu từ dòng nào
    const picks = await this.#pickForYou(filters, userId);
    const pickedIds = picks.map(item => item.id);
    const restOffset = Math.max(0, offset - picks.length);
    const list = await scholarshipModel.findAll(filters, limit, restOffset, userId, pickedIds);
    return { data: [...picks.slice(offset), ...list.data].slice(0, limit), total: list.total + picks.length };
  }

  // Chấm điểm lỗi thì vẫn còn danh sách thường, không làm hỏng cả trang
  async #pickForYou(filters, userId) {
    try {
      const { items } = await forYouService.getForYou(userId, { ...filters, limit: FOR_YOU_DEFAULT_LIMIT });
      return items;
    } catch (error) {
      console.error('[scholarships] Không xếp được học bổng hợp người dùng:', error.message);
      return [];
    }
  }

  async getFeatured() {
    return scholarshipModel.findFeatured();
  }

  async getCountries() {
    const now = Date.now();
    if (this.#countriesCache && now - this.#countriesCachedAt < COUNTRIES_TTL_MS) {
      return this.#countriesCache;
    }

    const result = await scholarshipModel.findCountries();
    this.#countriesCache = result;
    this.#countriesCachedAt = now;

    return result;
  }

  async getById(idOrSlug, userId = null) {
    const kind = this.#parseIdOrSlug(idOrSlug);
    const scholarship = await scholarshipModel.findByIdOrSlug(idOrSlug, kind, userId);
    this.#guardFound(scholarship);

    return scholarship;
  }
}

export default new ScholarshipService();