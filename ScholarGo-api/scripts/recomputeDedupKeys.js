/**
 * Tính lại scholarships.dedup_key theo công thức mới của ingestion/toRow.js (Đợt 2, R09: bỏ dấu, giữ đuôi phân biệt
 * sau " - ", tiêu đề chung chung → NULL). Không chạy thì lượt kéo đầu tiên sau deploy có thể thêm bản trùng cho
 * học bổng mà khóa cũ và khóa mới khác nhau.
 *
 * Cách dùng (trong ScholarGo-api/), mặc định chỉ in thay đổi, không ghi:
 *   node --import ./register.js scripts/recomputeDedupKeys.js --env=<file env>
 *   node --import ./register.js scripts/recomputeDedupKeys.js --env=.env.production --allow-remote --apply
 *
 * Khóa mới trùng khóa của dòng khác (cột dedup_key UNIQUE) thì giữ khóa cũ và báo ra để xem tay.
 */
import { dedupKey } from '~/ingestion/toRow.js';
import { hasFlag, loadEnv, runMain } from './lib/cli.js';
import { createPool } from './lib/db.js';

/** Dòng cần đổi khóa, bỏ những dòng mà khóa mới đụng khóa đang có hoặc đụng nhau. */
function planChanges(rows) {
  const taken = new Set(rows.map((r) => r.dedup_key).filter(Boolean));
  const changes = [];
  const conflicts = [];
  for (const row of rows) {
    const next = dedupKey(row.title);
    if (next === row.dedup_key) continue;
    if (next && taken.has(next)) {
      conflicts.push({ ...row, next });
      continue;
    }
    taken.delete(row.dedup_key);
    if (next) taken.add(next);
    changes.push({ id: row.id, title: row.title, from: row.dedup_key, to: next });
  }
  return { changes, conflicts };
}

async function apply(pool, changes) {
  if (changes.length === 0) return 0;
  const { rowCount } = await pool.query(
    `UPDATE scholarships AS s SET dedup_key = u.key
       FROM unnest($1::uuid[], $2::text[]) AS u(id, key)
      WHERE s.id = u.id`,
    [changes.map((c) => c.id), changes.map((c) => c.to)]
  );
  return rowCount;
}

async function main() {
  loadEnv();
  const pool = createPool();
  try {
    const { rows } = await pool.query('SELECT id, title, dedup_key FROM scholarships WHERE dedup_key IS NOT NULL ORDER BY created_at');
    const { changes, conflicts } = planChanges(rows);
    for (const c of changes) console.info(`  ${c.from} → ${c.to ?? 'NULL'}   (${c.title})`);
    for (const c of conflicts) console.warn(`  ! giữ ${c.dedup_key}: khóa mới ${c.next} đã có ở dòng khác (${c.title})`);
    const written = hasFlag('apply') ? await apply(pool, changes) : 0;
    const mode = hasFlag('apply') ? `đã ghi ${written}` : 'chạy thử, thêm --apply để ghi';
    console.info(`🔑 ${rows.length} dòng có khóa, ${changes.length} đổi, ${conflicts.length} trùng (${mode})`);
  } finally {
    await pool.end();
  }
}

runMain(main);
