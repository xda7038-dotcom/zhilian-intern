// =============================================
// 应用主控制器
// =============================================

const App = {
  currentPortal: 'student',
  toastTimer: null,

  init() {
    // 加载本地存储的数据
    if (StudentPortal.loadFromLocalStorage) StudentPortal.loadFromLocalStorage();
    if (SchoolPortal.loadFromLocalStorage) SchoolPortal.loadFromLocalStorage();

    // 初始化认证状态
    Auth.init();

    // 绑定 portal tabs
    document.querySelectorAll('.ptab').forEach(tab => {
      tab.addEventListener('click', () => {
        // 检查登录态
        if (LoginModal.REQUIRE_LOGIN && !Auth.isLoggedIn()) {
          LoginModal.show('请先登录后再访问');
          return;
        }
        this.switchPortal(tab.dataset.portal);
      });
    });

    // 滚动topbar阴影
    window.addEventListener('scroll', () => {
      document.getElementById('topbar').classList.toggle('scrolled', window.scrollY > 4);
    });

    // 未登录则弹出登录框
    if (LoginModal.REQUIRE_LOGIN && !Auth.isLoggedIn()) {
      LoginModal.show();
      return; // 先不渲染内容
    }

    // 已登录：恢复到用户对应 Portal
    if (Auth.currentUser) {
      this.currentPortal = Auth.currentUser.portal || 'student';
      // 同步 Tab 高亮
      document.querySelectorAll('.ptab').forEach(t => {
        t.classList.toggle('active', t.dataset.portal === this.currentPortal);
      });
      // 更新顶部用户信息
      this.updateTopbarUser(Auth.currentUser);
    }

    this.renderPortal();
  },

  switchPortal(portal) {
    this.currentPortal = portal;
    document.querySelectorAll('.ptab').forEach(t => {
      t.classList.toggle('active', t.dataset.portal === portal);
    });
    // 重置子页面到默认
    if (portal === 'student') StudentPortal.currentPage = 'recommend';
    if (portal === 'school') SchoolPortal.currentPage = 'audit';
    if (portal === 'company') CompanyPortal.currentPage = 'candidates';
    if (portal === 'platform') PlatformPortal.currentPage = 'dashboard';

    this.renderPortal();

    // 更新顶部avatar颜色
    this.updateTopbarPortal(portal);
  },

  updateTopbarPortal(portal) {
    const avatarColors = { student: '#3370F4', school: '#1890FF', company: '#D68B00', platform: '#7B52F6' };
    const avatarFallback = { student: '张', school: '管', company: '企', platform: '运' };
    const av = document.getElementById('userAvatar');
    av.style.background = avatarColors[portal] || '#3370F4';
    // 若已登录则用真实姓名首字
    if (Auth.currentUser) {
      av.textContent = Auth.currentUser.name?.[0] || avatarFallback[portal];
    } else {
      av.textContent = avatarFallback[portal];
    }
  },

  // 登录成功后更新顶部用户信息
  updateTopbarUser(user) {
    const av = document.getElementById('userAvatar');
    const roleColors = { student: '#3370F4', school: '#1890FF', company: '#D68B00', platform: '#7B52F6' };
    const roleLabels = { student: '学生', school: '校方管理员', company: '企业HR', platform: '运营管理员' };
    av.style.background = roleColors[user.role] || '#3370F4';
    av.textContent = user.name?.[0] || '?';

    // 下拉菜单数据
    document.getElementById('dropdownName').textContent = user.name || user.username;
    document.getElementById('dropdownRole').textContent = roleLabels[user.role] || user.role;

    // 悬停显示下拉菜单
    const wrap = document.getElementById('avatarWrap');
    const dd = document.getElementById('avatarDropdown');
    if (wrap && dd) {
      let hideTimer;
      wrap.onmouseenter = () => {
        clearTimeout(hideTimer);
        dd.style.display = 'block';
      };
      wrap.onmouseleave = () => {
        hideTimer = setTimeout(() => { dd.style.display = 'none'; }, 200);
      };
      dd.onmouseenter = () => clearTimeout(hideTimer);
      dd.onmouseleave = () => {
        hideTimer = setTimeout(() => { dd.style.display = 'none'; }, 200);
      };
    }
  },

  // ---- 退出登录 ----
  logout() {
    const user = Auth.currentUser;
    if (confirm(`确认退出登录？（${user?.name || user?.username}）`)) {
      Auth.logout();
      location.reload();
    }
  },

  // ---- 打开个人资料页 ----
  openProfile() {
    const dd = document.getElementById('avatarDropdown');
    if (dd) dd.style.display = 'none';
    this._showProfilePage();
  },

  // ---- 渲染个人资料页 ----
  _showProfilePage() {
    const user = Auth.currentUser;
    if (!user) { LoginModal.show(); return; }

    // 从 UsersDB 读取最新的用户资料
    const dbUser = UsersDB.findById(user.id);
    const profile = dbUser?.profile || {};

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
              <button class="btn btn-secondary" style="height:32px;font-size:13px" onclick="App.saveProfile()">💾 保存资料</button>
            </div>
          </div>
          <div class="card-body" style="display:grid;gap:14px">
            <div class="form-group" style="margin:0">
              <label class="form-label">学校 / 单位 <span style="color:var(--gray-400);font-size:11px">（输入你的学校或所属单位）</span></label>
              <input class="form-input" id="profileSchool" placeholder="例如：华东科技大学"
                value="${profile.school || ''}">
            </div>
            <div class="form-group" style="margin:0">
              <label class="form-label">技能 <span style="color:var(--gray-400);font-size:11px">（用逗号分隔，例如：Java, Python, 数据分析）</span></label>
              <input class="form-input" id="profileSkills" placeholder="例如：Java, Python, 前端开发"
                value="${profile.skills || ''}">
            </div>
            <div class="form-group" style="margin:0">
              <label class="form-label">期望职业 <span style="color:var(--gray-400);font-size:11px">（输入你期望的实习方向）</span></label>
              <input class="form-input" id="profileCareer" placeholder="例如：后端开发实习生, 数据分析实习生"
                value="${profile.career || ''}">
            </div>
          </div>
        </div>

        <!-- 账号操作 -->
        <div class="card" style="margin-bottom:20px">
          <div class="card-header">
            <h3 class="card-title">⚙️ 账号操作</h3>
          </div>
          <div class="card-body" style="display:flex;gap:12px;align-items:center">
            <button class="btn btn-primary" style="height:36px;font-size:13px" onclick="App.logout()">🚪 退出登录</button>
            <span style="font-size:12px;color:var(--gray-400)">退出后需要重新登录</span>
          </div>
        </div>
      </div>
    `;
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

    // 更新 UsersDB 中的用户记录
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
        padding:12px 20px;border-radius:10px;font-size:13px;font-weight:500;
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

