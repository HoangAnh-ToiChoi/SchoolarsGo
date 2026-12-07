import path from 'node:path';
import { register } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isMainThread } from 'node:worker_threads';

// Cho Node hiểu `~/` = thư mục src/ (giống alias `~/` của frontend).
// Chạy: node --import ./register.js src/server.js (các lệnh trong package.json, railway.json đã có sẵn).
// Một file làm hai việc: luồng chính đăng ký chính file này làm hook; Node chạy hook ở luồng riêng (không phải luồng chính)
// nên ở đó chỉ dùng hàm resolve bên dưới, không đăng ký lại.
const srcDir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'src');

export function resolve(specifier, context, nextResolve) {
  if (specifier.startsWith('~/')) {
    return nextResolve(pathToFileURL(path.join(srcDir, specifier.slice(2))).href, context);
  }
  return nextResolve(specifier, context);
}

if (isMainThread) register(import.meta.url);
