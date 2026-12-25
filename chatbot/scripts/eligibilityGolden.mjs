// Sinh file chuẩn cho bản Python của luật xét điều kiện (chatbot/mcp/eligibility.py) bằng luật thật của backend.
// Chạy trong ScholarGo-api/ (không cần node_modules):
//   node --import ./register.js --experimental-test-module-mocks ../chatbot/scripts/eligibilityGolden.mjs \
//     > ../chatbot/tests/fixtures/eligibilityGolden.json
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { mock } from 'node:test';

const REPO = new URL('../../', import.meta.url);
const CASES = new URL('chatbot/tests/acceptance/eligibilityCases.json', REPO);
// Mọi file có luật hoặc bảng số mà evaluate() dùng: một file đổi thì test báo phải sinh lại
const SOURCES = [
  'ScholarGo-api/src/services/eligibility/eligibility.service.js',
  'ScholarGo-api/src/constants/eligibility.js',
  'ScholarGo-api/src/constants/recommend.js',
  'ScholarGo-api/src/utils/eligibility/eligibility.js',
  'ScholarGo-api/src/utils/helpers.js',
];

const sha256 = url => createHash('sha256').update(readFileSync(url)).digest('hex');

// evaluate() không gọi DB: giả lập model chỉ để service nạp được mà không cần Supabase
for (const name of ['scholarship/scholarship', 'profile/profile']) {
  mock.module(new URL(`ScholarGo-api/src/models/${name}.model.js`, REPO).href, { defaultExport: {} });
}
const { default: eligibilityService } = await import('~/services/eligibility/eligibility.service.js');
const { toGpa4, toIelts } = await import('~/utils/eligibility/eligibility.js');

const RULES = {
  evaluate: ({ profile, scholarship, today }) => eligibilityService.evaluate(profile, scholarship, today),
  toGpa4: ({ value, scale }) => toGpa4(value, scale),
  toIelts: ({ type, score }) => toIelts(type, score),
};

const { cases } = JSON.parse(readFileSync(CASES, 'utf8'));
const golden = {
  sources: Object.fromEntries(SOURCES.map(name => [name, sha256(new URL(name, REPO))])),
  casesSha256: sha256(CASES),
  results: Object.fromEntries(cases.map(item => [item.id, RULES[item.rule](item)])),
};

process.stdout.write(`${JSON.stringify(golden, null, 2)}\n`);
