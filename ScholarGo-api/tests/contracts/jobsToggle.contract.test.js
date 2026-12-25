import test from 'node:test';
import assert from 'node:assert/strict';

const { isJobsEnabled } = await import('~/configs/app.config.js');
const { startJobs } = await import('~/jobs/index.js');

function withJobsEnv(value, fn) {
  const before = process.env.JOBS_ENABLED;
  if (value === undefined) delete process.env.JOBS_ENABLED;
  else process.env.JOBS_ENABLED = value;
  try {
    return fn();
  } finally {
    if (before === undefined) delete process.env.JOBS_ENABLED;
    else process.env.JOBS_ENABLED = before;
  }
}

test('isJobsEnabled: thiếu biến hoặc giá trị khác "false" thì vẫn bật', () => {
  assert.equal(withJobsEnv(undefined, isJobsEnabled), true);
  assert.equal(withJobsEnv('', isJobsEnabled), true);
  assert.equal(withJobsEnv('true', isJobsEnabled), true);
  assert.equal(withJobsEnv('0', isJobsEnabled), true);
});

test('isJobsEnabled: chỉ "false" mới tắt', () => {
  assert.equal(withJobsEnv('false', isJobsEnabled), false);
});

test('startJobs: JOBS_ENABLED=false thì không bật job nào', () => {
  assert.equal(withJobsEnv('false', startJobs), 0);
});
