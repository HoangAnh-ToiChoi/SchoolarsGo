/**
 * Xuất học bổng (chỉ cột công khai) ra JSONL cho chatbot RAG: chatbot/ đọc file này để làm sạch, chunk, encode.
 * Nguồn tạm của Phần 1; Phần 2 thay bằng route nội bộ Express /internal/scholarships/changes, cùng định dạng dòng.
 *
 * Cách dùng (trong ScholarGo-api/):
 *   node scripts/exportScholarships.js --env=<file env LAB> --out=../chatbot/data/scholarships.jsonl
 *   ... --since=2026-12-01T00:00:00Z                     -- chỉ bản ghi updated_at sau mốc (cập nhật tăng dần)
 *   ... --env=.env.production --allow-remote             -- DB ngoài localhost
 *
 * Chỉ đọc. Xuất cả học bổng đã tắt (is_active = false) để chatbot gỡ khỏi chỉ mục.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import dotenv from 'dotenv';
import pg from 'pg';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LOCAL_HOSTS = ['localhost', '127.0.0.1'];

// Cột công khai (kế hoạch Phần 1, T5). Không có cột nào chứa dữ liệu người dùng
const TEXT_COLUMNS = [
  'id', 'slug', 'title', 'provider', 'country', 'university', 'degree', 'field_of_study', 'currency', 'coverage',
  'intake', 'language', 'summary', 'eligibility', 'requirements', 'benefits', 'application_url', 'source_url',
];
const NUMBER_COLUMNS = ['amount', 'min_gpa', 'min_ielts'];
const EXPORT_COLUMNS = [...TEXT_COLUMNS, ...NUMBER_COLUMNS, 'deadline', 'is_active', 'admin_locked_at', 'updated_at'];

// deadline là NGÀY lịch giờ VN (utils/deadline.js): xuất 'YYYY-MM-DD' bằng SQL, không để pg đổi sang Date theo múi giờ máy.
// Thời điểm xuất ISO UTC để chatbot so mốc đồng bộ không phụ thuộc múi giờ phiên kết nối.
const EXPORT_SQL = `
  SELECT ${[...TEXT_COLUMNS, ...NUMBER_COLUMNS].join(', ')}, is_active,
         to_char(deadline, 'YYYY-MM-DD') AS deadline,
         to_char(admin_locked_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS admin_locked_at,
         to_char(updated_at, 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS updated_at
  FROM scholarships
  WHERE $1::timestamp IS NULL OR updated_at > $1::timestamp
  ORDER BY updated_at, id
`;

function argValue(name) {
  const prefix = `--${name}=`;
  const arg = process.argv.find((a) => a.startsWith(prefix));
  return arg ? arg.slice(prefix.length) : undefined;
}

function hasFlag(name) {
  return process.argv.includes(`--${name}`);
}

/** Dòng DB → object xuất: đúng thứ tự cột, numeric (pg trả chuỗi) thành số, thiếu thì null. */
function toExportRow(row) {
  const out = {};
  for (const column of EXPORT_COLUMNS) {
    const value = row[column] ?? null;
    out[column] = NUMBER_COLUMNS.includes(column) && value !== null ? Number(value) : value;
  }
  return out;
}

function toJsonl(rows) {
  return rows.map((row) => JSON.stringify(toExportRow(row))).join('\n') + (rows.length ? '\n' : '');
}

/** Mốc --since phải là thời điểm hợp lệ; trả về dạng UTC không múi giờ để so với cột updated_at. */
function parseSince(since) {
  if (!since) return null;
  const time = Date.parse(since);
  if (Number.isNaN(time)) throw new Error(`--since="${since}" không phải thời điểm hợp lệ.`);
  return new Date(time).toISOString().replace('Z', '');
}

function createPool() {
  const host = process.env.PG_HOST || 'localhost';
  if (!LOCAL_HOSTS.includes(host) && !hasFlag('allow-remote')) {
    throw new Error(`PG_HOST là "${host}", không phải localhost. Thêm --allow-remote nếu thật sự muốn.`);
  }
  return new pg.Pool({
    host,
    port: parseInt(process.env.PG_PORT || '5432', 10),
    database: process.env.PG_DATABASE || 'postgres',
    user: process.env.PG_USER || 'postgres',
    password: process.env.PG_PASSWORD,
    ssl: process.env.PG_SSL === 'true' ? { rejectUnauthorized: false } : false,
  });
}

async function main() {
  // Biến đã export trong shell thắng file env (dotenv không ghi đè)
  dotenv.config({ path: path.resolve(__dirname, '..', argValue('env') || '.env.local') });
  const since = parseSince(argValue('since'));
  const out = path.resolve(argValue('out') || 'scholarships.jsonl');
  const pool = createPool();
  try {
    const { rows } = await pool.query(EXPORT_SQL, [since]);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, toJsonl(rows), 'utf8');
    console.info(`✅ Đã xuất ${rows.length} học bổng → ${out}`);
  } finally {
    await pool.end();
  }
}

// Chạy trực tiếp mới kết nối DB; test chỉ import các hàm dựng dòng
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main().catch((error) => {
    console.error('❌ Lỗi:', error.message);
    process.exit(1);
  });
}

export { EXPORT_COLUMNS, toExportRow, toJsonl, parseSince };
