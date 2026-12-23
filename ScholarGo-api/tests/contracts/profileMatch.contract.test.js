import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

import { mockService, srcUrl } from './helpers/mockService.js';

// Thông báo mức 2 (B10): bỏ học bổng không đủ điều kiện / đã báo ở mức 1, AI chấm phần còn lại, ghi new_match
// cho điểm ≥ ngưỡng, tối đa 5 / người / tuần. AI tắt hoặc lỗi thì bỏ qua, không làm hỏng lượt.
// eligibility.service dùng bản thật (evaluate là hàm thuần).
const profileMatchModelRef = mockService(srcUrl('models/profileMatch.model.js'));
const alertMatchModelRef = mockService(srcUrl('models/alertMatch.model.js'));
const notificationModelRef = mockService(srcUrl('models/notification.model.js'));
const rankClientRef = mockService(srcUrl('services/rankClient.js'));

const { default: profileMatchService } = await import('~/services/profileMatch.service.js');

const NOW = new Date('2026-12-15T03:00:00Z');
const profile = (userId) => ({ user_id: userId, gpa: 3.0, target_degree: 'Master' });
const SCHOLARSHIPS = [
  { id: 'hop', title: 'Hợp', degree: 'Master', min_gpa: null },
  { id: 'thap-diem', title: 'Điểm AI thấp', degree: 'Master', min_gpa: null },
  { id: 'khong-du-gpa', title: 'Cần GPA 3.8', degree: 'Master', min_gpa: 3.8 },
  { id: 'da-bao', title: 'Đã báo mức 1', degree: 'Master', min_gpa: null },
];

let inserted;
let touched;
let rankCalls;
let rankReply;
beforeEach(() => {
  inserted = [];
  touched = [];
  rankCalls = [];
  rankReply = (items) => ({
    model: 'mock',
    results: items.map(item => ({
      id: item.id,
      score: item.id === 'thap-diem' ? 0.1 : 0.8,
      reasons: [{ kind: 'field', text: `Lý do ${item.id}` }],
    })),
  });
  profileMatchModelRef.current = {
    async findOptedInProfiles() {
      return [profile('u1')];
    },
    async findUsedSince() {
      return [];
    },
    async findScholarships(ids) {
      return SCHOLARSHIPS.filter(s => ids.includes(s.id));
    },
    async touchMatched(userIds, matchedAt) {
      touched.push(...userIds.map(userId => ({ userId, matchedAt })));
    },
  };
  alertMatchModelRef.current = {
    async findNotifiedPairs() {
      return [{ user_id: 'u1', scholarship_id: 'da-bao' }];
    },
  };
  notificationModelRef.current = {
    async insertIgnoreDuplicates(rows) {
      inserted.push(...rows);
    },
  };
  rankClientRef.current = {
    isEnabled() {
      return true;
    },
    async rank(rankProfile, items, options) {
      rankCalls.push({ rankProfile, items, options });
      return rankReply(items);
    },
  };
});

const allIds = SCHOLARSHIPS.map(s => s.id);

test('ghi new_match mức 2 cho học bổng đủ điều kiện, chưa báo, điểm AI ≥ ngưỡng; ghi mốc đã xét', async () => {
  const count = await profileMatchService.notify(allIds, NOW);

  assert.equal(count, 1);
  assert.deepEqual(rankCalls[0].items.map(item => item.id), ['hop', 'thap-diem']);
  assert.equal(rankCalls[0].options.limit, 5);
  assert.deepEqual(inserted, [{
    user_id: 'u1', type: 'new_match', scholarship_id: 'hop', milestone: 0, match_level: 2, match_reasons: ['Lý do hop'], match_score: 0.8,
  }]);
  assert.deepEqual(touched, [{ userId: 'u1', matchedAt: NOW.toISOString() }]);
});

test('không gửi tên / email / user_id cho AI', async () => {
  profileMatchModelRef.current.findOptedInProfiles = async function findOptedInProfiles() {
    return [{ ...profile('u1'), full_name: 'Nguyễn A', email: 'a@b.com' }];
  };
  await profileMatchService.notify(allIds, NOW);
  const sent = JSON.stringify(rankCalls[0].rankProfile);
  assert.ok(!sent.includes('u1') && !sent.includes('Nguyễn') && !sent.includes('a@b.com'));
});

test('đã đủ 5 thông báo mức 2 trong tuần: không gọi AI cho người đó', async () => {
  profileMatchModelRef.current.findUsedSince = async function findUsedSince() {
    return Array.from({ length: 5 }, () => ({ user_id: 'u1' }));
  };
  assert.equal(await profileMatchService.notify(allIds, NOW), 0);
  assert.equal(rankCalls.length, 0);
});

test('AI tắt hoặc không có học bổng: trả 0, không đọc DB', async () => {
  let reads = 0;
  profileMatchModelRef.current.findOptedInProfiles = async function findOptedInProfiles() {
    reads += 1;
    return [];
  };
  assert.equal(await profileMatchService.notify([], NOW), 0);
  rankClientRef.current.isEnabled = () => false;
  assert.equal(await profileMatchService.notify(allIds, NOW), 0);
  assert.equal(reads, 0);
});

test('không có hồ sơ nào bật (không tìm thấy): trả 0, không gọi AI', async () => {
  profileMatchModelRef.current.findOptedInProfiles = async function findOptedInProfiles() {
    return [];
  };
  assert.equal(await profileMatchService.notify(allIds, NOW), 0);
  assert.equal(rankCalls.length, 0);
});

test('AI lỗi giữa chừng: giữ dòng đã chấm, dừng lượt, hồ sơ lỗi không ghi mốc', async () => {
  const profiles = Array.from({ length: 7 }, (_, index) => profile(`u${index}`));
  profileMatchModelRef.current.findOptedInProfiles = async function findOptedInProfiles() {
    return profiles;
  };
  alertMatchModelRef.current.findNotifiedPairs = async function findNotifiedPairs() {
    return [];
  };
  let call = 0;
  rankClientRef.current.rank = async function rank(rankProfile, items) {
    call += 1;
    return call === 2 ? null : rankReply(items);
  };

  const count = await profileMatchService.notify(['hop'], NOW);
  // Nhóm đầu 5 hồ sơ chạy song song, hồ sơ thứ 2 lỗi → dừng trước nhóm sau
  assert.equal(count, 4);
  assert.equal(touched.length, 4);
  assert.ok(!touched.some(entry => entry.userId === 'u1'));
  assert.equal(call, 5);
});
