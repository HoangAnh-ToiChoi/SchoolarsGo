import * as database from '~/configs/database.config.js';
import { AUDIT_ACTION, AUDIT_TARGET } from '~/constants/audit.js';
import { WRITABLE_COLUMNS } from '~/constants/scholarship.js';
import { AppError, scholarship as scholarshipErrors } from '~/constants/errors.js';
import auditLogModel from '~/models/auditLog.model.js';
import { openDeadlineSql } from '~/utils/deadline.js';
import { buildWhere, toLikePattern } from '~/utils/sqlFilter.js';
import { toOffset } from '~/utils/pagination.js';

const LIST_COLUMNS = `id, title, provider, country, degree, coverage, TO_CHAR(deadline, 'YYYY-MM-DD') AS deadline,
  is_featured, is_active, source, source_url`;
const DETAIL_COLUMNS = `${LIST_COLUMNS}, field_of_study, amount, currency, language, summary, requirements, min_gpa, min_ielts,
  eligible_nationalities, max_age`;

// Điều kiện viết sẵn theo từng trạng thái; khóa đã qua z.enum
const STATUS_CONDITION = Object.freeze({
  open: `is_active AND ${openDeadlineSql()}`,
  expired: `is_active AND NOT ${openDeadlineSql()}`,
  hidden: 'NOT is_active',
});

class ScholarshipModel {
  async findPage({ status, search, page, limit }) {
    const pattern = search && toLikePattern(search);
    const { where, params } = buildWhere([
      [status && true, p => `${STATUS_CONDITION[status]} AND ${p}::boolean`],
      [pattern, p => `(title ILIKE ${p} OR provider ILIKE ${p} OR country ILIKE ${p})`],
    ]);
    const next = params.length + 1;
    const [count, scholarships] = await Promise.all([
      database.queryOne(`SELECT COUNT(*)::int AS total FROM scholarships ${where}`, params),
      database.query(
        `SELECT ${LIST_COLUMNS} FROM scholarships ${where}
         ORDER BY created_at DESC, id LIMIT $${next} OFFSET $${next + 1}`,
        [...params, limit, toOffset({ page, limit })]
      ),
    ]);
    return { rows: scholarships.rows, total: count.total };
  }

  findById(id) {
    return database.queryOne(`SELECT ${DETAIL_COLUMNS} FROM scholarships WHERE id = $1`, [id]);
  }

  create(record, actor) {
    const columns = this.#assertColumns(record);
    const placeholders = columns.map((_, index) => `$${index + 1}`);

    return this.#writeWithLog(actor, AUDIT_ACTION.SCHOLARSHIP_CREATED, {}, {
      text: `INSERT INTO scholarships (${columns.join(', ')}) VALUES (${placeholders.join(', ')}) RETURNING ${DETAIL_COLUMNS}`,
      params: Object.values(record),
    });
  }

  // admin_locked_at: bộ kéo học bổng không ghi đè dòng admin đã sửa (migration 014)
  update(id, record, actor) {
    const columns = this.#assertColumns(record);
    const assignments = columns.map((column, index) => this.#assignment(column, index, columns));
    const details = { fields: columns.filter(column => column !== 'degree_source') };

    return this.#writeWithLog(actor, AUDIT_ACTION.SCHOLARSHIP_UPDATED, details, {
      text: `UPDATE scholarships SET ${assignments.join(', ')}, updated_at = now(), admin_locked_at = now()
             WHERE id = $${columns.length + 1} AND is_active RETURNING ${DETAIL_COLUMNS}`,
      params: [...Object.values(record), id],
    });
  }

  setFeatured(id, isFeatured, actor) {
    return this.#writeWithLog(actor, AUDIT_ACTION.SCHOLARSHIP_FEATURED, { featured: isFeatured }, {
      text: `UPDATE scholarships SET is_featured = $1, updated_at = now()
             WHERE id = $2 AND is_active RETURNING ${LIST_COLUMNS}`,
      params: [isFeatured, id],
    });
  }

  // Xóa mềm: ẩn khỏi web sinh viên, đơn ứng tuyển cũ vẫn còn học bổng để hiện
  hide(id, actor) {
    return this.#writeWithLog(actor, AUDIT_ACTION.SCHOLARSHIP_DELETED, {}, {
      text: `UPDATE scholarships SET is_active = false, updated_at = now(), admin_locked_at = now()
             WHERE id = $1 AND is_active RETURNING ${LIST_COLUMNS}`,
      params: [id],
    });
  }

  #assertColumns(record) {
    const columns = Object.keys(record);
    const unknown = columns.find(column => !WRITABLE_COLUMNS.includes(column));
    if (unknown) throw new AppError(scholarshipErrors.unknownColumn(unknown));
    return columns;
  }

  // Form sửa luôn gửi lại bậc học đang có: chỉ ghi nguồn "admin xác nhận" khi bậc thật sự đổi.
  // Trong SET, cột degree còn là giá trị cũ. Ép kiểu vì một tham số vừa gán vừa so thì Postgres báo 42P08
  #assignment(column, index, columns) {
    const value = `$${index + 1}`;
    const degreeIndex = columns.indexOf('degree');
    if (column !== 'degree_source' || degreeIndex === -1) return `${column} = ${value}`;

    return `degree_source = CASE WHEN degree IS DISTINCT FROM $${degreeIndex + 1}::varchar THEN ${value} ELSE degree_source END`;
  }

  /** Chạy một câu ghi và dòng nhật ký trong cùng transaction. Trả dòng đã ghi, undefined khi không có dòng nào khớp. */
  #writeWithLog(actor, action, details, statement) {
    return database.runInTransaction(client => this.#writeWithLogIn(client, actor, action, details, statement));
  }

  async #writeWithLogIn(client, actor, action, details, statement) {
    const { rows } = await client.query(statement.text, statement.params);
    const scholarship = rows[0];
    if (!scholarship) return undefined;

    const target = { targetType: AUDIT_TARGET.SCHOLARSHIP, targetId: scholarship.id, targetLabel: scholarship.title };
    await auditLogModel.insert(client, { actor, action, details, ...target });
    return scholarship;
  }
}

export default new ScholarshipModel();
