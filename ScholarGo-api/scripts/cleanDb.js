/**
 * Dọn DB local — xoá dữ liệu cũ, giữ tài khoản admin.
 *
 * Cách dùng (trong ScholarGo-api/):
 *   node scripts/cleanDb.js                                  -- local: chỉ ĐẾM
 *   node scripts/cleanDb.js --yes                            -- local: xoá thật
 *
 *   Supabase Cloud (đọc kết nối từ ScholarGo-api/.env.production):
 *   node scripts/cleanDb.js --env=.env.production --allow-remote                           -- chỉ ĐẾM
 *   node scripts/cleanDb.js --env=.env.production --allow-remote --confirm=<PG_HOST> --yes -- xoá thật
 *
 * DB không phải localhost thì phải có --allow-remote, và muốn xoá thật phải gõ lại đúng
 * tên host ở --confirm để không dọn nhầm. Nhớ backup trước (xem scripts/README.md).
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { argValue, hasFlag, loadEnv, runMain } from './lib/cli.js';
import { createPool, isLocalHost, pgHost } from './lib/db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Mật khẩu của DB local trong docker-compose cũ
const LOCAL_PASSWORD = 'scholarsgo_password';
const TABLES = ['users', 'profiles', 'scholarships', 'applications', 'saved_scholarships', 'documents', 'chat_messages'];

async function countAll(client) {
  const result = {};
  for (const table of TABLES) {
    const exists = await client.query('SELECT to_regclass($1) AS t', [`public.${table}`]);
    result[table] = exists.rows[0].t ? Number((await client.query(`SELECT count(*) FROM ${table}`)).rows[0].count) : '(không có bảng)';
  }
  return result;
}

async function main() {
  loadEnv();
  const pool = createPool({ defaultPassword: LOCAL_PASSWORD });
  const host = pgHost();
  const execute = hasFlag('yes');
  if (execute && !isLocalHost(host) && argValue('confirm') !== host) {
    throw new Error(`Xoá trên DB từ xa cần gõ lại host: --confirm=${host}`);
  }

  const client = await pool.connect();
  try {
    console.log(`🗄  DB: ${process.env.PG_DATABASE}@${host}\n`);
    console.log('Trước khi dọn:');
    console.table(await countAll(client));

    if (!execute) {
      console.log('\nChế độ đếm. Thêm --yes để xoá thật.');
      return;
    }

    await client.query(fs.readFileSync(path.join(__dirname, 'cleanDb.sql'), 'utf8'));
    console.log('\n✅ Đã dọn. Sau khi dọn:');
    console.table(await countAll(client));
  } finally {
    client.release();
    await pool.end();
  }
}

runMain(main);
