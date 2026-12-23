import { z } from 'zod';

import { PASSWORD_MAX_LENGTH } from '~/constants/auth.js';

// Email lưu chữ thường (migration 015)
const loginSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email('Email không hợp lệ')),
  password: z.string().min(1, 'Vui lòng nhập mật khẩu').max(PASSWORD_MAX_LENGTH),
});

export { loginSchema };
