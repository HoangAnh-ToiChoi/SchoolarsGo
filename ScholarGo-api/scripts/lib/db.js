import pg from 'pg';

import { hasFlag } from './cli.js';

const LOCAL_HOSTS = ['localhost', '127.0.0.1'];

function pgHost() {
  return process.env.PG_HOST || 'localhost';
}

function isLocalHost(host = pgHost()) {
  return LOCAL_HOSTS.includes(host);
}

/** Chặn chạy nhầm lên DB thật: DB không phải localhost thì phải có --allow-remote. */
function assertRemoteAllowed() {
  const host = pgHost();
  if (isLocalHost(host) || hasFlag('allow-remote')) return;
  throw new Error(`PG_HOST là "${host}", không phải localhost. Thêm --allow-remote nếu thật sự muốn.`);
}

/** Pool từ biến PG_* (gọi loadEnv trước), đã qua rào --allow-remote. */
function createPool({ defaultPassword } = {}) {
  assertRemoteAllowed();
  return new pg.Pool({
    host: pgHost(),
    port: parseInt(process.env.PG_PORT || '5432', 10),
    database: process.env.PG_DATABASE || 'postgres',
    user: process.env.PG_USER || 'postgres',
    password: process.env.PG_PASSWORD || defaultPassword,
    // Supabase pooler dùng chứng chỉ không nằm trong kho CA mặc định của Node (giống configs/database.config.js)
    ssl: process.env.PG_SSL === 'true' ? { rejectUnauthorized: false } : false,
  });
}

export { pgHost, isLocalHost, assertRemoteAllowed, createPool };
