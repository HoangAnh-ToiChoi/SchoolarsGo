import { toVnDate } from '~/utils/deadline.js';

/**
 * notification.model giả chạy trên một "thế giới" trong bộ nhớ (học bổng, mục đã lưu, đơn, bảng notifications
 * có UNIQUE như migration 020). Test đổi thế giới (lưu, bỏ lưu, nộp đơn, dời hạn) rồi xem chuông, không dựng sẵn
 * hình dạng dòng trả về.
 */
function createReminderWorld() {
  const world = {
    scholarships: new Map(),
    saved: [],
    applications: [],
    notifications: [],
    insertCalls: 0,
    clock: Date.parse('2026-01-01T00:00:00Z'),
  };

  const join = (row) => ({ ...row, scholarships: row.scholarships ?? world.scholarships.get(row.scholarship_id) ?? null });
  const dueRows = (items, fromDate, toDate, userId) => items.filter((item) => {
    const scholarship = world.scholarships.get(item.scholarship_id);
    if (!scholarship?.deadline || scholarship.is_active === false) return false;
    const day = toVnDate(scholarship.deadline);
    const inWindow = day >= fromDate && day < toDate;
    return inWindow && (!userId || item.user_id === userId);
  });
  const uniqueKey = (row) => [row.user_id, row.type, row.scholarship_id, row.milestone, row.deadline_day ?? null].join('|');
  const newestFirst = (a, b) => Date.parse(b.created_at) - Date.parse(a.created_at);

  const model = {
    findSavedDueBetween: async (fromDate, toDate, userId = null) => dueRows(world.saved, fromDate, toDate, userId)
      .map((item) => ({ ...item, deadline: world.scholarships.get(item.scholarship_id).deadline })),
    findApplicationsDueBetween: async (fromDate, toDate, userId = null) => dueRows(world.applications, fromDate, toDate, userId)
      .map((app) => ({
        user_id: app.user_id,
        scholarship_id: app.scholarship_id,
        application_id: app.id,
        status: app.status,
        deadline: world.scholarships.get(app.scholarship_id).deadline,
      })),
    // Như ON CONFLICT DO NOTHING với UNIQUE NULLS NOT DISTINCT
    insertIgnoreDuplicates: async (rows) => {
      world.insertCalls += 1;
      // Như DB thật: trả về đúng các dòng vừa ghi (dòng trùng bị bỏ qua)
      const inserted = [];
      for (const row of rows) {
        const exists = world.notifications.some((n) => uniqueKey(n) === uniqueKey(row));
        if (exists) continue;
        world.clock += 60000;
        const stored = {
          id: `n${world.notifications.length + 1}`,
          application_id: null,
          deadline_day: null,
          mailed_at: null,
          read_at: null,
          created_at: new Date(world.clock).toISOString(),
          ...row,
        };
        world.notifications.push(stored);
        inserted.push(stored);
      }
      return inserted;
    },
    findDeadlineByUser: async (userId, { fromDay, toDay, limit }) => world.notifications
      .filter((n) => n.user_id === userId && n.type === 'deadline')
      .filter((n) => n.deadline_day >= fromDay && n.deadline_day < toDay)
      .sort(newestFirst)
      .slice(0, limit)
      .map(join),
    findUnmailedDeadlines: async (fromDay, toDay, userId = null) => world.notifications
      .filter((n) => n.type === 'deadline' && !n.mailed_at && (!userId || n.user_id === userId))
      .filter((n) => n.deadline_day >= fromDay && n.deadline_day < toDay)
      .map(join),
    findByUserAndType: async (userId, type, { limit, since = null }) => world.notifications
      .filter((n) => n.user_id === userId && n.type === type)
      .filter((n) => since === null || Date.parse(n.created_at) >= Date.parse(since))
      .sort(newestFirst)
      .slice(0, limit)
      .map(join),
    markRead: async (userId, id) => {
      const row = world.notifications.find((n) => n.id === id && n.user_id === userId);
      if (row) row.read_at = new Date(world.clock).toISOString();
      return Boolean(row);
    },
    markAllRead: async () => 0,
  };

  return { world, model };
}

export { createReminderWorld };
