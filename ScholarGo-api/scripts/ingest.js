/**
 * Kéo học bổng từ các nguồn bên ngoài (module src/ingestion).
 *
 * Cách dùng (trong ScholarGo-api/):
 *   node scripts/ingest.js --env=.env.production --allow-remote --dry-run          -- chạy thử tất cả nguồn, không ghi DB
 *   node scripts/ingest.js --env=.env.production --allow-remote --source=scholars4dev --dry-run
 *   node scripts/ingest.js --env=.env.production --allow-remote                    -- kéo thật
 *   node scripts/ingest.js --allow-remote --incremental                        -- chỉ bài mới / vừa sửa (GitHub Actions mỗi 2 giờ)
 *
 * Tuỳ chọn:
 *   --source=a,b    chỉ chạy các nguồn này (mặc định: tất cả)
 *   --limit=N       mỗi nguồn chỉ lấy tối đa N bài (để thử nhanh; kéo thật kèm --limit vẫn dời mốc tăng dần → nên dùng với --dry-run)
 *   --incremental   chỉ lấy bài đăng mới hoặc vừa sửa từ lượt thành công gần nhất của từng nguồn
 *   --no-ai         không dùng Gemini (mặc định tự dùng khi có GEMINI_API_KEY)
 *   --verbose       in thêm ví dụ bài được nhận / bị loại
 *   --alerts        kéo xong thì báo học bổng mới cho người theo dõi (cần SUPABASE_* cùng dự án với PG_*)
 *   --env=FILE      file .env (mặc định .env, tức DB local)
 *   --allow-remote  bắt buộc khi DB không phải localhost
 */

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const argValue = (name) => (process.argv.find((a) => a.startsWith(`--${name}=`)) || '').split('=').slice(1).join('=');
const hasFlag = (name) => process.argv.includes(`--${name}`);

// Nạp .env gốc (chứa GEMINI_API_KEY...) rồi để --env (ví dụ .env.production) ghi đè các biến PG_*
const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '..', '.env.local') });
if (argValue('env')) dotenv.config({ path: path.resolve(__dirname, '..', argValue('env')), override: true });

// Nạp động sau dotenv.config: database.config tạo Pool từ biến PG_* ngay lúc import
const db = await import('../src/configs/database.config.js');
const { createIngestion, sourceNames } = await import('../src/ingestion/index.js');
const { RULES: RULE_NAMES } = await import('../src/ingestion/filter.js');

async function buildAiModel() {
  const { getIngestionUseAi, getGeminiApiKey } = await import('../src/configs/gemini.config.js');
  if (hasFlag('no-ai') || !getIngestionUseAi()) return null;
  if (!getGeminiApiKey()) {
    console.warn('⚠️  Chưa có GEMINI_API_KEY nên chỉ dùng luật chữ (không có AI). Điền khoá vào ScholarGo-api/.env.local để bật.');
    return null;
  }
  console.log('🤖 Gemini bật: dùng để điền nước, bậc học, đơn vị cấp, hạn nộp còn thiếu.');
  const { getJsonModel } = await import('../src/services/gemini.service.js');
  return getJsonModel();
}

function printResult(stats, verbose) {
  const rejected = Object.entries(stats.rejected)
    .map(([rule, n]) => `${rule} ${RULE_NAMES[rule]}: ${n}`)
    .join(' | ') || 'không có';
  console.log(`\n── ${stats.source} ${'─'.repeat(Math.max(0, 50 - stats.source.length))}`);
  if (stats.error) console.log(`   ❌ Lỗi: ${stats.error}`);
  if (stats.modifiedAfter) console.log(`   Tăng dần từ  : ${stats.modifiedAfter.toISOString()}`);
  console.log(`   Lấy về        : ${stats.fetched}`);
  console.log(`   Bị loại       : ${rejected}`);
  console.log(`   Trùng trong lượt: ${stats.duplicateInRun}`);
  console.log(`   Đạt           : ${stats.passed}`);
  console.log(`   ${stats.dryRun ? 'Sẽ thêm' : 'Đã thêm'}       : ${stats.inserted}   làm mới: ${stats.updated}   bỏ qua (đã có): ${stats.skipped}`);

  if (!verbose) return;
  console.log('   Ví dụ bài được nhận:');
  for (const row of stats.samples) {
    const deadline = row.deadline ? row.deadline.toISOString().slice(0, 10) : 'chưa rõ hạn';
    console.log(`     [${String(row.relevance_score).padStart(3)}] ${row.title.slice(0, 60)} | ${row.country} | ${row.degree} | ${deadline}`);
  }
  for (const [rule, titles] of Object.entries(stats.rejectedSamples)) {
    console.log(`   Ví dụ bị loại ${rule}:`);
    titles.forEach((t) => console.log(`     - ${t}`));
  }
}

// Không tự chạy: PG_* trỏ một DB mà SUPABASE_* trỏ DB khác (vd. --env=.env.production) thì thông báo ghi nhầm chỗ
async function notifyAlerts() {
  const { hasSupabaseConfig } = await import('../src/configs/supabase.js');
  if (!hasSupabaseConfig()) {
    console.warn('⚠️  Chưa có SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY: bỏ qua bước báo, cron trên server sẽ báo bù.');
    return;
  }
  const { default: alertMatchService } = await import('../src/services/alertMatch.service.js');
  const { checked, notified } = await alertMatchService.notifyNewScholarships();
  console.log(`🔔 Đã xét ${checked} học bổng mới, tạo ${notified} thông báo.`);
}

async function main() {
  const host = process.env.PG_HOST || 'localhost';
  const dryRun = hasFlag('dry-run');
  if (!['localhost', '127.0.0.1'].includes(host) && !hasFlag('allow-remote')) {
    console.error(`❌ PG_HOST là "${host}", không phải localhost. Thêm --allow-remote nếu thật sự muốn.`);
    process.exit(1);
  }

  const only = argValue('source') ? argValue('source').split(',') : [];
  const limit = argValue('limit') ? Number(argValue('limit')) : Infinity;
  console.log(`🌐 Kéo học bổng → ${process.env.PG_DATABASE}@${host}  (nguồn: ${only.join(', ') || sourceNames().join(', ')})`);

  const ingestion = createIngestion({ db, aiModel: await buildAiModel(), logger: { info: console.log, warn: console.warn, error: console.error } });
  const results = await ingestion.run({ only, dryRun, limit, incremental: hasFlag('incremental') });
  results.forEach((r) => printResult(r, hasFlag('verbose')));

  const total = results.reduce((acc, r) => ({ inserted: acc.inserted + r.inserted, updated: acc.updated + r.updated }), { inserted: 0, updated: 0 });
  console.log(`\n${dryRun ? '🔎 Chạy thử xong' : '✅ Xong'}. ${dryRun ? 'Sẽ thêm' : 'Đã thêm'} ${total.inserted}, làm mới ${total.updated}.`);
  if (results.some((r) => r.error)) process.exitCode = 1;
  if (hasFlag('alerts') && !dryRun) await notifyAlerts();
}

main()
  .catch((error) => {
    console.error('❌ Lỗi:', error.message);
    process.exitCode = 1;
  })
  .finally(() => db.pool?.end?.());
