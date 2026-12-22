import getSupabase from '~/configs/supabase.js';

class InteractionModel {
  /** Ghi một lượt xem trong ngày `viewedOn`; đã có lượt trong ngày thì bỏ qua (khóa chính chặn trùng). */
  async insertView(userId, scholarshipId, viewedOn) {
    const row = { user_id: userId, scholarship_id: scholarshipId, viewed_on: viewedOn };
    const { error } = await getSupabase()
      .from('scholarship_views')
      .upsert(row, { onConflict: 'user_id,scholarship_id,viewed_on', ignoreDuplicates: true });
    if (error) throw error;
  }

  /** Ghi một lượt tìm (tổ hợp đã nhận ra) trong ngày `searchedOn`; cùng tổ hợp trong ngày thì bỏ qua. */
  async insertSearch(userId, terms, searchedOn) {
    const row = { user_id: userId, searched_on: searchedOn, ...terms };
    const { error } = await getSupabase()
      .from('scholarship_searches')
      .upsert(row, { onConflict: 'user_id,term_key,searched_on', ignoreDuplicates: true });
    if (error) throw error;
  }

  /** Xóa lượt tìm trước ngày `beforeDay` ('YYYY-MM-DD'). Trả số dòng đã xóa. */
  async deleteSearchesBefore(beforeDay) {
    const { count, error } = await getSupabase()
      .from('scholarship_searches')
      .delete({ count: 'exact' })
      .lt('searched_on', beforeDay);
    if (error) throw error;

    return count || 0;
  }

  /** Xóa lượt xem trước ngày `beforeDay` ('YYYY-MM-DD'). Trả số dòng đã xóa. */
  async deleteViewsBefore(beforeDay) {
    const { count, error } = await getSupabase()
      .from('scholarship_views')
      .delete({ count: 'exact' })
      .lt('viewed_on', beforeDay);
    if (error) throw error;

    return count || 0;
  }
}

export default new InteractionModel();
