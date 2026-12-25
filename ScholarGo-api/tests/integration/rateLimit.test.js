// Đặc tả rate limit ở chế độ production: mỗi route auth một bộ đếm; đăng nhập sai theo email thì khóa tăng dần (lưu DB).
// Chạy riêng một tiến trình: NODE_ENV phải là production TRƯỚC khi nạp app.
process.env.NODE_ENV = 'production';

const { after, before, describe, it } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const { default: crypto } = await import('node:crypto');
const { closeDb, createClient, registerUser, sql, startServer, stopServer, uniqueEmail } = await import('./helpers/app.js');

before(async () => {
  await startServer();
});

after(async () => {
  await stopServer();
  await closeDb();
});

describe('Rate limit đăng nhập (production)', () => {
  // Khóa tăng dần lưu trong DB (migration 021): sai 10 lần khóa 10 phút, mật khẩu đúng lúc đang khóa cũng bị từ chối
  it('sai 10 lần thì khóa 10 phút, lúc khóa nhập đúng mật khẩu cũng bị 429', async () => {
    const u = await registerUser('brute');
    const statuses = [];
    let last;
    for (let i = 0; i < 10; i += 1) {
      last = await createClient().request('POST', '/api/auth/login', {
        body: { email: u.email, password: `wrong${i}` },
        headers: { origin: 'http://localhost:5173' },
      });
      statuses.push(last.status);
    }
    assert.equal(statuses.at(-1), 429, statuses.join(','));
    assert.equal(last.json.error, 'LOGIN_TEMP_LOCKED');
    assert.ok(last.json.errors.retry_after_seconds > 9 * 60, JSON.stringify(last.json));

    const correct = await createClient().request('POST', '/api/auth/login', {
      body: { email: u.email, password: u.password },
      headers: { origin: 'http://localhost:5173' },
    });
    assert.equal(correct.status, 429, 'đang khóa mà đăng nhập đúng vẫn vào được');
  });

  it('lần sai thứ 7 bắt đầu cảnh báo còn 3 lần', async () => {
    const u = await registerUser('warn');
    let res;
    for (let i = 0; i < 7; i += 1) {
      res = await createClient().request('POST', '/api/auth/login', {
        body: { email: u.email, password: `wrong${i}` },
        headers: { origin: 'http://localhost:5173' },
      });
    }
    assert.equal(res.status, 401);
    assert.equal(res.json.errors.attempts_left, 3, JSON.stringify(res.json));
  });

  it('khóa lần 3 là block email, chỉ đặt lại mật khẩu mới mở', async () => {
    const u = await registerUser('block');
    const login = password => createClient().request('POST', '/api/auth/login', {
      body: { email: u.email, password },
      headers: { origin: 'http://localhost:5173' },
    });
    const expireLock = () => sql(`UPDATE users SET login_locked_until = now() - interval '1 second' WHERE email = $1`, [u.email]);

    for (let i = 0; i < 10; i += 1) await login('wrong');
    await expireLock();
    for (let i = 0; i < 5; i += 1) await login('wrong');
    await expireLock();
    let last;
    for (let i = 0; i < 5; i += 1) last = await login('wrong');
    assert.equal(last.status, 403, JSON.stringify(last.json));
    assert.equal(last.json.error, 'LOGIN_BLOCKED');
    assert.equal((await login(u.password)).status, 403, 'email bị block mà đúng mật khẩu vẫn vào được');

    const raw = crypto.randomBytes(32).toString('hex');
    const hashed = crypto.createHash('sha256').update(raw).digest('hex');
    await sql(`UPDATE users SET reset_token = $1, reset_token_expires = now() + interval '1 hour' WHERE email = $2`, [hashed, u.email]);
    const reset = await createClient().request('POST', '/api/auth/resetPassword', {
      body: { token: raw, password: 'NewPass#12345' },
      headers: { origin: 'http://localhost:5173' },
    });
    assert.equal(reset.status, 200, JSON.stringify(reset.json));
    assert.equal((await login('NewPass#12345')).status, 200, 'đặt lại mật khẩu xong vẫn bị block');
  });

  it('đăng nhập sai nhiều lần không khóa đăng ký của người khác cùng IP', async () => {
    const res = await createClient().request('POST', '/api/auth/register', {
      body: { email: uniqueEmail('innocent'), password: 'Review#12345', full_name: 'Innocent' },
      headers: { origin: 'http://localhost:5173' },
    });
    assert.notEqual(res.status, 429, 'đăng ký bị chặn vì bộ đếm đăng nhập sai của người khác cùng IP');
  });

  it('đăng nhập sai 5 lần với một email không khóa email khác cùng IP', async () => {
    const res = await createClient().request('POST', '/api/auth/login', {
      body: { email: uniqueEmail('otherVictim'), password: 'wrong' },
      headers: { origin: 'http://localhost:5173' },
    });
    assert.equal(res.status, 401, `email khác bị khóa theo: ${res.status}`);
  });

  it('khóa theo email không lách được bằng chữ hoa / khoảng trắng', async () => {
    const u = await registerUser('caseBrute');
    const email = u.email;
    const variants = [email, email.toUpperCase(), ` ${email}`, `${email} `, email.toUpperCase(), email, email, email.toUpperCase(), ` ${email}`, email];
    const statuses = [];
    for (const variant of variants) {
      const res = await createClient().request('POST', '/api/auth/login', {
        body: { email: variant, password: 'wrong' },
        headers: { origin: 'http://localhost:5173' },
      });
      statuses.push(res.status);
    }
    assert.equal(statuses.at(-1), 429, statuses.join(','));
  });
});

describe('Rate limit quên mật khẩu (production)', () => {
  it('một IP đổi email liên tục vẫn bị chặn sau 20 lần / giờ', async () => {
    const statuses = [];
    for (let i = 0; i < 21; i += 1) {
      const res = await createClient().request('POST', '/api/auth/forgotPassword', {
        body: { email: uniqueEmail('spray') },
        headers: { origin: 'http://localhost:5173' },
      });
      statuses.push(res.status);
    }
    assert.ok(statuses.slice(0, 20).every((status) => status !== 429), statuses.join(','));
    assert.equal(statuses.at(-1), 429, statuses.join(','));
  });
});
