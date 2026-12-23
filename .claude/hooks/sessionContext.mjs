// SessionStart: nạp bối cảnh ngắn về nhánh và môi trường để Claude theo đúng quy trình ngay từ đầu.
import { existsSync } from 'node:fs';
import path from 'node:path';
import { git, REPO_ROOT } from './lib/hookIo.mjs';

const branch = git(['branch', '--show-current']) || '(detached)';
// Repo của nhóm có thể là upstream (khi origin là fork cá nhân) nên tra upstream trước
const devRef = ['upstream/dev', 'origin/dev', 'dev'].find((ref) => git(['rev-parse', '--verify', '--quiet', ref]) !== '');
// Hook đọc luật từ chính nhánh đang làm: nhánh cũ thiếu luật mới mà CI (chạy bản đã merge với dev) lại có
const harnessBehind = devRef ? Number(git(['rev-list', '--count', `HEAD..${devRef}`, '--', '.claude/hooks', '.claude/settings.json']) || 0) : 0;
const missingDeps = ['ScholarGo-api', 'ScholarGo-ui'].filter((d) => !existsSync(path.join(REPO_ROOT, d, 'node_modules')));
const dirty = git(['status', '--porcelain']).split('\n').filter(Boolean).length;

const notes = [`Nhánh hiện tại: ${branch}${dirty ? ` (${dirty} file chưa commit)` : ''}.`];
if (['main', 'dev'].includes(branch)) {
  notes.push(`Đang ở "${branch}": trước khi sửa code phải tạo nhánh feat/… fix/… refactor/… docs/… từ dev.`);
}
if (!devRef) notes.push('Chưa thấy nhánh dev ở local/origin/upstream: hỏi người dùng nhánh gốc trước khi tạo nhánh hoặc merge.');
if (harnessBehind) {
  notes.push(`Nhánh thiếu ${harnessBehind} commit sửa luật harness đã có trên ${devRef}: hook đang kiểm theo luật cũ, CI sẽ kiểm theo luật mới → merge ${devRef} vào nhánh trước khi làm tiếp.`);
}
if (missingDeps.length) notes.push(`Chưa cài node_modules ở: ${missingDeps.join(', ')} → chạy \`npm ci\` trước khi lint/build/test.`);
notes.push('Quy ước: CLAUDE.md. Lệnh harness: /verify, /review-diff, /new-endpoint, /new-page, /new-migration, /ship-dev (xem docs/harness.md).');

process.stdout.write(notes.join('\n'));
