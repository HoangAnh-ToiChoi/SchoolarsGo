/**
 * Khối kênh Realtime (docs/realtimeChannels/plan.md). BE chính chỉ gọi qua file này.
 * Đường truyền là Supabase Realtime; khối này lo việc cấp vé để chỉ chủ kênh nghe được.
 * Không gọi ngược service của BE chính; cần dữ liệu thì dùng model trong khối.
 */
import ticketService from '~/channels/services/ticket.service.js';

async function issueTicket(userId) {
  return ticketService.issue(userId);
}

export { issueTicket };
