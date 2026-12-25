// Chạy chat cũ (ScholarGo-api/src/services/chat/chat.service.js: regex + truy vấn DB, không LLM) trên bộ câu eval.
// stdin { rows, items, asOf } → stdout [{ id, ids, answer, kind, ms }]. Gọi từ chatbot/evaluation/rule_baseline.py.
//
// Logic chat giữ nguyên bản: chỉ thay hàm truy vấn của model bằng lọc trên bản chép scholarships ở Postgres
// local. Khác bản thật: "hôm nay" cố định = asOf; không có hồ sơ người dùng; không ghi chat_messages (gọi chat(),
// không gọi reply()); học bổng cùng hạn xếp theo id (Postgres thật không hứa thứ tự).
//
// Khác nữa, có lợi cho chat cũ: học bổng ghi nhiều bậc ("Bachelor, Master") khớp khi bậc được hỏi nằm trong đó.
// Bản thật so bằng cả chuỗi (degreeWishFilter ở backend) nên không bao giờ ra các học bổng này. Dữ liệu v1 mỗi
// dòng một bậc nên không sao, với dữ liệu v2 thì mốc so sánh sẽ thấp giả.
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';

import { CHAT_REPLY } from '~/constants/chat.js';
import chatModel from '~/models/chat/chat.model.js';
import chatService from '~/services/chat/chat.service.js';

const { rows, items, asOf } = JSON.parse(readFileSync(0, 'utf8'));
let lastIds = [];

function day(row) {
  return row.deadline ? row.deadline.slice(0, 10) : null;
}

function hasDegree(row, wanted) {
  return row.degree === 'Any' || (row.degree ?? '').split(', ').includes(wanted);
}

// Cùng điều kiện với ChatModel.findScholarships (onlyOpen, ilike, min_gpa, min_ielts), trừ bậc học
function matches(row, filters) {
  if (!row.is_active || (day(row) && day(row) < asOf)) return false;
  if (filters.country && !(row.country ?? '').toLowerCase().includes(filters.country.toLowerCase())) return false;
  if (filters.degree && !hasDegree(row, filters.degree)) return false;
  if (filters.min_gpa && row.min_gpa !== null && row.min_gpa > filters.min_gpa) return false;
  if (filters.min_ielts && row.min_ielts !== null && row.min_ielts > filters.min_ielts) return false;
  return true;
}

function byDeadline(a, b) {
  const [left, right] = [day(a) ?? '9999', day(b) ?? '9999'];
  return left.localeCompare(right) || a.id.localeCompare(b.id);
}

chatModel.findScholarships = async function findScholarships(filters, limit) {
  const found = rows.filter((row) => matches(row, filters)).sort(byDeadline).slice(0, limit);
  lastIds = found.map((row) => row.id);
  return found;
};
for (const name of ['findProfile', 'insertMessages', 'findHistory']) {
  chatModel[name] = async function forbidden() {
    throw new Error(`eval không được gọi ${name}`);
  };
}

const results = [];
for (const item of items) {
  lastIds = [];
  const history = item.history.map(({ role, content }) => ({ role, content }));
  const start = performance.now();
  const answer = await chatService.chat([...history, { role: 'user', content: item.question }]);
  const ms = Number((performance.now() - start).toFixed(3));
  const kind = { [CHAT_REPLY.guide]: 'guide', [CHAT_REPLY.notFound]: 'notFound' }[answer] ?? 'found';
  results.push({ id: item.id, ids: lastIds, answer, kind, ms });
}
process.stdout.write(JSON.stringify(results));
