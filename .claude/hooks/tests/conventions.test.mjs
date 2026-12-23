import test from 'node:test';
import assert from 'node:assert/strict';

import { checkFile, newFindings } from '../lib/conventions.mjs';
import { checkGitCommand } from '../lib/gitPolicy.mjs';
import { fixImportOrder, importOrderProblems } from '../lib/importOrder.mjs';
import { fileDecision } from '../lib/filePolicy.mjs';
import {
  changedFileProblems,
  conventionProblems,
  missingTestProblems,
  sharedScopeProblems,
  sourceFiles,
} from '../lib/changeCheck.mjs';

const rules = (path, content) => checkFile(path, content).map((f) => f.rule);

test('BE: bắt select(*), require, ../, async arrow, console.log', () => {
  const src = [
    "import x from '../utils/a.js';",
    "const a = require('fs');",
    "const run = async (id) => id;",
    "console.log('x');",
    "db.from('t').select('*');",
  ].join('\n');
  const found = rules('ScholarGo-api/src/models/x.model.js', src);
  for (const r of ['parent-import', 'commonjs', 'async-arrow', 'console-log', 'select-star']) assert.ok(found.includes(r), r);
});

test('BE: controller không try và không res.json; service không gọi getSupabase', () => {
  assert.deepEqual(rules('ScholarGo-api/src/controllers/a.controller.js', 'try {\n} catch {}\nres.status(200).json({});'), [
    'controller-try',
    'controller-raw-json',
  ]);
  assert.deepEqual(rules('ScholarGo-api/src/services/a.service.js', 'const { data } = await getSupabase().from("x");'), ['service-db-client']);
  assert.deepEqual(rules('ScholarGo-api/src/controllers/response.controller.js', 'res.status(200).json({});'), []);
});

test('BE: export bản dùng chung qua biến và constructor nhận phụ thuộc bị bắt', () => {
  const src = 'class A {\n  constructor(model) {}\n}\nconst a = new A();\nexport default a;';
  assert.deepEqual(rules('ScholarGo-api/src/services/a.service.js', src), ['export-instance', 'constructor-deps']);
  assert.deepEqual(rules('ScholarGo-api/src/services/a.service.js', 'class A {}\nexport default new A();'), []);
});

test('Ngưỡng dòng theo loại file', () => {
  const lines = (n) => Array.from({ length: n }, () => 'x;').join('\n');
  assert.deepEqual(rules('ScholarGo-api/src/controllers/a.controller.js', lines(101)), ['line-limit']);
  assert.deepEqual(rules('ScholarGo-api/src/controllers/a.controller.js', lines(100)), []);
  assert.deepEqual(rules('ScholarGo-ui/src/hooks/useA.js', lines(151)), ['line-limit']);
});

test('FE: màu cứng, palette Tailwind, axios trong component, link tab mới thiếu rel', () => {
  const src = [
    "import axios from 'axios';",
    'const c = "#FF0000";',
    '<p className="text-blue-500 text-fg" />',
    '<a href={u} target="_blank">x</a>',
    'export default function A() {}',
  ].join('\n');
  const found = rules('ScholarGo-ui/src/components/a/index.jsx', src);
  for (const r of ['axios-outside-services', 'hex-color', 'tailwind-palette', 'blank-without-rel']) assert.ok(found.includes(r), r);
  assert.deepEqual(rules('ScholarGo-ui/src/components/a/index.jsx', '<a target="_blank" rel="noopener noreferrer">x</a>'), []);
});

test('FE: token dự án (neutral, brand) không bị bắt; components/ui được miễn', () => {
  assert.deepEqual(rules('ScholarGo-ui/src/components/a/index.jsx', '<p className="text-neutral-900 bg-brand-600" />'), []);
  assert.deepEqual(rules('ScholarGo-ui/src/components/ui/button.jsx', '<p className="text-blue-500" />'), []);
});

test('FE: component phải export default function, trang không import service', () => {
  assert.deepEqual(rules('ScholarGo-ui/src/pages/a/index.jsx', 'const A = () => null;\nexport default A;'), ['component-export']);
  const boundary = 'export default class B extends Component {\n  static getDerivedStateFromError() { return { hasError: true }; }\n}';
  assert.deepEqual(rules('ScholarGo-ui/src/components/common/b/index.jsx', boundary), []);
  assert.deepEqual(rules('ScholarGo-ui/src/pages/a/index.jsx', 'export default class A extends Component {}'), ['component-export']);
  assert.ok(rules('ScholarGo-ui/src/pages/a/index.jsx', "import s from '~/services/a.service';\nexport default function A() {}").includes('page-imports-service'));
});

test('FE: dangerouslySetInnerHTML phải qua sanitizeHtml', () => {
  assert.deepEqual(rules('ScholarGo-ui/src/components/a/index.jsx', 'export default function A() { return <p dangerouslySetInnerHTML={{ __html: h }} />; }'), ['xss-inner-html']);
  assert.deepEqual(rules('ScholarGo-ui/src/components/a/index.jsx', 'export default function A() { return <p dangerouslySetInnerHTML={{ __html: sanitizeHtml(h) }} />; }'), []);
});

test('newFindings chỉ giữ vi phạm do lần sửa thêm vào', () => {
  const before = checkFile('ScholarGo-api/src/models/a.model.js', "x.select('*');");
  const after = checkFile('ScholarGo-api/src/models/a.model.js', "x.select('*');\ny.select('*', { count: 1 });");
  assert.equal(newFindings(before, after).length, 1);
  assert.equal(newFindings(after, after).length, 0);
});

test('git: chặn commit trên main/dev, --no-verify, push main, force-push dev, add .env', () => {
  assert.match(checkGitCommand('git commit -m "x"', 'dev'), /dev/);
  assert.match(checkGitCommand('git commit -m "x"', 'main'), /main/);
  assert.match(checkGitCommand('git checkout dev && git commit -m x', 'feat/a'), /dev/);
  assert.match(checkGitCommand('git commit --no-verify -m x', 'feat/a'), /no-verify/);
  assert.match(checkGitCommand('git push origin main', 'feat/a'), /main/);
  assert.match(checkGitCommand('git push -f origin dev', 'feat/a'), /force/);
  assert.match(checkGitCommand('git add ScholarGo-api/.env', 'feat/a'), /\.env/);
  assert.match(checkGitCommand('git merge feat/a', 'dev'), /--no-ff/);
});

test('git: cho phép quy trình chuẩn', () => {
  assert.equal(checkGitCommand('git commit -m "feat: x"', 'feat/a'), null);
  assert.equal(checkGitCommand('git push -u origin feat/a', 'feat/a'), null);
  assert.equal(checkGitCommand('git checkout dev && git merge --no-ff feat/a && git push origin dev', 'feat/a'), null);
  assert.equal(checkGitCommand('git add ScholarGo-api/.env.example', 'feat/a'), null);
});

test('file: chặn .env và vendor/, hỏi khi sửa cấu hình lint và migration đã commit', () => {
  assert.equal(fileDecision('ScholarGo-api/.env', { existsAtHead: false }).action, 'deny');
  assert.equal(fileDecision('ScholarGo-api/.env.example', { existsAtHead: true }), null);
  assert.equal(fileDecision('vendor/ecc/README.md', { existsAtHead: true }).action, 'deny');
  assert.equal(fileDecision('ScholarGo-api/.eslintrc.cjs', { existsAtHead: true }).action, 'ask');
  assert.equal(fileDecision('ScholarGo-api/scripts/migrations/006_userSessions.sql', { existsAtHead: true }).action, 'ask');
  assert.equal(fileDecision('ScholarGo-api/scripts/migrations/009_new.sql', { existsAtHead: false }), null);
  assert.equal(fileDecision('ScholarGo-api/src/app.js', { existsAtHead: true }), null);
});

test('BE: AppError kiểu cũ và process.env trong service bị bắt', () => {
  assert.deepEqual(rules('ScholarGo-api/src/services/a.service.js', "throw AppError.notFound('x', 'X');"), ['app-error-legacy']);
  assert.deepEqual(rules('ScholarGo-api/src/services/a.service.js', "throw new AppError('Sai', 400);"), ['app-error-legacy']);
  assert.deepEqual(rules('ScholarGo-api/src/services/a.service.js', 'throw new AppError(saved.ALREADY_SAVED);'), []);
  assert.deepEqual(rules('ScholarGo-api/src/services/a.service.js', 'const k = process.env.GEMINI_API_KEY;'), ['process-env']);
  assert.deepEqual(rules('ScholarGo-api/src/configs/gemini.config.js', 'const k = process.env.GEMINI_API_KEY;'), []);
});

test('FE: [Npx], route gõ tay, try/catch rỗng, file lẻ cạnh index.jsx', () => {
  assert.deepEqual(rules('ScholarGo-ui/src/pages/a/components/b/index.jsx', 'export default function B() { return <p className="pt-[22px]" />; }'), ['arbitrary-px']);
  assert.deepEqual(rules('ScholarGo-ui/src/pages/a/index.jsx', "export default function A() { navigate('/applications'); }"), ['hardcoded-route']);
  assert.deepEqual(rules('ScholarGo-ui/src/pages/a/index.jsx', 'export default function A() { try { x(); } catch {} }'), ['empty-catch']);
  assert.deepEqual(rules('ScholarGo-ui/src/pages/a/helper.js', 'export const x = 1;'), ['loose-page-file']);
  assert.deepEqual(rules('ScholarGo-ui/src/pages/a/useThing.js', 'export function useThing() {}'), ['loose-page-file']);
  assert.deepEqual(rules('ScholarGo-ui/src/pages/a/hooks/useThing.js', 'export function useThing() {}'), []);
});

test('FE: helpers của trang được import ../constants; comment và forwardRef không bị bắt nhầm', () => {
  assert.deepEqual(rules('ScholarGo-ui/src/pages/a/helpers/getX.js', "import { A } from '../constants';"), []);
  assert.deepEqual(rules('ScholarGo-ui/src/pages/a/helpers/getX.js', "import { A } from '../../b/constants';"), ['parent-import']);
  assert.deepEqual(rules('ScholarGo-ui/src/components/common/x/index.jsx', [
    '/** Luôn có target="_blank" */',
    'const X = forwardRef(function X(p, ref) { return <a ref={ref} target="_blank" rel="noopener noreferrer" />; });',
    'export default X;',
  ].join('\n')), []);
});

// Bộ đọc giả: base = bản gốc, head = bản hiện tại (null = đã xóa)
function readersOf(base, head) {
  return { readBase: (p) => base[p] ?? '', readHead: (p) => (p in head ? head[p] : null) };
}

test('changeCheck: chỉ lấy file nguồn, chỉ báo vi phạm mới, bỏ file đã xóa', () => {
  assert.deepEqual(sourceFiles(['ScholarGo-api/src/a.js', 'docs/x.md', 'ScholarGo-ui/src/b.jsx', '.github/ci.yml']), ['ScholarGo-api/src/a.js', 'ScholarGo-ui/src/b.jsx']);
  const legacy = "console.log('cũ');";
  const readers = readersOf(
    { 'ScholarGo-api/src/models/a.model.js': legacy },
    { 'ScholarGo-api/src/models/a.model.js': `${legacy}\nconsole.log('mới');` },
  );
  const problems = conventionProblems(['ScholarGo-api/src/models/a.model.js', 'ScholarGo-api/src/models/gone.model.js'], readers);
  assert.equal(problems.length, 1);
  assert.match(problems[0], /a\.model\.js:2 \[console-log\]/);
});

test('changeCheck: service mới và helper mới phải có test; file cũ thì không bắt', () => {
  const head = {
    'ScholarGo-api/src/services/new.service.js': 'class A {}',
    'ScholarGo-api/src/services/tested.service.js': 'class B {}',
    'ScholarGo-api/src/services/old.service.js': 'class C {}',
    'ScholarGo-ui/src/pages/x/helpers/toGpa4.js': 'export default 1;',
    'ScholarGo-ui/src/pages/x/helpers/ok.js': 'export default 1;',
    'ScholarGo-ui/tests/pages/x/helpers/ok.test.js': 'test',
    'ScholarGo-ui/src/pages/x/helpers/misplaced.test.js': 'test',
  };
  const readers = readersOf({ 'ScholarGo-api/src/services/old.service.js': 'class C {}' }, head);
  const rulesFound = missingTestProblems(Object.keys(head), { ...readers, testSources: "import('~/services/tested.service.js')" })
    .map((p) => p.match(/^- (\S+) \[([\w-]+)\]/).slice(1).join(' '));
  assert.deepEqual(rulesFound, [
    'ScholarGo-api/src/services/new.service.js service-test',
    'ScholarGo-ui/src/pages/x/helpers/toGpa4.js helper-test',
    'ScholarGo-ui/src/pages/x/helpers/misplaced.test.js test-location',
  ]);
});

test('changeCheck: gộp đủ hai bước, mỗi file chỉ đọc bản gốc một lần', () => {
  const calls = [];
  const base = { 'ScholarGo-api/src/models/a.model.js': 'class A {}' };
  const head = { 'ScholarGo-api/src/models/a.model.js': "class A {}\nconsole.log('x');", 'ScholarGo-api/src/services/new.service.js': 'class B {}' };
  const readers = readersOf(base, head);
  const readBase = (p) => {
    calls.push(p);
    return readers.readBase(p);
  };
  const problems = changedFileProblems(Object.keys(head), { readBase, readHead: readers.readHead, testSources: '' });
  assert.deepEqual(problems.map((p) => p.match(/\[([\w-]+)\]/)[1]), ['console-log', 'service-test']);
  assert.deepEqual(calls, Object.keys(head));
});

test('changeCheck: R11 bắt file mới trong utils/ hooks/ gốc chỉ có < 2 nơi import; miễn demo và sentry', () => {
  const head = {
    'ScholarGo-ui/src/utils/lone.js': 'export const a = 1;',
    'ScholarGo-ui/src/hooks/useLone.js': 'export function useLone() {}',
    'ScholarGo-ui/src/utils/shared.js': 'export const b = 2;',
    'ScholarGo-ui/src/utils/demo/mock.js': 'export const d = 1;',
    'ScholarGo-ui/src/utils/sentry.js': 'export const s = 1;',
    'ScholarGo-ui/src/utils/oldLone.js': 'export const old = 1;',
  };
  const base = { 'ScholarGo-ui/src/utils/oldLone.js': 'export const old = 1;' };
  const frontendSources = [
    { relPath: 'ScholarGo-ui/src/pages/a/index.jsx', content: "import { a } from '~/utils/lone';\nimport { b } from '~/utils/shared';" },
    { relPath: 'ScholarGo-ui/src/pages/b/index.jsx', content: "import { b } from '~/utils/shared';\nimport { useLone } from '~/hooks/useLone';" },
    { relPath: 'ScholarGo-ui/src/main.jsx', content: "import { s } from '~/utils/sentry';" },
  ];
  const found = sharedScopeProblems(Object.keys(head), { ...readersOf(base, head), frontendSources })
    .map((p) => p.match(/^- (\S+) \[([\w-]+)\]/).slice(1).join(' '));
  assert.deepEqual(found, [
    'ScholarGo-ui/src/utils/lone.js shared-single-use',
    'ScholarGo-ui/src/hooks/useLone.js shared-single-use',
  ]);
});

const joinLines = (...lines) => lines.join('\n');

test('Import: thư viện trên, 1 dòng trống, rồi file trong src/; đúng thì không báo', () => {
  const ok = joinLines("import { Router } from 'express';", "import { z } from 'zod';", '', "import a from '~/a.js';", "import b from './b.js';", '', 'const x = 1;');
  assert.deepEqual(rules('ScholarGo-api/src/routes/a.routes.js', ok), []);
  assert.deepEqual(rules('ScholarGo-ui/src/pages/a/index.jsx', joinLines("import '~/index.css';", '', 'export default function A() {}')), []);
});

test('Import: thiếu dòng trống giữa hai nhóm, thư viện đứng dưới file nội bộ đều bị báo', () => {
  const noGap = joinLines("import { z } from 'zod';", "import a from '~/a.js';");
  assert.deepEqual(rules('ScholarGo-api/src/services/a.service.js', noGap), ['import-gap']);
  const wrongOrder = joinLines("import a from '~/a.js';", '', "import { z } from 'zod';");
  assert.deepEqual(rules('ScholarGo-ui/src/hooks/useA.js', wrongOrder), ['import-order']);
  assert.deepEqual(importOrderProblems(wrongOrder).map((p) => p.line), [3]);
});

test('Import: câu nhiều dòng, comment, import động và import.meta không làm sai', () => {
  const src = joinLines(
    '// đầu file',
    'import {',
    '  a,',
    '  b,',
    "} from 'lib';",
    '',
    '// comment cho import nội bộ',
    "import c from '~/c.js';",
    '',
    "const d = await import('~/d.js');",
    'const e = import.meta.url;',
  );
  assert.deepEqual(importOrderProblems(src), []);
});

test('fixImportOrder: sắp lại đúng luật, giữ comment đi theo câu, không đổi phần thân, chạy lại không đổi', () => {
  const messy = joinLines(
    "import a from '~/a.js';",
    "import { z } from 'zod';",
    '// ghi chú cho b',
    "import b from './b.js';",
    "import React from 'react';",
    '',
    '',
    'export const x = 1;',
  );
  const fixed = fixImportOrder(messy);
  const expected = joinLines(
    "import { z } from 'zod';",
    "import React from 'react';",
    '',
    "import a from '~/a.js';",
    '// ghi chú cho b',
    "import b from './b.js';",
    '',
    'export const x = 1;',
  );
  assert.equal(fixed, expected);
  assert.deepEqual(importOrderProblems(fixed), []);
  assert.equal(fixImportOrder(fixed), fixed);
});

test('Import: file legacy sai sẵn không bị nhắc lại khi sửa chỗ khác (chỉ bắt vi phạm mới)', () => {
  const before = checkFile('ScholarGo-api/src/a.js', joinLines("import a from '~/a.js';", "import { z } from 'zod';", 'const x = 1;'));
  const after = checkFile('ScholarGo-api/src/a.js', joinLines("import a from '~/a.js';", "import { z } from 'zod';", 'const x = 2;'));
  assert.deepEqual(newFindings(before, after), []);
});
