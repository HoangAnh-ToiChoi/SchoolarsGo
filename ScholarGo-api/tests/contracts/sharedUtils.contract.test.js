import test from 'node:test';
import assert from 'node:assert/strict';

import { chunk } from '~/utils/chunk.js';
import { createSingleFlight } from '~/utils/singleFlight.js';

test('chunk: chia đủ phần tử, giữ thứ tự, lô cuối có thể thiếu', () => {
  assert.deepEqual(chunk([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4], [5]]);
  assert.deepEqual(chunk([1, 2], 2), [[1, 2]]);
  assert.deepEqual(chunk([], 2), []);
});

test('singleFlight: lần gọi chồng cùng khóa dùng chung một lượt, khác khóa thì chạy riêng', async () => {
  const flight = createSingleFlight();
  const release = [];
  let started = 0;
  const start = () => new Promise(resolve => { started += 1; release.push(() => resolve(started)); });

  const first = flight.run('a', start);
  const overlapping = flight.run('a', start);
  const other = flight.run('b', start);
  assert.equal(started, 2);

  release.forEach(done => done());
  assert.equal(await first, await overlapping);
  await other;
});

test('singleFlight: xong hoặc lỗi thì lần gọi sau chạy lượt mới', async () => {
  const flight = createSingleFlight();
  await assert.rejects(flight.run('a', () => Promise.reject(new Error('hỏng'))), /hỏng/);

  assert.equal(await flight.run('a', () => Promise.resolve('lượt 2')), 'lượt 2');
  assert.equal(await flight.run('a', () => Promise.resolve('lượt 3')), 'lượt 3');
});
