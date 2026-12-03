import getSupabase from '~/configs/supabase.js';

class ChannelModel {
  /** Tên kênh realtime ngẫu nhiên của người dùng (migration 010). */
  async findUserTopic(userId) {
    const { data, error } = await getSupabase()
      .from('users')
      .select('realtime_topic')
      .eq('id', userId)
      .maybeSingle();
    if (error) throw error;

    return data?.realtime_topic ?? null;
  }
}

export default new ChannelModel();
