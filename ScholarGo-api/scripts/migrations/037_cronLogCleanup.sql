-- ============================================================
-- SCHOLARSGO — 037: dọn nhật ký chạy của pg_cron (docs/release.md)
-- ============================================================
-- pg_cron ghi một dòng vào cron.job_run_details mỗi lần lịch chạy và không tự xóa: các lịch ở 035 tạo khoảng 360 dòng
-- mỗi ngày. Giữ 30 ngày là đủ để tra lỗi.
-- Chỉ xóa nhật ký, không đụng tới lịch (cron.job). Chạy thẳng trong database nên không cần đánh thức backend.
-- Giờ trong lịch là UTC (giờ Việt Nam trừ 7). Chạy lại nhiều lần không lỗi: cron.schedule trùng tên thì ghi đè.

SELECT cron.schedule(
  'cron-log-cleanup',
  '0 21 * * *', -- 4:00 mỗi ngày
  $$DELETE FROM cron.job_run_details WHERE start_time < now() - interval '30 days'$$
);
