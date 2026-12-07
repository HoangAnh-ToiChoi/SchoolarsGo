import { z } from 'zod';

import { PASSWORD_MIN_LENGTH, PASSWORD_MAX_LENGTH } from '~/constants/auth.js';

// Email so khớp không phân biệt hoa thường: "An@Mail.com" và "an@mail.com" là một tài khoản (R16).
// Chuẩn hóa ngay ở đầu vào nên model, DB và token đặt lại mật khẩu chỉ thấy chữ thường.
const emailSchema = z.string().trim().toLowerCase().email('Email không hợp lệ').max(255);

const newPasswordSchema = z.string()
  .min(PASSWORD_MIN_LENGTH, `Mật khẩu phải có ít nhất ${PASSWORD_MIN_LENGTH} ký tự`)
  .max(PASSWORD_MAX_LENGTH);

const registerSchema = z.object({
  email: emailSchema,
  password: newPasswordSchema,
  full_name: z.string().min(2, 'Họ tên phải có ít nhất 2 ký tự').max(255),
});

const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Mật khẩu không được để trống'),
});

const forgotPasswordSchema = z.object({
  email: emailSchema,
});

const resetPasswordSchema = z.object({
  token: z.string().min(1, 'Token là bắt buộc'),
  password: newPasswordSchema,
});

// Token xác minh là 64 ký tự hex (32 byte). Chặn chuỗi lạ trước khi băm và tra DB
const verifyEmailSchema = z.object({
  token: z.string().regex(/^[a-f0-9]{64}$/, 'Liên kết xác minh không hợp lệ'),
});

const resendVerificationSchema = z.object({
  email: emailSchema,
});

// ID token Google là JWT ba phần, vài trăm tới hơn 1.000 ký tự
// password chỉ gửi khi nối Google vào tài khoản mật khẩu đã có (lần đầu)
const googleLoginSchema = z.object({
  credential: z.string().min(20).max(4096),
  password: z.string().min(1).max(PASSWORD_MAX_LENGTH).optional(),
});

const changePasswordSchema = z.object({
  current_password: z.string().min(1, 'Mật khẩu hiện tại không được để trống'),
  new_password: newPasswordSchema,
});

export {
  registerSchema, loginSchema, forgotPasswordSchema, resetPasswordSchema, changePasswordSchema, verifyEmailSchema, resendVerificationSchema, googleLoginSchema,
};