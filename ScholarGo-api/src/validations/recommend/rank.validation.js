import { z } from 'zod';

// Response của dịch vụ AI (contracts/rank/*Response.json). zod mặc định bỏ trường lạ (strip) đúng như hợp đồng.
// Có giới hạn độ dài: lý do được lưu vào notifications.match_reasons và hiện cho người dùng, AI lỗi không được đổ chữ tùy ý
const score = z.number().min(0).max(1);
const id = z.string().min(1).max(64);
const REASON_TEXT_MAX = 300;
const REASONS_MAX = 5;

const reasonSchema = z.object({
  kind: z.enum(['field', 'experience', 'requirement']),
  text: z.string().max(REASON_TEXT_MAX),
});

const rankResponseSchema = z.object({
  version: z.literal('1'),
  model: z.string().max(64),
  results: z.array(z.object({
    id,
    score,
    reasons: z.array(reasonSchema).max(REASONS_MAX).optional(),
  })),
  skipped: z.array(z.object({ id, code: z.enum(['NO_TEXT', 'TOO_LONG']) })).default([]),
});

const similarResponseSchema = z.object({
  version: z.literal('1'),
  model: z.string().max(64),
  results: z.array(z.object({ id, score })),
});

export { rankResponseSchema, similarResponseSchema };
