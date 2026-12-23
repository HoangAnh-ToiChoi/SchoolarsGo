/**
 * Phần dùng chung của các script chạy tay: đọc tham số dòng lệnh, nạp file env, chạy main.
 * Import tương đối, không dùng ~/: migrate.js chạy bằng `node` thường (railway.json), không có register.js.
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const BACKEND_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const DEFAULT_ENV_FILE = '.env.local';

/** Giá trị của --name=…; không truyền thì undefined. */
function argValue(name) {
  const prefix = `--${name}=`;
  const arg = process.argv.find((a) => a.startsWith(prefix));
  return arg ? arg.slice(prefix.length) : undefined;
}

function hasFlag(name) {
  return process.argv.includes(`--${name}`);
}

/** Nạp file ở --env (mặc định .env.local) trong ScholarGo-api/. Biến đã export trong shell thắng file env. */
function loadEnv() {
  const envFile = argValue('env') || DEFAULT_ENV_FILE;
  dotenv.config({ path: path.join(BACKEND_DIR, envFile) });
}

/** Chạy hàm chính của script; lỗi thì in một dòng và thoát mã 1. */
function runMain(main) {
  main().catch((error) => {
    console.error('❌ Lỗi:', error.message);
    process.exit(1);
  });
}

export { argValue, hasFlag, loadEnv, runMain };
