-- ============================================================
-- SCHOLARSGO — 035: Supabase gọi backend chạy việc định kỳ đúng giờ (docs/release.md)
-- ============================================================
-- Server Render gói free ngủ khi vắng khách, còn lịch của GitHub Actions hay trễ hoặc bỏ lượt. Database không ngủ nên
-- giữ lịch ở đây: pg_cron đến giờ thì pg_net gọi POST /api/jobs/cron/<task>.
--   Đánh thức trước 10 phút để mail 8:00 đi đúng giờ. Mỗi việc gọi lại mỗi 10 phút tới khi backend trả 200 thì thôi:
--   Render có lúc trả 502 vài phút liền mà không khởi động server (25/12/2026). Gọi lại không gửi trùng
--   (notifications và email_outbox đều có ràng buộc UNIQUE).
-- CHỈ chạy khi Vault có đủ hai khóa backend_url và job_trigger_key. DB local không có khóa nên không gọi đi đâu.
-- Giờ trong lịch là UTC (giờ Việt Nam trừ 7). Chạy lại nhiều lần không lỗi: cron.schedule trùng tên thì ghi đè.

CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA pg_catalog;
CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;

BEGIN;

-- Schema riêng: PostgREST chỉ mở schema public nên người dùng không gọi được các hàm này
CREATE SCHEMA IF NOT EXISTS backend_cron;
REVOKE ALL ON SCHEMA backend_cron FROM PUBLIC;

-- Lần gọi gần nhất của mỗi việc: tra kết quả ở net._http_response theo request_id
CREATE TABLE IF NOT EXISTS backend_cron.last_calls (
  task TEXT PRIMARY KEY,
  request_id BIGINT NOT NULL,
  called_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION backend_cron.secret(p_name TEXT)
RETURNS TEXT
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = p_name LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION backend_cron.wake()
RETURNS VOID
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_url TEXT := backend_cron.secret('backend_url');
BEGIN
  IF v_url IS NULL OR backend_cron.secret('job_trigger_key') IS NULL THEN RETURN; END IF;

  PERFORM net.http_get(url := v_url || '/api/health', timeout_milliseconds := 55000);
END;
$$;

-- Hết thời gian chờ thì backend vẫn chạy tiếp: chờ chỉ để ghi kết quả vào net._http_response
CREATE OR REPLACE FUNCTION backend_cron.run(p_task TEXT)
RETURNS VOID
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_url TEXT := backend_cron.secret('backend_url');
  v_key TEXT := backend_cron.secret('job_trigger_key');
  v_request BIGINT;
BEGIN
  IF v_url IS NULL OR v_key IS NULL THEN RETURN; END IF;

  v_request := net.http_post(
    url := v_url || '/api/jobs/cron/' || p_task,
    body := '{}'::jsonb,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-key', v_key),
    timeout_milliseconds := 300000
  );
  INSERT INTO backend_cron.last_calls (task, request_id, called_at) VALUES (p_task, v_request, now())
  ON CONFLICT (task) DO UPDATE SET request_id = EXCLUDED.request_id, called_at = EXCLUDED.called_at;
END;
$$;

-- Gọi lại tới khi lượt này đã trả 200. Mốc 5 giờ: dài hơn khung gọi lại, ngắn hơn 6 giờ pg_net giữ kết quả
CREATE OR REPLACE FUNCTION backend_cron.run_until_done(p_task TEXT)
RETURNS VOID
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM backend_cron.last_calls c
    JOIN net._http_response r ON r.id = c.request_id
    WHERE c.task = p_task AND c.called_at > now() - interval '5 hours' AND r.status_code = 200
  ) THEN
    RETURN;
  END IF;

  PERFORM backend_cron.wake();
  PERFORM backend_cron.run(p_task);
END;
$$;

-- Chỉ gọi khi thật sự có mail đến hạn, để không đánh thức server cả ngày. "sending" quá 10 phút là mail kẹt (033)
CREATE OR REPLACE FUNCTION backend_cron.run_mail_queue()
RETURNS VOID
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.email_outbox
    WHERE next_attempt_at <= now()
      AND (status = 'pending' OR (status = 'sending' AND locked_at < now() - interval '10 minutes'))
  ) THEN
    PERFORM backend_cron.wake();
    PERFORM backend_cron.run('mailQueue');
  END IF;
END;
$$;

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA backend_cron FROM PUBLIC;

SELECT cron.schedule('backend-wake',     '50-59 0 * * *',       $$SELECT backend_cron.wake()$$);                   -- 7:50–7:59
SELECT cron.schedule('backend-sunday',   '*/10 1-3 * * 0',      $$SELECT backend_cron.run_until_done('sundayMorning')$$);     -- 8:00 Chủ nhật, hụt thì gọi lại tới 10:50
SELECT cron.schedule('backend-comeback', '*/10 1-3 * * 1-6',    $$SELECT backend_cron.run_until_done('comeback')$$);          -- 8:00 các ngày khác, như trên
SELECT cron.schedule('backend-deadline', '*/10 19-23 * * *',    $$SELECT backend_cron.run_until_done('deadlineReminders')$$); -- 2:00, hụt thì tới 6:50; mail hẹn 8:00
SELECT cron.schedule('backend-cleanup',  '10-59/10 20-22 * * *', $$SELECT backend_cron.run_until_done('nightlyCleanup')$$);   -- 3:10, hụt thì tới 5:50
SELECT cron.schedule('backend-mail',     '*/5 * * * *',         $$SELECT backend_cron.run_mail_queue()$$);         -- mỗi 5 phút, có mail mới gọi

COMMIT;
