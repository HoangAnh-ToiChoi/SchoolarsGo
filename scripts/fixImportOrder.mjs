// Sắp lại import theo luật CLAUDE.md mục 2 cho mọi file trong ScholarGo-api/src và ScholarGo-ui/src.
// Dùng đúng hàm của hook (.claude/hooks/lib/importOrder.mjs) để kết quả khớp với thứ máy gác kiểm.
//   node scripts/fixImportOrder.mjs          sửa tại chỗ, in số file đã đổi
//   node scripts/fixImportOrder.mjs --check  chỉ báo file còn sai, thoát mã 1 nếu có
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { fixImportOrder, importOrderProblems } from '../.claude/hooks/lib/importOrder.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE_DIRS = ['ScholarGo-api/src', 'ScholarGo-ui/src'];
const SOURCE_FILE = /\.(js|jsx)$/;

function listFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return listFiles(full);
    return SOURCE_FILE.test(name) ? [full] : [];
  });
}

// Giữ kiểu xuống dòng của từng file (repo có cả LF lẫn CRLF)
function fixFile(file, checkOnly) {
  const raw = readFileSync(file, 'utf8');
  const eol = raw.includes('\r\n') ? '\r\n' : '\n';
  const content = raw.replace(/\r\n/g, '\n');
  if (importOrderProblems(content).length === 0) return false;
  if (!checkOnly) writeFileSync(file, fixImportOrder(content).replace(/\n/g, eol));
  return true;
}

const checkOnly = process.argv.includes('--check');
const files = SOURCE_DIRS.flatMap((dir) => listFiles(path.join(ROOT, dir)));
const changed = files.filter((file) => fixFile(file, checkOnly));
for (const file of changed) console.log(path.relative(ROOT, file).replace(/\\/g, '/'));
console.log(`${checkOnly ? 'Còn sai' : 'Đã sắp lại'}: ${changed.length}/${files.length} file`);
if (checkOnly && changed.length) process.exitCode = 1;
