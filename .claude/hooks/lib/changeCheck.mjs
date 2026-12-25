// Kiểm một tập file đã đổi theo checklist CLAUDE.md. Dùng chung cho hook Stop (so với HEAD) và CI (so với nhánh gốc của PR).
// readBase(relPath) → nội dung bản gốc ('' nếu file mới); readHead(relPath) → nội dung hiện tại (null nếu đã xóa).
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { checkFile, formatFindings, newFindings } from './conventions.mjs';

const SOURCE_FILE = /^(ScholarGo-api|ScholarGo-ui)\/src\//;
const SERVICE_FILE = /^ScholarGo-api\/src\/services\/(.+)\.js$/;
// Test FE nằm ở ScholarGo-ui/tests/, cùng đường dẫn như trong src (helpers/ chỉ chứa hàm, không để file test)
const HELPER_FILE = /^ScholarGo-ui\/src\/(.+\/helpers\/)(?!index\.js$)([^/]+?)\.js$/;
const MISPLACED_TEST = /^ScholarGo-ui\/src\/.+\.test\.js$/;
const SHARED_FE_FILE = /^ScholarGo-ui\/src\/(utils|hooks)\/([^/]+?)(?<!\.test)\.js$/;
// Hạ tầng toàn app dùng trực tiếp từ main.jsx (không thuộc trang hay layout nào)
const SINGLE_USE_INFRA = new Set(['ScholarGo-ui/src/utils/sentry.js']);

export function sourceFiles(files) {
  return files.filter((f) => SOURCE_FILE.test(f));
}

/** Vi phạm quy ước mới so với bản gốc (file legacy không bị nhắc lại lỗi cũ). */
export function conventionProblems(files, { readBase, readHead }) {
  const problems = [];
  for (const relPath of files) {
    const content = readHead(relPath);
    if (content === null) continue;
    const before = checkFile(relPath, readBase(relPath));
    const added = newFindings(before, checkFile(relPath, content));
    if (added.length) problems.push(formatFindings(relPath, added));
  }
  return problems;
}

/** Service BE mới phải có test nhắc tới nó; hàm mới trong helpers/ FE phải có test cùng đường dẫn trong ScholarGo-ui/tests/ (R9). */
export function missingTestProblems(files, { readBase, readHead, testSources }) {
  const problems = [];
  for (const relPath of files) {
    const isNew = readBase(relPath) === '' && readHead(relPath) !== null;
    if (!isNew) continue;

    const service = relPath.match(SERVICE_FILE);
    if (service && !testSources.includes(`services/${service[1]}.js`)) {
      problems.push(`- ${relPath} [service-test] Service mới chưa có test trong ScholarGo-api/tests/contracts/ (đúng, đầu vào sai, không tìm thấy).`);
    }

    if (MISPLACED_TEST.test(relPath)) {
      problems.push(`- ${relPath} [test-location] Test FE đặt ở ScholarGo-ui/tests/ cùng đường dẫn như trong src, không để trong src/.`);
      continue;
    }

    const helper = relPath.match(HELPER_FILE);
    if (!helper) continue;
    const testPath = `ScholarGo-ui/tests/${helper[1]}${helper[2]}.test.js`;
    if (readHead(testPath) === null) {
      problems.push(`- ${relPath} [helper-test] R9: hàm thuần mới chưa có test ở ${testPath}.`);
    }
  }
  return problems;
}

/** R11: file mới trong ScholarGo-ui/src/utils/ hoặc hooks/ gốc phải có ≥ 2 nơi import, trừ hạ tầng gốc app. */
export function sharedScopeProblems(files, { readBase, readHead, frontendSources }) {
  if (!Array.isArray(frontendSources)) return [];
  const problems = [];
  for (const relPath of files) {
    const isNew = readBase(relPath) === '' && readHead(relPath) !== null;
    if (!isNew || SINGLE_USE_INFRA.has(relPath)) continue;

    const match = relPath.match(SHARED_FE_FILE);
    if (!match) continue;

    const [, folder, base] = match;
    const escaped = base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const aliasRe = new RegExp(`['"]~/${folder}/${escaped}(?:\\.js)?['"]`);
    const relativeRe = new RegExp(`['"]\\./${escaped}(?:\\.js)?['"]`);
    const sameFolderPrefix = `ScholarGo-ui/src/${folder}/`;

    const importers = [];
    for (const src of frontendSources) {
      if (src.relPath === relPath) continue;
      const inSameFolder = src.relPath.startsWith(sameFolderPrefix) && !src.relPath.slice(sameFolderPrefix.length).includes('/');
      if (aliasRe.test(src.content) || (inSameFolder && relativeRe.test(src.content))) {
        importers.push(src.relPath.replace(/^ScholarGo-ui\/src\//, ''));
      }
    }

    if (importers.length < 2) {
      const detail = importers.length ? ` (${importers.join(', ')})` : '';
      problems.push(
        `- ${relPath} [shared-single-use] R11: file dùng chung chỉ có ${importers.length} nơi import${detail} — chuyển về pages/<trang>/ hoặc layouts/<layout>/ (chỉ đặt ở utils/ hooks/ gốc khi ≥ 2 nơi dùng).`,
      );
    }
  }
  return problems;
}

/**
 * Đủ checklist cho tập file đã đổi (dùng chung cho Stop và CI).
 * Mỗi lần đọc bản gốc là một lần gọi `git show`; các bước kiểm cùng cần nó nên nhớ lại kết quả, mỗi file chỉ gọi git một lần.
 */
export function changedFileProblems(files, { readBase, readHead, testSources, frontendSources }) {
  const readers = { readBase: remember(readBase), readHead: remember(readHead) };
  return [
    ...conventionProblems(files, readers),
    ...missingTestProblems(files, { ...readers, testSources }),
    ...sharedScopeProblems(files, { ...readers, frontendSources }),
  ];
}

function remember(read) {
  const cache = new Map();
  return (relPath) => {
    if (!cache.has(relPath)) cache.set(relPath, read(relPath));
    return cache.get(relPath);
  };
}

/** Gộp nội dung mọi file test backend để tra service nào đã có test. */
export function readBackendTestSources(repoRoot) {
  const dir = path.join(repoRoot, 'ScholarGo-api/tests');
  try {
    return readdirSync(dir, { recursive: true })
      .filter((f) => f.endsWith('.test.js'))
      .map((f) => readFileSync(path.join(dir, f), 'utf8'))
      .join('\n');
  } catch {
    return '';
  }
}

/** Đọc mọi file nguồn non-test trong ScholarGo-ui/src để kiểm tra số nơi import cho luật R11. */
export function readFrontendSources(repoRoot) {
  const dir = path.join(repoRoot, 'ScholarGo-ui/src');
  try {
    return readdirSync(dir, { recursive: true })
      .filter((f) => /\.(js|jsx)$/.test(f) && !f.endsWith('.test.js'))
      .map((f) => ({
        relPath: `ScholarGo-ui/src/${f.replace(/\\/g, '/')}`,
        content: readFileSync(path.join(dir, f), 'utf8'),
      }));
  } catch {
    return [];
  }
}
