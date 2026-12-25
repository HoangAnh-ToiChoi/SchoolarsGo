// Bật admin/be thật ở cổng tạm, cùng DB với app đang test: học bổng admin sửa, tài khoản admin khóa phải có tác dụng
// ngay ở web sinh viên. Là tiến trình riêng vì `~/` của hai server trỏ hai thư mục src khác nhau.
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ADMIN_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../admin/be');
// Nạp nguội trên máy chậm mất hơn 10 giây
const START_TIMEOUT_MS = 60000;
const POLL_MS = 100;

let child;
let baseUrl;

async function findFreePort() {
  const probe = net.createServer().listen(0, '127.0.0.1');
  await once(probe, 'listening');
  const { port } = probe.address();
  probe.close();
  await once(probe, 'close');
  return port;
}

function isUp() {
  return fetch(`${baseUrl}/api/health`).then((res) => res.ok, () => false);
}

async function waitUntilUp() {
  const deadline = Date.now() + START_TIMEOUT_MS;
  while (!(await isUp())) {
    if (child.exitCode !== null || Date.now() > deadline) {
      throw new Error('admin/be không bật được (đã npm ci trong admin/be chưa?)');
    }
    await new Promise((resolve) => { setTimeout(resolve, POLL_MS); });
  }
}

export async function startAdminServer() {
  if (child) return;
  const port = await findFreePort();
  const { DOTENV_CONFIG_PATH: _backendEnvFile, SENTRY_DSN: _dsn, ...env } = process.env;

  baseUrl = `http://127.0.0.1:${port}`;
  child = spawn(process.execPath, ['--import', './register.js', 'src/server.js'], {
    cwd: ADMIN_DIR,
    env: {
      ...env,
      PORT: String(port),
      NODE_ENV: 'test',
      JWT_ACCESS_SECRET: 'integration-admin-access-secret-not-for-real-use',
      JWT_REFRESH_SECRET: 'integration-admin-refresh-secret-not-for-real-use',
    },
    stdio: ['ignore', 'ignore', 'inherit'],
  });
  await waitUntilUp();
}

export async function stopAdminServer() {
  if (!child) return;
  const exited = once(child, 'exit');
  child.kill();
  await exited;
  child = null;
}

export const getAdminBaseUrl = () => baseUrl;
