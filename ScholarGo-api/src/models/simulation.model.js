import getSupabase from '~/configs/supabase.js';
import { onlyOpen, orderByRelevance } from '~/utils/scholarshipFilter.js';

/** Truy vấn của mô phỏng ở trang admin (simulation.service): chỉ đọc học bổng thật đang mở. */
class SimulationModel {
  /** Học bổng thật đang mở, thứ tự như trang chủ; đủ cột cho bộ so khớp mức 1 (id, created_at). */
  async findOpenScholarships(limit) {
    const query = getSupabase().from('scholarships').select('id, created_at');
    const { data, error } = await orderByRelevance(onlyOpen(query)).limit(limit);
    if (error) throw error;

    return data || [];
  }
}

export default new SimulationModel();
