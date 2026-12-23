import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { pickSceneScholarships } from '~/pages/landing/helpers/pickSceneScholarships.js';

const samples = [{ id: 's1' }];

describe('pickSceneScholarships', () => {
  it('đang tải thì chưa có thẻ', () => {
    assert.deepEqual(pickSceneScholarships({ items: [], isLoading: true, isError: false, samples }), { status: 'loading', scholarships: [] });
  });

  it('lỗi hoặc rỗng thì dùng thẻ mẫu', () => {
    assert.equal(pickSceneScholarships({ items: [], isLoading: false, isError: true, samples }).status, 'sample');
    assert.equal(pickSceneScholarships({ items: [], isLoading: false, isError: false, samples }).scholarships, samples);
  });

  it('có dữ liệu thật thì dùng dữ liệu thật', () => {
    const items = [{ id: 'a' }];
    assert.deepEqual(pickSceneScholarships({ items, isLoading: false, isError: false, samples }), { status: 'live', scholarships: items });
  });
});
