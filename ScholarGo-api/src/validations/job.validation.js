import { z } from 'zod';

// Bản demo chạy cho đúng một người: admin đang bấm (admin/be lấy từ phiên đăng nhập, không lấy từ trình duyệt)
const jobUserSchema = z.object({ userId: z.string().uuid() }).strict();

export { jobUserSchema };
