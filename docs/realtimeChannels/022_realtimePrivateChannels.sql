-- ============================================================
-- SCHOLARSGO — 022: kênh Realtime riêng tư cho thông báo
-- ============================================================
-- Trước đây kênh user:<realtime_topic> là public: ai biết tên kênh là nghe được.
-- Từ nay kênh thông báo là private: Supabase chỉ cho nghe khi vé (JWT ES256 do BE ký, GET /api/channels/user)
-- mang claim `topic` đúng bằng tên kênh. Kênh công khai `scholarships` giữ nguyên.
--
-- FILE NÀY CỐ Ý NẰM NGOÀI ScholarGo-api/scripts/migrations/: railway chạy `migrate.js --if-auto` trước mỗi lần deploy,
-- để trong thư mục đó thì 022 tự chạy cùng lần deploy BE, trước khi FE mới và khóa ký lên.
-- Khi BE có REALTIME_SIGNING_PRIVATE_KEY, khóa công khai đã nhập vào Supabase → JWT Keys và FE mới đã lên:
-- chuyển file vào ScholarGo-api/scripts/migrations/ (PR riêng) rồi chạy. Bật private trước thì FE cũ (chỉ có anon key) mất tín hiệu chuông.
-- Chạy lại nhiều lần không lỗi. Tín hiệu lỗi chỉ cảnh báo, không làm hỏng câu INSERT (như 010).

BEGIN;

-- Policy chỉ tạo được trên Supabase (có schema realtime + hàm auth.jwt()); DB Postgres thuần thì bỏ qua
DO $$
BEGIN
  IF to_regclass('realtime.messages') IS NULL OR to_regprocedure('auth.jwt()') IS NULL THEN
    RAISE NOTICE '022: không có realtime.messages / auth.jwt() (không phải Supabase), bỏ qua policy';
    RETURN;
  END IF;

  -- RLS trên realtime.messages do Supabase bật sẵn. Không có policy cho anon nên anon key không nghe được kênh private.
  EXECUTE 'DROP POLICY IF EXISTS "user_topic_receive" ON realtime.messages';
  EXECUTE $policy$
    CREATE POLICY "user_topic_receive" ON realtime.messages
      FOR SELECT TO authenticated
      USING (
        realtime.messages.extension = 'broadcast'
        AND realtime.topic() = (SELECT auth.jwt() ->> 'topic')
      )
  $policy$;
END
$$;

-- Thông báo mới → kênh private của từng người (tham số cuối của realtime.send: true = private)
CREATE OR REPLACE FUNCTION signal_notifications_inserted() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  topic TEXT;
BEGIN
  FOR topic IN
    SELECT DISTINCT 'user:' || u.realtime_topic
    FROM inserted_rows n
    JOIN users u ON u.id = n.user_id
  LOOP
    BEGIN
      PERFORM realtime.send('{}'::jsonb, 'notification', topic, true);
    EXCEPTION WHEN OTHERS THEN
      RAISE WARNING 'signal_notifications_inserted: %', SQLERRM;
    END;
  END LOOP;
  RETURN NULL;
END;
$$;

COMMIT;
