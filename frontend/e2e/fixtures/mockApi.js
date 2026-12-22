// Giả lập lớp HTTP /api/** có trạng thái (Phương án A cho F13/F19) bám đúng hợp đồng docs/api.md.
// Ghi lại các request quan trọng (cvUploads, profileUpdates, alertCreates, readNotificationIds) để spec assert hợp đồng.
const inDays = (days) => new Date(Date.now() + days * 864e5).toISOString();

export const E2E_USER = {
  id: '00000000-0000-4000-8000-000000000001',
  full_name: 'Nguyễn Minh Anh',
  email: 'minhanh@scholarsgo.test',
  avatar_url: null,
  role: 'user',
};

export const E2E_ADMIN = {
  id: '00000000-0000-4000-8000-000000000099',
  full_name: 'Quản trị ScholarsGo',
  email: 'admin@scholarsgo.test',
  avatar_url: null,
  role: 'admin',
};

const E2E_NEWS_IMAGE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="450"><rect width="100%" height="100%" fill="#F5F5F7"/><rect x="32" y="32" width="120" height="24" rx="12" fill="#CC2C2C"/></svg>`;

export const E2E_NEWS = [
  {
    id: 'news-1',
    title: 'MEXT 2027 mở đơn toàn phần cho ứng viên nghiên cứu sinh Việt Nam',
    description: 'Chính phủ Nhật Bản công bố mốc nộp hồ sơ sớm kèm hướng dẫn đề cương nghiên cứu chuẩn.',
    category: 'Học bổng',
    link: 'https://www.studyinjapan.go.jp/en/',
    imageUrl: 'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?w=600&q=80',
    pubDate: inDays(-1),
    source: 'Study International',
  },
  {
    id: 'news-2',
    title: 'Kinh nghiệm chuẩn bị bảng điểm và thư giới thiệu bậc Thạc sĩ châu Âu',
    description: 'Những tiêu chí hội đồng tuyển sinh đánh giá cao khi xét hồ sơ nhóm ngành Khoa học máy tính.',
    category: 'Du học',
    link: 'https://www.chevening.org/scholarships/',
    imageUrl: 'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?w=600&q=80',
    pubDate: inDays(-3),
    source: 'VnExpress Giáo dục',
  },
  {
    id: 'news-3',
    title: 'Cập nhật thủ tục chứng minh tài chính visa du học Úc năm 2027',
    description: 'Ứng viên nhận học bổng toàn phần được miễn một số giấy tờ chứng minh thu nhập gia đình.',
    category: 'Visa',
    link: 'https://australiaawardsvietnam.org/',
    imageUrl: 'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?w=600&q=80',
    pubDate: inDays(-5),
    source: 'Tuổi Trẻ Giáo dục',
  },
  {
    id: 'news-4',
    title: 'Xu hướng học bổng STEM và Trí tuệ nhân tạo tại khu vực châu Á',
    description: 'Nhiều đại học tăng chỉ tiêu hỗ trợ sinh hoạt phí cho sinh viên nghiên cứu liên ngành.',
    category: 'Giáo dục',
    link: 'https://www.studyinjapan.go.jp/en/planning/scholarships/',
    imageUrl: 'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?w=600&q=80',
    pubDate: inDays(-7),
    source: 'ICEF Monitor',
  },
];

export const E2E_SCHOLARSHIPS = [
  {
    id: '10000000-0000-4000-8000-000000000001',
    slug: 'mext-research-student',
    title: 'MEXT Research Student Scholarship',
    provider: 'Bộ Giáo dục Nhật Bản (MEXT)',
    country: 'Japan',
    degree: 'Master',
    degree_source: 'admin',
    coverage: 'Full',
    deadline: inDays(12),
    intake: '04/2027',
    language: 'English',
    field_of_study: 'Computer Science, Artificial Intelligence, Engineering',
    min_gpa: 3.0,
    min_ielts: 6.5,
    eligible_nationalities: ['VN'],
    max_age: 35,
    amount: 35000,
    currency: 'USD',
    description: 'Học bổng toàn phần của Chính phủ Nhật Bản dành cho ứng viên nghiên cứu và học thạc sĩ tại các đại học hàng đầu.',
    benefits: '- Miễn 100% học phí\n- Sinh hoạt phí hằng tháng\n- Vé máy bay khứ hồi',
    eligibility: '- Công dân Việt Nam\n- Đã tốt nghiệp đại học\n- GPA tối thiểu 3.0/4.0',
    requirements: '- CV\n- Đề cương nghiên cứu\n- Bảng điểm đại học\n- Chứng chỉ IELTS',
    application_url: 'https://www.studyinjapan.go.jp/en/',
    source: 'studyinjapan.go.jp',
    source_url: 'https://www.studyinjapan.go.jp/en/planning/scholarships/',
    is_saved: true,
  },
  {
    id: '10000000-0000-4000-8000-000000000002',
    slug: 'chevening-scholarship',
    title: 'Chevening Scholarship',
    provider: 'Chính phủ Vương quốc Anh',
    country: 'UK',
    degree: 'Master',
    degree_source: 'admin',
    coverage: 'Full',
    deadline: inDays(6),
    intake: '09/2027',
    language: 'English',
    field_of_study: 'Data Science, Public Policy, Economics',
    min_gpa: 3.0,
    min_ielts: 6.5,
    eligible_nationalities: ['VN'],
    max_age: 35,
    amount: 45000,
    currency: 'USD',
    description: 'Chương trình học bổng toàn phần một năm thạc sĩ tại Vương quốc Anh dành cho sinh viên có tiềm năng lãnh đạo.',
    benefits: '- Toàn bộ học phí\n- Sinh hoạt phí và chi phí visa',
    eligibility: '- Quốc tịch Việt Nam\n- Tốt nghiệp đại học',
    requirements: '- CV\n- 4 bài luận\n- 2 thư giới thiệu',
    application_url: 'https://www.chevening.org/scholarships/',
    source: 'chevening.org',
    source_url: 'https://www.chevening.org/vietnam/',
    is_saved: false,
  },
  {
    id: '10000000-0000-4000-8000-000000000003',
    slug: 'australia-awards',
    title: 'Australia Awards Scholarship',
    provider: 'Chính phủ Úc',
    country: 'Australia',
    degree: 'Master',
    degree_source: 'admin',
    coverage: 'Full',
    deadline: inDays(45),
    intake: '02/2027',
    language: 'English',
    field_of_study: 'Computer Science, Education, Public Health',
    min_gpa: 2.8,
    min_ielts: 6.5,
    eligible_nationalities: ['VN'],
    max_age: 40,
    amount: 55000,
    currency: 'USD',
    description: 'Học bổng Chính phủ Úc hỗ trợ đào tạo sau đại học cho ứng viên đến từ Việt Nam.',
    benefits: '- Học phí toàn phần\n- Trợ cấp sinh hoạt và bảo hiểm y tế',
    eligibility: '- Công dân Việt Nam\n- IELTS từ 6.5 trở lên',
    requirements: '- CV\n- Bảng điểm\n- Thư giới thiệu',
    application_url: 'https://australiaawardsvietnam.org/',
    source: 'australiaawardsvietnam.org',
    source_url: 'https://australiaawardsvietnam.org/',
    is_saved: false,
  },
];

function json(route, body, status = 200) {
  return route.fulfill({
    status,
    contentType: 'application/json; charset=utf-8',
    body: JSON.stringify(body),
  });
}

function parseJsonBody(request) {
  const raw = request.postData();
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

export async function installMockApi(page, { authenticated = false, withAlerts = false, role = 'user', loginDelayMs = 0 } = {}) {
  const baseUser = role === 'admin' ? E2E_ADMIN : E2E_USER;
  if (authenticated) {
    await page.addInitScript((summary) => {
      window.localStorage.setItem('scholarsgo.session', JSON.stringify(summary));
    }, { full_name: baseUser.full_name, avatar_url: baseUser.avatar_url });
  }
  // Chặn ảnh Unsplash ngoài mạng để /news chạy tức thì, ổn định trên CI và không phát sinh lỗi mạng ngoài
  await page.route('https://images.unsplash.com/**', (route) =>
    route.fulfill({ status: 200, contentType: 'image/svg+xml', body: E2E_NEWS_IMAGE_SVG })
  );
  const now = new Date().toISOString();
  const initialAlerts = withAlerts
    ? [
        {
          id: '60000000-0000-4000-8000-000000000091',
          filters: { country: 'Japan', degree: 'Master', coverage: 'Full', search: 'Artificial Intelligence' },
          enabled: true,
          created_at: now,
        },
        {
          id: '60000000-0000-4000-8000-000000000092',
          filters: { country: 'UK', degree: 'PhD' },
          enabled: false,
          created_at: now,
        },
      ]
    : [];
  const state = {
    authenticated,
    user: { ...baseUser },
    profile: {
      id: '20000000-0000-4000-8000-000000000001',
      user_id: E2E_USER.id,
      gpa: 3.2,
      english_level: 'IELTS 6.5',
      target_country: 'Japan',
      target_major: 'Computer Science',
      target_degree: 'Master',
      target_intake: 'Fall 2027',
      nationality: 'VN',
      birth_year: 2001,
      current_degree: 'Bachelor',
      major: 'Information Technology',
      experience: '',
      certificates: [{ type: 'IELTS', score: 6.5 }],
      bio: 'Định hướng nghiên cứu trí tuệ nhân tạo và hệ thống phân tán.',
      match_alerts: false,
      email_digest: true,
      ai_consent: false,
    },
    documents: [
      {
        id: '30000000-0000-4000-8000-000000000001',
        type: 'cv',
        file_name: 'NguyenMinhAnh_CV.pdf',
        file_size: 245760,
        file_url: 'https://example.org/docs/cv.pdf',
        created_at: now,
      },
    ],
    savedIds: new Set([E2E_SCHOLARSHIPS[0].id]),
    applications: [
      {
        id: '40000000-0000-4000-8000-000000000001',
        scholarship_id: E2E_SCHOLARSHIPS[0].id,
        status: 'draft',
        notes: 'Cần hoàn thiện đề cương nghiên cứu trước cuối tháng.',
        checklist: [
          { item: 'CV học thuật', done: true },
          { item: 'Bảng điểm đại học', done: false },
          { item: 'Chứng chỉ IELTS', done: false },
        ],
        documents_used: [],
        applied_at: null,
        created_at: now,
        updated_at: now,
        scholarships: E2E_SCHOLARSHIPS[0],
        scholarship: E2E_SCHOLARSHIPS[0],
      },
    ],
    alerts: initialAlerts,
    notifications: [
      {
        id: '50000000-0000-4000-8000-000000000002',
        type: 'new_match',
        match_level: 2,
        match_reasons: ['GPA đạt yêu cầu tối thiểu 2.8/4.0', 'Khớp bậc Thạc sĩ và ngành Computer Science'],
        milestone: null,
        days_left: 45,
        application_id: null,
        alert: null,
        read_at: null,
        created_at: now,
        scholarship: E2E_SCHOLARSHIPS[2],
      },
    ],
    // Dữ liệu ghi nhận để test E2E khẳng định hợp đồng request
    log: {
      loginBodies: [],
      cvUploads: [],
      profileUpdates: [],
      alertCreates: [],
      readNotificationIds: [],
    },
  };

  await page.route('**/api/**', async function handleApiRoute(route) {
    const request = route.request();
    const method = request.method().toUpperCase();
    const urlObj = new URL(request.url());
    const path = urlObj.pathname.replace(/^\/api/, '');

    // Auth
    if (method === 'POST' && path === '/auth/login') {
      const body = parseJsonBody(request);
      state.log.loginBodies.push(body);
      if (loginDelayMs > 0) await new Promise((resolve) => setTimeout(resolve, loginDelayMs));
      state.authenticated = true;
      return json(route, { success: true, data: { user: state.user } });
    }
    if (method === 'POST' && path === '/auth/verifyEmail') {
      return json(route, { success: true, data: { verified: true }, message: 'Xác minh email thành công' });
    }
    if (method === 'GET' && path === '/auth/me') {
      if (!state.authenticated) {
        return json(route, { success: false, code: 'ACCESS_TOKEN_MISSING', message: 'Chưa đăng nhập' }, 401);
      }
      return json(route, { success: true, data: state.user });
    }
    if (method === 'POST' && path === '/auth/refresh') {
      if (!state.authenticated) return json(route, { success: false, code: 'REFRESH_TOKEN_MISSING' }, 401);
      return json(route, { success: true, data: { user: state.user } });
    }
    if (method === 'POST' && path === '/auth/logout') {
      state.authenticated = false;
      return json(route, { success: true, data: null });
    }
    if (method === 'GET' && path === '/auth/account') {
      return json(route, { success: true, data: { email: state.user.email, phone: null, date_of_birth: null } });
    }
    if (method === 'GET' && path === '/auth/sessions') {
      return json(route, {
        success: true,
        data: [{ id: 'sess-1', user_agent: 'Chromium E2E', ip_address: '127.0.0.1', is_current: true, last_used_at: now, created_at: now }],
      });
    }
    if (method === 'GET' && path === '/channels/user') {
      return json(route, { success: false, code: 'CHANNEL_NOT_FOUND', message: 'Realtime tắt trong môi trường E2E' }, 404);
    }

    // Profile & CV
    if (method === 'GET' && path === '/profile') {
      return json(route, { success: true, data: { ...state.profile, documents: state.documents } });
    }
    if (method === 'PUT' && path === '/profile') {
      const body = parseJsonBody(request);
      state.log.profileUpdates.push(body);
      Object.assign(state.profile, body);
      return json(route, { success: true, data: { ...state.profile } });
    }
    if (method === 'POST' && path === '/profile/cv') {
      const contentType = request.headers()['content-type'] || '';
      const rawBuffer = request.postDataBuffer() || Buffer.alloc(0);
      state.log.cvUploads.push({ contentType, rawText: rawBuffer.toString('utf8') });
      const extracted = {
        gpa: 3.75,
        certificates: [{ type: 'IELTS', score: 7.5 }],
        birth_year: 2001,
        current_degree: 'Bachelor',
        major: 'Computer Science',
        experience: '1 năm thực tập phát triển phần mềm tại phòng lab AI',
        fields: ['Computer Science', 'Data Science'],
        skills: ['Python', 'Machine Learning'],
      };
      const { fields, skills, ...profileFields } = extracted;
      Object.assign(state.profile, profileFields, { cv_fields: fields, cv_skills: skills });
      return json(route, {
        success: true,
        data: { profile: { ...state.profile }, extracted },
        message: 'Đã đọc CV và cập nhật hồ sơ',
      });
    }
    if (method === 'GET' && path === '/forYou') {
      return json(route, { success: true, data: [], meta: { has_cv: false, total: 0 } });
    }
    if (method === 'POST' && path === '/interactions/views') {
      return json(route, { success: true, data: null });
    }
    if (method === 'GET' && path === '/documents') {
      return json(route, { success: true, data: state.documents });
    }

    // Recommend
    if (method === 'POST' && path === '/recommend') {
      return json(route, {
        success: true,
        data: [
          {
            scholarship: E2E_SCHOLARSHIPS[0],
            match_score: 0.91,
            confidence: 'high',
            match_source: 'ai',
            reasons: ['GPA vượt yêu cầu tối thiểu 3.0/4.0', 'Phù hợp quốc gia Nhật Bản và ngành Computer Science'],
            profile_readiness: { overall: 0.88 },
            profile_gaps: [],
            profile_enrichment_gaps: [],
          },
          {
            scholarship: E2E_SCHOLARSHIPS[1],
            match_score: 0.82,
            confidence: 'high',
            match_source: 'ai',
            reasons: ['Đạt chuẩn IELTS 6.5 trở lên', 'Khớp bậc học Thạc sĩ toàn phần'],
            profile_readiness: { overall: 0.88 },
            profile_gaps: [],
            profile_enrichment_gaps: [],
          },
        ],
        meta: { source: 'ai' },
      });
    }

    // Scholarships
    if (method === 'GET' && path === '/scholarships/countries') {
      return json(route, { success: true, data: ['Australia', 'Japan', 'UK'] });
    }
    if (method === 'GET' && path === '/scholarships') {
      const country = urlObj.searchParams.get('country');
      const degree = urlObj.searchParams.get('degree');
      const coverage = urlObj.searchParams.get('coverage');
      const scope = urlObj.searchParams.get('scope');
      const search = (urlObj.searchParams.get('search') || '').toLowerCase();
      const filtered = E2E_SCHOLARSHIPS.filter((s) => {
        if (country && s.country !== country) return false;
        if (degree && s.degree !== degree) return false;
        if (coverage && s.coverage !== coverage) return false;
        if (scope === 'domestic' && s.country !== 'Vietnam') return false;
        if (scope === 'abroad' && s.country === 'Vietnam') return false;
        if (search && !s.title.toLowerCase().includes(search) && !s.provider.toLowerCase().includes(search)) return false;
        return true;
      }).map((s) => ({ ...s, is_saved: state.savedIds.has(s.id) }));
      return json(route, {
        success: true,
        data: filtered,
        meta: { page: 1, limit: 10, total: filtered.length, totalPages: 1 },
      });
    }
    const eligMatch = path.match(/^\/scholarships\/([^/]+)\/eligibility$/);
    if (method === 'GET' && eligMatch) {
      return json(route, {
        success: true,
        data: {
          overall: 'eligible',
          checks: [
            { criterion: 'degree', status: 'pass', need: 'Thạc sĩ', have: 'Thạc sĩ' },
            { criterion: 'gpa', status: 'pass', need: '3.0/4', have: `${state.profile.gpa}/4` },
            { criterion: 'ielts', status: 'pass', need: '6.5', have: '7.5' },
            { criterion: 'nationality', status: 'pass', need: 'VN', have: 'VN' },
            { criterion: 'maxAge', status: 'pass', need: 'tối đa 35 tuổi', have: 'sinh năm 2001' },
          ],
        },
      });
    }
    const simMatch = path.match(/^\/scholarships\/([^/]+)\/similar$/);
    if (method === 'GET' && simMatch) {
      const id = decodeURIComponent(simMatch[1]);
      const others = E2E_SCHOLARSHIPS.filter((s) => s.id !== id);
      return json(route, { success: true, data: others, meta: { source: 'rules' } });
    }
    const detailMatch = path.match(/^\/scholarships\/([^/]+)$/);
    if (method === 'GET' && detailMatch) {
      const key = decodeURIComponent(detailMatch[1]);
      const found = E2E_SCHOLARSHIPS.find((s) => s.slug === key || s.id === key);
      if (!found) return json(route, { success: false, message: 'Không tìm thấy học bổng' }, 404);
      return json(route, { success: true, data: { ...found, is_saved: state.savedIds.has(found.id) } });
    }

    // Saved & Applications
    if (method === 'GET' && path === '/saved') {
      const data = E2E_SCHOLARSHIPS.filter((s) => state.savedIds.has(s.id)).map((s) => ({
        id: `saved-${s.id}`,
        scholarship_id: s.id,
        scholarship: s,
        created_at: now,
      }));
      return json(route, { success: true, data });
    }
    if (method === 'GET' && path === '/applications') {
      return json(route, {
        success: true,
        data: state.applications,
        meta: { page: 1, limit: 20, total: state.applications.length },
      });
    }
    const appDetailMatch = path.match(/^\/applications\/([^/]+)$/);
    if (method === 'GET' && appDetailMatch) {
      const app = state.applications.find((a) => a.id === appDetailMatch[1]);
      if (!app) return json(route, { success: false, message: 'Không tìm thấy đơn' }, 404);
      return json(route, { success: true, data: app });
    }

    // Alerts
    if (method === 'GET' && path === '/alerts') {
      return json(route, { success: true, data: state.alerts });
    }
    if (method === 'POST' && path === '/alerts') {
      const body = parseJsonBody(request);
      state.log.alertCreates.push(body);
      const created = {
        id: `60000000-0000-4000-8000-00000000000${state.alerts.length + 1}`,
        filters: body.filters || {},
        enabled: true,
        created_at: new Date().toISOString(),
      };
      state.alerts = [created, ...state.alerts];
      // Giả lập job mức 1 phát hiện học bổng mới khớp theo dõi vừa đặt
      state.notifications = [
        {
          id: `50000000-0000-4000-8000-00000000010${state.alerts.length}`,
          type: 'new_match',
          match_level: 1,
          match_reasons: null,
          milestone: null,
          days_left: 12,
          application_id: null,
          alert: { id: created.id, filters: created.filters },
          read_at: null,
          created_at: new Date().toISOString(),
          scholarship: E2E_SCHOLARSHIPS[0],
        },
        ...state.notifications,
      ];
      return json(route, { success: true, data: created, message: 'Đã theo dõi bộ lọc này.' }, 201);
    }
    const alertIdMatch = path.match(/^\/alerts\/([^/]+)$/);
    if (method === 'PATCH' && alertIdMatch) {
      const body = parseJsonBody(request);
      const target = state.alerts.find((a) => a.id === alertIdMatch[1]);
      if (!target) return json(route, { success: false, code: 'ALERT_NOT_FOUND' }, 404);
      target.enabled = Boolean(body.enabled);
      return json(route, { success: true, data: target });
    }
    if (method === 'DELETE' && alertIdMatch) {
      state.alerts = state.alerts.filter((a) => a.id !== alertIdMatch[1]);
      return json(route, { success: true, data: null });
    }

    // Notifications
    if (method === 'GET' && path === '/notifications') {
      const unread = state.notifications.filter((n) => !n.read_at).length;
      return json(route, { success: true, data: state.notifications, meta: { unread } });
    }
    const notifReadMatch = path.match(/^\/notifications\/([^/]+)\/read$/);
    if (method === 'PATCH' && notifReadMatch) {
      const id = notifReadMatch[1];
      state.log.readNotificationIds.push(id);
      const target = state.notifications.find((n) => n.id === id);
      if (target && !target.read_at) target.read_at = new Date().toISOString();
      return json(route, { success: true, data: { id } });
    }
    if (method === 'PATCH' && path === '/notifications/readAll') {
      const ts = new Date().toISOString();
      state.notifications.forEach((n) => {
        if (!n.read_at) n.read_at = ts;
      });
      return json(route, { success: true, data: { updated: state.notifications.length } });
    }

    // News
    if (method === 'GET' && path === '/news') {
      return json(route, { success: true, data: E2E_NEWS });
    }

    // Admin
    if (method === 'GET' && path === '/admin/stats') {
      return json(route, {
        success: true,
        data: {
          totalUsers: 128,
          newUsersThisWeek: 9,
          totalScholarships: 64,
          activeScholarships: 51,
          totalApplications: 42,
          applicationsByStatus: { draft: 16, submitted: 15, under_review: 5, interview: 2, accepted: 4 },
        },
      });
    }
    if (method === 'GET' && path === '/admin/stats/chart') {
      return json(route, {
        success: true,
        data: {
          userRegistrationsByWeek: [
            { week: '2026-W48', count: 12 },
            { week: '2026-W49', count: 18 },
            { week: '2026-W50', count: 15 },
            { week: '2026-W51', count: 21 },
          ],
          applicationsByStatus: [
            { status: 'draft', count: 16 },
            { status: 'submitted', count: 15 },
            { status: 'under_review', count: 5 },
            { status: 'accepted', count: 4 },
          ],
        },
      });
    }
    if (method === 'GET' && path === '/admin/users') {
      const users = [
        { ...E2E_ADMIN, is_active: true, created_at: now },
        { ...E2E_USER, is_active: true, created_at: now },
        {
          id: '00000000-0000-4000-8000-000000000002',
          full_name: 'Trần Hoàng Nam',
          email: 'nam.tran@scholarsgo.test',
          role: 'user',
          is_active: true,
          login_locked_until: inDays(1),
          created_at: now,
        },
      ];
      return json(route, {
        success: true,
        data: users,
        meta: { page: 1, limit: 20, total: users.length, totalPages: 1 },
      });
    }

    // Chat history
    if (method === 'GET' && path === '/chat/history') {
      return json(route, { success: true, data: [] });
    }

    return json(route, { success: false, message: `Unmocked E2E endpoint: ${method} ${path}` }, 404);
  });

  return state;
}
