// Phương án 0: 5 học bổng đầu theo RecommendService thật của backend, model giả lập đọc từ ai/data/snapshot.json.
// Chạy trong ScholarGo-api/ (không cần node_modules):
//   node --import ./register.js --experimental-test-module-mocks ../ai/experiments/rulesTop5.mjs > ../ai/data/rulesTop5.json
import { readFileSync } from 'node:fs';
import { mock } from 'node:test';

const REPO = new URL('../../', import.meta.url);
const TOP = 5;
const snapshot = JSON.parse(readFileSync(new URL('ai/data/snapshot.json', REPO), 'utf8'));

// Điểm có tính số ngày còn lại: chấm như đang ở ngày chụp, chạy lại hôm khác vẫn ra kết quả cũ. 05:00 UTC là trưa ở VN
mock.timers.enable({ apis: ['Date'], now: new Date(`${snapshot.takenOn}T05:00:00Z`) });

// Backend so đúng một bậc: cột nhiều bậc được đổi thành bậc mục tiêu nếu có chứa nó (spec 4.6)
function toBackendRow(row, targetDegree) {
  const degrees = (row.degree ?? '').split(', ');
  const degree = degrees.includes(targetDegree) ? targetDegree : row.degree;
  // Bậc học của bản v2 được coi là đáng tin (spec Q1)
  return { ...row, degree, degree_source: 'category', eligible_nationalities: null, max_age: null };
}

// Backend đọc chứng chỉ ở hai chỗ: `certificates` để xét điều kiện, `english_level` để chấm điểm
function toBackendProfile({ columns }) {
  const [certificate] = columns.certificates;
  return { ...columns, english_level: certificate ? `${certificate.type} ${certificate.score}` : null };
}

// Cùng thứ tự với findCandidates: điểm bằng nhau thì hạn gần hơn đứng trước
function byDeadline(left, right) {
  return (left.deadline ?? '9999').localeCompare(right.deadline ?? '9999') || left.id.localeCompare(right.id);
}

let current;
const recommendModel = {
  findProfileByUserId: async function findProfileByUserId() { return toBackendProfile(current); },
  findCandidates: async function findCandidates() {
    return current.candidates.map(id => toBackendRow(snapshot.rows[id], current.columns.target_degree)).sort(byDeadline);
  },
  findByIds: async function findByIds(ids) { return ids.map(id => ({ id })); },
};
mock.module(new URL('ScholarGo-api/src/models/recommend/recommend.model.js', REPO).href, { defaultExport: recommendModel });
for (const name of ['models/scholarship/scholarship.model', 'models/profile/profile.model', 'services/recommend/rankClient']) {
  mock.module(new URL(`ScholarGo-api/src/${name}.js`, REPO).href, { defaultExport: {} });
}
const { default: recommendService } = await import('~/services/recommend/recommend.service.js');

const top5 = {};
for (const [id, profile] of Object.entries(snapshot.profiles)) {
  current = profile;
  const ranked = await recommendService.recommend('snapshot', TOP);
  top5[id] = ranked.map(item => item.scholarship.id);
}
process.stdout.write(`${JSON.stringify(top5, null, 2)}\n`);
