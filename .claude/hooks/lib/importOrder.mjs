// Luật import của CLAUDE.md mục 2: thư viện ngoài ở trên, 1 dòng trống, rồi file trong src/ (`~/…`, `./…`).
// Hàm thuần dùng chung cho hook (báo vi phạm) và scripts/fixImportOrder.mjs (sửa code cũ) để hai bên hiểu luật y hệt.

const SOURCE = /\bfrom\s+['"]([^'"]+)['"]|^\s*import\s+['"]([^'"]+)['"]/;
const STATEMENT_END = /['"]\s*;?\s*(?:\/\/.*)?$/;

const isInternal = (source) => source.startsWith('~/') || source.startsWith('.');

// Dòng mở một câu import tĩnh; `import(` (nạp động) và `import.meta` không tính
const opensImport = (line) => /^import\b(?!\s*\(|\.)/.test(line);
const isComment = (line) => /^\s*(?:\/\/|\/\*|\*)/.test(line);

/** Câu import cuối của khối này kết thúc ở dòng nào (câu nhiều dòng `import {\n a,\n} from 'x';`). */
function statementEnd(lines, start) {
  let end = start;
  while (end < lines.length && !(SOURCE.test(lines[end]) && STATEMENT_END.test(lines[end]))) end++;
  return Math.min(end, lines.length - 1);
}

/**
 * Tách khối import đầu file. Trả { head, imports, bodyStart }:
 *   head      các dòng trước câu import đầu tiên (comment đầu file, directive)
 *   imports   [{ lines, source, internal, blankBefore }] theo thứ tự gốc; comment ngay trên câu import đi theo câu đó
 *   bodyStart chỉ số dòng đầu tiên sau khối import (gồm cả dòng trống ngăn cách)
 */
export function parseImports(content) {
  const lines = content.split('\n');
  let first = lines.findIndex(opensImport);
  if (first === -1) return { lines, head: lines, imports: [], bodyStart: lines.length };
  while (first > 0 && isComment(lines[first - 1])) first--;

  const imports = [];
  let pending = [];
  let blankBefore = false;
  let i = first;
  for (; i < lines.length; i++) {
    const line = lines[i];
    if (line.trim() === '') {
      if (pending.length) break;
      blankBefore = true;
      continue;
    }
    if (isComment(line)) {
      pending.push(line);
      continue;
    }
    if (!opensImport(line)) break;
    const end = statementEnd(lines, i);
    const statement = lines.slice(i, end + 1);
    const match = statement.join('\n').match(SOURCE);
    const source = match?.[1] ?? match?.[2] ?? '';
    imports.push({ lines: [...pending, ...statement], source, internal: isInternal(source), blankBefore });
    pending = [];
    blankBefore = false;
    i = end;
  }
  // Comment đứng sau câu import cuối thuộc về phần thân
  const bodyStart = i - pending.length;
  return { lines, head: lines.slice(0, first), imports, bodyStart };
}

/** Vi phạm luật nhóm import: [{ line, text, kind }], `line` đếm từ 1. */
export function importOrderProblems(content) {
  const { head, imports } = parseImports(content);
  const problems = [];
  let lineNo = head.length + 1;
  let seenInternal = false;
  let previous = null;
  for (const item of imports) {
    if (item.blankBefore) lineNo++;
    const start = lineNo + item.lines.findIndex((l) => opensImport(l));
    const text = item.lines.find((l) => opensImport(l)).trim();
    if (!item.internal && seenInternal) problems.push({ line: start, text, kind: 'order' });
    const groupChanges = previous && !previous.internal && item.internal;
    if (groupChanges && !item.blankBefore) problems.push({ line: start, text, kind: 'gap' });
    seenInternal ||= item.internal;
    previous = item;
    lineNo += item.lines.length;
  }
  return problems;
}

/** Sắp lại khối import: thư viện (giữ thứ tự gốc) → 1 dòng trống → nội bộ (giữ thứ tự gốc). Không đổi phần còn lại. */
export function fixImportOrder(content) {
  const { lines, head, imports, bodyStart } = parseImports(content);
  if (imports.length === 0) return content;
  const external = imports.filter((item) => !item.internal).flatMap((item) => item.lines);
  const internal = imports.filter((item) => item.internal).flatMap((item) => item.lines);
  const block = external.length && internal.length ? [...external, '', ...internal] : [...external, ...internal];
  let rest = lines.slice(bodyStart);
  while (rest.length && rest[0].trim() === '') rest = rest.slice(1);
  const body = rest.length ? ['', ...rest] : [];
  return [...head, ...block, ...body].join('\n');
}
