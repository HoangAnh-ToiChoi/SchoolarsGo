import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';

export const REPO_ROOT = process.env.CLAUDE_PROJECT_DIR || process.cwd();

/** Đọc JSON mà Claude Code gửi vào stdin của hook. */
export function readHookInput() {
  try {
    return JSON.parse(readFileSync(0, 'utf8') || '{}');
  } catch {
    return {};
  }
}

export function git(args) {
  try {
    return execFileSync('git', args, { cwd: REPO_ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return '';
  }
}

export function toRelPath(filePath) {
  return path.relative(REPO_ROOT, path.resolve(REPO_ROOT, filePath)).split(path.sep).join('/');
}

// Thư mục đã đổi tên (12/2026): bản gốc trước lần đổi vẫn nằm ở tên cũ
const OLD_FOLDERS = [['ScholarGo-api/', 'backend/'], ['ScholarGo-ui/', 'frontend/']];

function toOldPath(relPath) {
  const rename = OLD_FOLDERS.find(([current]) => relPath.startsWith(current));
  return rename ? relPath.replace(rename[0], rename[1]) : null;
}

/** Nội dung file ở một commit, tìm cả ở tên thư mục cũ; không có thì rỗng. */
export function readAtCommit(commit, relPath) {
  const content = git(['show', `${commit}:${relPath}`]);
  const oldPath = toOldPath(relPath);
  if (content || !oldPath) return content;
  return git(['show', `${commit}:${oldPath}`]);
}

/** Nội dung file ở HEAD; file mới thì rỗng. */
export function readAtHead(relPath) {
  return readAtCommit('HEAD', relPath);
}

/** Đường dẫn hiện tại của các file đã đổi nội dung; file chỉ đổi chỗ (R100) hoặc đã xóa thì bỏ qua. */
export function changedPaths(diffArgs) {
  const rows = git(['diff', '--name-status', '-M', ...diffArgs]).split('\n').filter(Boolean);
  return rows
    .map((row) => row.split('\t'))
    .filter(([status]) => status !== 'R100' && status !== 'D')
    .map((cells) => cells.at(-1));
}

export function readWorking(relPath) {
  try {
    return readFileSync(path.join(REPO_ROOT, relPath), 'utf8');
  } catch {
    return null;
  }
}

/** File đã sửa so với HEAD + file mới chưa track. */
export function changedFiles() {
  const tracked = changedPaths(['HEAD']);
  const untracked = git(['ls-files', '--others', '--exclude-standard']).split('\n');
  return [...new Set([...tracked, ...untracked])].filter(Boolean);
}

export function emit(obj) {
  process.stdout.write(JSON.stringify(obj));
}
