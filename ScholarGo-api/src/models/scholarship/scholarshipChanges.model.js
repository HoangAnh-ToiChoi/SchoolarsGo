import { query } from '~/configs/database.config.js';
import { SCHOLARSHIP_NUMBER_COLUMNS, SCHOLARSHIP_TEXT_COLUMNS } from '~/constants/internal.js';

const PLAIN_COLUMNS = [...SCHOLARSHIP_TEXT_COLUMNS, ...SCHOLARSHIP_NUMBER_COLUMNS].join(', ');

// Giống scripts/exportScholarships.js: deadline là NGÀY lịch giờ VN ('YYYY-MM-DD'), thời điểm ISO UTC.
// cursor_at giữ tới micro giây để con trỏ trang (updated_at, id) không bỏ sót bản ghi cùng giây.
// ORDER BY phải ghi rõ tên bảng: viết trần thì Postgres hiểu là cột kết quả cùng tên (chữ, cắt tới giây), lệch với con trỏ
// Lấy cả học bổng đã tắt (is_active = false) để chatbot gỡ khỏi chỉ mục. Index: idx_scholarships_updated_id (027)
const CHANGES_SQL = `
  SELECT ${PLAIN_COLUMNS}, is_active,
         to_char(deadline, 'YYYY-MM-DD') AS deadline,
         to_char(admin_locked_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS admin_locked_at,
         to_char(updated_at, 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS updated_at,
         to_char(updated_at, 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS cursor_at
  FROM scholarships
  WHERE $1::timestamptz IS NULL
     OR updated_at > ($1::timestamptz AT TIME ZONE 'UTC')
     OR (updated_at = ($1::timestamptz AT TIME ZONE 'UTC') AND id > $2::uuid)
  ORDER BY scholarships.updated_at, scholarships.id
  LIMIT $3
`;

class ScholarshipChangesModel {
  // Cột updated_at là timestamp không múi giờ lưu giờ UTC: Postgres đổi mốc có múi giờ về UTC, giữ đủ micro giây
  // (Date của JS chỉ tới mili giây: con trỏ trang sẽ lặp lại các dòng cùng mili giây)
  async findChanges({ since, afterId, limit }) {
    const { rows } = await query(CHANGES_SQL, [since, afterId, limit]);
    return rows;
  }
}

export default new ScholarshipChangesModel();
