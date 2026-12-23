import * as database from '~/configs/database.config.js';
import { buildWhere } from '~/utils/sqlFilter.js';
import { toOffset } from '~/utils/pagination.js';

// Chạy thử (dry_run) không ghi học bổng nào nên không hiện cho admin
const RESULT_CONDITION = Object.freeze({ failed: 'error IS NOT NULL', ok: 'error IS NULL' });

class IngestionRunModel {
  async findPage({ result, page, limit }) {
    const { where, params } = buildWhere([
      [false, p => `dry_run = ${p}`],
      [result && true, p => `${RESULT_CONDITION[result]} AND ${p}::boolean`],
    ]);
    const next = params.length + 1;
    const [count, runs] = await Promise.all([
      database.queryOne(`SELECT COUNT(*)::int AS total FROM ingestion_runs ${where}`, params),
      database.query(
        `SELECT id, source, started_at AT TIME ZONE 'UTC' AS started_at, finished_at AT TIME ZONE 'UTC' AS finished_at,
                fetched, rejected, inserted, updated, skipped, error
         FROM ingestion_runs ${where}
         ORDER BY ingestion_runs.started_at DESC, id LIMIT $${next} OFFSET $${next + 1}`,
        [...params, limit, toOffset({ page, limit })]
      ),
    ]);
    return { rows: runs.rows, total: count.total };
  }
}

export default new IngestionRunModel();
