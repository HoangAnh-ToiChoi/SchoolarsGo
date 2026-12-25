import * as db from '~/configs/database.config.js';
import sessionModel from '~/models/auth/session.model.js';
import { createIngestion } from '~/ingestion/index.js';
import { getIngestionUseAi } from '~/configs/gemini.config.js';
import { getJsonModel } from '~/services/gemini.service.js';
import { scheduleVn } from '~/utils/scheduleVn.js';

// Không có khóa Gemini hoặc tắt AI thì module kéo học bổng chạy bằng luật thuần
function createAiModel() {
  return getIngestionUseAi() ? getJsonModel() : null;
}

const ingestionService = createIngestion({ db, aiModel: createAiModel() });
let isRunning = false;
// Lượt gần nhất của tiến trình này (đang chạy hoặc đã xong) để trang admin theo dõi. Lịch sử đầy đủ ở ingestion_runs
let lastRun = null;

/**
 * Kéo học bổng từ tất cả nguồn (module src/ingestion). Không cho hai lượt chạy chồng nhau.
 * Chỉ kéo, không báo ai: học bổng mới chờ lượt báo Chủ nhật 8:00 (jobs/notificationJobs.js).
 * incremental: chỉ bài mới / vừa sửa từ lượt thành công gần nhất của từng nguồn
 */
async function runJob({ incremental = false } = {}) {
  if (isRunning) {
    console.log('[Ingestion] Job đang chạy, bỏ qua lần này');
    return;
  }

  isRunning = true;
  lastRun = { startedAt: new Date(), finishedAt: null, error: null, sources: [] };
  console.info(`[Ingestion] Bắt đầu kéo học bổng${incremental ? ' (chỉ bài mới / vừa sửa)' : ''}...`);
  try {
    const results = await ingestionService.run({ incremental });
    lastRun.sources = results.map(toSourceSummary);
    for (const r of results) {
      console.log(`[Ingestion] ${r.source}: lấy ${r.fetched}, thêm ${r.inserted}, làm mới ${r.updated}, bỏ qua ${r.skipped}${r.error ? `, LỖI: ${r.error}` : ''}`);
    }
  } catch (e) {
    lastRun.error = e.message;
    console.error('[Ingestion] Lỗi:', e.message);
  } finally {
    lastRun.finishedAt = new Date();
    isRunning = false;
  }
}

function toSourceSummary({ source, inserted, updated, error }) {
  return { source, inserted, updated, error };
}

/**
 * Nút "Kéo học bổng ngay" ở trang admin: kéo tăng dần như lịch mỗi 2 giờ (ingest.yml), cùng luật lọc và cùng khóa với cron.
 * Không đặt tên start*: jobs/index.js tự gọi mọi hàm start* lúc mở server.
 * Một lượt mất vài phút nên chạy nền, không bắt request chờ. runJob tự bắt lỗi nên không cần .catch ở đây.
 */
function triggerIngestion() {
  if (isRunning) return { started: false };

  runJob({ incremental: true });
  return { started: true };
}

function getIngestionStatus() {
  return { isRunning, lastRun };
}

/** Tắt (không xoá) học bổng đã quá hạn. */
async function deactivateExpiredJob() {
  try {
    const count = await ingestionService.deactivateExpired();
    console.log(`[Ingestion] Đã tắt ${count} học bổng quá hạn`);
    return true;
  } catch (e) {
    console.error('[Ingestion] Lỗi khi tắt học bổng quá hạn:', e.message);
    return false;
  }
}

async function deleteOldSessionsJob() {
  try {
    const count = await sessionModel.deleteOld();
    console.log(`[Auth] Đã dọn ${count} phiên đăng nhập cũ`);
    return true;
  } catch (e) {
    console.error('[Auth] Lỗi khi dọn phiên đăng nhập:', e.message);
    return false;
  }
}

function startScrapeJob() {
  // Chủ nhật 2:00 sáng: kéo học bổng mới
  scheduleVn('0 2 * * 0', () => {
    console.log('[Ingestion] Cron trigger: Chủ nhật 2am');
    runJob();
  });

  // Mỗi đêm 3:00 sáng: tắt học bổng quá hạn
  scheduleVn('0 3 * * *', deactivateExpiredJob);
  scheduleVn('0 3 * * *', deleteOldSessionsJob);
}

export { startScrapeJob, runJob, triggerIngestion, getIngestionStatus, deactivateExpiredJob, deleteOldSessionsJob };