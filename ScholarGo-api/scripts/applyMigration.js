/**
 * Chạy một file migration trong scripts/migrations/.
 *
 * Cách dùng (trong ScholarGo-api/):
 *   node scripts/applyMigration.js --file=003_ingestion.sql                                  -- DB local
 *   node scripts/applyMigration.js --file=003_ingestion.sql --env=.env.production --allow-remote  -- Supabase Cloud
 *
 * Các file migration viết dạng idempotent (IF NOT EXISTS) nên chạy lại nhiều lần không sao.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { argValue, loadEnv, runMain } from './lib/cli.js';
import { createPool, pgHost } from './lib/db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function main() {
  loadEnv();
  const file = argValue('file');
  if (!file) throw new Error('Thiếu --file=<tên file trong scripts/migrations>');
  const sqlPath = path.join(__dirname, 'migrations', path.basename(file));

  const pool = createPool();
  try {
    console.log(`🗄  ${process.env.PG_DATABASE}@${pgHost()} ← ${path.basename(sqlPath)}`);
    await pool.query(fs.readFileSync(sqlPath, 'utf8'));
    console.log('✅ Đã áp dụng migration.');
  } finally {
    await pool.end();
  }
}

runMain(main);
