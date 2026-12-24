import { z } from 'zod';

import { NOTIFICATION_CHANNELS } from '~/constants/notificationPreference.js';

const notificationQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).optional().default(30),
});

const notificationIdSchema = z.object({
  id: z.string().uuid('id thông báo không hợp lệ'),
});

const channelSchema = z.enum(NOTIFICATION_CHANNELS, { message: `Kênh phải là một trong: ${NOTIFICATION_CHANNELS.join(', ')}` });

// Đổi một phần: gửi loại nào đổi loại đó, ít nhất một loại
const notificationPreferenceSchema = z.object({
  deadline: channelSchema.optional(),
  filter: channelSchema.optional(),
  profile: channelSchema.optional(),
  interest: channelSchema.optional(),
}).strict().refine(value => Object.keys(value).length > 0, { message: 'Cần ít nhất một loại thông báo để đổi' });

export { notificationQuerySchema, notificationIdSchema, notificationPreferenceSchema };
