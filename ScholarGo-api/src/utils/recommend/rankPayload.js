import { createHash } from 'node:crypto';

import {
  RANK_TEXT_MAX, RANK_PROFILE_TEXT_MAX, RANK_TEXT_SEPARATOR, RANK_ANY_DEGREE,
} from '~/constants/rank.js';
import { toGpa4, certificateKey } from '~/utils/eligibility/eligibility.js';
import removeContactInfo from '~/utils/cv/removeContactInfo.js';

// Dựng request cho dịch vụ AI (docs/rankContract.md). Dùng chung: gợi ý (B9), học bổng tương tự (B13), thông báo mức 2 (B10).
// Không bao giờ gửi tên, email, user_id: chỉ các trường dưới đây.

function lowerOrNull(value) {
  const text = String(value ?? '').trim();
  return text ? text.toLowerCase() : null;
}

function degreeOrNull(value) {
  if (!value || value === RANK_ANY_DEGREE) return null;
  return lowerOrNull(value);
}

function positiveOrUndefined(value) {
  const number = Number(value);
  return number > 0 ? number : undefined;
}

// experience / bio có thể chứa email, SĐT: xóa trước rồi mới cắt cho vừa hợp đồng
function privateText(value) {
  if (!value) return null;
  const cleaned = removeContactInfo(String(value));
  const trimmed = cleaned.trim();
  return trimmed ? trimmed.slice(0, RANK_PROFILE_TEXT_MAX) : null;
}

function toRankCertificates(certificates) {
  const list = Array.isArray(certificates) ? certificates : [];
  const scored = list.filter(certificate => Number.isFinite(Number(certificate?.score)));

  return scored.map(certificate => ({
    type: certificateKey(certificate.type) ?? lowerOrNull(certificate.type),
    score: Number(certificate.score),
  }));
}

/** Hồ sơ (cột của bảng profiles) → `profile` của /v1/rank. */
function toRankProfile(profile) {
  return {
    current: { degree: degreeOrNull(profile.current_degree), field: lowerOrNull(profile.major) },
    target: {
      degree: degreeOrNull(profile.target_degree),
      field: lowerOrNull(profile.target_major),
      country: profile.target_country || null,
      intake: profile.target_intake || null,
    },
    gpa4: toGpa4(profile.gpa),
    nationality: profile.nationality || null,
    birthYear: positiveOrUndefined(profile.birth_year) ?? null,
    certificates: toRankCertificates(profile.certificates),
    experience: privateText(profile.experience),
    bio: privateText(profile.bio),
  };
}

function rankText(scholarship) {
  const parts = [scholarship.title, scholarship.summary, scholarship.field_of_study];
  const joined = parts.filter(Boolean).join(RANK_TEXT_SEPARATOR);
  return joined.slice(0, RANK_TEXT_MAX);
}

function toRequirements(scholarship) {
  const degree = degreeOrNull(scholarship.degree);
  const requirements = {
    minGpa4: positiveOrUndefined(scholarship.min_gpa),
    minIelts: positiveOrUndefined(scholarship.min_ielts),
  };
  if (degree) requirements.degrees = [degree];

  return requirements;
}

/** Học bổng → `item` của /v1/similar; `withRequirements` thêm yêu cầu cho /v1/rank. contentHash là sha256 của đúng `text`. */
function toRankItem(scholarship, { withRequirements = false } = {}) {
  const text = rankText(scholarship);
  const contentHash = createHash('sha256').update(text).digest('hex');
  const item = { id: scholarship.id, contentHash, title: scholarship.title, text };
  if (withRequirements) item.requirements = toRequirements(scholarship);

  return item;
}

export { toRankProfile, toRankItem };
