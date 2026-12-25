/** Kết nối PostgreSQL trực tiếp (pool), cùng database với ScholarGo-api/. */

import pg from 'pg';

const { Pool } = pg;

const pool = new Pool({
  host: process.env.PG_HOST || 'localhost',
  port: parseInt(process.env.PG_PORT || '5432', 10),
  database: process.env.PG_DATABASE || 'postgres',
  user: process.env.PG_USER || 'postgres',
  password: process.env.PG_PASSWORD,
  // Ít người dùng hơn ScholarGo-api/ nên giữ ít kết nối, nhường pooler cho web sinh viên
  max: 5,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
  ssl: process.env.PG_SSL === 'true' ? { rejectUnauthorized: false } : false,
  family: parseInt(process.env.PG_DNS_FAMILY || '0', 10),
});

pool.on('error', err => {
  console.error('Unexpected pg pool error:', err.message);
});

async function query(text, params) {
  const result = await pool.query(text, params);
  return { rows: result.rows, rowCount: result.rowCount };
}

async function queryOne(text, params) {
  const result = await pool.query(text, params);
  return result.rows[0] || null;
}

/** Chạy work(client) trong một transaction: mọi câu cùng thành công hoặc cùng ROLLBACK (thao tác + dòng nhật ký). */
async function runInTransaction(work) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export { pool, query, queryOne, runInTransaction };
