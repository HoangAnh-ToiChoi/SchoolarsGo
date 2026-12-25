import { SCHOLARSHIP_EXPORT_COLUMNS, SCHOLARSHIP_NUMBER_COLUMNS } from '~/constants/internal.js';
import scholarshipChangesModel from '~/models/scholarship/scholarshipChanges.model.js';

const NUMBER_COLUMNS = new Set(SCHOLARSHIP_NUMBER_COLUMNS);

// Học bổng thay đổi cho laptop chatbot (cli syncDb): mỗi dòng cùng định dạng một dòng JSONL của exportScholarships.js
class ScholarshipChangesService {
  /** Trả { items, next }; next = { since, afterId } cho trang sau, null khi đã hết. */
  async listChanges({ since, afterId, limit }) {
    const rows = await scholarshipChangesModel.findChanges({
      since: since ?? null,
      afterId: afterId ?? null,
      limit,
    });

    const items = rows.map(row => this.#toExportRow(row));
    const last = rows.at(-1);
    const next = rows.length === limit ? { since: last.cursor_at, afterId: last.id } : null;
    return { items, next };
  }

  // Đúng thứ tự cột; numeric (pg trả chuỗi) thành số; thiếu thì null; bỏ cursor_at
  #toExportRow(row) {
    const entries = SCHOLARSHIP_EXPORT_COLUMNS.map(column => [column, this.#value(column, row[column])]);
    return Object.fromEntries(entries);
  }

  #value(column, value) {
    if (value === null || value === undefined) return null;
    return NUMBER_COLUMNS.has(column) ? Number(value) : value;
  }
}

export default new ScholarshipChangesService();
