/**
 * Tạo tài khoản admin (hoặc nâng quyền admin cho tài khoản đã có) để vào trang quản trị.
 *
 * Cách dùng (trong ScholarGo-api/):
 *   ADMIN_EMAIL=ban@vi-du.com ADMIN_PASSWORD='mật-khẩu-dài' node scripts/seedAdmin.js --env=<file env LAB>
 *   ... --env=.env.production --allow-remote        -- DB production
 *
 * Email và mật khẩu bắt buộc lấy từ biến môi trường: repo public, trước đây gõ cứng trong file này
 * nên ai cũng biết mật khẩu admin của bất kỳ DB nào từng chạy script. Mật khẩu không bao giờ được in ra.
 * Tài khoản đã có thì chỉ nâng quyền, KHÔNG đổi mật khẩu.
 */

import bcrypt from 'bcryptjs';

import { loadEnv, runMain } from './lib/cli.js';
import { createPool } from './lib/db.js';

const SALT_ROUNDS = 12;
const MIN_PASSWORD_LENGTH = 12;

function readAdminInput() {
  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || '';
  if (!email.includes('@')) throw new Error('Thiếu ADMIN_EMAIL (biến môi trường).');
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`ADMIN_PASSWORD phải có ít nhất ${MIN_PASSWORD_LENGTH} ký tự (biến môi trường).`);
  }
  return { email, password, fullName: process.env.ADMIN_FULL_NAME || 'Admin' };
}

async function promote(pool, email) {
  await pool.query(`UPDATE users SET role = 'admin', updated_at = now() WHERE email = $1`, [email]);
  console.info(`✅ Đã nâng quyền admin cho ${email} (mật khẩu giữ nguyên).`);
}

async function create(pool, { email, password, fullName }) {
  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  await pool.query(
    `INSERT INTO users (email, password_hash, full_name, role) VALUES ($1, $2, $3, 'admin')`,
    [email, passwordHash, fullName]
  );
  console.info(`✅ Đã tạo admin ${email}.`);
}

async function main() {
  loadEnv();
  const input = readAdminInput();
  const pool = createPool();
  try {
    const { rows } = await pool.query('SELECT role FROM users WHERE email = $1', [input.email]);
    if (rows[0]?.role === 'admin') console.info(`✅ ${input.email} đã là admin, không đổi gì.`);
    else if (rows[0]) await promote(pool, input.email);
    else await create(pool, input);
  } finally {
    await pool.end();
  }
}

runMain(main);
