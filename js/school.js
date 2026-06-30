// =============================================
// 校方管理 Portal
// =============================================

const SchoolPortal = {
  currentPage: 'audit',

  sidebarHTML() {
    const pages = [
      { id: 'audit', icon: '✅', label: '实习申请审批', badge: 2 },
      { id: 'rules', icon: '⚙️', label: '招聘规则配置' },
      { id: 'courses', icon: '📚', label: '课程技能维护' },
      { id: 'model', icon: '🤖', label: '校方能力模型' },
      { id: 'stats', icon: '📊', label: '实习数据统计' },
    ];
    return `
    <div class="sidebar">
      <div class="sidebar-section">
        <div class="sidebar-label">校方管理后台</div>
        ${pages.map(p => `
          <button class="nav-item ${this.currentPage === p.id ? 'active' : ''}"
                  onclick="SchoolPortal.navigate('${p.id}')">
            <span class="nav-icon">${p.icon}</span>
            ${p.label}
            ${p.badge ? `<span class="nav-badge">${p.badge}</span>` : ''}
          </button>
        `).join('')}
      </div>
      <div class="sidebar-section">
        <div class="sidebar-label">学校信息</div>
        <div style="padding:12px;font-size:12px;color:var(--gray-500)">
          <div style="font-weight:600;color:var(--gray-800);font-size:13px">${DB.school.name}</div>
          <div style="margin-top:3px">${DB.school.dept}</div>
          <div style="margin-top:8px;display:flex;gap:6px;flex-wrap:wrap">
            <span class="badge badge-blue">在校实习 ${DB.school.stats.ongoing}人</span>
          </div>
        </div>
      </div>
    </div>`;
  },

  render() {
    return this.sidebarHTML() + `<div class="page-content fade-in-up">${this.renderPage()}</div>`;
  },

  navigate(page) { this.currentPage = page; App.refresh(); },

  renderPage() {
    const pages = {
      audit: this.renderAudit.bind(this),
      rules: this.renderRules.bind(this),
      courses: this.renderCourses.bind(this),
      model: this.renderModel.bind(this),
      stats: this.renderStats.bind(this),
    };
    return (pages[this.currentPage] || pages.audit)();
  },

  renderAudit() {
    const audits = DB.school.internAudits;
    const statusBadge = s => ({
      '待审批': '<span class="badge badge-amber">待审批</span>',
      '已通过': '<span class="badge badge-green">已通过</span>',
      '实习中': '<span class="badge badge-blue">实习中</span>',
      '已完成': '<span class="badge badge-gray">已完成</span>',
      '已拒绝': '<span class="badge badge-red">已拒绝</span>',
    }[s] || s);

    return `
    <div class="page-header">
      <div class="page-title">实习申请审批</div>
      <div class="page-subtitle">审核学生实习申请，脱敏查看学生信息，跟踪进度</div>
      <div class="page-actions">
        <button class="btn btn-primary btn-sm">批量审批</button>
        <select class="form-select" style="width:120px"><option>全部状态</option><option>待审批</option><option>实习中</option><option>已完成</option></select>
      </div>
    </div>

    <div class="stats-grid" style="grid-template-columns:repeat(5,1fr);margin-bottom:24px">
      <div class="stat-card"><div class="stat-label">总申请</div><div class="stat-value">${DB.school.stats.total}</div></div>
      <div class="stat-card"><div class="stat-label">待审批</div><div class="stat-value" style="color:var(--warning)">${DB.school.stats.pending}</div></div>
      <div class="stat-card"><div class="stat-label">实习中</div><div class="stat-value" style="color:var(--info)">${DB.school.stats.ongoing}</div></div>
      <div class="stat-card"><div class="stat-label">已完成</div><div class="stat-value" style="color:var(--success)">${DB.school.stats.completed}</div></div>
      <div class="stat-card"><div class="stat-label">学生满意度</div><div class="stat-value" style="color:var(--pri-500)">${DB.school.stats.satisfaction}</div></div>
    </div>

    <div class="card">
      <div class="table-wrap">
        <table>
          <thead>
            <tr><th>学生（脱敏）</th><th>学号</th><th>企业/岗位</th><th>申请时间</th><th>AI匹配分</th><th>状态</th><th>操作</th></tr>
          </thead>
          <tbody>
            ${audits.map(a => `
              <tr>
                <td><strong>${a.student}</strong></td>
                <td style="font-family:monospace;color:var(--gray-500)">${a.studentId}</td>
                <td>${a.company} · <span style="color:var(--gray-500)">${a.position}</span></td>
                <td>${a.applyDate}</td>
                <td>
                  <div style="display:flex;align-items:center;gap:6px">
                    <div class="progress-bar" style="width:60px">
                      <div class="progress-fill" style="width:${a.matchScore}%;background:${a.matchScore>=85?'var(--success)':a.matchScore>=70?'var(--pri-500)':'var(--warning)'}"></div>
                    </div>
                    <span style="font-size:12px;font-weight:600">${a.matchScore}</span>
                  </div>
                </td>
                <td>${statusBadge(a.status)}</td>
                <td>
                  ${a.status === '待审批' ? `
                    <button class="btn btn-success btn-sm" style="margin-right:4px" onclick="SchoolPortal.approve('${a.id}')">通过</button>
                    <button class="btn btn-danger btn-sm" onclick="SchoolPortal.reject('${a.id}')">拒绝</button>
                  ` : `<button class="btn btn-ghost btn-sm">查看</button>`}
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>`;
  },

  renderRules() {
    const r = DB.school.rules;
    return `
    <div class="page-header">
      <div class="page-title">招聘规则配置</div>
      <div class="page-subtitle">配置校方的岗位过滤策略，影响企业岗位在学生端的可见性</div>
    </div>

    <div style="display:grid;grid-template-columns:1fr 1fr;gap:24px">
      <div class="card">
        <div class="card-title" style="margin-bottom:16px">🔧 全局过滤策略</div>
        <div class="toggle-row">
          <div class="toggle-info">
            <div class="toggle-title">过滤专业不匹配岗位</div>
            <div class="toggle-desc">仅推送与学生专业对口的岗位</div>
          </div>
          <label class="toggle-switch">
            <input type="checkbox" ${r.filterByMajor ? 'checked' : ''} onchange="SchoolPortal.toggleRule('filterByMajor', this.checked)">
            <div class="toggle-track"></div>
            <div class="toggle-thumb"></div>
          </label>
        </div>
        <div class="form-group" style="margin-top:16px">
          <label class="form-label">跨专业投递放宽策略</label>
          <select class="form-select" id="filterDispatchSelect" onchange="SchoolPortal.updateFilterDispatch(this.value)">
            <option value="不允许" ${r.filterDispatch==='不允许'?'selected':''}>不允许</option>
            <option value="部分放宽" ${r.filterDispatch==='部分放宽'?'selected':''}>部分放宽（需申请）</option>
            <option value="完全开放" ${r.filterDispatch==='完全开放'?'selected':''}>完全开放</option>
          </select>
          <div class="form-hint">部分放宽时，学生可提交跨专业申请，需额外审批</div>
        </div>
      </div>
      <div class="card">
        <div class="card-title" style="margin-bottom:16px">📋 岗位类型黑白名单</div>
        <div class="form-group">
          <label class="form-label">🚫 黑名单（屏蔽的行业/关键词）</label>
          <div class="tag-group" id="blacklistTags" style="margin-bottom:8px">
            ${r.blacklist.map(t => `<span class="tag-chip selected" style="border-color:var(--danger);color:var(--danger);background:#FEF0EE" onclick="SchoolPortal.removeFromList('blacklist','${t}')">${t} ×</span>`).join('')}
          </div>
          <div style="display:flex;gap:8px">
            <input type="text" class="form-input" id="blacklistInput" placeholder="添加屏蔽关键词" onkeypress="if(event.key==='Enter')SchoolPortal.addToList('blacklist')">
            <button class="btn btn-outline btn-sm" onclick="SchoolPortal.addToList('blacklist')">添加</button>
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">✅ 白名单（优先推荐的行业）</label>
          <div class="tag-group" id="whitelistTags">
            ${r.whitelist.map(t => `<span class="tag-chip selected" style="border-color:var(--success);color:var(--stu-600);background:var(--stu-50)" onclick="SchoolPortal.removeFromList('whitelist','${t}')">${t} ×</span>`).join('')}
          </div>
          <div style="display:flex;gap:8px;margin-top:8px">
            <input type="text" class="form-input" id="whitelistInput" placeholder="添加优先行业" onkeypress="if(event.key==='Enter')SchoolPortal.addToList('whitelist')">
            <button class="btn btn-outline btn-sm" onclick="SchoolPortal.addToList('whitelist')">添加</button>
          </div>
        </div>
      </div>
    </div>

    <div style="margin-top:24px;display:flex;gap:12px;justify-content:flex-end">
      <button class="btn btn-primary" onclick="SchoolPortal.saveRules()">保存规则</button>
    </div>`;
  },

  toggleRule(key, val) {
    DB.school.rules[key] = val;
    SchoolPortal.saveToLocalStorage();
    App.toast('规则已更新', 'success');
  },

  updateFilterDispatch(val) {
    DB.school.rules.filterDispatch = val;
    SchoolPortal.saveToLocalStorage();
  },

  addToList(type) {
    const input = document.getElementById(type === 'blacklist' ? 'blacklistInput' : 'whitelistInput');
    const value = input.value.trim();
    if (!value) return;
    
    const list = type === 'blacklist' ? DB.school.rules.blacklist : DB.school.rules.whitelist;
    if (!list.includes(value)) {
      list.push(value);
      SchoolPortal.saveToLocalStorage();
      App.refresh();
      App.toast(`已添加到${type === 'blacklist' ? '黑名单' : '白名单'}`, 'success');
    } else {
      App.toast('该关键词已存在', 'warning');
    }
    input.value = '';
  },

  removeFromList(type, value) {
    const list = type === 'blacklist' ? DB.school.rules.blacklist : DB.school.rules.whitelist;
    const index = list.indexOf(value);
    if (index > -1) {
      list.splice(index, 1);
      SchoolPortal.saveToLocalStorage();
      App.refresh();
      App.toast(`已从${type === 'blacklist' ? '黑名单' : '白名单'}移除`, 'info');
    }
  },

  saveRules() {
    SchoolPortal.saveToLocalStorage();
    App.toast('规则配置已保存并生效', 'success');
  },

  saveToLocalStorage() {
    const data = {
      rules: DB.school.rules,
      internAudits: DB.school.internAudits
    };
    localStorage.setItem('zhilian_school_data', JSON.stringify(data));
  },

  loadFromLocalStorage() {
    const saved = localStorage.getItem('zhilian_school_data');
    if (saved) {
      try {
        const data = JSON.parse(saved);
        if (data.rules) DB.school.rules = data.rules;
        if (data.internAudits) DB.school.internAudits = data.internAudits;
      } catch (e) {
        console.error('加载校方本地数据失败:', e);
      }
    }
  },

  renderCourses() {
    const courses = DB.school.courses;
    return `
    <div class="page-header">
      <div class="page-title">课程技能维护</div>
      <div class="page-subtitle">维护本校课程与能力的映射关系，AI对标引擎依赖此数据</div>
      <div class="page-actions">
        <button class="btn btn-primary" onclick="App.toast('新增课程弹窗','info')">+ 新增课程</button>
        <button class="btn btn-outline">批量导入</button>
      </div>
    </div>

    <div class="card">
      <div class="table-wrap">
        <table>
          <thead>
            <tr><th>课程名称</th><th>学分</th><th>对标技能点</th><th>培养目标级别</th><th>操作</th></tr>
          </thead>
          <tbody>
            ${courses.map(c => `
              <tr>
                <td><strong>${c.name}</strong></td>
                <td>${c.credits}</td>
                <td>
                  <div style="display:flex;flex-wrap:wrap;gap:4px">
                    ${c.skills.map(s => `<span class="badge badge-blue">${s}</span>`).join('')}
                  </div>
                </td>
                <td><span class="badge ${c.level==='核心'?'badge-purple':'badge-gray'}">${c.level}</span></td>
                <td>
                  <button class="btn btn-ghost btn-sm">编辑</button>
                  <button class="btn btn-ghost btn-sm" style="color:var(--pri-500)" onclick="App.toast('已触发AI技能对标更新','info')">AI对标</button>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>`;
  },

  renderModel() {
    return `
    <div class="page-header">
      <div class="page-title">校方课程能力模型</div>
      <div class="page-subtitle">由课程体系 + 能力映射 + 管理策略自动聚合生成，供AI对标引擎使用</div>
    </div>

    <div class="ai-banner">
      <div class="ai-banner-icon">🏫</div>
      <div>
        <div class="ai-banner-title">校方能力模型已生成</div>
        <div class="ai-banner-desc">包含 ${DB.school.courses.length} 门课程、${DB.school.courses.reduce((a,c)=>a+c.skills.length,0)} 个技能点，已推送至AI匹配引擎</div>
      </div>
      <div class="ai-banner-action">
        <button class="btn btn-primary" onclick="App.toast('模型已重新生成并推送','success')">重新生成</button>
      </div>
    </div>

    <div style="display:grid;grid-template-columns:1fr 1fr;gap:24px">
      <div class="card">
        <div class="card-header"><div class="card-title">📊 核心能力分布</div></div>
        ${[
          { name: '算法与数据结构', score: 92 }, { name: '数据库操作', score: 88 },
          { name: '系统设计', score: 76 }, { name: 'Web开发', score: 68 },
          { name: '机器学习', score: 61 }, { name: '软件工程', score: 84 },
        ].map(s => `
          <div class="skill-row">
            <div class="skill-name" style="width:130px">${s.name}</div>
            <div class="skill-bar">
              <div class="progress-bar">
                <div class="progress-fill" style="width:${s.score}%;background:var(--sch-500)"></div>
              </div>
            </div>
            <div class="skill-pct">${s.score}</div>
          </div>
        `).join('')}
      </div>
      <div class="card">
        <div class="card-header"><div class="card-title">🔗 企业技能对标关系</div></div>
        ${[
          { comp: 'Python后端开发', course: '软件工程+算法', score: 88 },
          { comp: 'SQL数据分析', course: '数据库系统', score: 95 },
          { comp: '机器学习算法', course: '机器学习选修', score: 71 },
          { comp: 'Java开发', course: '软件工程', score: 80 },
          { comp: 'React前端', course: 'Web开发技术', score: 65 },
        ].map(r => `
          <div style="display:flex;align-items:center;justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--gray-150);font-size:13px">
            <div>
              <div style="font-weight:500">${r.comp}</div>
              <div style="font-size:11px;color:var(--gray-400)">对标：${r.course}</div>
            </div>
            <span class="badge ${r.score>=85?'badge-green':r.score>=70?'badge-blue':'badge-amber'}">${r.score}分</span>
          </div>
        `).join('')}
      </div>
    </div>`;
  },

  renderStats() {
    return `
    <div class="page-header">
      <div class="page-title">实习数据统计</div>
      <div class="page-subtitle">学生实习情况汇总与就业分析报表</div>
    </div>

    <div class="stats-grid" style="grid-template-columns:repeat(5,1fr)">
      <div class="stat-card">
        <div class="stat-icon" style="background:var(--sch-50)">🎓</div>
        <div class="stat-label">总学生实习数</div>
        <div class="stat-value">${DB.school.stats.total}</div>
        <div class="stat-change up">↑ 12% 较上学期</div>
      </div>
      <div class="stat-card">
        <div class="stat-icon" style="background:var(--stu-50)">✅</div>
        <div class="stat-label">已完成实习</div>
        <div class="stat-value">${DB.school.stats.completed}</div>
      </div>
      <div class="stat-card">
        <div class="stat-icon" style="background:var(--pri-50)">🔄</div>
        <div class="stat-label">实习中</div>
        <div class="stat-value" style="color:var(--info)">${DB.school.stats.ongoing}</div>
      </div>
      <div class="stat-card">
        <div class="stat-icon" style="background:var(--com-50)">⭐</div>
        <div class="stat-label">学生满意度</div>
        <div class="stat-value" style="color:var(--com-600)">${DB.school.stats.satisfaction}</div>
        <div class="stat-change up">↑ 0.2分</div>
      </div>
      <div class="stat-card">
        <div class="stat-icon" style="background:var(--pla-50)">🤝</div>
        <div class="stat-label">合作企业数</div>
        <div class="stat-value">47</div>
      </div>
    </div>

    <div style="margin-top:24px;display:grid;grid-template-columns:1fr 1fr;gap:24px">
      <div class="card">
        <div class="card-header"><div class="card-title">行业去向分布</div></div>
        ${[{n:'互联网',v:42},{n:'AI/大数据',v:21},{n:'金融科技',v:16},{n:'电商',v:12},{n:'其他',v:9}].map(d => `
          <div class="skill-row">
            <div class="skill-name" style="width:90px">${d.n}</div>
            <div class="skill-bar"><div class="progress-bar"><div class="progress-fill" style="width:${d.v*2}%;background:var(--sch-500)"></div></div></div>
            <div class="skill-pct">${d.v}%</div>
          </div>
        `).join('')}
      </div>
      <div class="card">
        <div class="card-header"><div class="card-title">实习质量评估与改进建议</div></div>
        <div style="font-size:13px;color:var(--gray-600);line-height:1.8">
          <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px">
            <span class="badge badge-green">优势</span>
            <span>Python/数据方向与市场需求高度匹配</span>
          </div>
          <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px">
            <span class="badge badge-amber">待改进</span>
            <span>Java后端课程深度不足，建议补充Spring实战</span>
          </div>
          <div style="display:flex;align-items:center;gap:8px">
            <span class="badge badge-blue">建议</span>
            <span>增加系统设计、微服务相关选修课程</span>
          </div>
        </div>
      </div>
    </div>`;
  },

  approve(id) {
    const audit = DB.school.internAudits.find(a => a.id === id);
    if (audit) { audit.status = '已通过'; App.refresh(); App.toast('审批已通过', 'success'); }
  },
  reject(id) {
    const audit = DB.school.internAudits.find(a => a.id === id);
    if (audit) { audit.status = '已拒绝'; App.refresh(); App.toast('已拒绝该申请', 'info'); }
  },
};
