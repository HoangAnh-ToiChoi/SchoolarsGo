import { UNKNOWN_COUNTRY } from '~/constants/scholarshipVocabulary.js';
import { isDeadlineOpen } from '~/utils/deadline.js';
import { cleanName } from './provider.js';
import { keepOldField } from './requirements.js';
import { UNKNOWN_PROVIDER } from './toRow.js';

/**
 * BƯỚC 7 — Ghi vào bảng `scholarships` (câu SQL nằm ở store.js).
 *
 *   saveRows(store, rows)  quyết định từng dòng:
 *                            admin đã sửa / ẩn (admin_locked_at)          → BỎ QUA, không bao giờ bật lại hay ghi đè (R08)
 *                            đã có bài cùng link                          → LÀM MỚI (hạn nộp, điểm, trạng thái, nước, đơn vị cấp, ngành)
 *                            cùng khoá, dòng cũ đã quá hạn (kỳ năm trước) → LÀM MỚI THEO KỲ (link, tiêu đề, hạn mới)
 *                            cùng khoá, dòng cũ còn hạn                   → BỎ QUA (trang khác đã đăng, trang ưu tiên hơn thắng)
 *                            chưa có                                      → THÊM MỚI
 */

// existing.deadline là ngày 'YYYY-MM-DD' (store.findExisting): hôm nay là ngày hạn thì dòng cũ vẫn còn hạn
function isExpired(existing, now) {
  return !isDeadlineOpen(existing.deadline, now);
}

/** Một dòng đã kéo về đi vào nhánh nào: insert | update | renew | skip. */
function decide(row, { byUrl, byKey }, now) {
  const sameUrl = byUrl.get(row.source_url);
  if (sameUrl) return sameUrl.admin_locked_at ? { action: 'skip' } : { action: 'update', old: sameUrl };

  const sameKey = row.dedup_key ? byKey.get(row.dedup_key) : null;
  if (!sameKey) return { action: 'insert' };
  if (sameKey.admin_locked_at || !isExpired(sameKey, now)) return { action: 'skip' };
  return { action: 'renew', old: sameKey };
}

/**
 * Hạn nộp, nước, đơn vị cấp, ngành của dòng làm mới. Lần này không đọc ra (AI lỗi, hết hạn mức) thì giữ giá trị cũ,
 * trừ khi giá trị cũ là câu cụt mà luật bây giờ không nhận. Tên đơn vị chỉ đoán từ tiêu đề cũng không thắng tên cũ dùng được. Bài nêu nhiều nước thì bỏ nước đã chọn đại trước đây.
 */
function refreshInfo(row, old, now) {
  const isGuess = row.provider === UNKNOWN_PROVIDER || row.provider_guessed;
  const hasCountry = row.country !== UNKNOWN_COUNTRY || row.country_multiple;
  const deadline = row.deadline_checked === false ? old.deadline ?? null : row.deadline;
  const closing = { deadline, is_active: isDeadlineOpen(deadline, now) };
  if (row.refresh_only) return { ...closing, country: old.country, provider: old.provider, field_of_study: old.field_of_study };

  return {
    ...closing,
    country: hasCountry ? row.country : old.country ?? row.country,
    provider: isGuess ? cleanName(old.provider) ?? row.provider : row.provider,
    field_of_study: row.field_of_study ?? keepOldField(old.field_of_study),
  };
}

function indexExisting(existing) {
  const byUrl = new Map(existing.filter((e) => e.source_url).map((e) => [e.source_url, e]));
  const byKey = new Map(existing.filter((e) => e.dedup_key).map((e) => [e.dedup_key, e]));
  return { byUrl, byKey };
}

/** Chia cả lô vào các nhánh ghi; chưa đụng DB. */
function planRows(rows, index, now) {
  const toInsert = [];
  const toUpdate = [];
  const toRenew = [];
  const renewedIds = new Set();
  const renewTitles = new Set();
  let skipped = 0;

  for (const row of rows) {
    const { action, old } = decide(row, index, now);
    if (row.refresh_only && action !== 'update') continue; // bài đã hết hạn: chỉ để sửa hạn của dòng đang có
    // Hai bài cùng khoá trong một lô chỉ làm mới dòng cũ một lần (bài của trang ưu tiên hơn đứng trước)
    const renewTwice = action === 'renew' && renewedIds.has(old.id);
    if (action === 'insert') toInsert.push(row);
    else if (action === 'update') toUpdate.push({ ...row, ...refreshInfo(row, old, now), id: old.id });
    else if (action === 'renew' && !renewTwice) {
      // Hai dòng làm mới cùng tiêu đề trong một lô: dòng sau giữ tiêu đề cũ (title UNIQUE, cả câu UPDATE sẽ lỗi)
      const title = renewTitles.has(row.title) ? null : row.title;
      // Kỳ mới thì hạn cũ đã qua, không giữ lại
      toRenew.push({ ...row, ...refreshInfo({ ...row, deadline_checked: true }, old, now), id: old.id, title });
      renewedIds.add(old.id);
      renewTitles.add(row.title);
    } else skipped++;
  }

  return { toInsert, toUpdate, toRenew, skipped };
}

async function saveRows(store, rows, { dryRun = false, now = new Date() } = {}) {
  if (rows.length === 0) return { inserted: 0, updated: 0, skipped: 0 };

  const existing = await store.findExisting({
    dedupKeys: rows.map((r) => r.dedup_key).filter(Boolean),
    sourceUrls: rows.map((r) => r.source_url),
  });
  const { toInsert, toUpdate, toRenew, skipped } = planRows(rows, indexExisting(existing), now);

  const updatedCount = toUpdate.length + toRenew.length;
  if (dryRun) return { inserted: toInsert.length, updated: updatedCount, skipped };

  const inserted = await store.insertMany(toInsert);
  const updated = await store.updateMany(toUpdate);
  const renewed = await store.renewMany(toRenew);
  // insertMany bỏ qua dòng trùng khoá duy nhất trong DB; update/renew không ghi dòng vừa bị admin khóa → tính vào "bỏ qua"
  const notWritten = (toInsert.length - inserted) + (updatedCount - updated - renewed);
  return { inserted, updated: updated + renewed, skipped: skipped + notWritten };
}

export { saveRows };
