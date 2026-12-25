import { ZodError } from 'zod';

import { common, postgres } from '~/constants/errors.js';

/** Đổi một lỗi bất kỳ thành thông tin response. Lỗi không nhận ra → 500, không lộ chi tiết nội bộ. */
function resolveError(err) {
  const resolved = zodError(err) ?? postgresError(err) ?? bodyError(err) ?? appError(err);
  return resolved ?? build(common.INTERNAL_SERVER_ERROR);
}

function build({ statusCode, code, message }, details = null) {
  return { statusCode, code: statusCode, errorCode: code, message, details };
}

function zodError(err) {
  if (!(err instanceof ZodError)) return null;
  const details = err.issues.map(issue => ({ field: issue.path.join('.'), message: issue.message }));
  return build(common.VALIDATION_ERROR, details);
}

function postgresError(err) {
  const isKnown = typeof err.code === 'string' && Object.hasOwn(postgres, err.code);
  return isKnown ? build(postgres[err.code]) : null;
}

function bodyError(err) {
  if (err.type === 'entity.parse.failed') return build(common.MALFORMED_JSON);
  if (err.type === 'entity.too.large') return build(common.PAYLOAD_TOO_LARGE);
  return null;
}

function appError(err) {
  if (!err.isOperational) return null;
  return { statusCode: err.statusCode, code: err.code, errorCode: err.errorCode, message: err.message, details: err.details };
}

export { resolveError, build as buildError };
