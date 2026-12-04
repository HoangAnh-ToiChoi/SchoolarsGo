import getSupabase from '~/configs/supabase.js';

class AuthModel {
  async findByEmail(email) {
    const { data, error } = await getSupabase().from('users').select('id').eq('email', email).maybeSingle();
    if (error) throw error;
    return data;
  }

  async findByEmailWithCredentials(email) {
    const { data, error } = await getSupabase()
      .from('users')
      .select('id, email, password_hash, full_name, avatar_url, phone, date_of_birth, role, is_active, created_at, email_verified_at, login_lock_level, login_locked_until, login_blocked_at')
      .eq('email', email)
      .maybeSingle();
    if (error) throw error;
    return data;
  }

  async findById(id) {
    const { data, error } = await getSupabase()
      .from('users')
      .select('id, email, full_name, avatar_url, phone, date_of_birth, role, created_at')
      .eq('id', id)
      .maybeSingle();
    if (error) throw error;
    return data;
  }

  async findCredentialsById(id) {
    const { data, error } = await getSupabase().from('users').select('id, password_hash').eq('id', id).maybeSingle();
    if (error) throw error;
    return data;
  }

  async findSessionUserById(id) {
    const { data, error } = await getSupabase()
      .from('users')
      .select('id, email, full_name, avatar_url, phone, date_of_birth, role, is_active, email_verified_at')
      .eq('id', id)
      .maybeSingle();
    if (error) throw error;
    return data;
  }

  async createUser({ email, passwordHash, fullName }) {
    const { data, error } = await getSupabase()
      .from('users')
      .insert({ email, password_hash: passwordHash, full_name: fullName, role: 'user' })
      .select('id, email, full_name, role, created_at')
      .single();
    if (error) throw error;
    return data;
  }

  /** Người dùng theo email, đủ cột để quyết định gửi lại mail xác minh. */
  async findVerificationByEmail(email) {
    const { data, error } = await getSupabase()
      .from('users')
      .select('id, email, full_name, role, is_active, email_verified_at')
      .eq('email', email)
      .maybeSingle();
    if (error) throw error;
    return data;
  }

  async saveVerifyToken(userId, tokenHash, expiresAt) {
    const { error } = await getSupabase()
      .from('users')
      .update({ verify_token: tokenHash, verify_token_expires: expiresAt })
      .eq('id', userId);
    if (error) throw error;
  }

  async findByVerifyToken(tokenHash) {
    const { data, error } = await getSupabase()
      .from('users')
      .select('id, verify_token_expires')
      .eq('verify_token', tokenHash)
      .maybeSingle();
    if (error) throw error;
    return data;
  }

  // Xóa token cùng lúc: link chỉ dùng được một lần
  async markEmailVerified(userId) {
    const { error } = await getSupabase()
      .from('users')
      .update({ email_verified_at: new Date().toISOString(), verify_token: null, verify_token_expires: null })
      .eq('id', userId);
    if (error) throw error;
  }

  async updateLastLogin(userId) {
    const { data, error } = await getSupabase()
      .from('users')
      .update({ last_login_at: new Date().toISOString() })
      .eq('id', userId)
      .select('id, email, full_name, role')
      .single();
    if (error) throw error;
    return data;
  }

  async saveResetToken(userId, tokenHash, expiresAt) {
    const { error } = await getSupabase()
      .from('users')
      .update({ reset_token: tokenHash, reset_token_expires: expiresAt })
      .eq('id', userId);
    if (error) throw error;
  }

  async findByResetToken(tokenHash) {
    const { data, error } = await getSupabase()
      .from('users')
      .select('id, email, is_active, reset_token_expires')
      .eq('reset_token', tokenHash)
      .maybeSingle();
    if (error) throw error;
    return data;
  }

  // Xóa luôn token đặt lại còn hạn: đổi mật khẩu xong thì link cũ trong hộp thư hết tác dụng
  async updatePasswordHash(userId, newPasswordHash) {
    const { error } = await getSupabase().from('users').update({ password_hash: newPasswordHash, reset_token: null, reset_token_expires: null }).eq('id', userId);
    if (error) throw error;
  }

  async clearResetToken(userId, newPasswordHash) {
    const { error } = await getSupabase()
      .from('users')
      .update({ password_hash: newPasswordHash, reset_token: null, reset_token_expires: null })
      .eq('id', userId);
    if (error) throw error;
  }
}

export default new AuthModel();