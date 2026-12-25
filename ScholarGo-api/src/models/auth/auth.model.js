import getSupabase from '~/configs/supabase.js';
import { ADMIN_ROLE } from '~/constants/auth.js';

// Cột cần để đăng nhập bằng Google rồi mở phiên (toSessionUser, isEmailVerified, khóa tài khoản)
const GOOGLE_USER_COLUMNS = 'id, email, full_name, avatar_url, role, is_active, email_verified_at, google_sub';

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

  /** Người dùng đã nối tài khoản Google (claim "sub"), đủ cột để mở phiên. */
  async findByGoogleSub(googleSub) {
    const { data, error } = await getSupabase()
      .from('users')
      .select(GOOGLE_USER_COLUMNS)
      .eq('google_sub', googleSub)
      .maybeSingle();
    if (error) throw error;
    return data;
  }

  /** Người dùng theo email cho đăng nhập Google: có google_sub để biết đã nối tài khoản Google nào chưa. */
  async findGoogleCandidateByEmail(email) {
    const { data, error } = await getSupabase()
      .from('users')
      .select(GOOGLE_USER_COLUMNS)
      .eq('email', email)
      .maybeSingle();
    if (error) throw error;
    return data;
  }

  /** Nối / cập nhật thông tin từ Google: changes chỉ gồm cột cần ghi (google_sub, avatar_url, email_verified_at). */
  async updateGoogleLink(userId, changes) {
    const { data, error } = await getSupabase()
      .from('users')
      .update(changes)
      .eq('id', userId)
      .select(GOOGLE_USER_COLUMNS)
      .single();
    if (error) throw error;
    return data;
  }

  /** Tài khoản mới từ Google: email đã được Google xác minh, mật khẩu ngẫu nhiên (muốn dùng mật khẩu thì "Quên mật khẩu"). */
  async createGoogleUser({ email, passwordHash, fullName, googleSub, avatarUrl }) {
    const { data, error } = await getSupabase()
      .from('users')
      .insert({
        email, password_hash: passwordHash, full_name: fullName, role: 'user',
        google_sub: googleSub, avatar_url: avatarUrl, email_verified_at: new Date().toISOString(),
      })
      .select(GOOGLE_USER_COLUMNS)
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

  /** Email các admin đang hoạt động, để báo việc cần admin xử lý. */
  async findActiveAdminEmails() {
    const { data, error } = await getSupabase().from('users').select('email').eq('role', ADMIN_ROLE).eq('is_active', true);
    if (error) throw error;
    return data.map(row => row.email);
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
    const { error } = await getSupabase()
      .from('users')
      .update({ password_hash: newPasswordHash, reset_token: null, reset_token_expires: null })
      .eq('id', userId);
    if (error) throw error;
  }
}

export default new AuthModel();