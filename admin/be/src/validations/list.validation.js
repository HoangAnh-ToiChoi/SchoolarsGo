import { z } from 'zod';

import { APPLICATION_STATUSES } from '~/constants/application.js';
import { AUDIT_ACTIONS } from '~/constants/audit.js';
import { USER_ROLES } from '~/constants/auth.js';
import { NOTIFICATION_TYPES, PAGE_MAX, PAGE_SIZE_DEFAULT, PAGE_SIZE_MAX, SEARCH_MAX_LENGTH } from '~/constants/list.js';
import { OUTBOX_STATUSES } from '~/constants/notification.js';
import { SCHOLARSHIP_STATUS } from '~/constants/scholarship.js';

const emptyToUndefined = value => (value === '' ? undefined : value);
const optionalEnum = values => z.preprocess(emptyToUndefined, z.enum(values).optional());
const search = z.preprocess(emptyToUndefined, z.string().trim().max(SEARCH_MAX_LENGTH).optional());

const pageSchema = z.object({
  page: z.coerce.number().int().min(1).max(PAGE_MAX).default(1),
  limit: z.coerce.number().int().min(1).max(PAGE_SIZE_MAX).default(PAGE_SIZE_DEFAULT),
});

const userListSchema = pageSchema.extend({
  role: optionalEnum(USER_ROLES),
  status: optionalEnum(['active', 'inactive']),
  search,
});
const scholarshipListSchema = pageSchema.extend({ status: optionalEnum(SCHOLARSHIP_STATUS), search });
const applicationListSchema = pageSchema.extend({ status: optionalEnum(APPLICATION_STATUSES), search });
const notificationListSchema = pageSchema.extend({ type: optionalEnum(NOTIFICATION_TYPES), search });
const outboxListSchema = pageSchema.extend({ status: optionalEnum(OUTBOX_STATUSES), search });
const ingestionRunListSchema = pageSchema.extend({ result: optionalEnum(['ok', 'failed']) });
const sessionListSchema = pageSchema.extend({ search });
const auditLogListSchema = pageSchema.extend({ action: optionalEnum(AUDIT_ACTIONS) });

const idParamsSchema = z.object({ id: z.uuid('id phải là UUID hợp lệ') });

export {
  userListSchema, scholarshipListSchema, applicationListSchema, notificationListSchema, outboxListSchema, ingestionRunListSchema,
  sessionListSchema, auditLogListSchema, idParamsSchema,
};
