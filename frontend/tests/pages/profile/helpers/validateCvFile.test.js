import test from 'node:test';
import assert from 'node:assert/strict';

import { CV_MAX_FILE_SIZE } from '~/pages/profile/constants/cvAutofill.js';
import { validateCvFile } from '~/pages/profile/helpers/validateCvFile.js';

test('chấp nhận file .pdf và .docx hợp lệ trong giới hạn 5MB', () => {
  assert.deepEqual(validateCvFile({ name: 'resume.PDF', size: 1024 }), { valid: true, error: null });
  assert.deepEqual(validateCvFile({ name: 'cv.docx', size: CV_MAX_FILE_SIZE }), { valid: true, error: null });
});

test('từ chối khi thiếu file, sai đuôi, file rỗng hoặc vượt quá 5MB', () => {
  assert.equal(validateCvFile(null).valid, false);
  assert.equal(validateCvFile({ name: 'photo.jpg', size: 1024 }).valid, false);
  assert.equal(validateCvFile({ name: 'cv.doc', size: 1024 }).valid, false);
  assert.equal(validateCvFile({ name: 'empty.pdf', size: 0 }).valid, false);
  assert.equal(validateCvFile({ name: 'big.pdf', size: CV_MAX_FILE_SIZE + 1 }).valid, false);
});
