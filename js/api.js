// =============================================
// API 接口层 - 统一请求封装 + 登录认证
// =============================================
// 工作模式：
//   MOCK  - 使用本地 DB 数据（默认，无需后端）
//   REAL  - 请求真实后端 API（配置 API_BASE_URL 后生效）
// =============================================

const ApiConfig = {
  // ---- 后端接口地址，设为 '' 则自动进入 MOCK 模式 ----
  BASE_URL: '',          // 例如: 'https://api.zhilian-intern.com/v1'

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
  // ---- 内置默认账号（首次加载时写入 users 库）----
  _defaults: [
    { id: 'stu_001', username: 'student',  password: '123456', role: 'student',  name: '张晓宇',   portal: 'student',  createdAt: '2026-01-01T00:00:00.000Z', isDefault: true },
    { id: 'sch_001', username: 'school',   password: '123456', role: 'school',   name: '教务管理员', portal: 'school',   createdAt: '2026-01-01T00:00:00.000Z', isDefault: true },
    { id: 'com_001', username: 'company',  password: '123456', role: 'company',  name: '字节跳动HR', portal: 'company',  createdAt: '2026-01-01T00:00:00.000Z', isDefault: true },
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
        { time: '2026-06-04 09:00', accessor: '华东科技大学',       content: '实习申请状态',      permitted: true },
      ]);
    }
    return Api.get('/student/data-access-logs');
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
};

// =============================================
// 业务接口 - 平台运营端
// =============================================
const PlatformApi = {
  // 获取总览数据
  async getOverview() {
    if (ApiConfig.isMock) {
      await Api._mockDelay();
      return Api._ok(DB.platform.overview);
    }
    return Api.get('/platform/overview');
  },

  // 获取匹配趋势
  async getMatchTrend(params = {}) {
    if (ApiConfig.isMock) {
      await Api._mockDelay();
      return Api._ok(DB.platform.matchTrend);
    }
    return Api.get('/platform/match-trend', params);
  },

  // 手动触发匹配引擎
  async triggerMatch() {
    if (ApiConfig.isMock) {
      await Api._mockDelay(1200); // 模拟引擎触发延迟
      DB.platform.overview.todayMatches += Math.floor(Math.random() * 50) + 20;
      return Api._ok({ triggered: true, estimatedDuration: '约2-5分钟', jobId: `batch_${Date.now()}` });
    }
    return Api.post('/platform/match/trigger');
  },

  // 获取引擎参数配置
  async getEngineConfig() {
    if (ApiConfig.isMock) {
      await Api._mockDelay();
      return Api._ok(DB.platform.engineConfig);
    }
    return Api.get('/platform/engine/config');
  },

  // 保存引擎参数
  async saveEngineConfig(config) {
    if (ApiConfig.isMock) {
      await Api._mockDelay(300);
      DB.platform.engineConfig = { ...DB.platform.engineConfig, ...config };
      return Api._ok({ updated: true });
    }
    return Api.put('/platform/engine/config', config);
  },

  // 查询操作日志
  async getLogs(params = {}) {
    if (ApiConfig.isMock) {
      await Api._mockDelay();
      return Api._ok({
        total: DB.platform.recentLogs.length,
        list: DB.platform.recentLogs,
      });
    }
    return Api.get('/platform/logs', params);
  },

  // 获取异常告警
  async getAlerts() {
    if (ApiConfig.isMock) {
      await Api._mockDelay();
      return Api._ok([
        { id: 'alt001', time: '08:10:23', ip: '192.168.1.xx', path: '/api/student/score',  type: '权限不足', status: '待处理' },
        { id: 'alt002', time: '07:44:11', ip: '10.0.0.xx',     path: '/api/student/list',  type: '频率超限', status: '待处理' },
        { id: 'alt003', time: '06:23:05', ip: '172.16.x.xx',   path: '/api/match/result',  type: '越权访问', status: '待处理' },
      ]);
    }
    return Api.get('/platform/alerts');
  },

  // 处理告警
  async resolveAlert(alertId) {
    if (ApiConfig.isMock) {
      await Api._mockDelay();
      return Api._ok({ id: alertId, status: '已处理' });
    }
    return Api.post(`/platform/alerts/${alertId}/resolve`);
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

            <!-- 演示快捷登录 -->
            <div class="login-demo-hint">
              <div style="font-size:12px;color:var(--gray-400);margin-bottom:8px;text-align:center">演示账号（密码均为 123456）</div>
              <div class="login-demo-accounts">
                <button class="login-demo-btn" onclick="LoginModal.quickLogin('student')"  style="border-color:var(--stu-500);color:var(--stu-500)">学生</button>
                <button class="login-demo-btn" onclick="LoginModal.quickLogin('school')"   style="border-color:var(--sch-500);color:var(--sch-500)">校方</button>
                <button class="login-demo-btn" onclick="LoginModal.quickLogin('company')"  style="border-color:var(--com-500);color:var(--com-500)">企业</button>
                <button class="login-demo-btn" onclick="LoginModal.quickLogin('platform')" style="border-color:var(--pla-500);color:var(--pla-500)">运营</button>
              </div>
            </div>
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

  quickLogin(username) {
    const u = document.getElementById('loginUsername');
    const p = document.getElementById('loginPassword');
    if (u) u.value = username;
    if (p) p.value = '123456';
    this.submit();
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
      App.switchPortal(result.user.portal);
      App.updateTopbarUser(result.user);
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
      App.switchPortal(result.user.portal);
      App.updateTopbarUser(result.user);
      App.toast(`注册成功！欢迎，${result.user.name}！`, 'success');
    } else {
      this.showError(result.message || '注册失败，请重试');
      if (btn) { btn.disabled = false; btn.textContent = '注 册 并 登 录'; }
    }
  },
};
