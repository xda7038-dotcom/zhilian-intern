// =============================================
// API 接口层 - 统一请求封装 + 登录认证
// =============================================
// 工作模式：
//   MOCK  - 使用本地 DB 数据（默认，无需后端）
//   REAL  - 请求真实后端 API（配置 API_BASE_URL 后生效）
// =============================================

const ApiConfig = {
  // ---- 后端接口地址 ----
  //   自动检测：通过 HTTP 访问时走真实 API（同源 /api/v1）
  //             通过 file:// 打开时走 Mock 模式（localStorage）
  BASE_URL: (function() {
    if (window.location.protocol === 'file:') return '';           // 本地文件 → Mock
    if (window.location.hostname === 'localhost') return '';       // 本地开发 → Mock（可手动改）
    return '/api/v1';                                              // 生产环境 → 真实 API
  })(),

  // ---- 请求超时（毫秒）----
  TIMEOUT: 15000,

  // ---- Token 存储 Key ----
  TOKEN_KEY: 'zhilian_token',
  USER_KEY:  'zhilian_user',

  // ---- 用户数据库 Key（所有注册用户存于此） ----
  USERS_DB_KEY: 'zhilian_users',

  // ---- 是否打印请求日志 ----
  DEBUG: true,

  get isMock() { return !this.BASE_URL; },
};

// =============================================
// 用户数据库 (users 库)
// localStorage key: zhilian_users
// =============================================
const UsersDB = {
  // ---- 内置默认账号（仅用于开发调试，生产环境应删除）----
  _defaults: [
    { id: 'stu_001', username: 'student',  password: '123456', role: 'student',  name: '学生用户',   portal: 'student',  createdAt: '2026-01-01T00:00:00.000Z', isDefault: true },
    { id: 'sch_001', username: 'school',   password: '123456', role: 'school',   name: '教务管理员', portal: 'school',   createdAt: '2026-01-01T00:00:00.000Z', isDefault: true },
    { id: 'com_001', username: 'company',  password: '123456', role: 'company',  name: '企业HR', portal: 'company',  createdAt: '2026-01-01T00:00:00.000Z', isDefault: true },
    { id: 'plt_001', username: 'platform', password: '123456', role: 'platform', name: '运营管理员', portal: 'platform', createdAt: '2026-01-01T00:00:00.000Z', isDefault: true },
  ],

  // ---- 初始化：若 users 库为空则写入默认账号 ----
  init() {
    const raw = localStorage.getItem(ApiConfig.USERS_DB_KEY);
    if (!raw) {
      // 首次访问，将默认账号写入 users 库
      this._save(this._defaults);
      console.log('[UsersDB] 已初始化用户库，写入', this._defaults.length, '个默认账号');
    }
  },

  // ---- 读取全部用户 ----
  getAll() {
    const raw = localStorage.getItem(ApiConfig.USERS_DB_KEY);
    if (!raw) return [...this._defaults];
    try { return JSON.parse(raw); } catch(e) { return [...this._defaults]; }
  },

  // ---- 根据 username 查找 ----
  findByUsername(username) {
    return this.getAll().find(u => u.username === username) || null;
  },

  // ---- 根据 id 查找 ----
  findById(id) {
    return this.getAll().find(u => u.id === id) || null;
  },

  // ---- 新增用户 ----
  add(user) {
    const users = this.getAll();
    users.push(user);
    this._save(users);
  },

  // ---- 更新用户 ----
  update(id, patch) {
    const users = this.getAll();
    const idx = users.findIndex(u => u.id === id);
    if (idx > -1) {
      users[idx] = { ...users[idx], ...patch };
      this._save(users);
      return users[idx];
    }
    return null;
  },

  // ---- 持久化 ----
  _save(users) {
    localStorage.setItem(ApiConfig.USERS_DB_KEY, JSON.stringify(users));
  },
};

// =============================================
// 认证模块
// =============================================
const Auth = {
  // 当前登录用户
  currentUser: null,

  // ---- 初始化：先初始化 users 库，再恢复登录态 ----
  init() {
    UsersDB.init();   // 确保 users 库已初始化
    const saved = localStorage.getItem(ApiConfig.USER_KEY);
    if (saved) {
      try { this.currentUser = JSON.parse(saved); } catch(e) {}
    }
    return this.currentUser;
  },

  // ---- 登录 ----
  async login(username, password) {
    if (ApiConfig.isMock) {
      return this._mockLogin(username, password);
    }
    try {
      const res = await Api.request('POST', '/auth/login', { username, password }, { noAuth: true });
      return this._handleLoginSuccess(res.data);
    } catch(err) {
      return { success: false, message: err.message || '登录失败' };
    }
  },

  _mockLogin(username, password) {
    // 从 users 库查询
    const user = UsersDB.findByUsername(username);
    if (!user || user.password !== password) {
      return { success: false, message: '用户名或密码错误' };
    }
    const userData = {
      id:        user.id,
      username:  user.username,
      role:      user.role,
      name:      user.name,
      portal:    user.portal,
      token:     `mock_token_${user.role}_${Date.now()}`,
      expiresAt: Date.now() + 8 * 3600 * 1000, // 8小时
    };
    return this._handleLoginSuccess(userData);
  },

  // ---- 注册（仅 Mock 模式）----
  async register(regData) {
    if (!ApiConfig.isMock) {
      // 真实模式：调后端注册接口
      try {
        const res = await Api.request('POST', '/auth/register', regData, { noAuth: true });
        return this._handleLoginSuccess(res.data);
      } catch(err) {
        return { success: false, message: err.message || '注册失败' };
      }
    }

    // Mock 模式：本地校验 + 写入 users 库
    const { username, password, name, role } = regData;

    // 校验用户名唯一性
    if (UsersDB.findByUsername(username)) {
      return { success: false, message: '用户名已被占用，请换一个' };
    }

    // 生成新用户
    const rolePortalMap = { student: 'student', school: 'school', company: 'company', platform: 'platform' };
    const newUser = {
      id:        `${role.slice(0,3)}_${Date.now()}`,
      username,
      password,
      role,
      name:      name || username,
      portal:    rolePortalMap[role] || 'student',
      createdAt: new Date().toISOString(),
      isDefault: false,
    };

    UsersDB.add(newUser);
    console.log('[UsersDB] 新用户已注册:', newUser.username);

    // 注册后自动登录
    const userData = {
      id:        newUser.id,
      username:  newUser.username,
      role:      newUser.role,
      name:      newUser.name,
      portal:    newUser.portal,
      token:     `mock_token_${newUser.role}_${Date.now()}`,
      expiresAt: Date.now() + 8 * 3600 * 1000,
      isNewUser: true,  // 标记为新注册用户，用于触发问卷
    };
    return this._handleLoginSuccess(userData);
  },

  _handleLoginSuccess(userData) {
    this.currentUser = userData;
    localStorage.setItem(ApiConfig.TOKEN_KEY, userData.token);
    localStorage.setItem(ApiConfig.USER_KEY, JSON.stringify(userData));
    return { success: true, user: userData };
  },

  // ---- 登出 ----
  logout() {
    this.currentUser = null;
    localStorage.removeItem(ApiConfig.TOKEN_KEY);
    localStorage.removeItem(ApiConfig.USER_KEY);
    // 回到登录页
    LoginModal.show();
  },

  // ---- 获取 Token ----
  getToken() {
    return localStorage.getItem(ApiConfig.TOKEN_KEY) || '';
  },

  // ---- 检查是否已登录 ----
  isLoggedIn() {
    if (!this.currentUser) return false;
    if (this.currentUser.expiresAt && Date.now() > this.currentUser.expiresAt) {
      this.logout();
      return false;
    }
    return true;
  },

  // ---- 获取当前用户角色 ----
  getRole() { return this.currentUser?.role || null; },
  getName() { return this.currentUser?.name || '未登录'; },
  getPortal() { return this.currentUser?.portal || 'student'; },
};

// =============================================
// HTTP 请求核心
// =============================================
const Api = {
  // ---- 基础请求封装 ----
  async request(method, path, body = null, options = {}) {
    const url = ApiConfig.BASE_URL + path;
    const headers = { 'Content-Type': 'application/json' };

    // 注入 Token（非免认证接口）
    if (!options.noAuth) {
      const token = Auth.getToken();
      if (token) headers['Authorization'] = `Bearer ${token}`;
    }

    if (ApiConfig.DEBUG) {
      console.log(`[API] ${method} ${path}`, body || '');
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), ApiConfig.TIMEOUT);

    try {
      const res = await fetch(url, {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      });
      clearTimeout(timer);

      if (res.status === 401) {
        Auth.logout();
        throw new Error('登录已过期，请重新登录');
      }

      const data = await res.json();
      if (!res.ok) throw new Error(data?.message || `请求失败 (${res.status})`);
      return data;
    } catch(err) {
      clearTimeout(timer);
      if (err.name === 'AbortError') throw new Error('请求超时，请检查网络');
      throw err;
    }
  },

  get(path, params, opts)    { return this.request('GET',    path + (params ? '?' + new URLSearchParams(params) : ''), null, opts); },
  post(path, body, opts)     { return this.request('POST',   path, body, opts); },
  put(path, body, opts)      { return this.request('PUT',    path, body, opts); },
  patch(path, body, opts)    { return this.request('PATCH',  path, body, opts); },
  del(path, opts)            { return this.request('DELETE', path, null, opts); },

  // ---- Mock 延迟（模拟网络延迟）----
  async _mockDelay(ms = 180) { return new Promise(r => setTimeout(r, ms)); },
  _ok(data) { return { code: 0, message: 'ok', data }; },
  _err(msg) { throw new Error(msg); },
};

// =============================================
// 业务接口 - 学生端
// =============================================
const StudentApi = {
  // 获取推荐岗位列表
  async getRecommendations(params = {}) {
    if (ApiConfig.isMock) {
      await Api._mockDelay();
      let jobs = [...DB.student.recommendations];
      // 支持 sort 参数
      if (params.sort === 'salary') {
        jobs.sort((a, b) => parseInt(b.salary) - parseInt(a.salary));
      } else if (params.sort === 'date') {
        jobs.sort((a, b) => new Date(b.postDate) - new Date(a.postDate));
      } else {
        jobs.sort((a, b) => b.match - a.match);
      }
      return Api._ok(jobs);
    }
    return Api.get('/student/recommendations', params);
  },

  // 获取学生基础信息
  async getProfile() {
    if (ApiConfig.isMock) {
      await Api._mockDelay();
      return Api._ok({ ...DB.student });
    }
    return Api.get('/student/profile');
  },

  // 更新实习诉求
  async updateDemand(demandData) {
    if (ApiConfig.isMock) {
      await Api._mockDelay(300);
      DB.student.model.demand = { ...DB.student.model.demand, ...demandData };
      StudentPortal.saveToLocalStorage();
      return Api._ok({ updated: true });
    }
    return Api.post('/student/demand', demandData);
  },

  // 更新隐私权限
  async updatePrivacy(privacyData) {
    if (ApiConfig.isMock) {
      await Api._mockDelay();
      DB.student.privacy = { ...DB.student.privacy, ...privacyData };
      StudentPortal.saveToLocalStorage();
      return Api._ok({ updated: true });
    }
    return Api.patch('/student/privacy', privacyData);
  },

  // 更新待遇要求
  async updateSalaryDemand(data) {
    if (ApiConfig.isMock) {
      await Api._mockDelay();
      DB.student.model.demand = { ...DB.student.model.demand, ...data };
      StudentPortal.saveToLocalStorage();
      return Api._ok({ updated: true });
    }
    return Api.patch('/student/salary-demand', data);
  },

  // 投递岗位
  async applyJob(jobId) {
    if (ApiConfig.isMock) {
      await Api._mockDelay(400);
      return Api._ok({ applicationId: `app_${Date.now()}`, status: '待审批' });
    }
    return Api.post('/student/applications', { jobId });
  },

  // 获取申请记录
  async getApplications() {
    if (ApiConfig.isMock) {
      await Api._mockDelay();
      return Api._ok([
        { id: 'a001', jobTitle: '后端开发实习', company: '字节跳动', applyDate: '2026-06-01', status: '面试中', nextStep: '等待二面通知' },
        { id: 'a002', jobTitle: '数据分析实习', company: '腾讯',     applyDate: '2026-06-03', status: '待审批', nextStep: '等待校方审批' },
        { id: 'a003', jobTitle: '算法实习',     company: '蚂蚁集团', applyDate: '2026-05-28', status: '已录用', nextStep: '签署实习协议' },
      ]);
    }
    return Api.get('/student/applications');
  },

  // 获取数据访问日志
  async getDataAccessLogs() {
    if (ApiConfig.isMock) {
      await Api._mockDelay();
      return Api._ok([
        { time: '2026-06-06 08:10', accessor: '字节跳动（AI匹配）', content: '技能画像、实习诉求', permitted: true },
        { time: '2026-06-05 15:32', accessor: '腾讯（AI匹配）',     content: '技能画像',          permitted: true },
        { time: '2026-06-05 10:12', accessor: '某企业（已拦截）',   content: '成绩单',            permitted: false },
        { time: '2026-06-04 09:00', accessor: '校方管理后台',       content: '实习申请状态',      permitted: true },
      ]);
    }
    return Api.get('/student/data-access-logs');
  },

  // ---- 薪资趋势 ----
  async getSalaryTrend(jobTitle) {
    if (ApiConfig.isMock) {
      await Api._mockDelay();
      const trend = DB.student.salaryTrends[jobTitle];
      if (!trend) return Api._ok(null);
      return Api._ok(trend);
    }
    return Api.get('/student/salary-trend', { jobTitle });
  },

  // ---- AI 个性化推荐 ----
  async getAIMatchedJobs(surveyAnswers) {
    if (ApiConfig.isMock) {
      await Api._mockDelay(500);
      // Mock模式: 基于问卷答案做本地排序（规则引擎）
      const jobs = [...DB.student.recommendations];
      const answers = surveyAnswers || {};
      // 简单匹配规则: 如果问卷选择了技能/行业，优先匹配包含相关标签的岗位
      const demandSkills = (answers.skills || []).map(s => s.toLowerCase());
      const demandPositions = (answers.demand || []);
      if (demandSkills.length > 0 || demandPositions.length > 0) {
        jobs.forEach(j => {
          let bonus = 0;
          j.tags.forEach(t => {
            if (demandSkills.includes(t.toLowerCase())) bonus += 5;
          });
          if (demandPositions.includes('skill_grow') && j.tags.some(t => ['Python','Java','算法'].includes(t))) bonus += 3;
          j.aiBonus = bonus;
          j.match = Math.min(99, j.match + bonus);
        });
        jobs.sort((a, b) => b.match - a.match);
      }
      return Api._ok(jobs);
    }
    // Real模式: 调后端AI接口
    return Api.post('/student/ai-match', { surveyAnswers });
  },

  // ---- 学生成绩 ----
  async getGrades() {
    if (ApiConfig.isMock) {
      await Api._mockDelay();
      return Api._ok(DB.student.grades);
    }
    return Api.get('/student/grades');
  },

  // ---- 切换成绩可见性 ----
  async updateGradeVisibility(visible) {
    if (ApiConfig.isMock) {
      await Api._mockDelay();
      DB.student.privacy.allowCompanyViewScore = visible;
      StudentPortal.saveToLocalStorage();
      return Api._ok({ updated: true });
    }
    return Api.patch('/student/privacy', { allowCompanyViewScore: visible });
  },

  // ---- 获取已审核通过的岗位（学生可见） ----
  async getApprovedJobs() {
    if (ApiConfig.isMock) {
      await Api._mockDelay();
      // 过滤: 只展示学校已审核通过的岗位
      const approvedIds = DB.school.approvedJobs;
      const allJobs = [...DB.student.recommendations, ...DB.company.postedJobs.map(p => ({
        id: p.jobId, title: p.title, company: DB.company.name, logo: DB.company.name[0],
        industry: DB.company.industry, city: p.city, salary: p.salary, match: 70 + Math.floor(Math.random()*20),
        tags: p.skills, duration: p.duration, headcount: p.headcount, status: 'open', postDate: p.submitDate,
        description: p.description, requirements: p.requirements, benefits: p.benefits,
      }))];
      return Api._ok(allJobs.filter(j => approvedIds.includes(j.id) || approvedIds.length === 0));
    }
    return Api.get('/student/approved-jobs');
  },
};

// =============================================
// 业务接口 - 校方端
// =============================================
const SchoolApi = {
  // 获取待审批列表
  async getAuditList(params = {}) {
    if (ApiConfig.isMock) {
      await Api._mockDelay();
      let list = [...DB.school.internAudits];
      if (params.status) list = list.filter(a => a.status === params.status);
      return Api._ok(list);
    }
    return Api.get('/school/audits', params);
  },

  // 审批通过
  async approveAudit(auditId) {
    if (ApiConfig.isMock) {
      await Api._mockDelay(300);
      const item = DB.school.internAudits.find(a => a.id === auditId);
      if (!item) Api._err('申请记录不存在');
      item.status = '已通过';
      SchoolPortal.saveToLocalStorage();
      return Api._ok({ id: auditId, status: '已通过' });
    }
    return Api.post(`/school/audits/${auditId}/approve`);
  },

  // 审批拒绝
  async rejectAudit(auditId, reason = '') {
    if (ApiConfig.isMock) {
      await Api._mockDelay(300);
      const item = DB.school.internAudits.find(a => a.id === auditId);
      if (!item) Api._err('申请记录不存在');
      item.status = '已拒绝';
      SchoolPortal.saveToLocalStorage();
      return Api._ok({ id: auditId, status: '已拒绝' });
    }
    return Api.post(`/school/audits/${auditId}/reject`, { reason });
  },

  // 获取规则配置
  async getRules() {
    if (ApiConfig.isMock) {
      await Api._mockDelay();
      return Api._ok(DB.school.rules);
    }
    return Api.get('/school/rules');
  },

  // 保存规则配置
  async saveRules(rules) {
    if (ApiConfig.isMock) {
      await Api._mockDelay(300);
      DB.school.rules = { ...DB.school.rules, ...rules };
      SchoolPortal.saveToLocalStorage();
      return Api._ok({ updated: true });
    }
    return Api.put('/school/rules', rules);
  },

  // 更新黑名单
  async updateBlacklist(list) {
    if (ApiConfig.isMock) {
      await Api._mockDelay();
      DB.school.rules.blacklist = list;
      SchoolPortal.saveToLocalStorage();
      return Api._ok({ blacklist: list });
    }
    return Api.put('/school/rules/blacklist', { list });
  },

  // 更新白名单
  async updateWhitelist(list) {
    if (ApiConfig.isMock) {
      await Api._mockDelay();
      DB.school.rules.whitelist = list;
      SchoolPortal.saveToLocalStorage();
      return Api._ok({ whitelist: list });
    }
    return Api.put('/school/rules/whitelist', { list });
  },

  // 获取课程列表
  async getCourses() {
    if (ApiConfig.isMock) {
      await Api._mockDelay();
      return Api._ok(DB.school.courses);
    }
    return Api.get('/school/courses');
  },

  // 新增/更新课程
  async saveCourse(course) {
    if (ApiConfig.isMock) {
      await Api._mockDelay(300);
      if (course.id) {
        const idx = DB.school.courses.findIndex(c => c.id === course.id);
        if (idx > -1) DB.school.courses[idx] = { ...DB.school.courses[idx], ...course };
      } else {
        course.id = `c${String(DB.school.courses.length + 1).padStart(3, '0')}`;
        DB.school.courses.push(course);
      }
      return Api._ok(course);
    }
    return course.id ? Api.put(`/school/courses/${course.id}`, course) : Api.post('/school/courses', course);
  },

  // 获取实习统计数据
  async getStats() {
    if (ApiConfig.isMock) {
      await Api._mockDelay();
      return Api._ok(DB.school.stats);
    }
    return Api.get('/school/stats');
  },

  // ---- 企业岗位审核 ----

  // 获取待审核企业岗位
  async getJobReviews(params = {}) {
    if (ApiConfig.isMock) {
      await Api._mockDelay();
      let list = [...DB.school.jobReviews];
      if (params.status) list = list.filter(r => r.status === params.status);
      return Api._ok(list);
    }
    return Api.get('/school/job-reviews', params);
  },

  // 审核通过岗位
  async approveJob(jobId) {
    if (ApiConfig.isMock) {
      await Api._mockDelay(300);
      const review = DB.school.jobReviews.find(r => r.jobId === jobId);
      if (!review) Api._err('岗位审核记录不存在');
      review.status = '已通过';
      // 加入已通过列表
      if (!DB.school.approvedJobs.includes(jobId)) {
        DB.school.approvedJobs.push(jobId);
      }
      // 同步更新企业端审核状态
      const posted = DB.company.postedJobs.find(p => p.jobId === jobId);
      if (posted) posted.reviewStatus = '已通过';
      SchoolPortal.saveToLocalStorage();
      return Api._ok({ jobId, status: '已通过' });
    }
    return Api.post(`/school/job-reviews/${jobId}/approve`);
  },

  // 审核拒绝岗位
  async rejectJob(jobId, reason = '') {
    if (ApiConfig.isMock) {
      await Api._mockDelay(300);
      const review = DB.school.jobReviews.find(r => r.jobId === jobId);
      if (!review) Api._err('岗位审核记录不存在');
      review.status = '已拒绝';
      review.reviewNote = reason;
      // 从已通过列表移除（如果之前在里面）
      DB.school.approvedJobs = DB.school.approvedJobs.filter(id => id !== jobId);
      // 同步更新企业端审核状态
      const posted = DB.company.postedJobs.find(p => p.jobId === jobId);
      if (posted) posted.reviewStatus = '已拒绝';
      SchoolPortal.saveToLocalStorage();
      return Api._ok({ jobId, status: '已拒绝', reason });
    }
    return Api.post(`/school/job-reviews/${jobId}/reject`, { reason });
  },

  // 获取已审核通过的岗位列表
  async getApprovedJobs() {
    if (ApiConfig.isMock) {
      await Api._mockDelay();
      return Api._ok(DB.school.approvedJobs);
    }
    return Api.get('/school/approved-jobs');
  },

  // ---- 学生成绩管理 ----

  // 获取学生成绩（支持按学号筛选）
  async getStudentGrades(studentId) {
    if (ApiConfig.isMock) {
      await Api._mockDelay();
      let grades = [...DB.school.studentGrades];
      if (studentId) grades = grades.filter(g => g.studentId === studentId);
      return Api._ok(grades);
    }
    return Api.get('/school/student-grades', { studentId });
  },

  // 录入/更新学生成绩
  async saveStudentGrade(data) {
    if (ApiConfig.isMock) {
      await Api._mockDelay(300);
      if (data.id) {
        const idx = DB.school.studentGrades.findIndex(g => g.id === data.id);
        if (idx > -1) DB.school.studentGrades[idx] = { ...DB.school.studentGrades[idx], ...data };
      } else {
        data.id = `g${String(DB.school.studentGrades.length + 100).padStart(3, '0')}`;
        DB.school.studentGrades.push(data);
      }
      SchoolPortal.saveToLocalStorage();
      return Api._ok(data);
    }
    return data.id ? Api.put(`/school/student-grades/${data.id}`, data) : Api.post('/school/student-grades', data);
  },

  // 批量导入成绩
  async batchImportGrades(records) {
    if (ApiConfig.isMock) {
      await Api._mockDelay(500);
      records.forEach(r => {
        r.id = `g${String(DB.school.studentGrades.length + 100).padStart(3, '0')}`;
        DB.school.studentGrades.push(r);
      });
      SchoolPortal.saveToLocalStorage();
      return Api._ok({ imported: records.length });
    }
    return Api.post('/school/student-grades/batch', { records });
  },

  // 删除成绩记录
  async deleteStudentGrade(gradeId) {
    if (ApiConfig.isMock) {
      await Api._mockDelay();
      DB.school.studentGrades = DB.school.studentGrades.filter(g => g.id !== gradeId);
      SchoolPortal.saveToLocalStorage();
      return Api._ok({ deleted: true });
    }
    return Api.del(`/school/student-grades/${gradeId}`);
  },

  // 更新成绩显示设置
  async updateGradeSettings(settings) {
    if (ApiConfig.isMock) {
      await Api._mockDelay();
      DB.school.gradeSettings = { ...DB.school.gradeSettings, ...settings };
      SchoolPortal.saveToLocalStorage();
      return Api._ok({ updated: true });
    }
    return Api.put('/school/grade-settings', settings);
  },

  // ---- AI简历筛选 ----

  // 获取简历列表
  async getResumes(params = {}) {
    if (ApiConfig.isMock) {
      await Api._mockDelay();
      let list = [...DB.school.resumeScreening.resumes];
      if (params.status) list = list.filter(r => r.status === params.status);
      if (params.keyword) {
        const kw = params.keyword.toLowerCase();
        list = list.filter(r => r.studentName.includes(kw) || r.major.includes(kw) || r.skills.some(s => s.toLowerCase().includes(kw)));
      }
      return Api._ok(list);
    }
    return Api.get('/school/resumes', params);
  },

  // AI筛选单份简历（对指定岗位）
  async screenResume(resumeId, jobId) {
    if (ApiConfig.isMock) {
      await Api._mockDelay(800);
      const resume = DB.school.resumeScreening.resumes.find(r => r.id === resumeId);
      const job = DB.company.jobs.find(j => j.id === jobId);
      if (!resume) return Api._err('简历不存在');
      if (!job) return Api._err('岗位不存在');

      // Mock AI筛选逻辑：技能匹配计算
      const jobSkills = job.skills.map(s => s.name);
      const matched = resume.skills.filter(s => jobSkills.includes(s));
      const missing = jobSkills.filter(s => !resume.skills.includes(s));
      const extra = resume.skills.filter(s => !jobSkills.includes(s));
      const requiredMatched = job.skills.filter(s => s.required && resume.skills.includes(s.name)).length;
      const requiredTotal = job.skills.filter(s => s.required).length;

      const skillScore = Math.round((matched.length / jobSkills.length) * 100);
      const courseScore = resume.courses ? Math.round(resume.courses.filter(c => c.score >= 80).length / Math.max(resume.courses.length, 1) * 100) : 50;
      const expScore = resume.experience && resume.experience.includes('实习') ? 80 : (resume.experience ? 50 : 30);
      const overallScore = Math.round(skillScore * 0.5 + courseScore * 0.2 + expScore * 0.3);

      let aiRecommendation = '强烈推荐';
      if (overallScore < 60) aiRecommendation = '不推荐';
      else if (overallScore < 70) aiRecommendation = '备选';
      else if (overallScore < 85) aiRecommendation = '推荐面试';

      const result = {
        id: `sr_${Date.now()}`,
        resumeId, jobId, overallScore,
        skillMatch: { matched, missing, extra },
        courseMatch: { aligned: resume.courses ? resume.courses.filter(c => c.score >= 80).map(c => c.name) : [], gap: [] },
        experienceScore: expScore,
        aiSummary: `该候选人${matched.length > 0 ? matched.join('、') + '技能匹配' : '核心技能缺失'}${missing.length > 0 ? '，缺少' + missing.join('、') : ''}${extra.length > 0 ? '，额外具备' + extra.join('、') + '能力' : ''}。综合评分${overallScore}分，${aiRecommendation}。`,
        aiRecommendation,
        screenedAt: new Date().toISOString().slice(0, 10),
      };

      DB.school.resumeScreening.screeningResults.push(result);
      resume.status = '已筛选';
      SchoolPortal.saveToLocalStorage();
      return Api._ok(result);
    }
    return Api.post('/school/resume-screening', { resumeId, jobId });
  },

  // 批量AI筛选简历（对指定岗位）
  async batchScreenResumes(jobId) {
    if (ApiConfig.isMock) {
      await Api._mockDelay(1500);
      const pending = DB.school.resumeScreening.resumes.filter(r => r.status === '待筛选');
      const job = DB.company.jobs.find(j => j.id === jobId);
      if (!job) return Api._err('岗位不存在');

      const results = [];
      for (const resume of pending) {
        const jobSkills = job.skills.map(s => s.name);
        const matched = resume.skills.filter(s => jobSkills.includes(s));
        const missing = jobSkills.filter(s => !resume.skills.includes(s));
        const extra = resume.skills.filter(s => !jobSkills.includes(s));

        const skillScore = Math.round((matched.length / jobSkills.length) * 100);
        const courseScore = resume.courses ? Math.round(resume.courses.filter(c => c.score >= 80).length / Math.max(resume.courses.length, 1) * 100) : 50;
        const expScore = resume.experience && resume.experience.includes('实习') ? 80 : 30;
        const overallScore = Math.round(skillScore * 0.5 + courseScore * 0.2 + expScore * 0.3);

        let aiRecommendation = '强烈推荐';
        if (overallScore < 60) aiRecommendation = '不推荐';
        else if (overallScore < 70) aiRecommendation = '备选';
        else if (overallScore < 85) aiRecommendation = '推荐面试';

        results.push({
          id: `sr_${Date.now()}_${resume.id}`,
          resumeId: resume.id, jobId, overallScore,
          skillMatch: { matched, missing, extra },
          courseMatch: { aligned: resume.courses ? resume.courses.filter(c => c.score >= 80).map(c => c.name) : [], gap: [] },
          experienceScore: expScore,
          aiSummary: `${resume.studentName}：${matched.length > 0 ? matched.join('、') + '技能匹配' : '核心技能缺失'}，综合评分${overallScore}分，${aiRecommendation}。`,
          aiRecommendation,
          screenedAt: new Date().toISOString().slice(0, 10),
        });
        resume.status = '已筛选';
      }

      DB.school.resumeScreening.screeningResults.push(...results);
      SchoolPortal.saveToLocalStorage();
      return Api._ok({ screened: results.length, results });
    }
    return Api.post('/school/resume-screening/batch', { jobId });
  },

  // 获取筛选结果
  async getScreeningResults(params = {}) {
    if (ApiConfig.isMock) {
      await Api._mockDelay();
      let list = [...DB.school.resumeScreening.screeningResults];
      if (params.jobId) list = list.filter(r => r.jobId === params.jobId);
      if (params.minScore) list = list.filter(r => r.overallScore >= params.minScore);
      list.sort((a, b) => b.overallScore - a.overallScore);
      return Api._ok(list);
    }
    return Api.get('/school/resume-screening/results', params);
  },

  // 更新筛选设置
  async updateScreeningSettings(settings) {
    if (ApiConfig.isMock) {
      await Api._mockDelay();
      DB.school.resumeScreening.screeningSettings = { ...DB.school.resumeScreening.screeningSettings, ...settings };
      SchoolPortal.saveToLocalStorage();
      return Api._ok({ updated: true });
    }
    return Api.put('/school/resume-screening/settings', settings);
  },
};

// =============================================
// 业务接口 - 企业端
// =============================================
const CompanyApi = {
  // 获取候选人列表
  async getCandidates(params = {}) {
    if (ApiConfig.isMock) {
      await Api._mockDelay();
      let list = [...DB.company.candidates];
      if (params.keyword) {
        const kw = params.keyword.toLowerCase();
        list = list.filter(c => c.name.includes(kw) || c.school.includes(kw) || c.skills.some(s => s.includes(kw)));
      }
      if (params.sort === 'score') list.sort((a, b) => b.matchScore - a.matchScore);
      return Api._ok(list);
    }
    return Api.get('/company/candidates', params);
  },

  // 获取岗位列表
  async getJobs() {
    if (ApiConfig.isMock) {
      await Api._mockDelay();
      return Api._ok(DB.company.jobs);
    }
    return Api.get('/company/jobs');
  },

  // 发布/更新岗位
  async saveJob(job) {
    if (ApiConfig.isMock) {
      await Api._mockDelay(300);
      if (job.id) {
        const idx = DB.company.jobs.findIndex(j => j.id === job.id);
        if (idx > -1) DB.company.jobs[idx] = { ...DB.company.jobs[idx], ...job };
      } else {
        job.id = `j${String(DB.company.jobs.length + 100).padStart(3, '0')}`;
        job.status = '招募中'; job.applied = 0; job.matched = 0;
        DB.company.jobs.push(job);
      }
      return Api._ok(job);
    }
    return job.id ? Api.put(`/company/jobs/${job.id}`, job) : Api.post('/company/jobs', job);
  },

  // 关闭岗位
  async closeJob(jobId) {
    if (ApiConfig.isMock) {
      await Api._mockDelay();
      const job = DB.company.jobs.find(j => j.id === jobId);
      if (job) job.status = '已关闭';
      return Api._ok({ id: jobId, status: '已关闭' });
    }
    return Api.post(`/company/jobs/${jobId}/close`);
  },

  // 获取企业信息
  async getProfile() {
    if (ApiConfig.isMock) {
      await Api._mockDelay();
      return Api._ok({ name: DB.company.name, industry: DB.company.industry, scale: DB.company.scale });
    }
    return Api.get('/company/profile');
  },

  // 触发 AI 对标分析
  async triggerAIAnalysis(jobId) {
    if (ApiConfig.isMock) {
      await Api._mockDelay(800); // 模拟较长的AI分析延迟
      return Api._ok({
        jobId,
        analysisResult: '对标完成，已更新岗位技能要求与课程映射关系',
        timestamp: new Date().toISOString(),
      });
    }
    return Api.post(`/company/jobs/${jobId}/ai-analysis`);
  },

  // ---- 保存职位草稿 ----
  async saveJobDraft(draft) {
    if (ApiConfig.isMock) {
      await Api._mockDelay();
      draft.id = `draft_${Date.now()}`;
      draft.createdAt = new Date().toISOString();
      DB.company.jobDrafts.push(draft);
      return Api._ok(draft);
    }
    return Api.post('/company/job-drafts', draft);
  },

  // ---- 发布职位（提交学校审核） ----
  async publishJob(jobData) {
    if (ApiConfig.isMock) {
      await Api._mockDelay(500);
      const posted = {
        ...jobData,
        id: `pj${String(DB.company.postedJobs.length + 10).padStart(3, '0')}`,
        jobId: `j${String(DB.company.jobs.length + 100).padStart(3, '0')}`,
        submitDate: new Date().toISOString().slice(0, 10),
        reviewStatus: '审核中',
      };
      DB.company.postedJobs.push(posted);
      // 同步添加到学校审核队列
      DB.school.jobReviews.push({
        id: `jr${String(DB.school.jobReviews.length + 10).padStart(3, '0')}`,
        jobId: posted.jobId,
        companyName: DB.company.name,
        jobTitle: posted.title,
        city: posted.city,
        salary: posted.salary,
        submitDate: posted.submitDate,
        status: '审核中',
        reviewNote: '',
      });
      return Api._ok(posted);
    }
    return Api.post('/company/publish-job', jobData);
  },

  // ---- 已发布职位列表 ----
  async getPostedJobs() {
    if (ApiConfig.isMock) {
      await Api._mockDelay();
      return Api._ok(DB.company.postedJobs);
    }
    return Api.get('/company/posted-jobs');
  },

  // ---- 查看审核状态 ----
  async getJobReviewStatus(jobId) {
    if (ApiConfig.isMock) {
      await Api._mockDelay();
      const review = DB.school.jobReviews.find(r => r.jobId === jobId);
      return Api._ok(review || { jobId, status: '未知' });
    }
    return Api.get(`/company/job-review-status/${jobId}`);
  },

  // ---- AI简历筛选（企业端） ----

  // 获取投递简历列表
  async getResumes(params = {}) {
    if (ApiConfig.isMock) {
      await Api._mockDelay();
      let list = [...DB.company.resumeScreening.resumes];
      if (params.status) list = list.filter(r => r.status === params.status);
      if (params.jobId) list = list.filter(r => r.applyJob === params.jobId);
      if (params.keyword) {
        const kw = params.keyword.toLowerCase();
        list = list.filter(r => r.candidateName.includes(kw) || r.school.includes(kw) || r.skills.some(s => s.toLowerCase().includes(kw)));
      }
      return Api._ok(list);
    }
    return Api.get('/company/resumes', params);
  },

  // AI筛选简历（对指定岗位）
  async screenResume(resumeId, jobId) {
    if (ApiConfig.isMock) {
      await Api._mockDelay(800);
      const resume = DB.company.resumeScreening.resumes.find(r => r.id === resumeId);
      const job = DB.company.jobs.find(j => j.id === jobId);
      if (!resume) return Api._err('简历不存在');
      if (!job) return Api._err('岗位不存在');

      const jobSkills = job.skills.map(s => s.name);
      const matched = resume.skills.filter(s => jobSkills.includes(s));
      const missing = jobSkills.filter(s => !resume.skills.includes(s));
      const extra = resume.skills.filter(s => !jobSkills.includes(s));

      const skillScore = Math.round((matched.length / jobSkills.length) * 100);
      const expScore = resume.experience && (resume.experience.includes('实习') || resume.experience.includes('竞赛')) ? 75 : 40;
      const overallScore = Math.round(skillScore * 0.6 + expScore * 0.4);

      let aiRecommendation = '强烈推荐';
      if (overallScore < 60) aiRecommendation = '不推荐';
      else if (overallScore < 70) aiRecommendation = '备选';
      else if (overallScore < 85) aiRecommendation = '推荐面试';

      const result = {
        id: `csr_${Date.now()}`,
        resumeId, jobId, overallScore,
        skillMatch: { matched, missing, extra },
        experienceScore: expScore,
        aiSummary: `候选人${resume.candidateName}：${matched.length > 0 ? matched.join('、') + '技能匹配' : '核心技能缺失'}${missing.length > 0 ? '，缺少' + missing.join('、') : ''}。综合评分${overallScore}分，${aiRecommendation}。`,
        aiRecommendation,
        screenedAt: new Date().toISOString().slice(0, 10),
      };

      DB.company.resumeScreening.screeningResults.push(result);
      resume.status = '已筛选';
      return Api._ok(result);
    }
    return Api.post('/company/resume-screening', { resumeId, jobId });
  },

  // 批量筛选简历
  async batchScreenResumes(jobId) {
    if (ApiConfig.isMock) {
      await Api._mockDelay(1500);
      const pending = DB.company.resumeScreening.resumes.filter(r => r.status === '待筛选' && r.applyJob === jobId);
      const job = DB.company.jobs.find(j => j.id === jobId);
      if (!job) return Api._err('岗位不存在');

      const results = [];
      for (const resume of pending) {
        const jobSkills = job.skills.map(s => s.name);
        const matched = resume.skills.filter(s => jobSkills.includes(s));
        const missing = jobSkills.filter(s => !resume.skills.includes(s));
        const extra = resume.skills.filter(s => !jobSkills.includes(s));

        const skillScore = Math.round((matched.length / jobSkills.length) * 100);
        const expScore = resume.experience && (resume.experience.includes('实习') || resume.experience.includes('竞赛')) ? 75 : 40;
        const overallScore = Math.round(skillScore * 0.6 + expScore * 0.4);

        let aiRecommendation = '强烈推荐';
        if (overallScore < 60) aiRecommendation = '不推荐';
        else if (overallScore < 70) aiRecommendation = '备选';
        else if (overallScore < 85) aiRecommendation = '推荐面试';

        results.push({
          id: `csr_${Date.now()}_${resume.id}`,
          resumeId: resume.id, jobId, overallScore,
          skillMatch: { matched, missing, extra },
          experienceScore: expScore,
          aiSummary: `${resume.candidateName}：${matched.length > 0 ? matched.join('、') + '技能匹配' : '核心技能缺失'}，综合评分${overallScore}分，${aiRecommendation}。`,
          aiRecommendation,
          screenedAt: new Date().toISOString().slice(0, 10),
        });
        resume.status = '已筛选';
      }

      DB.company.resumeScreening.screeningResults.push(...results);
      return Api._ok({ screened: results.length, results });
    }
    return Api.post('/company/resume-screening/batch', { jobId });
  },

  // 获取筛选结果
  async getScreeningResults(params = {}) {
    if (ApiConfig.isMock) {
      await Api._mockDelay();
      let list = [...DB.company.resumeScreening.screeningResults];
      if (params.jobId) list = list.filter(r => r.jobId === params.jobId);
      list.sort((a, b) => b.overallScore - a.overallScore);
      return Api._ok(list);
    }
    return Api.get('/company/resume-screening/results', params);
  },
};

// =============================================
// 业务接口 - 平台运营端（完整 CRUD 版）
// =============================================
const PlatformApi = {
  // ---- 核心概览 ----

  // 获取总览数据
  async getOverview() {
    if (ApiConfig.isMock) {
      await Api._mockDelay();
      return Api._ok(DB.platform.overview);
    }
    return Api.get('/platform/overview');
  },

  // 更新总览统计数据（Real模式写入数据库）
  async updateOverview(data) {
    if (ApiConfig.isMock) {
      await Api._mockDelay();
      Object.assign(DB.platform.overview, data);
      return Api._ok({ updated: true, record: DB.platform.overview });
    }
    return Api.put('/platform/overview', data);
  },

  // 获取匹配趋势
  async getMatchTrend(params = {}) {
    if (ApiConfig.isMock) {
      await Api._mockDelay();
      return Api._ok(DB.platform.matchTrend);
    }
    return Api.get('/platform/match-trend', params);
  },

  // 新增趋势记录
  async addMatchTrend(record) {
    if (ApiConfig.isMock) { await Api._mockDelay(); return Api._ok({ inserted: true }); }
    return Api.post('/platform/match-trend', record);
  },

  // 删除趋势记录
  async deleteMatchTrend(year, month) {
    if (ApiConfig.isMock) { await Api._mockDelay(); return Api._ok({ deleted: true }); }
    return Api.del(`/platform/match-trend/${year}/${month}`);
  },

  // ---- 匹配引擎操作 ----

  // 手动触发匹配引擎
  async triggerMatch() {
    if (ApiConfig.isMock) {
      await Api._mockDelay(1200); // 模拟引擎触发延迟
      DB.platform.overview.todayMatches += Math.floor(Math.random() * 50) + 20;
      return Api._ok({ triggered: true, estimatedDuration: '约2-5分钟', jobId: `batch_${Date.now()}` });
    }
    return Api.post('/platform/match/trigger');
  },

  // ---- 引擎配置 ----

  // 获取引擎参数配置
  async getEngineConfig() {
    if (ApiConfig.isMock) {
      await Api._mockDelay();
      return Api._ok(DB.platform.engineConfig);
    }
    return Api.get('/platform/engine/config');
  },

  // 保存引擎参数（Real模式持久化到数据库）
  async saveEngineConfig(config) {
    if (ApiConfig.isMock) {
      await Api._mockDelay(300);
      DB.platform.engineConfig = { ...DB.platform.engineConfig, ...config };
      return Api._ok({ updated: true });
    }
    return Api.put('/platform/engine/config', config);
  },

  // ---- 操作日志 ----

  // 查询操作日志（支持分页、类型筛选、日期范围）
  async getLogs(params = {}) {
    if (ApiConfig.isMock) {
      await Api._mockDelay();
      let list = [...DB.platform.recentLogs];
      if (params.type) list = list.filter(l => l.type === params.type);
      return Api._ok({
        total: list.length,
        list,
        page: parseInt(params.page || 1),
        pageSize: parseInt(params.pageSize || 50),
      });
    }
    return Api.get('/platform/logs', params);
  },

  // 新增日志记录
  async addLog(logData) {
    if (ApiConfig.isMock) { await Api._mockDelay(); return Api._ok({ created: true }); }
    return Api.post('/platform/logs', logData);
  },

  // 获取异常告警
  async getAlerts(params = {}) {
    if (ApiConfig.isMock) {
      await Api._mockDelay();
      return Api._ok([
        { id: 'alt001', time: '08:10:23', ip: '192.168.1.xx', path: '/api/student/score',  type: '权限不足', status: '待处理' },
        { id: 'alt002', time: '07:44:11', ip: '10.0.0.xx',     path: '/api/student/list',  type: '频率超限', status: '待处理' },
        { id: 'alt003', time: '06:23:05', ip: '172.16.x.xx',   path: '/api/match/result',  type: '越权访问', status: '待处理' },
      ]);
    }
    return Api.get('/platform/alerts', params);
  },

  // 新增告警
  async addAlert(alertData) {
    if (ApiConfig.isMock) { await Api._mockDelay(); return Api._ok({ created: true, id: `alt_${Date.now()}` }); }
    return Api.post('/platform/alerts', alertData);
  },

  // 处理告警
  async resolveAlert(alertId, resolveData = {}) {
    if (ApiConfig.isMock) {
      await Api._mockDelay();
      return Api._ok({ id: alertId, status: '已处理' });
    }
    return Api.post(`/platform/alerts/${alertId}/resolve`, resolveData);
  },

  // 删除告警
  async deleteAlert(alertId) {
    if (ApiConfig.isMock) { await Api._mockDelay(); return Api._ok({ deleted: true }); }
    return Api.del(`/platform/alerts/${alertId}`);
  },

  // ---- 行业分布 ----

  // 获取行业分布数据
  async getIndustryDist() {
    if (ApiConfig.isMock) {
      await Api._mockDelay();
      return Api._ok(DB.platform.industryDist);
    }
    return Api.get('/platform/industry-dist');
  },

  // 更新行业分布（全量替换）
  async updateIndustryDist(items) {
    if (ApiConfig.isMock) {
      await Api._mockDelay();
      DB.platform.industryDist = items;
      return Api._ok({ updated: true, count: items.length });
    }
    return Api.put('/platform/industry-dist', items);
  },
};

// =============================================
// 登录 / 注册弹窗组件
// =============================================
const LoginModal = {
  // 是否强制登录（true = 未登录无法访问任何内容）
  REQUIRE_LOGIN: true,

  // 当前激活的面板：'login' | 'register'
  _activeTab: 'login',

  show(message = '') {
    this._activeTab = 'login';
    let el = document.getElementById('loginModal');
    if (!el) {
      el = document.createElement('div');
      el.id = 'loginModal';
      document.body.appendChild(el);
    }
    this._render(el, message);
    el.style.display = 'block';
    setTimeout(() => {
      const input = document.getElementById('loginUsername');
      if (input) input.focus();
    }, 100);
  },

  // ---- 渲染整个弹窗 ----
  _render(el, errMsg = '') {
    const isLogin = this._activeTab === 'login';
    el.innerHTML = `
      <div class="login-overlay">
        <div class="login-box">

          <!-- 品牌头 -->
          <div class="login-brand">
            <span style="font-size:28px">◈</span>
            <div>
              <div class="login-title">智链实习</div>
              <div class="login-subtitle">AI驱动的实习匹配平台</div>
            </div>
          </div>

          <!-- 标签切换 -->
          <div class="login-tabs">
            <button class="login-tab ${isLogin ? 'active' : ''}" onclick="LoginModal.switchTab('login')">登 录</button>
            <button class="login-tab ${!isLogin ? 'active' : ''}" onclick="LoginModal.switchTab('register')">注 册</button>
          </div>

          <!-- 错误提示 -->
          ${errMsg ? `<div class="login-error" style="display:block">${errMsg}</div>` : ''}
          <div id="loginError" class="login-error" style="display:none"></div>

          <!-- ========== 登录面板 ========== -->
          <div id="loginPanel" style="display:${isLogin ? 'block' : 'none'}">
            <div class="form-group">
              <label class="form-label">用户名</label>
              <input class="form-input" type="text" id="loginUsername" placeholder="请输入用户名" autocomplete="username">
            </div>
            <div class="form-group">
              <label class="form-label">密码</label>
              <div style="position:relative">
                <input class="form-input" type="password" id="loginPassword" placeholder="请输入密码"
                  autocomplete="current-password" style="padding-right:40px"
                  onkeypress="if(event.key==='Enter') LoginModal.submit()">
                <button onclick="LoginModal.togglePwd('loginPassword','pwdToggleBtn')"
                  style="position:absolute;right:10px;top:50%;transform:translateY(-50%);background:none;border:none;cursor:pointer;color:var(--gray-400);font-size:14px"
                  id="pwdToggleBtn">👁</button>
              </div>
            </div>

            <button class="btn btn-primary" style="width:100%;height:40px;margin-bottom:16px;font-size:14px"
              id="loginBtn" onclick="LoginModal.submit()">登 录</button>
          </div>

          <!-- ========== 注册面板 ========== -->
          <div id="registerPanel" style="display:${!isLogin ? 'block' : 'none'}">
            <div class="form-group">
              <label class="form-label">用户名 <span style="color:var(--gray-400);font-size:11px">（登录凭证，不可重复）</span></label>
              <input class="form-input" type="text" id="regUsername" placeholder="字母、数字，4-20位" autocomplete="off">
            </div>
            <div class="form-group">
              <label class="form-label">昵称 / 姓名</label>
              <input class="form-input" type="text" id="regName" placeholder="显示用的名字">
            </div>
            <div class="form-group">
              <label class="form-label">角色</label>
              <select class="form-input" id="regRole" style="cursor:pointer">
                <option value="student">🎓 学生（学生工作台）</option>
                <option value="school">🏫 校方（校方管理）</option>
                <option value="company">🏢 企业（企业后台）</option>
                <option value="platform">⚙️ 运营（平台运营）</option>
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">密码</label>
              <div style="position:relative">
                <input class="form-input" type="password" id="regPassword" placeholder="至少6位"
                  style="padding-right:40px" autocomplete="new-password">
                <button onclick="LoginModal.togglePwd('regPassword','regPwdBtn')"
                  style="position:absolute;right:10px;top:50%;transform:translateY(-50%);background:none;border:none;cursor:pointer;color:var(--gray-400);font-size:14px"
                  id="regPwdBtn">👁</button>
              </div>
            </div>
            <div class="form-group">
              <label class="form-label">确认密码</label>
              <input class="form-input" type="password" id="regConfirm" placeholder="再次输入密码"
                autocomplete="new-password" onkeypress="if(event.key==='Enter') LoginModal.submitRegister()">
            </div>

            <button class="btn btn-primary" style="width:100%;height:40px;margin-bottom:8px;font-size:14px"
              id="registerBtn" onclick="LoginModal.submitRegister()">注 册 并 登 录</button>
            <div style="text-align:center;font-size:12px;color:var(--gray-400)">
              注册后自动登录，数据保存在浏览器本地
            </div>
          </div>

        </div>
      </div>
    `;
  },

  // ---- 切换登录/注册标签 ----
  switchTab(tab) {
    this._activeTab = tab;
    const el = document.getElementById('loginModal');
    if (!el) return;
    this._render(el);
    setTimeout(() => {
      const input = document.getElementById(tab === 'login' ? 'loginUsername' : 'regUsername');
      if (input) input.focus();
    }, 50);
  },

  hide() {
    const el = document.getElementById('loginModal');
    if (el) el.style.display = 'none';
  },

  // ---- 密码显示切换 ----
  togglePwd(inputId, btnId) {
    const pwdInput = document.getElementById(inputId || 'loginPassword');
    const btn = document.getElementById(btnId || 'pwdToggleBtn');
    if (!pwdInput) return;
    if (pwdInput.type === 'password') {
      pwdInput.type = 'text'; if (btn) btn.textContent = '🙈';
    } else {
      pwdInput.type = 'password'; if (btn) btn.textContent = '👁';
    }
  },

  showError(msg) {
    const el = document.getElementById('loginError');
    if (el) { el.textContent = msg; el.style.display = 'block'; }
  },

  clearError() {
    const el = document.getElementById('loginError');
    if (el) el.style.display = 'none';
  },

  // ---- 提交登录 ----
  async submit() {
    const username = document.getElementById('loginUsername')?.value?.trim();
    const password = document.getElementById('loginPassword')?.value;
    const btn      = document.getElementById('loginBtn');

    if (!username || !password) {
      this.showError('请输入用户名和密码');
      return;
    }

    this.clearError();
    if (btn) { btn.disabled = true; btn.textContent = '登录中...'; }

    const result = await Auth.login(username, password);

    if (result.success) {
      this.hide();
      App.onLoginSuccess(result.user);
      App.toast(`欢迎回来，${result.user.name}！`, 'success');
    } else {
      this.showError(result.message || '登录失败，请重试');
      if (btn) { btn.disabled = false; btn.textContent = '登 录'; }
    }
  },

  // ---- 提交注册 ----
  async submitRegister() {
    const username = document.getElementById('regUsername')?.value?.trim();
    const name     = document.getElementById('regName')?.value?.trim();
    const role     = document.getElementById('regRole')?.value;
    const password = document.getElementById('regPassword')?.value;
    const confirm  = document.getElementById('regConfirm')?.value;
    const btn      = document.getElementById('registerBtn');

    // 前端校验
    if (!username) { this.showError('请输入用户名'); return; }
    if (!/^[a-zA-Z0-9_]{4,20}$/.test(username)) {
      this.showError('用户名只能包含字母、数字和下划线，长度 4-20 位'); return;
    }
    if (!password || password.length < 6) { this.showError('密码至少 6 位'); return; }
    if (password !== confirm) { this.showError('两次密码输入不一致'); return; }

    this.clearError();
    if (btn) { btn.disabled = true; btn.textContent = '注册中...'; }

    const result = await Auth.register({ username, name: name || username, role, password });

    if (result.success) {
      this.hide();
      App.onLoginSuccess(result.user);
      App.toast(`注册成功！欢迎，${result.user.name}！`, 'success');

      // 注册成功 → 弹出问卷（platform角色跳过）
      // 使用 requestAnimationFrame 确保 DOM 已稳定后再渲染问卷
      if (result.user.role !== 'platform') {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            if (typeof SurveyModal !== 'undefined') {
              SurveyModal.show(result.user);
            }
          });
        });
      }
    } else {
      this.showError(result.message || '注册失败，请重试');
      if (btn) { btn.disabled = false; btn.textContent = '注 册 并 登 录'; }
    }
  },
};
