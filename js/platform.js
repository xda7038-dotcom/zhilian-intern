// =============================================
// 平台运营 Portal
// =============================================

const PlatformPortal = {
  currentPage: 'dashboard',
  chartInstance: null,

  sidebarHTML() {
    const pages = [
      { id: 'dashboard', icon: '📊', label: '数据总览看板' },
      { id: 'engine', icon: '⚙️', label: '匹配参数配置' },
      { id: 'security', icon: '🔐', label: '权限管控' },
      { id: 'logs', icon: '📋', label: '数据日志查询' },
    ];
    return `
    <div class="sidebar">
      <div class="sidebar-section">
        <div class="sidebar-label">平台运营后台</div>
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
        <div style="padding:12px;font-size:12px">
          <div style="display:flex;align-items:center;gap:6px;margin-bottom:8px">
            <span class="notif-dot" style="background:var(--success)"></span>
            <span style="color:var(--gray-600)">AI引擎运行中</span>
          </div>
          <div style="color:var(--gray-400)">今日匹配 ${DB.platform.overview.todayMatches} 次</div>
          <div style="color:var(--gray-400);margin-top:2px">成功率 ${DB.platform.overview.successRate}%</div>
        </div>
      </div>
    </div>`;
  },

  render() {
    return this.sidebarHTML() + `<div class="page-content fade-in-up" id="platformContent">${this.renderPage()}</div>`;
  },

  navigate(page) { this.currentPage = page; App.refresh(); if (page === 'dashboard') { setTimeout(() => this.initCharts(), 100); } },

  renderPage() {
    const pages = {
      dashboard: this.renderDashboard.bind(this),
      engine: this.renderEngine.bind(this),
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
    const o = DB.platform.overview;
    return `
    <div class="page-header">
      <div class="page-title">数据总览看板</div>
      <div class="page-subtitle">全平台实时运营数据 · 今日 ${new Date().toLocaleDateString('zh-CN')}</div>
      <div class="page-actions">
        <button class="btn btn-primary btn-sm" onclick="App.toast('AI引擎手动触发匹配中...','info')">⚡ 立即触发匹配</button>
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
        ${DB.platform.industryDist.map(d => `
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
          ${DB.platform.recentLogs.map(l => `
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
          <button class="btn btn-primary" style="width:100%" onclick="App.toast('参数已保存，下次匹配生效','success')">保存参数</button>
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
            {t:'07:58:30',type:'提交',user:'student_001',action:'学生张晓宇提交实习申请（字节跳动）',result:'待审批',ms:'95ms'},
            {t:'07:44:11',type:'审批',user:'school_001',action:'学生李明实习申请审批通过',result:'成功',ms:'67ms'},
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

  initCharts() {
    const canvas = document.getElementById('matchTrendChart');
    if (!canvas || !window.Chart) return;
    if (this.chartInstance) { this.chartInstance.destroy(); }
    const labels = DB.platform.matchTrend.labels;
    const data = DB.platform.matchTrend.data;
    const success = DB.platform.matchTrend.success;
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
