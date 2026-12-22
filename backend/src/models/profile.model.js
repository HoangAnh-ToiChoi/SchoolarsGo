import getSupabase from '~/configs/supabase.js';
import { PROFILE_UPDATABLE_FIELDS, PROFILE_CV_COLUMNS } from '~/constants/profile.js';
import { ELIGIBILITY_PROFILE_COLUMNS } from '~/constants/eligibility.js';

// Cột trả về cho FE: cột ghi được qua PUT /profile + cột CV (chỉ đọc) + khóa và mốc thời gian
const PROFILE_COLUMNS = ['id', 'user_id', ...PROFILE_UPDATABLE_FIELDS, ...PROFILE_CV_COLUMNS, 'created_at', 'updated_at'].join(', ');
// Link tải tài liệu lấy qua GET /documents (link ký có hạn), ở đây chỉ cần thông tin tóm tắt
const PROFILE_DOCUMENT_COLUMNS = 'id, type, file_name, file_size, mime_type, is_verified, created_at';

class ProfileModel {
  async findByUserId(userId) {
    const { data: found, error: profileError } = await getSupabase().from('profiles').select(PROFILE_COLUMNS).eq('user_id', userId).maybeSingle();
    if (profileError) throw profileError;

    let profile = found;
    if (!profile) {
      const { data, error } = await getSupabase().from('profiles').upsert({ user_id: userId }, { onConflict: 'user_id' }).select(PROFILE_COLUMNS).single();
      if (error) throw error;
      profile = data;
    }

    const { data: docs, error: docsError } = await getSupabase().from('documents').select(PROFILE_DOCUMENT_COLUMNS).eq('user_id', userId).order('created_at', { ascending: false });
    if (docsError) throw docsError;
    return { ...profile, documents: docs || [] };
  }

  async upsertProfile(userId, updates) {
    const sent = PROFILE_UPDATABLE_FIELDS.filter(key => updates[key] !== undefined);
    const filtered = Object.fromEntries(sent.map(key => [key, updates[key]]));

    const payload = { user_id: userId, ...filtered, updated_at: new Date().toISOString() };
    const { data, error } = await getSupabase().from('profiles').upsert(payload, { onConflict: 'user_id' }).select(PROFILE_COLUMNS).single();
    if (error) throw error;

    if (updates.full_name) {
      const userUpdate = { full_name: updates.full_name, updated_at: new Date().toISOString() };
      const { error: userError } = await getSupabase().from('users').update(userUpdate).eq('id', userId);
      if (userError) throw userError;
    }

    return data;
  }

  /** Ghi thẳng kết quả đọc CV (POST /profile/cv). `updates` chỉ chứa trường AI đọc được: trường vắng giữ giá trị cũ. */
  async saveCvExtract(userId, updates) {
    const now = new Date().toISOString();
    const payload = { user_id: userId, ...updates, cv_updated_at: now, updated_at: now };

    const { data, error } = await getSupabase().from('profiles').upsert(payload, { onConflict: 'user_id' }).select(PROFILE_COLUMNS).single();
    if (error) throw error;

    return data;
  }

  /** Cột xét điều kiện của hồ sơ. Chưa có hồ sơ → null (không tạo hồ sơ rỗng như findByUserId). */
  async findEligibilityByUserId(userId) {
    const { data, error } = await getSupabase()
      .from('profiles')
      .select(ELIGIBILITY_PROFILE_COLUMNS)
      .eq('user_id', userId)
      .maybeSingle();
    if (error) throw error;

    return data;
  }
}

export default new ProfileModel();