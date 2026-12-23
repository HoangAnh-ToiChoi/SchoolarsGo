import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { ALERTS_ANCHOR, ROUTES } from '~/utils/routes';
import { resolveProfileSection } from '~/pages/profile/helpers/resolveProfileSection.js';

describe('resolveProfileSection', () => {
  it('mặc định trả academic với hasExplicitSection=false khi URL không ghi mục', () => {
    assert.deepEqual(resolveProfileSection('', ''), { section: 'academic', hasExplicitSection: false });
    assert.deepEqual(resolveProfileSection('?section=unknown', ''), { section: 'academic', hasExplicitSection: false });
  });

  it('nhận diện đúng các mục hợp lệ từ query ?section=', () => {
    assert.deepEqual(resolveProfileSection('?section=documents', ''), { section: 'documents', hasExplicitSection: true });
    assert.deepEqual(resolveProfileSection('?section=alerts', ''), { section: 'alerts', hasExplicitSection: true });
    assert.deepEqual(resolveProfileSection('?section=account', ''), { section: 'account', hasExplicitSection: true });
  });

  it('mở thẳng mục alerts khi URL có neo #scholarshipAlerts hoặc đường dẫn ROUTES.scholarshipAlerts', () => {
    assert.deepEqual(resolveProfileSection('', `#${ALERTS_ANCHOR}`), { section: 'alerts', hasExplicitSection: true });
    const { search, hash } = new URL(ROUTES.scholarshipAlerts, 'http://localhost');
    assert.deepEqual(resolveProfileSection(search, hash), { section: 'alerts', hasExplicitSection: true });
  });
});
