// Đặc tả xác thực: đăng ký / đăng nhập / đăng xuất / refresh / quên + đặt lại mật khẩu, cờ cookie.
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

import { closeDb, createAdminClient, createClient, registerAdmin, registerUser, sql, startServer, stopServer, uniqueEmail } from './helpers/app.js';

before(async () => {
  await startServer();
});

after(async () => {
  await stopServer();
  await closeDb();
});

describe('Đăng ký / đăng nhập', () => {
  it('đăng ký không mở phiên, chưa xác minh email thì không đăng nhập được', async () => {
    const client = createClient();
    const email = uniqueEmail('reg');
    const res = await client.request('POST', '/api/auth/register', {
      body: { email, password: 'Review#12345', full_name: 'Reg User' },
    });
    assert.ok(res.status < 300, JSON.stringify(res.json));
    assert.equal(res.setCookies.length, 0, 'đăng ký không được đặt cookie phiên');
    assert.doesNotMatch(JSON.stringify(res.json), /password_hash|refresh_token|verify_token/);
    const login = await createClient().request('POST', '/api/auth/login', { body: { email, password: 'Review#12345' } });
    assert.equal(login.status, 403);
    assert.equal(login.json.code, 'EMAIL_NOT_VERIFIED');
  });

  it('email khác chữ hoa/thường là cùng một tài khoản', async () => {
    const email = uniqueEmail('case');
    const first = await createClient().request('POST', '/api/auth/register', {
      body: { email, password: 'Review#12345', full_name: 'Case One' },
    });
    assert.ok(first.status < 300);
    const second = await createClient().request('POST', '/api/auth/register', {
      body: { email: email.toUpperCase(), password: 'Review#12345', full_name: 'Case Two' },
    });
    // Không báo "email đã tồn tại": trả y hệt lần đăng ký đầu, chỉ có một tài khoản
    assert.equal(second.status, first.status, `lộ email đã tồn tại: status ${second.status}`);
    assert.equal(second.json.message, first.json.message);
    const [{ count }] = await sql('SELECT count(*)::int AS count FROM users WHERE email = $1', [email]);
    assert.equal(count, 1, 'tạo được tài khoản trùng');
    await sql('UPDATE users SET email_verified_at = now() WHERE email = $1', [email]);
    const login = await createClient().request('POST', '/api/auth/login', {
      body: { email: ` ${email.toUpperCase()} `, password: 'Review#12345' },
    });
    assert.equal(login.status, 200, `đăng nhập bằng email chữ hoa: ${login.status}`);
  });

  it('lượt dọn đêm chỉ vô hiệu hóa tài khoản đăng ký bỏ dở quá 30 ngày, không xóa ai', async () => {
    const old = "now() - interval '60 days'";
    // Chèn thẳng: trigger updated_at chỉ chạy khi UPDATE nên đặt được ngày cũ
    const insert = async (name, expires, updated, verified = 'NULL') => {
      const email = uniqueEmail(name);
      await sql(`INSERT INTO users (email, password_hash, full_name, created_at, updated_at, verify_token_expires, email_verified_at)
                 VALUES ($1, 'x', 'Dọn', ${old}, ${updated}, ${expires}, ${verified})`, [email]);
      return email;
    };
    const abandoned = await insert('abandoned', old, old);
    const kept = [
      await insert('beforeVerify', 'NULL', old), // có từ trước khi có bước xác minh
      await insert('reopened', old, 'now()'), // admin vừa mở lại
      await insert('newLink', 'now()', old),
      await insert('verified', old, old, 'now()'),
    ];

    const { default: cleanupService } = await import('~/services/cleanup/cleanup.service.js');
    assert.ok((await cleanupService.disableAbandonedUsers()) >= 1);

    const rows = await sql('SELECT email, is_active FROM users WHERE email = ANY($1)', [[abandoned, ...kept]]);
    assert.equal(rows.length, 5, 'không được xóa tài khoản nào');
    assert.deepEqual(rows.filter(row => !row.is_active).map(row => row.email), [abandoned]);
  });

  it('sai mật khẩu và email không tồn tại trả cùng mã + thông báo', async () => {
    const u = await registerUser('enum');
    const wrongPass = await createClient().request('POST', '/api/auth/login', {
      body: { email: u.email, password: 'wrong-password' },
    });
    const noUser = await createClient().request('POST', '/api/auth/login', {
      body: { email: uniqueEmail('ghost'), password: 'wrong-password' },
    });
    assert.equal(wrongPass.status, noUser.status);
    assert.equal(wrongPass.json.message, noUser.json.message);
  });
});

describe('Đăng xuất và phiên', () => {
  // Mỗi request có đăng nhập đều kiểm phiên trong DB: đăng xuất xong, cookie bị đánh cắp chết ngay
  it('sau đăng xuất: access token cũ bị từ chối ngay, refresh cũng bị từ chối', async () => {
    const u = await registerUser('logout');
    const stolen = createClient();
    for (const [k, v] of u.client.jar) stolen.jar.set(k, v);
    const out = await u.client.request('POST', '/api/auth/logout');
    assert.ok(out.status < 300);
    const revoked = await stolen.request('GET', '/api/profile');
    assert.equal(revoked.status, 401, 'access token của phiên đã đăng xuất vẫn dùng được');
    const refresh = await stolen.request('POST', '/api/auth/refresh');
    assert.equal(refresh.status, 401, 'phiên đã đăng xuất vẫn refresh được');
  });

  it('refresh xoay vòng trong cùng phiên, không sinh thêm phiên mới', async () => {
    const u = await registerUser('rotate');
    const before = await sql('SELECT count(*)::int AS n FROM user_sessions WHERE user_id = $1 AND revoked_at IS NULL', [u.user.id]);
    const res = await u.client.request('POST', '/api/auth/refresh');
    assert.equal(res.status, 200, JSON.stringify(res.json));
    const afterRows = await sql('SELECT count(*)::int AS n FROM user_sessions WHERE user_id = $1 AND revoked_at IS NULL', [u.user.id]);
    assert.equal(afterRows[0].n, before[0].n, 'refresh tạo thêm phiên thay vì xoay vòng');
  });
});

describe('Đổi mật khẩu và thu hồi thiết bị', () => {
  it('thu hồi máy B: request kế tiếp của máy B bị 401, máy A vẫn dùng được', async () => {
    const a = await registerUser('revokeB');
    const b = createClient();
    const login = await b.request('POST', '/api/auth/login', { body: { email: a.email, password: a.password } });
    assert.equal(login.status, 200, JSON.stringify(login.json));
    const sessions = await a.client.request('GET', '/api/auth/sessions');
    const other = sessions.json.data.find(item => !item.is_current);
    const ended = await a.client.request('DELETE', `/api/auth/sessions/${other.id}`);
    assert.equal(ended.status, 200, JSON.stringify(ended.json));
    assert.equal((await b.request('GET', '/api/profile')).status, 401, 'máy B vẫn dùng được sau khi bị thu hồi');
    assert.equal((await a.client.request('GET', '/api/profile')).status, 200, 'máy A bị đá nhầm');
  });

  it('đổi mật khẩu: máy khác bị đá, máy hiện tại giữ phiên, sai mật khẩu cũ bị 400', async () => {
    const a = await registerUser('changePw');
    const b = createClient();
    await b.request('POST', '/api/auth/login', { body: { email: a.email, password: a.password } });

    const wrong = await a.client.request('PATCH', '/api/auth/password', { body: { current_password: 'sai-mat-khau', new_password: 'NewPass#12345' } });
    assert.equal(wrong.status, 400, JSON.stringify(wrong.json));
    const short = await a.client.request('PATCH', '/api/auth/password', { body: { current_password: a.password, new_password: '1234567' } });
    assert.equal(short.status, 400, 'mật khẩu mới dưới 8 ký tự vẫn được nhận');

    const ok = await a.client.request('PATCH', '/api/auth/password', { body: { current_password: a.password, new_password: 'NewPass#12345' } });
    assert.equal(ok.status, 200, JSON.stringify(ok.json));
    assert.equal((await b.request('GET', '/api/profile')).status, 401, 'máy khác chưa bị đăng xuất');
    assert.equal((await a.client.request('GET', '/api/profile')).status, 200, 'máy đang đổi bị đăng xuất nhầm');
    const relogin = await createClient().request('POST', '/api/auth/login', { body: { email: a.email, password: 'NewPass#12345' } });
    assert.equal(relogin.status, 200, 'mật khẩu mới không đăng nhập được');
  });

  it('đổi mật khẩu xóa token đặt lại còn hạn', async () => {
    const a = await registerUser('changePwReset');
    await sql(`UPDATE users SET reset_token = 'abc', reset_token_expires = now() + interval '1 hour' WHERE email = $1`, [a.email]);
    await a.client.request('PATCH', '/api/auth/password', { body: { current_password: a.password, new_password: 'NewPass#12345' } });
    const [row] = await sql('SELECT reset_token FROM users WHERE email = $1', [a.email]);
    assert.equal(row.reset_token, null, 'link đặt lại cũ vẫn còn hiệu lực');
  });
});

describe('Quên / đặt lại mật khẩu', () => {
  it('email có và không có trong hệ thống trả cùng phản hồi', async () => {
    const u = await registerUser('forgot');
    const known = await createClient().request('POST', '/api/auth/forgotPassword', { body: { email: u.email } });
    const unknown = await createClient().request('POST', '/api/auth/forgotPassword', { body: { email: uniqueEmail('nobody') } });
    assert.equal(known.status, unknown.status);
    assert.equal(known.json.message, unknown.json.message);
  });

  it('token lưu dạng băm, dùng một lần, và thu hồi các phiên cũ', async () => {
    const u = await registerUser('reset');
    await createClient().request('POST', '/api/auth/forgotPassword', { body: { email: u.email } });
    const [row] = await sql('SELECT reset_token, reset_token_expires FROM users WHERE email = $1', [u.email]);
    assert.ok(row.reset_token, 'không lưu token');
    // Không biết token thô (mail không gửi) → tự đặt token đã biết theo đúng cách băm SHA-256 của service
    const raw = crypto.randomBytes(32).toString('hex');
    const hashed = crypto.createHash('sha256').update(raw).digest('hex');
    await sql(`UPDATE users SET reset_token = $1, reset_token_expires = now() + interval '1 hour' WHERE email = $2`, [hashed, u.email]);

    const ok = await createClient().request('POST', '/api/auth/resetPassword', { body: { token: raw, password: 'NewPass#123' } });
    assert.equal(ok.status, 200, JSON.stringify(ok.json));
    const again = await createClient().request('POST', '/api/auth/resetPassword', { body: { token: raw, password: 'Other#123' } });
    assert.equal(again.status, 400, 'token dùng lại được');
    const old = await u.client.request('POST', '/api/auth/refresh');
    assert.equal(old.status, 401, 'phiên cũ vẫn refresh được sau khi đặt lại mật khẩu');
  });
});

describe('Admin mở khóa đăng nhập', () => {
  it('user bị block đăng nhập, admin mở thì đăng nhập lại được; chưa đăng nhập admin thì không gọi được', async () => {
    const victim = await registerUser('unlockVictim');
    const admin = await registerAdmin('unlocker');
    await sql(`UPDATE users SET login_lock_level = 3, login_blocked_at = now() WHERE email = $1`, [victim.email]);
    const blocked = await createClient().request('POST', '/api/auth/login', { body: { email: victim.email, password: victim.password } });
    assert.equal(blocked.status, 403, JSON.stringify(blocked.json));

    const anonymous = await createAdminClient();
    const byAnonymous = await anonymous.request('POST', `/api/users/${victim.user.id}/unlockLogin`);
    assert.equal(byAnonymous.status, 401, 'chưa đăng nhập admin mà mở khóa được');

    const ok = await admin.client.request('POST', `/api/users/${victim.user.id}/unlockLogin`);
    assert.equal(ok.status, 200, JSON.stringify(ok.json));
    assert.equal(ok.json.data.login_blocked_at, null);
    const again = await createClient().request('POST', '/api/auth/login', { body: { email: victim.email, password: victim.password } });
    assert.equal(again.status, 200, JSON.stringify(again.json));
  });
});
