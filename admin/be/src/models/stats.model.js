import * as database from '~/configs/database.config.js';
import { VN_TODAY_SQL, openDeadlineSql, utcToVnSql } from '~/utils/deadline.js';

const VN_WEEK_SQL = `date_trunc('week', ${VN_TODAY_SQL}::timestamp)`;

/** Mọi mốc tuần / ngày tính theo giờ VN và luôn đủ mốc: tuần không có ai đăng ký vẫn trả 0, đường không bị nhảy cóc. */
class StatsModel {
  getSummary() {
    return database.queryOne(`
      SELECT
        (SELECT COUNT(*)::int FROM users) AS total_users,
        (SELECT COUNT(*)::int FROM users WHERE ${utcToVnSql('created_at')} >= ${VN_WEEK_SQL}) AS new_users_this_week,
        (SELECT COUNT(*)::int FROM scholarships WHERE is_active) AS total_scholarships,
        (SELECT COUNT(*)::int FROM scholarships WHERE is_active AND ${openDeadlineSql()}) AS open_scholarships,
        (SELECT COUNT(*)::int FROM applications) AS total_applications,
        (SELECT COUNT(*)::int FROM applications WHERE ${utcToVnSql('created_at')} >= ${VN_WEEK_SQL}) AS new_applications_this_week,
        (SELECT COUNT(DISTINCT user_id)::int FROM user_sessions WHERE revoked_at IS NULL AND expires_at > now()) AS signed_in_users,
        (SELECT COUNT(*)::int FROM user_sessions WHERE revoked_at IS NULL AND expires_at > now()) AS active_sessions
    `);
  }

  async getUsersByWeek(weeks) {
    const { rows } = await database.query(
      `SELECT TO_CHAR(w.week, 'YYYY-MM-DD') AS week, COUNT(u.id)::int AS count
       FROM generate_series(${VN_WEEK_SQL} - make_interval(weeks => $1::int - 1), ${VN_WEEK_SQL}, '1 week') AS w(week)
       LEFT JOIN users u ON date_trunc('week', ${utcToVnSql('u.created_at')}) = w.week
       GROUP BY w.week ORDER BY w.week`,
      [weeks]
    );
    return rows;
  }

  async getApplicationsByStatus() {
    const { rows } = await database.query('SELECT status, COUNT(*)::int AS count FROM applications GROUP BY status');
    return rows;
  }

  async getOpenScholarshipsByCountry() {
    const { rows } = await database.query(
      `SELECT country, COUNT(*)::int AS count FROM scholarships
       WHERE is_active AND ${openDeadlineSql()}
       GROUP BY country ORDER BY count DESC, country`
    );
    return rows;
  }

  async getViewsByDay(days) {
    const { rows } = await database.query(
      `SELECT TO_CHAR(d.day, 'YYYY-MM-DD') AS day, COUNT(v.user_id)::int AS count
       FROM generate_series(${VN_TODAY_SQL} - ($1::int - 1), ${VN_TODAY_SQL}, '1 day') AS d(day)
       LEFT JOIN scholarship_views v ON v.viewed_on = d.day::date
       GROUP BY d.day ORDER BY d.day`,
      [days]
    );
    return rows;
  }

  async getIngestionByWeek(weeks) {
    const { rows } = await database.query(
      `SELECT TO_CHAR(w.week, 'YYYY-MM-DD') AS week,
              COALESCE(SUM(r.inserted), 0)::int AS inserted, COALESCE(SUM(r.updated), 0)::int AS updated
       FROM generate_series(${VN_WEEK_SQL} - make_interval(weeks => $1::int - 1), ${VN_WEEK_SQL}, '1 week') AS w(week)
       LEFT JOIN ingestion_runs r ON NOT r.dry_run AND date_trunc('week', ${utcToVnSql('r.started_at')}) = w.week
       GROUP BY w.week ORDER BY w.week`,
      [weeks]
    );
    return rows;
  }
}

export default new StatsModel();
