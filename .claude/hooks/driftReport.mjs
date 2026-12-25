// Quét định kỳ: TOÀN BỘ ScholarGo-api/src + ScholarGo-ui/src theo cùng luật với hook Stop / CI, kể cả lỗi cũ.
// Hook và CI chỉ bắt vi phạm mới; lỗi cũ còn sót và code lệch dần được gom ở đây để dọn từng ít một.
// In báo cáo Markdown ra stdout. Exit 1 khi còn vi phạm (workflow drift.yml dùng để mở / cập nhật issue).
// Chạy tay ở gốc repo: node .claude/hooks/driftReport.mjs
import { changedFileProblems, readBackendTestSources, readFrontendSources, sourceFiles } from './lib/changeCheck.mjs';
import { git, readWorking, REPO_ROOT } from './lib/hookIo.mjs';

const files = sourceFiles(git(['ls-files', 'ScholarGo-api/src', 'ScholarGo-ui/src']).split('\n'));
// Bản gốc rỗng: mọi vi phạm đều tính là "mới", service nào cũng phải có test và utils/hooks gốc phải đạt R11
const problems = changedFileProblems(files, {
  readBase: () => '',
  readHead: readWorking,
  testSources: readBackendTestSources(REPO_ROOT),
  frontendSources: readFrontendSources(REPO_ROOT),
});
const findings = problems.flatMap((block) => block.split('\n')).filter((line) => line.startsWith('- '));

const byRule = new Map();
for (const line of findings) {
  const rule = line.match(/\[([\w-]+)\]/)?.[1] ?? 'khác';
  byRule.set(rule, [...(byRule.get(rule) ?? []), line]);
}

const commit = git(['rev-parse', '--short', 'HEAD']);
const report = [
  `Quét ${files.length} file nguồn ở \`${commit}\`: **${findings.length} vi phạm** trong ${problems.length} file.`,
  '',
  'Luật ở `.claude/hooks/lib/conventions.mjs` (cùng luật với hook Stop và CI). Dọn bằng nhánh `fix/…` nhỏ; sửa xong, lần quét sau tự cập nhật / đóng issue này.',
];

if (findings.length) {
  report.push('', '| Luật | Số chỗ |', '|---|---|');
  const sorted = [...byRule].sort((a, b) => b[1].length - a[1].length);
  for (const [rule, lines] of sorted) report.push(`| \`${rule}\` | ${lines.length} |`);
  for (const [rule, lines] of sorted) report.push('', `### \`${rule}\``, '', ...lines);
}

process.stdout.write(`${report.join('\n')}\n`);
process.exit(findings.length ? 1 : 0);
