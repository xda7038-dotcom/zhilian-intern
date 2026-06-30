// =============================================
// 应用主控制器
// =============================================

const App = {
  currentPortal: 'student',
  toastTimer: null,

  // ---- 角色与 Portal 的映射关系 ----
  _rolePortalMap: {
    student:  'student',
    school:   'school',
    company:  'company',
    platform: 'platform',
  },

  // ---- 角色颜色 & 标签 ----
  _roleColors: { student: '#3370F4', school: '#1890FF', company: '#D68B00', platform: '#7B52F6' },
  _roleLabels: { student: '学生', school: '校方管理员', company: '企业HR', platform: '运营管理员' },
  _portalTitles: { student: '学生工作台', school: '校方管理后台', company: '企业后台', platform: '平台运营后台' },

  init() {
    // 加载本地存储的数据
    if (StudentPortal.loadFromLocalStorage) StudentPortal.loadFromLocalStorage();
    if (SchoolPortal.loadFromLocalStorage) SchoolPortal.loadFromLocalStorage();

    // 确保学校端安全检测关键词默认值（兼容旧localStorage数据）
    if (!DB.school.rules.safetyKeywords || DB.school.rules.safetyKeywords.length === 0) {
      DB.school.rules.safetyKeywords = ['提供住宿', '提供吃食', '封闭管理'];
    }

    // 初始化认证状态
    Auth.init();

    // 从 UsersDB 同步真实用户数据到 Mock 数据层
    if (typeof _DataSync !== 'undefined') _DataSync.syncAll();

    // 未登录则弹出登录框
    if (LoginModal.REQUIRE_LOGIN && !Auth.isLoggedIn()) {
      LoginModal.show();
      return;
    }

    // 已登录：恢复到用户对应 Portal
    if (Auth.currentUser) {
      this.currentPortal = Auth.currentUser.portal || this._rolePortalMap[Auth.currentUser.role] || 'student';
    }

    this.renderPortal();

    // 初始化 AI 助手
    this._initAiAssistant();
  },

  // ---- 初始化 AI 助手（登录后调用） ----
  _initAiAssistant() {
    if (typeof AiAssistant !== 'undefined' && Auth.isLoggedIn()) {
      AiAssistant.init();
    }
  },

  // ---- 获取当前用户允许访问的 Portal ----
  _getUserAllowedPortal() {
    if (!Auth.currentUser) return null;
    return this._rolePortalMap[Auth.currentUser.role] || null;
  },

  // ---- 生成侧边栏顶部（品牌 + 用户信息） ----
  _sidebarTopHTML() {
    const user = Auth.currentUser;
    const role = user?.role || this.currentPortal;
    const color = this._roleColors[role] || '#3370F4';
    const initial = user?.name?.[0] || '?';
    const name = user?.name || user?.username || '未知用户';
    const roleLabel = this._roleLabels[role] || role;

    return `
      <div class="sidebar-top">
        <div class="sidebar-brand">
          <span class="sidebar-brand-icon">◈</span>
          <span class="sidebar-brand-name">智链实习</span>
          <span class="sidebar-brand-tag">AI匹配平台</span>
        </div>
        <div class="sidebar-user" onclick="App._handleSidebarUserClick(event)">
          <div class="sidebar-user-avatar" style="background:${color}">${initial}</div>
          <div class="sidebar-user-info">
            <div class="sidebar-user-name">${name}</div>
            <div class="sidebar-user-role">${roleLabel}</div>
          </div>
          <span style="font-size:12px;color:var(--gray-400)">⋮</span>
          <div class="sidebar-user-menu" id="sidebarUserMenu" style="display:none">
            <button class="sidebar-menu-item" data-action="profile">👤 个人资料</button>
            <button class="sidebar-menu-item" data-action="logout">🚪 退出登录</button>
          </div>
        </div>
      </div>
    `;
  },

  // ---- 处理侧边栏头像区域所有点击（事件委托） ----
  _handleSidebarUserClick(ev) {
    const menu = document.getElementById('sidebarUserMenu');
    if (!menu) return;

    // 1. 判断是否点击了菜单项
    const item = ev.target.closest('[data-action]');
    if (item) {
      menu.style.display = 'none';
      ev.stopPropagation();
      const action = item.dataset.action;
      if (action === 'profile') this.openProfile();
      else if (action === 'logout') this.logout();
      return;
    }

    // 2. 否则：切换菜单开关
    const isOpen = menu.style.display !== 'none';
    menu.style.display = isOpen ? 'none' : 'block';
    ev.stopPropagation();

    // 3. 关闭旧监听器，防止重复绑定
    if (this._userMenuCloseHandler) {
      document.removeEventListener('click', this._userMenuCloseHandler);
      this._userMenuCloseHandler = null;
    }

    // 4. 菜单打开时，绑定点击外部自动关闭
    if (!isOpen) {
      this._userMenuCloseHandler = (e) => {
        if (!menu.contains(e.target)) {
          menu.style.display = 'none';
          document.removeEventListener('click', this._userMenuCloseHandler);
          this._userMenuCloseHandler = null;
        }
      };
      requestAnimationFrame(() => document.addEventListener('click', this._userMenuCloseHandler));
    }
  },

  // ---- 登录成功后调用 ----
  onLoginSuccess(user) {
    this.currentPortal = user.portal || this._rolePortalMap[user.role] || 'student';
    this.renderPortal();
    this._initAiAssistant();
  },

  switchPortal(portal) {
    // 角色权限校验
    const allowedPortal = this._getUserAllowedPortal();
    if (allowedPortal && portal !== allowedPortal) {
      App.toast('您无权访问其他角色的工作台', 'warning');
      portal = allowedPortal;
    }

    this.currentPortal = portal;
    // 重置子页面到默认
    if (portal === 'student') StudentPortal.currentPage = 'recommend';
    if (portal === 'school') SchoolPortal.currentPage = 'audit';
    if (portal === 'company') CompanyPortal.currentPage = 'candidates';
    if (portal === 'platform') PlatformPortal.currentPage = 'dashboard';

    this.renderPortal();
  },

  // ---- 退出登录 ----
  logout() {
    const user = Auth.currentUser;
    const name = user?.name || user?.username || '当前用户';
    // 使用自定义确认弹窗代替浏览器 confirm()，避免 iframe 环境静默阻止
    this._confirmLogout(name);
  },

  // ---- 自定义退出确认弹窗 ----
  _confirmLogout(name) {
    // 移除旧弹窗
    const old = document.getElementById('logoutConfirmModal');
    if (old) old.remove();

    const overlay = document.createElement('div');
    overlay.id = 'logoutConfirmModal';
    overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.35);z-index:10002;display:flex;align-items:center;justify-content:center;animation:fadeIn .15s ease';

    overlay.innerHTML = `
      <div style="background:var(--gray-0);border-radius:var(--r-lg);box-shadow:var(--sh-lg);padding:24px 28px;width:320px;text-align:center">
        <div style="font-size:15px;font-weight:600;color:var(--gray-900);margin-bottom:8px">确认退出登录？</div>
        <div style="font-size:13px;color:var(--gray-500);margin-bottom:20px">用户：${name}</div>
        <div style="display:flex;gap:12px;justify-content:center">
          <button id="logoutConfirmYes" style="padding:8px 20px;font-size:13px;font-weight:600;background:var(--pri-500);color:#fff;border:none;border-radius:var(--r-md);cursor:pointer">确认退出</button>
          <button id="logoutConfirmNo" style="padding:8px 20px;font-size:13px;font-weight:600;background:var(--gray-100);color:var(--gray-700);border:none;border-radius:var(--r-md);cursor:pointer">取消</button>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);

    document.getElementById('logoutConfirmYes').onclick = () => {
      overlay.remove();
      Auth.logout();
      location.reload();
    };
    document.getElementById('logoutConfirmNo').onclick = () => {
      overlay.remove();
    };
    overlay.onclick = (e) => {
      if (e.target === overlay) overlay.remove();
    };
  },

  // ---- 打开个人资料页 ----
  openProfile() {
    const menu = document.getElementById('sidebarUserMenu');
    if (menu) menu.style.display = 'none';
    this._showProfilePage();
  },

  // ---- 渲染个人资料页 ----
  _showProfilePage() {
    const user = Auth.currentUser;
    if (!user) { LoginModal.show(); return; }

    // 从 UsersDB 读取最新的用户资料
    const dbUser = UsersDB.findById(user.id);
    const profile = dbUser?.profile || {};
    const isStudent = user.role === 'student';

    // 学生成绩数据
    const grades = isStudent ? DB.student.grades : [];
    const allowCompanyViewScore = isStudent ? DB.student.privacy.allowCompanyViewScore : null;

    const content = document.getElementById('mainContent');
    content.innerHTML = `
      <div class="page-header">
        <h2 class="page-title">
          <a class="back-btn" onclick="App.backToPortal()">←</a>
          👤 个人资料
        </h2>
      </div>

      <div class="profile-container" style="max-width:640px">
        <!-- 基本信息卡片 -->
        <div class="card" style="margin-bottom:20px">
          <div class="card-header">
            <h3 class="card-title">🪪 账号信息</h3>
          </div>
          <div class="card-body" style="display:grid;gap:12px">
            <div class="form-group" style="margin:0">
              <label class="form-label">用户ID</label>
              <input class="form-input" value="${user.id}" disabled>
            </div>
            <div class="form-group" style="margin:0">
              <label class="form-label">用户名</label>
              <input class="form-input" value="${user.username}" disabled>
            </div>
            <div class="form-group" style="margin:0">
              <label class="form-label">角色</label>
              <input class="form-input" value="${user.role}" disabled>
            </div>
          </div>
        </div>

        <!-- 个人资料编辑卡片 -->
        <div class="card" style="margin-bottom:20px">
          <div class="card-header">
            <h3 class="card-title">📝 个人资料</h3>
            <div style="display:flex;gap:8px">
              <button class="btn btn-primary" onclick="App.saveProfile()">💾 保存资料</button>
            </div>
          </div>
          <div class="card-body" style="display:grid;gap:14px">
            <div class="form-group" style="margin:0">
              <label class="form-label">学校 / 单位</label>
              <input class="form-input" id="profileSchool" placeholder="请输入学校名称"
                value="${profile.school || ''}">
            </div>
            <div class="form-group" style="margin:0">
              <label class="form-label">技能</label>
              <input class="form-input" id="profileSkills" placeholder="例如：Java, Python, 前端开发"
                value="${profile.skills || ''}">
            </div>
            <div class="form-group" style="margin:0">
              <label class="form-label">期望职业</label>
              <input class="form-input" id="profileCareer" placeholder="例如：后端开发实习生"
                value="${profile.career || ''}">
            </div>
          </div>
        </div>

        ${isStudent ? `
        <!-- 学生专属：成绩展示区域 -->
        <div class="card" style="margin-bottom:20px">
          <div class="card-header">
            <h3 class="card-title">📊 我的成绩</h3>
            <span class="badge badge-green">GPA ${DB.student.gpa}</span>
          </div>
          <div style="margin-bottom:16px">
            <table style="width:100%">
              <thead><tr><th>课程</th><th>学期</th><th>学分</th><th>成绩</th></tr></thead>
              <tbody>
                ${grades.map(g => `
                  <tr>
                    <td><strong>${g.courseName}</strong></td>
                    <td style="color:var(--gray-500)">${g.semester}</td>
                    <td>${g.credits}</td>
                    <td><span class="badge ${g.score>=90?'badge-green':g.score>=75?'badge-blue':'badge-amber'}">${g.score}</span></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
          <!-- 成绩可见性开关 -->
          <div class="toggle-row" style="border-top:1px solid var(--gray-150);padding-top:16px">
            <div class="toggle-info">
              <div class="toggle-title">允许企业查看我的成绩</div>
              <div class="toggle-desc">开启后，企业在匹配时可查看你的GPA和课程成绩</div>
            </div>
            <label class="toggle-switch">
              <input type="checkbox" ${allowCompanyViewScore ? 'checked' : ''} onchange="App.toggleGradeVisibility(this.checked)">
              <div class="toggle-track"></div>
              <div class="toggle-thumb"></div>
            </label>
          </div>
        </div>
        ` : ''}

        <!-- 账号操作 -->
        <div class="card" style="margin-bottom:20px">
          <div class="card-header">
            <h3 class="card-title">⚙️ 账号操作</h3>
          </div>
          <div class="card-body" style="display:flex;gap:12px;align-items:center">
            <button class="btn btn-primary" onclick="App.logout()">🚪 退出登录</button>
            <span style="font-size:13px;color:var(--gray-400)">退出后需要重新登录</span>
          </div>
        </div>
      </div>
    `;
  },

  // ---- 切换成绩可见性（学生专属） ----
  toggleGradeVisibility(visible) {
    DB.student.privacy.allowCompanyViewScore = visible;
    StudentPortal.saveToLocalStorage();
    App.toast(visible ? '已开启成绩展示，企业可查看' : '已关闭成绩展示，企业不可查看', 'success');
  },

  // ---- 保存个人资料 ----
  saveProfile() {
    const user = Auth.currentUser;
    if (!user) { App.toast('未登录，无法保存', 'error'); return; }

    const profile = {
      school: document.getElementById('profileSchool')?.value?.trim() || '',
      skills: document.getElementById('profileSkills')?.value?.trim() || '',
      career: document.getElementById('profileCareer')?.value?.trim() || '',
    };

    UsersDB.update(user.id, { profile });
    App.toast('个人资料已保存！', 'success');
  },

  // ---- 返回工作台 ----
  backToPortal() {
    const portal = Auth.currentUser?.portal || 'student';
    this.switchPortal(portal);
  },

  renderPortal() {
    const content = document.getElementById('mainContent');
    const portals = {
      student: StudentPortal,
      school: SchoolPortal,
      company: CompanyPortal,
      platform: PlatformPortal,
    };
    const portal = portals[this.currentPortal];
    content.innerHTML = portal.render();

    // Chart.js 延迟加载
    if (this.currentPortal === 'platform' && PlatformPortal.currentPage === 'dashboard') {
      this.loadChartJS(() => PlatformPortal.initCharts());
    }
  },

  refresh() {
    this.renderPortal();
  },

  loadChartJS(cb) {
    if (window.Chart) { cb(); return; }
    const s = document.createElement('script');
    s.src = 'https://cdnjs.cloudflare.com/ajax/libs/Chart.js/4.4.1/chart.umd.js';
    s.onload = cb;
    document.head.appendChild(s);
  },

  // Toast通知
  toast(msg, type = 'info') {
    let el = document.getElementById('toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'toast';
      el.style.cssText = `
        position:fixed;bottom:32px;right:32px;z-index:9999;
        padding:12px 20px;border-radius:10px;font-size:14px;font-weight:500;
        box-shadow:0 4px 20px rgba(0,0,0,.12);
        transition:all .25s cubic-bezier(.4,0,.2,1);
        display:flex;align-items:center;gap:8px;
        max-width:320px;line-height:1.5;
      `;
      document.body.appendChild(el);
    }
    const styles = {
      success: { bg: '#EDFAF3', color: '#059447', border: '#C3F5DC', icon: '✓' },
      error:   { bg: '#FEF0EE', color: '#D92D20', border: '#FECDCA', icon: '✕' },
      info:    { bg: '#EEF3FF', color: '#1D56D8', border: '#D4E2FF', icon: 'ℹ' },
      warning: { bg: '#FFFAEB', color: '#B54708', border: '#FEDF89', icon: '⚠' },
    };
    const s = styles[type] || styles.info;
    el.style.background = s.bg;
    el.style.color = s.color;
    el.style.border = `1px solid ${s.border}`;
    el.innerHTML = `<span>${s.icon}</span><span>${msg}</span>`;
    el.style.opacity = '1';
    el.style.transform = 'translateY(0)';

    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(8px)';
    }, 3000);
  }
};

// 启动
document.addEventListener('DOMContentLoaded', () => App.init());
