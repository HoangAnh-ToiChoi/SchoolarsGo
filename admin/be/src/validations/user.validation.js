import { z } from 'zod';

import { USER_ROLES } from '~/constants/auth.js';

const changeRoleSchema = z.object({ role: z.enum(USER_ROLES, { message: 'Role phải là "user" hoặc "admin"' }) });
const changeStatusSchema = z.object({ isActive: z.boolean({ message: 'isActive là bắt buộc' }) });

export { changeRoleSchema, changeStatusSchema };
