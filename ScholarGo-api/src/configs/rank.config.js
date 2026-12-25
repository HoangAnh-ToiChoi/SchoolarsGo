// Dịch vụ AI xếp hạng (docs/rankContract.md). Hàm, không phải hằng số, để chạy thử đổi env được
const DEFAULT_TIMEOUT_MS = 8000;

function getRankConfig() {
  const url = (process.env.RANK_URL || '').replace(/\/+$/, '');
  const timeout = Number(process.env.RANK_TIMEOUT_MS);
  const enabled = process.env.RANK_ENABLED !== 'false';

  return {
    url,
    key: process.env.RANK_KEY || '',
    timeoutMs: timeout > 0 ? timeout : DEFAULT_TIMEOUT_MS,
    // Thiếu URL hoặc khóa thì coi như tắt: dùng cách chấm theo luật
    enabled: enabled && Boolean(url) && Boolean(process.env.RANK_KEY),
  };
}

export { getRankConfig };
