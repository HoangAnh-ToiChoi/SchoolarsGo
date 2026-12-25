import getSupabase from '~/configs/supabase.js';

const CONSENT_COLUMNS = 'chat_consent_at, chat_consent_version, chat_share_questions';
// Hồ sơ rút gọn gửi laptop (thiết kế mục 4): không tên, email, bio, experience
const CHAT_PROFILE_COLUMNS =
  'gpa, gpa_scale, certificates, english_level, target_country, target_major, target_degree, target_intake, current_degree, major, nationality';
const CONVERSATION_COLUMNS = 'id, title, scholarship_id, created_at, updated_at';
// client_message_id: FE nhận ra câu hỏi đã lưu khi bấm "Thử lại", không hiện hai lần
const MESSAGE_COLUMNS = 'id, client_message_id, role, content, sources, mode, incomplete, created_at';
const HISTORY_COLUMNS = 'id, role, content, sources';

// Mọi truy vấn hội thoại / tin nhắn lọc theo user_id: không phải của mình thì như không tồn tại (404)
class ChatAiModel {
  async findConsent(userId) {
    const { data, error } = await getSupabase().from('profiles').select(CONSENT_COLUMNS).eq('user_id', userId).maybeSingle();
    if (error) throw error;
    return data;
  }

  // upsert: người dùng chưa từng mở trang hồ sơ thì chưa có dòng profiles
  async saveConsent(userId, consent) {
    const { data, error } = await getSupabase()
      .from('profiles')
      .upsert({ user_id: userId, ...consent }, { onConflict: 'user_id' })
      .select(CONSENT_COLUMNS)
      .single();
    if (error) throw error;
    return data;
  }

  async findChatProfile(userId) {
    const { data, error } = await getSupabase().from('profiles').select(CHAT_PROFILE_COLUMNS).eq('user_id', userId).maybeSingle();
    if (error) throw error;
    return data;
  }

  async scholarshipExists(scholarshipId) {
    const { data, error } = await getSupabase().from('scholarships').select('id').eq('id', scholarshipId).maybeSingle();
    if (error) throw error;
    return Boolean(data);
  }

  async findConversations(userId, limit) {
    const { data, error } = await getSupabase()
      .from('chat_conversations')
      .select(CONVERSATION_COLUMNS)
      .eq('user_id', userId)
      .order('updated_at', { ascending: false })
      .limit(limit);
    if (error) throw error;
    return data || [];
  }

  async findConversation(id, userId) {
    const { data, error } = await getSupabase()
      .from('chat_conversations')
      .select(CONVERSATION_COLUMNS)
      .eq('id', id)
      .eq('user_id', userId)
      .maybeSingle();
    if (error) throw error;
    return data;
  }

  async createConversation({ userId, title, scholarshipId }) {
    const { data, error } = await getSupabase()
      .from('chat_conversations')
      .insert({ user_id: userId, title, scholarship_id: scholarshipId ?? null })
      .select(CONVERSATION_COLUMNS)
      .single();
    if (error) throw error;
    return data;
  }

  async deleteConversation(id, userId) {
    const { error, count } = await getSupabase()
      .from('chat_conversations')
      .delete({ count: 'exact' })
      .eq('id', id)
      .eq('user_id', userId);
    if (error) throw error;
    return count;
  }

  /** Tin của hội thoại, cũ trước. */
  async findMessages(conversationId, userId, limit) {
    const { data, error } = await getSupabase()
      .from('chat_ai_messages')
      .select(MESSAGE_COLUMNS)
      .eq('conversation_id', conversationId)
      .eq('user_id', userId)
      // `limit` tin MỚI nhất (mới trước); service đảo lại để hiện cũ trước
      .order('created_at', { ascending: false })
      .limit(limit);
    if (error) throw error;
    return data || [];
  }

  /** `limit` tin gần nhất, mới trước (service đảo lại). */
  async findRecentMessages(conversationId, userId, limit) {
    const { data, error } = await getSupabase()
      .from('chat_ai_messages')
      .select(HISTORY_COLUMNS)
      .eq('conversation_id', conversationId)
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(limit);
    if (error) throw error;
    return data || [];
  }

  /** Câu hỏi đã lưu ở lần gửi trước (cùng clientMessageId); không truyền conversationId thì tìm trong mọi hội thoại của người dùng. */
  async findUserMessageByClientId(userId, clientMessageId, conversationId) {
    let query = getSupabase()
      .from('chat_ai_messages')
      .select('id, conversation_id')
      .eq('user_id', userId)
      .eq('client_message_id', clientMessageId)
      .eq('role', 'user');
    if (conversationId) query = query.eq('conversation_id', conversationId);
    const { data, error } = await query.order('created_at', { ascending: false }).limit(1).maybeSingle();
    if (error) throw error;
    return data;
  }

  /** Số câu trả lời của trợ lý AI (không tính chế độ cơ bản) từ mốc `since`. */
  async countAiAnswers(userId, since) {
    const { error, count } = await getSupabase()
      .from('chat_ai_messages')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('role', 'assistant')
      .eq('mode', 'ai')
      .gte('created_at', since);
    if (error) throw error;
    return count ?? 0;
  }

  async insertMessage(row) {
    const { data, error } = await getSupabase().from('chat_ai_messages').insert(row).select('id').single();
    if (error) throw error;
    return data;
  }

  // Hội thoại vừa có tin mới lên đầu danh sách
  async touchConversation(id, userId) {
    const { error } = await getSupabase()
      .from('chat_conversations')
      .update({ updated_at: new Date().toISOString() })
      .eq('id', id)
      .eq('user_id', userId);
    if (error) throw error;
  }
}

export default new ChatAiModel();
