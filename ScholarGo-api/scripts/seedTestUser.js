/**
 * Seed Test User
 * Script tạo account test để dev và demo. Chỉ chạy trên DB local (localhost / 127.0.0.1).
 *
 * Cách dùng:
 *   node scripts/seedTestUser.js
 *
 * Sau khi chạy, có thể đăng nhập với:
 *   Email:    baocao147281@example.com
 *   Password: 123456
 */

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import pg from 'pg';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../.env.local') });
const { Pool } = pg;

// Mật khẩu tài khoản test gõ cứng và repo public: chỉ được tạo trên DB local, không bao giờ trên DB thật
const LOCAL_HOSTS = ['localhost', '127.0.0.1'];
const pgHost = process.env.PG_HOST || 'localhost';
if (!LOCAL_HOSTS.includes(pgHost)) {
  console.error(`❌ PG_HOST là "${pgHost}": tài khoản test (mật khẩu công khai) chỉ tạo trên DB local.`);
  process.exit(1);
}

const SALT_ROUNDS = 12;
const TEST_EMAIL = 'baocao147281@example.com';
const TEST_PASSWORD = '123456';
const TEST_FULL_NAME = 'Báo Cáo';

const pool = new Pool({
  host: pgHost,
  port: parseInt(process.env.PG_PORT || '5432', 10),
  database: process.env.PG_DATABASE || 'scholarsgo',
  user: process.env.PG_USER || 'postgres',
  password: process.env.PG_PASSWORD || 'scholarsgo_password',
  ssl: process.env.PG_SSL === 'true' ? { rejectUnauthorized: false } : false,
});

async function seedTestUser() {
  console.log('🔑  Seed Test User — ScholarsGo\n');
  console.log(`   Email   : ${TEST_EMAIL}`);
  console.log(`   Password: ${TEST_PASSWORD}\n`);

  let client;
  try {
    client = await pool.connect();

    // 1. Kiểm tra user đã tồn tại chưa
    const { rows: existing } = await client.query(
      'SELECT id, email FROM users WHERE email = $1',
      [TEST_EMAIL]
    );

    if (existing.length > 0) {
      // Tài khoản tạo trước migration 024 chưa có mốc xác minh: bù để đăng nhập được
      await client.query('UPDATE users SET email_verified_at = now() WHERE id = $1 AND email_verified_at IS NULL', [
        existing[0].id,
      ]);
      console.log(`✅  User "${TEST_EMAIL}" đã tồn tại (id: ${existing[0].id}), đã xác minh email. Bỏ qua.\n`);
      return;
    }

    // 2. Hash password
    const passwordHash = await bcrypt.hash(TEST_PASSWORD, SALT_ROUNDS);

    // 3. Tạo user
    const { rows: inserted } = await client.query(
      // Đã xác minh email sẵn (migration 024): tài khoản chưa xác minh bị chặn đăng nhập
      `INSERT INTO users (email, password_hash, full_name, email_verified_at)
       VALUES ($1, $2, $3, now())
       RETURNING id, email, full_name, created_at`,
      [TEST_EMAIL, passwordHash, TEST_FULL_NAME]
    );

    const user = inserted[0];
    console.log('✅  User đã được tạo thành công!');
    console.log(`   ID       : ${user.id}`);
    console.log(`   Email    : ${user.email}`);
    console.log(`   Full Name: ${user.full_name}`);
    console.log(`   Created  : ${user.created_at}\n`);

    // 4. Gợi ý cấu hình .env nếu chưa có hai secret JWT
    if (!process.env.JWT_ACCESS_SECRET || !process.env.JWT_REFRESH_SECRET) {
      console.log('⚠️  Lưu ý: Backend hiện chưa cấu hình đủ JWT access/refresh secrets.');
      console.log('   Vui lòng thêm vào ScholarGo-api/.env.local:');
      console.log('   JWT_ACCESS_SECRET=<secret ngẫu nhiên riêng, tối thiểu 32 ký tự>');
      console.log('   JWT_REFRESH_SECRET=<secret ngẫu nhiên khác, tối thiểu 32 ký tự>\n');
    }
  } catch (err) {
    console.error('❌  Lỗi khi tạo user:', err.message);
    if (err.code === 'ECONNREFUSED') {
      console.error('   → Không kết nối được PostgreSQL. Kiểm tra lại PG_HOST / PG_PORT / PG_PASSWORD.\n');
    } else if (err.code === '28P01') {
      console.error('   → Sai username hoặc password PostgreSQL.\n');
    } else if (err.code === '42P01') {
      console.error('   → Bảng "users" chưa tồn tại. Chạy migration trước.\n');
    }
    process.exit(1);
  } finally {
    if (client) client.release();
    await pool.end();
  }
}

seedTestUser();
