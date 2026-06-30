// =============================================
// 平台运营 Portal
// =============================================

const PlatformPortal = {
  currentPage: 'dashboard',
  chartInstance: null,

  // ---- 动态数据缓存（从API加载后存储于此）----
  _overviewData: null,
  _matchTrendData: null,
  _industryDistData: null,
  _logsData: null,

  sidebarHTML() {
    const pages = [
      { id: 'dashboard', icon: '📊', label: '数据总览看板' },
      { id: 'user-mgmt', icon: '👥', label: '用户账户管理' },
      { id: 'engine', icon: '⚙️', label: '匹配参数配置' },
      { id: 'ai-config', icon: '🤖', label: 'AI 服务配置' },
      { id: 'security', icon: '🔐', label: '权限管控' },
      { id: 'logs', icon: '📋', label: '数据日志查询' },
    ];
    return `
    <div class="sidebar">
      ${App._sidebarTopHTML()}
      <div class="sidebar-section">
        <div class="sidebar-title">平台运营后台</div>
        ${pages.map(p => `
          <button class="nav-item ${this.currentPage === p.id ? 'active' : ''}"
                  onclick="PlatformPortal.navigate('${p.id}')">
            <span class="nav-icon">${p.icon}</span>
            ${p.label}
          </button>
        `).join('')}
      </div>
      <div class="sidebar-section">
        <div class="sidebar-label">引擎状态</div>
        <div style="padding:12px;font-size:12px" id="sidebarEngineStatus">
          <div style="display:flex;align-items:center;gap:6px;margin-bottom:8px">
            <span class="notif-dot" id="engineStatusDot" style="background:var(--success)"></span>
            <span style="color:var(--gray-600)" id="engineStatusText">AI引擎运行中</span>
          </div>
          <div style="color:var(--gray-400)" id="todayMatchesEl">今日匹配 ${DB.platform.overview.todayMatches} 次</div>
          <div style="color:var(--gray-400);margin-top:2px" id="successRateEl">成功率 ${DB.platform.overview.successRate}%</div>
        </div>
      </div>
    </div>`;
  },

  render() {
    return this.sidebarHTML() + `<div class="page-content fade-in-up" id="platformContent">${this.renderPage()}</div>`;
  },

  // ---- 页面切换时自动加载数据 ----
  navigate(page) {
    this.currentPage = page;
    App.refresh();
    if (page === 'dashboard') {
      this.loadDashboardData();
      setTimeout(() => this.initCharts(), 100);
    }
    if (page === 'user-mgmt' && !ApiConfig.isMock) {
      this._loadUsersFromBackend().then(() => App.refresh());
    }
  },

  // ---- 加载 Dashboard 所需的全部数据 ----
  async loadDashboardData() {
    try {
      const [overviewRes, trendRes, distRes, logsRes] = await Promise.all([
        PlatformApi.getOverview(),
        PlatformApi.getMatchTrend(),
        PlatformApi.getIndustryDist(),
        PlatformApi.getLogs({ pageSize: 6 }),
      ]);
      this._overviewData = overviewRes.data;
      this._matchTrendData = trendRes.data;
      this._industryDistData = distRes.data;
      this._logsData = logsRes.data?.list || logsRes.data;

      // 同步更新侧边栏引擎状态
      this._updateSidebarEngineStatus(this._overviewData);

      // 刷新页面显示
      App.refresh();
      setTimeout(() => this.initCharts(), 150);
    } catch(err) {
      console.warn('[Platform] 数据加载失败，使用本地Mock:', err.message);
    }
  },

  // ---- 更新侧边栏引擎状态显示 ----
  _updateSidebarEngineStatus(o) {
    if (!o) return;
    const dot = document.getElementById('engineStatusDot');
    const text = document.getElementById('engineStatusText');
    const tm = document.getElementById('todayMatchesEl');
    const sr = document.getElementById('successRateEl');

    if (dot) {
      dot.style.background =
        o.aiEngineStatus === 'running' ? 'var(--success)' :
        o.aiEngineStatus === 'stopped' ? 'var(--gray-400)' : 'var(--error)';
    }
    if (text) text.textContent =
      o.aiEngineStatus === 'running' ? 'AI引擎运行中' :
      o.aiEngineStatus === 'stopped' ? 'AI引擎已停止' : 'AI引擎异常';
    if (tm) tm.textContent = `今日匹配 ${o.todayMatches || 0} 次`;
    if (sr) sr.textContent = `成功率 ${o.successRate || 0}%`;
  },

  // ---- 处理"立即触发匹配"按钮点击 ----
  async handleTriggerMatch() {
    const btn = event.target;
    const origText = btn.textContent;
    btn.disabled = true; btn.textContent = '触发中...';

    try {
      const res = await PlatformApi.triggerMatch();
      App.toast(`✅ 匹配任务已启动 (${res.data.jobId})`, 'success');

      // 触发后刷新概览数据
      const overviewRes = await PlatformApi.getOverview();
      this._overviewData = overviewRes.data;
      this._updateSidebarEngineStatus(this._overviewData);
      App.refresh();
    } catch(err) {
      App.toast(`❌ 触发失败: ${err.message}`, 'error');
    } finally {
      btn.disabled = false; btn.textContent = origText;
    }
  },

  // ---- 处理引擎参数保存 ----
  async handleSaveEngineConfig(btn) {
    const origText = btn.textContent;
    btn.disabled = true; btn.textContent = '保存中...';

    try {
      // 从表单收集数据
      const form = btn.closest('.card');
      const config = {
        skillWeight: parseInt(form.querySelector('input[oninput*="技能匹配"]')?.value || 40),
        demandWeight: parseInt(form.querySelector('input[oninput*="诉求匹配"]')?.value || 30),
        cityWeight: parseInt(form.querySelector('input[oninput*="地域偏好"]')?.value || 15),
        scaleWeight: parseInt(form.querySelector('input[oninput*="企业规模"]')?.value || 15),
        triggerMode: form.querySelector('select')?.value || 'scheduled',
        minScore: parseInt(form.querySelector('input[type="number"][value="60"]')?.value || 60),
        maxRecommend: parseInt(form.querySelector('input[type="number"][value="10"]')?.value || 10),
        feedbackOptimize: form.querySelector('input[type="checkbox"]')?.checked ?? true,
      };

      await PlatformApi.saveEngineConfig(config);
      App.toast('✅ 引擎参数已保存，下次匹配生效', 'success');
    } catch(err) {
      App.toast(`❌ 保存失败: ${err.message}`, 'error');
    } finally {
      btn.disabled = false; btn.textContent = origText;
    }
  },

  renderPage() {
    const pages = {
      dashboard: this.renderDashboard.bind(this),
      'user-mgmt': this.renderUserMgmt.bind(this),
      engine: this.renderEngine.bind(this),
      'ai-config': this.renderAiConfig.bind(this),
      security: this.renderSecurity.bind(this),
      logs: this.renderLogs.bind(this),
    };
    const html = (pages[this.currentPage] || pages.dashboard)();
    if (this.currentPage === 'dashboard') {
      setTimeout(() => this.initCharts(), 150);
    }
    return html;
  },

  renderDashboard() {
    // 优先使用从 API 加载的数据，否则 fallback 到 mock DB
    const o = this._overviewData || DB.platform.overview;
    return `
    <div class="page-header">
      <div class="page-title">数据总览看板</div>
      <div class="page-subtitle">全平台实时运营数据 · 今日 ${new Date().toLocaleDateString('zh-CN')}</div>
      <div class="page-actions">
        <button class="btn btn-primary btn-sm" onclick="PlatformPortal.handleTriggerMatch()">⚡ 立即触发匹配</button>
        <button class="btn btn-outline btn-sm">导出报表</button>
      </div>
    </div>

    <div class="stats-grid" style="grid-template-columns:repeat(4,1fr)">
      <div class="stat-card">
        <div class="stat-icon" style="background:var(--stu-50)">🎓</div>
        <div class="stat-label">注册学生</div>
        <div class="stat-value">${o.students.toLocaleString()}</div>
        <div class="stat-change up">↑ 8.3% 本月</div>
      </div>
      <div class="stat-card">
        <div class="stat-icon" style="background:var(--sch-50)">🏫</div>
        <div class="stat-label">合作院校</div>
        <div class="stat-value">${o.schools}</div>
        <div class="stat-change up">↑ 5所 本季</div>
      </div>
      <div class="stat-card">
        <div class="stat-icon" style="background:var(--com-50)">🏢</div>
        <div class="stat-label">合作企业</div>
        <div class="stat-value">${o.companies}</div>
        <div class="stat-change up">↑ 12家 本月</div>
      </div>
      <div class="stat-card">
        <div class="stat-icon" style="background:var(--pla-50)">📌</div>
        <div class="stat-label">在招岗位</div>
        <div class="stat-value">${o.jobs.toLocaleString()}</div>
        <div class="stat-change up">↑ 3.2%</div>
      </div>
    </div>

    <div style="display:grid;grid-template-columns:1fr 1fr;gap:24px;margin-top:24px">
      <div class="stats-grid" style="grid-template-columns:1fr 1fr;margin-bottom:0;gap:12px">
        <div class="stat-card">
          <div class="stat-label">总匹配次数</div>
          <div class="stat-value">${o.matches.toLocaleString()}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">匹配成功率</div>
          <div class="stat-value" style="color:var(--success)">${o.successRate}%</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">平均匹配分</div>
          <div class="stat-value" style="color:var(--pri-500)">${o.avgMatchScore}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">今日匹配</div>
          <div class="stat-value">${o.todayMatches}</div>
          <div class="stat-change up">↑ 今日活跃</div>
        </div>
      </div>

      <div class="card">
        <div class="card-header"><div class="card-title">行业分布</div></div>
        ${(this._industryDistData || DB.platform.industryDist).map(d => `
          <div class="skill-row">
            <div class="skill-name" style="width:70px">${d.name}</div>
            <div class="skill-bar"><div class="progress-bar">
              <div class="progress-fill" style="width:${d.value*2.2}%;background:var(--pla-500)"></div>
            </div></div>
            <div class="skill-pct">${d.value}%</div>
          </div>
        `).join('')}
      </div>
    </div>

    <div style="display:grid;grid-template-columns:2fr 1fr;gap:24px;margin-top:24px">
      <div class="card">
        <div class="card-header"><div class="card-title">匹配趋势（近6个月）</div></div>
        <div class="chart-wrap" style="height:200px">
          <canvas id="matchTrendChart" role="img" aria-label="近6个月匹配趋势图">匹配趋势数据</canvas>
        </div>
      </div>

      <div class="card">
        <div class="card-header"><div class="card-title">实时动态</div></div>
        <div style="font-size:12px">
          ${(this._logsData || DB.platform.recentLogs).map(l => `
            <div style="display:flex;gap:8px;padding:6px 0;border-bottom:1px solid var(--gray-150);align-items:flex-start">
              <span style="color:var(--gray-400);white-space:nowrap;flex-shrink:0">${l.time}</span>
              <span style="color:var(--gray-600)">${l.msg}</span>
            </div>
          `).join('')}
        </div>
      </div>
    </div>`;
  },

  renderEngine() {
    return `
    <div class="page-header">
      <div class="page-title">匹配参数配置</div>
      <div class="page-subtitle">调整AI匹配引擎的权重参数，影响全平台匹配结果</div>
    </div>

    <div style="display:grid;grid-template-columns:1fr 1fr;gap:24px">
      <div class="card">
        <div class="card-title" style="margin-bottom:16px">⚖️ 维度权重配置</div>
        <div class="form-group">
          <label class="form-label">技能匹配权重</label>
          <div style="display:flex;align-items:center;gap:10px">
            <input type="range" min="0" max="100" value="40" style="flex:1" oninput="this.nextElementSibling.textContent=this.value+'%'">
            <span style="font-size:13px;font-weight:600;width:36px">40%</span>
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">诉求匹配权重</label>
          <div style="display:flex;align-items:center;gap:10px">
            <input type="range" min="0" max="100" value="30" style="flex:1" oninput="this.nextElementSibling.textContent=this.value+'%'">
            <span style="font-size:13px;font-weight:600;width:36px">30%</span>
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">地域偏好权重</label>
          <div style="display:flex;align-items:center;gap:10px">
            <input type="range" min="0" max="100" value="15" style="flex:1" oninput="this.nextElementSibling.textContent=this.value+'%'">
            <span style="font-size:13px;font-weight:600;width:36px">15%</span>
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">企业规模偏好权重</label>
          <div style="display:flex;align-items:center;gap:10px">
            <input type="range" min="0" max="100" value="15" style="flex:1" oninput="this.nextElementSibling.textContent=this.value+'%'">
            <span style="font-size:13px;font-weight:600;width:36px">15%</span>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-title" style="margin-bottom:16px">🔄 引擎调度设置</div>
        <div class="form-group">
          <label class="form-label">自动匹配触发方式</label>
          <select class="form-select">
            <option>定时触发（每日 07:00）</option>
            <option>实时触发（数据变更后）</option>
            <option>手动触发</option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">最低匹配分阈值</label>
          <input type="number" class="form-input" value="60" min="0" max="100">
          <div class="form-hint">低于此分数的结果不推送给学生</div>
        </div>
        <div class="form-group">
          <label class="form-label">每个学生最大推荐岗位数</label>
          <input type="number" class="form-input" value="10" min="1" max="50">
        </div>
        <div class="toggle-row">
          <div class="toggle-info">
            <div class="toggle-title">启用反馈优化迭代</div>
            <div class="toggle-desc">收集投递/面试/录用数据，自动优化匹配权重</div>
          </div>
          <label class="toggle-switch">
            <input type="checkbox" checked>
            <div class="toggle-track"></div>
            <div class="toggle-thumb"></div>
          </label>
        </div>
          <div style="margin-top:16px">
            <button class="btn btn-primary" style="width:100%" onclick="PlatformPortal.handleSaveEngineConfig(this)">保存参数</button>
          </div>
      </div>
    </div>

    <div class="card" style="margin-top:24px">
      <div class="card-title" style="margin-bottom:16px">📊 反馈优化层状态</div>
      <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:16px">
        ${[
          {label:'收集投递数据',val:'2,847条',icon:'📤'},
          {label:'面试反馈数',val:'1,203条',icon:'💬'},
          {label:'录用数据',val:'487条',icon:'✅'},
          {label:'权重迭代次数',val:'3次',icon:'🔄'},
        ].map(s => `
          <div class="stat-card card-sm" style="text-align:center">
            <div style="font-size:22px;margin-bottom:4px">${s.icon}</div>
            <div class="stat-label">${s.label}</div>
            <div class="stat-value" style="font-size:18px">${s.val}</div>
          </div>
        `).join('')}
      </div>
    </div>`;
  },

  renderSecurity() {
    return `
    <div class="page-header">
      <div class="page-title">权限管控</div>
      <div class="page-subtitle">统一接口拦截层 · 数据脱敏规则 · 访问权限管理</div>
    </div>

    <div style="display:grid;grid-template-columns:1fr 1fr;gap:24px;margin-bottom:24px">
      <div class="card">
        <div class="card-title" style="margin-bottom:16px">🔐 数据脱敏规则</div>
        ${[
          { field: '学生姓名', rule: '保留首字，其余替换为*', status: '启用' },
          { field: '手机号', rule: '显示前3后4，中间替换***', status: '启用' },
          { field: '学号', rule: '完整显示（仅校方可见）', status: '启用' },
          { field: '成绩单', rule: '无权限时完全隐藏', status: '启用' },
          { field: '家庭住址', rule: '仅显示省市', status: '启用' },
        ].map(r => `
          <div style="display:flex;align-items:center;justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--gray-150);font-size:13px">
            <div>
              <div style="font-weight:500">${r.field}</div>
              <div style="font-size:11px;color:var(--gray-400);margin-top:2px">${r.rule}</div>
            </div>
            <span class="badge badge-green">${r.status}</span>
          </div>
        `).join('')}
      </div>
      <div class="card">
        <div class="card-title" style="margin-bottom:16px">👥 角色权限矩阵</div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>数据类型</th><th>学生</th><th>校方</th><th>企业</th><th>平台</th></tr></thead>
            <tbody>
              ${[
                ['学生基础信息','✅ 自己','✅ 脱敏','❌','✅'],
                ['学生成绩','✅ 自己','✅','🔒 授权后','✅'],
                ['实习申请','✅ 自己','✅','❌','✅'],
                ['企业岗位','✅','✅','✅ 自己','✅'],
                ['匹配数据','✅ 部分','✅ 汇总','✅ 自己岗位','✅'],
              ].map(r => `
                <tr>
                  <td style="font-weight:500">${r[0]}</td>
                  ${r.slice(1).map(v => `<td style="font-size:12px">${v}</td>`).join('')}
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <div class="card-title">⚠️ 异常访问告警（近24小时）</div>
        <span class="badge badge-red">3 条未处理</span>
      </div>
      <table>
        <thead><tr><th>时间</th><th>来源IP</th><th>访问接口</th><th>异常类型</th><th>处理状态</th><th>操作</th></tr></thead>
        <tbody>
          <tr>
            <td>08:10:23</td><td style="font-family:monospace">192.168.1.xx</td>
            <td>/api/student/score</td><td><span class="badge badge-red">权限不足</span></td>
            <td><span class="badge badge-amber">待处理</span></td>
            <td><button class="btn btn-ghost btn-sm">处理</button></td>
          </tr>
          <tr>
            <td>07:44:11</td><td style="font-family:monospace">10.0.0.xx</td>
            <td>/api/student/list</td><td><span class="badge badge-amber">频率超限</span></td>
            <td><span class="badge badge-amber">待处理</span></td>
            <td><button class="btn btn-ghost btn-sm">处理</button></td>
          </tr>
          <tr>
            <td>06:23:05</td><td style="font-family:monospace">172.16.x.xx</td>
            <td>/api/match/result</td><td><span class="badge badge-red">越权访问</span></td>
            <td><span class="badge badge-amber">待处理</span></td>
            <td><button class="btn btn-ghost btn-sm">处理</button></td>
          </tr>
        </tbody>
      </table>
    </div>`;
  },

  renderLogs() {
    return `
    <div class="page-header">
      <div class="page-title">数据日志查询</div>
      <div class="page-subtitle">操作日志、匹配日志、访问日志全量查询</div>
    </div>

    <div class="card" style="margin-bottom:20px">
      <div style="display:grid;grid-template-columns:1fr 1fr 1fr auto;gap:16px;align-items:end">
        <div class="form-group" style="margin:0">
          <label class="form-label">日志类型</label>
          <select class="form-select">
            <option>全部类型</option><option>匹配日志</option><option>操作日志</option><option>访问日志</option><option>安全日志</option>
          </select>
        </div>
        <div class="form-group" style="margin:0">
          <label class="form-label">时间范围</label>
          <input type="date" class="form-input" value="2026-06-06">
        </div>
        <div class="form-group" style="margin:0">
          <label class="form-label">关键词搜索</label>
          <input type="text" class="form-input" placeholder="用户ID / 接口 / 关键词">
        </div>
        <button class="btn btn-primary">查询</button>
      </div>
    </div>

    <div class="card">
      <table>
        <thead><tr><th>时间</th><th>类型</th><th>操作用户</th><th>操作内容</th><th>结果</th><th>耗时</th></tr></thead>
        <tbody>
          ${[
            {t:'08:23:11',type:'匹配',user:'AI引擎',action:'批次3匹配完成，处理2847名学生',result:'成功',ms:'2,340ms'},
            {t:'08:19:44',type:'更新',user:'school_001',action:'校方更新课程能力模型（软件工程课）',result:'成功',ms:'128ms'},
            {t:'08:15:02',type:'发布',user:'company_003',action:'腾讯发布新岗位：数据分析实习×5',result:'成功',ms:'87ms'},
            {t:'08:10:23',type:'拦截',user:'unknown_ip',action:'越权访问/api/student/score，已拦截',result:'拒绝',ms:'12ms'},
            {t:'07:58:30',type:'提交',user:'student_001',action:'学生提交实习申请（字节跳动）',result:'待审批',ms:'95ms'},
            {t:'07:44:11',type:'审批',user:'school_001',action:'实习申请审批通过',result:'成功',ms:'67ms'},
            {t:'07:30:00',type:'触发',user:'系统定时',action:'每日07:30自动触发AI匹配引擎',result:'成功',ms:'5,820ms'},
          ].map(l => `
            <tr>
              <td style="font-family:monospace;font-size:12px;color:var(--gray-400)">${l.t}</td>
              <td><span class="badge ${
                l.type==='匹配'?'badge-purple':l.type==='拦截'?'badge-red':l.type==='审批'?'badge-green':'badge-blue'
              }">${l.type}</span></td>
              <td style="font-size:12px">${l.user}</td>
              <td style="font-size:13px">${l.action}</td>
              <td><span class="badge ${l.result==='成功'?'badge-green':l.result==='拒绝'?'badge-red':'badge-amber'}">${l.result}</span></td>
              <td style="font-size:12px;color:var(--gray-400)">${l.ms}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>`;
  },

  renderAiConfig() {
    if (typeof AiAssistant !== 'undefined') {
      return AiAssistant.renderConfigPage();
    }
    return `
      <div class="page-header">
        <div class="page-title">🤖 AI 服务配置</div>
        <div class="page-subtitle">AI 助手模块未加载</div>
      </div>
    `;
  },

  // ============================================
  // 用户账户管理（分三端 CRUD）
  // ============================================
  _userMgmtTab: 'student',   // 当前激活的角色 tab
  _userSearchKeyword: '',    // 搜索关键词

  renderUserMgmt() {
    const tabs = [
      { id: 'student', icon: '🎓', label: '学生账户' },
      { id: 'school',  icon: '🏫', label: '校方账户' },
      { id: 'company', icon: '🏢', label: '企业账户' },
    ];
    const roleLabels = { student: '学生', school: '校方', company: '企业' };
    const roleBadges = { student: 'badge-blue', school: 'badge-green', company: 'badge-amber' };

    // 获取当前角色用户列表
    const users = this._getFilteredUsers(this._userMgmtTab);
    const stats = this._getUserStats();

    return `
    <div class="page-header">
      <div class="page-title">用户账户管理</div>
      <div class="page-subtitle">全平台用户增删改查 · 分三端独立管理</div>
    </div>

    <!-- 统计卡片 -->
    <div class="stats-grid" style="grid-template-columns:repeat(3,1fr);margin-bottom:20px">
      <div class="stat-card">
        <div class="stat-icon" style="background:var(--stu-50)">🎓</div>
        <div class="stat-label">学生用户</div>
        <div class="stat-value">${stats.student}</div>
      </div>
      <div class="stat-card">
        <div class="stat-icon" style="background:var(--sch-50)">🏫</div>
        <div class="stat-label">校方用户</div>
        <div class="stat-value">${stats.school}</div>
      </div>
      <div class="stat-card">
        <div class="stat-icon" style="background:var(--com-50)">🏢</div>
        <div class="stat-label">企业用户</div>
        <div class="stat-value">${stats.company}</div>
      </div>
    </div>

    <!-- 角色切换 Tab + 操作栏 -->
    <div class="card" style="margin-bottom:20px">
      <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;margin-bottom:16px">
        <!-- 角色 Tabs -->
        <div style="display:flex;gap:4px;background:var(--gray-100);padding:3px;border-radius:8px">
          ${tabs.map(t => `
            <button onclick="PlatformPortal._switchUserMgmtTab('${t.id}')"
              style="padding:6px 18px;border:none;border-radius:6px;cursor:pointer;font-size:13px;font-weight:500;
                background:${this._userMgmtTab === t.id ? '#fff' : 'transparent'};
                color:${this._userMgmtTab === t.id ? 'var(--pri-500)' : 'var(--gray-500)'};
                box-shadow:${this._userMgmtTab === t.id ? '0 1px 3px rgba(0,0,0,.08)' : 'none'};
                transition:all .2s"
            >${t.icon} ${t.label}</button>
          `).join('')}
        </div>

        <!-- 搜索 + 新增 -->
        <div style="display:flex;gap:8px;align-items:center">
          <div style="position:relative">
            <input type="text" class="form-input" id="userMgmtSearch"
              placeholder="搜索用户名 / 姓名..."
              value="${this._userSearchKeyword}"
              oninput="PlatformPortal._userSearchKeyword=this.value;PlatformPortal.refreshUserMgmt()"
              style="width:200px;padding-left:32px;font-size:13px">
            <span style="position:absolute;left:10px;top:50%;transform:translateY(-50%);color:var(--gray-400);font-size:14px">🔍</span>
          </div>
          <button class="btn btn-primary btn-sm" onclick="PlatformPortal._showUserEditModal(null, '${this._userMgmtTab}')">
            ➕ 新增${roleLabels[this._userMgmtTab]}账户
          </button>
        </div>
      </div>

      <!-- 数据表格 -->
      ${users.length === 0 ? `
        <div style="text-align:center;padding:48px 20px;color:var(--gray-400)">
          <div style="font-size:40px;margin-bottom:12px">📭</div>
          <div style="font-size:15px">${this._userSearchKeyword ? '未找到匹配的用户' : '暂无' + roleLabels[this._userMgmtTab] + '账户'}</div>
          <div style="font-size:12px;margin-top:4px">${this._userSearchKeyword ? '尝试其他关键词' : '点击上方按钮新增第一个账户'}</div>
        </div>
      ` : `
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>用户ID</th>
              <th>用户名</th>
              <th>姓名</th>
              <th>角色</th>
              <th>注册时间</th>
              <th>类型</th>
              <th style="width:160px;text-align:center">操作</th>
            </tr>
          </thead>
          <tbody>
            ${users.map(u => `
              <tr>
                <td style="font-family:monospace;font-size:11px;color:var(--gray-400)">${u.id}</td>
                <td style="font-weight:500">${u.username}</td>
                <td>${u.name || '-'}</td>
                <td><span class="badge ${roleBadges[u.role] || 'badge-gray'}">${roleLabels[u.role] || u.role}</span></td>
                <td style="font-size:12px;color:var(--gray-500)">${this._fmtDate(u.createdAt)}</td>
                <td><span class="badge ${u.isDefault ? 'badge-purple' : 'badge-gray'}">${u.isDefault ? '系统默认' : '自注册'}</span></td>
                <td style="text-align:center">
                  <div style="display:flex;gap:4px;justify-content:center">
                    <button class="btn btn-ghost btn-sm" onclick="PlatformPortal._showUserEditModal(${JSON.stringify(u).replace(/"/g, '&quot;')}, '${u.role}')"
                      title="编辑">✏️ 编辑</button>
                    ${!u.isDefault ? `
                      <button class="btn btn-ghost btn-sm" onclick="PlatformPortal._confirmDeleteUser('${u.id}', '${u.username}', '${u.role}')"
                        title="删除" style="color:var(--error)">🗑 删除</button>
                    ` : `
                      <span style="font-size:11px;color:var(--gray-400);padding:4px 8px">默认账号</span>
                    `}
                  </div>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
      <div style="text-align:right;padding:8px 0;font-size:12px;color:var(--gray-400)">
        共 ${users.length} 条记录${this._userSearchKeyword ? '（已过滤）' : ''}
      </div>
      `}
    </div>`;
  },

  // ---- 切换用户管理 Tab ----
  _switchUserMgmtTab(tab) {
    this._userMgmtTab = tab;
    this._userSearchKeyword = '';
    App.refresh();
  },

  // ---- 刷新用户管理页面（不切换 tab）----
  refreshUserMgmt() {
    App.refresh();
  },

  // ---- 缓存：从后端加载的用户列表 ----
  _cachedUsers: null,
  _cachedStats: null,

  // ---- 获取过滤后的用户列表（支持 Real/Mock 双模式）----
  _getFilteredUsers(role) {
    // Real 模式使用后端缓存数据；Mock 模式使用 UsersDB
    let users = [];
    if (ApiConfig.isMock) {
      try { users = (typeof UsersDB !== 'undefined' ? UsersDB.getAll() : []); } catch(e) { users = []; }
    } else {
      users = this._cachedUsers || [];
    }
    // 只显示非 platform 角色的用户
    users = users.filter(u => u.role !== 'platform');
    if (role) users = users.filter(u => u.role === role);
    if (this._userSearchKeyword) {
      const kw = this._userSearchKeyword.toLowerCase();
      users = users.filter(u =>
        (u.username || '').toLowerCase().includes(kw) ||
        (u.name || '').toLowerCase().includes(kw)
      );
    }
    // 按注册时间倒序
    users.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
    return users;
  },

  // ---- 各角色统计（支持 Real/Mock 双模式）----
  _getUserStats() {
    if (!ApiConfig.isMock && this._cachedStats) {
      return this._cachedStats;
    }
    try {
      const all = (ApiConfig.isMock
        ? (typeof UsersDB !== 'undefined' ? UsersDB.getAll() : [])
        : (this._cachedUsers || [])
      ).filter(u => u.role !== 'platform');
      return {
        student: all.filter(u => u.role === 'student').length,
        school:  all.filter(u => u.role === 'school').length,
        company: all.filter(u => u.role === 'company').length,
      };
    } catch(e) { return { student: 0, school: 0, company: 0 }; }
  },

  // ---- 从后端加载用户列表（Real 模式）----
  async _loadUsersFromBackend() {
    if (ApiConfig.isMock) return;
    try {
      const [usersRes, statsRes] = await Promise.all([
        Api.get('/auth/users'),
        Api.get('/auth/users/stats'),
      ]);
      this._cachedUsers = usersRes.data || [];
      this._cachedStats = statsRes.data || { student: 0, school: 0, company: 0 };
    } catch(err) {
      console.warn('[UserMgmt] 后端加载失败:', err.message);
      this._cachedUsers = [];
      this._cachedStats = { student: 0, school: 0, company: 0 };
    }
  },

  // ---- 格式化日期 ----
  _fmtDate(d) {
    if (!d) return '-';
    try { return new Date(d).toLocaleDateString('zh-CN'); } catch(e) { return d; }
  },

  // ---- 显示新增/编辑弹窗 ----
  _showUserEditModal(user, role) {
    const isEdit = !!user;
    const title = isEdit ? '编辑用户信息' : '新增' + ({ student:'学生', school:'校方', company:'企业' }[role] || '') + '账户';
    const roleLabels = { student: '🎓 学生', school: '🏫 校方', company: '🏢 企业' };

    // 创建/复用 modal 容器
    let el = document.getElementById('userMgmtModal');
    if (!el) {
      el = document.createElement('div');
      el.id = 'userMgmtModal';
      el.style.cssText = 'position:fixed;inset:0;z-index:9999;display:none;justify-content:center;align-items:flex-start;padding-top:10vh;background:rgba(0,0,0,.45)';
      document.body.appendChild(el);
    }

    el.innerHTML = `
      <div style="background:#fff;border-radius:16px;width:480px;max-width:92vw;max-height:85vh;overflow-y:auto;box-shadow:0 20px 60px rgba(0,0,0,.2)">
        <div style="display:flex;align-items:center;justify-content:space-between;padding:20px 24px;border-bottom:1px solid var(--gray-150)">
          <div style="font-size:17px;font-weight:700">${title}</div>
          <button onclick="document.getElementById('userMgmtModal').style.display='none'" style="background:none;border:none;font-size:22px;cursor:pointer;color:var(--gray-400);line-height:1">✕</button>
        </div>
        <form id="userMgmtForm" style="padding:24px" onsubmit="event.preventDefault();PlatformPortal.handleSaveUser('${isEdit ? user.id : ''}','${isEdit ? user.role : role}')">
          <!-- 用户名 -->
          <div class="form-group">
            <label class="form-label">用户名 <span style="color:var(--error)">*</span></label>
            <input type="text" class="form-input" id="_um_username" value="${isEdit ? user.username : ''}"
              placeholder="字母、数字、下划线，4-20位" ${isEdit ? 'readonly style="background:var(--gray-100)"' : ''}>
            ${isEdit ? '<div class="form-hint">用户名不可修改</div>' : ''}
          </div>
          <!-- 姓名 -->
          <div class="form-group">
            <label class="form-label">姓名 / 昵称</label>
            <input type="text" class="form-input" id="_um_name" value="${isEdit ? (user.name || '') : ''}" placeholder="显示名称">
          </div>
          <!-- 角色 -->
          <div class="form-group">
            <label class="form-label">角色 <span style="color:var(--error)">*</span></label>
            <select class="form-select" id="_um_role" ${isEdit ? 'disabled style="background:var(--gray-100)"' : ''}>
              <option value="student" ${(!isEdit && role==='student') || (isEdit && user.role==='student') ? 'selected' : ''}>${roleLabels.student}</option>
              <option value="school" ${(!isEdit && role==='school') || (isEdit && user.role==='school') ? 'selected' : ''}>${roleLabels.school}</option>
              <option value="company" ${(!isEdit && role==='company') || (isEdit && user.role==='company') ? 'selected' : ''}>${roleLabels.company}</option>
            </select>
            ${isEdit ? '<div class="form-hint">角色不可修改</div>' : ''}
          </div>
          <!-- 密码 -->
          <div class="form-group">
            <label class="form-label">${isEdit ? '新密码（留空则不修改）' : '密码'} <span style="color:var(--error)">${isEdit ? '*' : '*'}</span></label>
            <input type="password" class="form-input" id="_um_password" placeholder="${isEdit ? '留空保持原密码' : '至少6位'}">
          </div>
          <!-- 确认密码 -->
          ${!isEdit ? `
          <div class="form-group">
            <label class="form-label">确认密码 <span style="color:var(--error)">*</span></label>
            <input type="password" class="form-input" id="_um_confirm" placeholder="再次输入密码">
          </div>` : ''}

          <div style="display:flex;gap:8px;margin-top:20px">
            <button type="submit" class="btn btn-primary" style="flex:1;height:40px" id="userMgmtSaveBtn">${isEdit ? '💾 保存修改' : '➕ 创建账户'}</button>
            <button type="button" class="btn btn-outline" style="height:40px" onclick="document.getElementById('userMgmtModal').style.display='none'">取消</button>
          </div>
        </form>
      </div>`;
    el.style.display = 'flex';
  },

  // ---- 保存用户新增/编辑（支持 Real/Mock 双模式）----
  async handleSaveUser(userId, originalRole) {
    const username = document.getElementById('_um_username').value.trim();
    const name     = document.getElementById('_um_name').value.trim();
    const role     = document.getElementById('_um_role').value;
    const password = document.getElementById('_um_password').value;
    const confirm  = document.getElementById('_um_confirm')?.value || '';
    const isEdit   = !!userId;

    // 前端校验
    if (!username) { App.toast('请输入用户名', 'error'); return; }
    if (!isEdit && !/^[a-zA-Z0-9_]{4,20}$/.test(username)) {
      App.toast('用户名格式：字母、数字、下划线，4-20位', 'error'); return;
    }
    if (!isEdit && !password) { App.toast('请输入密码', 'error'); return; }
    if (!isEdit && password.length < 6) { App.toast('密码至少 6 位', 'error'); return; }
    if (!isEdit && password !== confirm) { App.toast('两次密码输入不一致', 'error'); return; }

    const btn = document.getElementById('userMgmtSaveBtn');
    if (btn) { btn.disabled = true; btn.textContent = '保存中...'; }

    try {
      if (!ApiConfig.isMock) {
        // ---- Real 模式：调后端 API ----
        if (isEdit) {
          const patch = { name: name || null };
          if (password) patch.password = password;
          await Api.put(`/auth/users/${userId}`, patch);
          App.toast(`✅ 用户 "${username}" 已更新`, 'success');
        } else {
          await Api.post('/auth/users', { username, password, name: name || username, role });
          App.toast(`✅ ${({student:'学生',school:'校方',company:'企业'})[role]}账户 "${username}" 创建成功`, 'success');
        }
        // 重新从后端加载
        await this._loadUsersFromBackend();
      } else {
        // ---- Mock 模式：本地 localStorage 操作 ----
        if (typeof UsersDB === 'undefined') throw new Error('UsersDB 未加载');

        if (isEdit) {
          const patch = {};
          if (name !== undefined) patch.name = name || null;
          if (password) patch.password = password;
          const result = UsersDB.update(userId, patch);
          if (result) {
            App.toast(`✅ 用户 "${result.username || result.name}" 已更新`, 'success');
          } else {
            App.toast('❌ 用户不存在或更新失败', 'error');
          }
        } else {
          if (UsersDB.findByUsername(username)) {
            App.toast('❌ 用户名 "' + username + '" 已被占用', 'error');
            if (btn) { btn.disabled = false; btn.textContent = '➕ 创建账户'; }
            return;
          }
          const newUser = {
            id: `${role.slice(0,3)}_${Date.now()}`,
            username, password, role,
            name: name || username,
            portal: role,
            createdAt: new Date().toISOString(),
            isDefault: false,
          };
          UsersDB.add(newUser);
          App.toast(`✅ ${({student:'学生',school:'校方',company:'企业'})[role]}账户 "${username}" 创建成功`, 'success');

          // 如果新增了学生，重新同步数据
          if (role === 'student' && typeof _DataSync !== 'undefined') {
            _DataSync.syncAll();
          }
        }
      }

      // 关闭弹窗 & 刷新表格
      document.getElementById('userMgmtModal').style.display = 'none';
      App.refresh();

    } catch(err) {
      console.error('[UserMgmt] 保存失败:', err);
      App.toast('❌ 保存失败: ' + err.message, 'error');
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = isEdit ? '💾 保存修改' : '➕ 创建账户'; }
    }
  },

  // ---- 确认删除用户 ----
  _confirmDeleteUser(userId, username, role) {
    // 使用确认弹窗
    const el = document.getElementById('userMgmtModal');
    if (!el) return;
    el.innerHTML = `
      <div style="background:#fff;border-radius:16px;width:380px;box-shadow:0 20px 60px rgba(0,0,0,.25)">
        <div style="padding:24px 24px 16px;text-align:center">
          <div style="font-size:44px;margin-bottom:12px">⚠️</div>
          <div style="font-size:17px;font-weight:700;margin-bottom:8px">确认删除此用户？</div>
          <div style="font-size:13px;color:var(--gray-500);line-height:1.6">
            用户：<strong>${username}</strong><br>
            此操作<strong style="color:var(--error)">不可撤销</strong>，该用户的关联数据也将受影响。
          </div>
        </div>
        <div style="display:flex;gap:0;border-top:1px solid var(--gray-150)">
          <button onclick="document.getElementById('userMgmtModal').style.display='none'"
            style="flex:1;height:46px;border:none;background:none;font-size:14px;color:var(--gray-500);cursor:pointer;border-radius:0 0 0 16px">取消</button>
          <button onclick="PlatformPortal.handleDeleteUser('${userId}','${username}','${role}')"
            style="flex:1;height:46px;border:none;background:#fff;color:var(--error);font-size:14px;font-weight:600;cursor:pointer;border-radius:0 0 16px 0;border-left:1px solid var(--gray-150)">确认删除</button>
        </div>
      </div>`;
    el.style.display = 'flex';
  },

  // ---- 执行删除（支持 Real/Mock 双模式）----
  async handleDeleteUser(userId, username, role) {
    try {
      if (!ApiConfig.isMock) {
        // ---- Real 模式：调后端 API ----
        await Api.del(`/auth/users/${userId}`);
        App.toast(`✅ 用户 "${username}" 已删除`, 'success');
        await this._loadUsersFromBackend();
      } else {
        // ---- Mock 模式：本地 localStorage 操作 ----
        if (typeof UsersDB === 'undefined') throw new Error('UsersDB 未加载');
        const users = UsersDB.getAll();
        const filtered = users.filter(u => u.id !== userId);
        if (filtered.length === users.length) {
          App.toast('❌ 用户不存在', 'error');
          document.getElementById('userMgmtModal').style.display = 'none';
          return;
        }
        localStorage.setItem(ApiConfig.USERS_DB_KEY, JSON.stringify(filtered));
        App.toast(`✅ 用户 "${username}" 已删除`, 'success');

        // 如果删除的是学生，重新同步数据
        if (role === 'student' && typeof _DataSync !== 'undefined') {
          _DataSync.syncAll();
        }
      }

      document.getElementById('userMgmtModal').style.display = 'none';
      App.refresh();
    } catch(err) {
      console.error('[UserMgmt] 删除失败:', err);
      App.toast('❌ 删除失败: ' + err.message, 'error');
    }
  },

  initCharts() {
    const canvas = document.getElementById('matchTrendChart');
    if (!canvas || !window.Chart) return;
    if (this.chartInstance) { this.chartInstance.destroy(); }
    const trend = this._matchTrendData || DB.platform.matchTrend;
    const labels = trend.labels;
    const data = trend.data;
    const success = trend.success;
    this.chartInstance = new Chart(canvas, {
      type: 'line',
      data: {
        labels,
        datasets: [
          { label: '总匹配', data, borderColor: '#3370F4', backgroundColor: 'rgba(51,112,244,.08)', tension: .4, fill: true, pointRadius: 3 },
          { label: '成功匹配', data: success, borderColor: '#0DC963', backgroundColor: 'transparent', tension: .4, borderDash: [4,4], pointRadius: 3 },
        ]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          x: { grid: { display: false }, ticks: { font: { size: 11 }, color: '#ABABAB' } },
          y: { grid: { color: '#F5F5F5' }, ticks: { font: { size: 11 }, color: '#ABABAB' } },
        }
      }
    });
  }
};
