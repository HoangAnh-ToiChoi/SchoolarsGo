import assert from 'node:assert/strict';
import test from 'node:test';

import { findProfileCv } from '~/pages/applicationDetail/helpers';

const DOCUMENTS = [{ id: 't1', type: 'transcript' }, { id: 'cvMoi', type: 'cv' }, { id: 'cvCu', type: 'cv' }];
const checklistWith = (cvPatch = {}) => [{ item: 'SOP', done: false }, { item: 'CV', done: false, ...cvPatch }];
const find = (patch = {}) => findProfileCv({ status: 'draft', checklist: checklistWith(), documents: DOCUMENTS, ...patch });

test('đơn nháp chưa gắn CV: chọn CV mới nhất trong tài liệu', () => {
  assert.deepEqual(find(), { index: 1, documentId: 'cvMoi' });
});

test('CV đã gắn hoặc người dùng đã gỡ (document_id null) thì không tự gắn lại', () => {
  assert.equal(find({ checklist: checklistWith({ document_id: 'cvCu' }) }), null);
  assert.equal(find({ checklist: checklistWith({ document_id: null }) }), null);
});

test('đơn đã nộp, chưa có CV hoặc tài liệu chưa tải xong thì không gắn', () => {
  assert.equal(find({ status: 'submitted' }), null);
  assert.equal(find({ documents: [DOCUMENTS[0]] }), null);
  assert.equal(find({ documents: undefined }), null);
});
