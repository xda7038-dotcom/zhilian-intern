// =============================================
// 学生工作台 Portal
// =============================================

const StudentPortal = {
  currentPage: 'recommend',
  wizardStep: 0,
  currentSort: 'match', // 当前排序方式: match/salary/date

  sidebarHTML() {
    const pages = [
      { id: 'recommend', icon: '⚡', label: '推荐岗位' },
      { id: 'privacy', icon: '🔒', label: '隐私权限配置' },
      { id: 'demand', icon: '🎯', label: '实习诉求填写' },
      { id: 'salary', icon: '💰', label: '待遇要求' },
      { id: 'model', icon: '🤖', label: '我的基础模型' },
      { id: 'applications', icon: '📋', label: '申请记录' },
    ];
    return `
    <div class="sidebar">
      <div class="sidebar-section">
        <div class="sidebar-label">学生工作台</div>
        ${pages.map(p => `
          <button class="nav-item ${this.currentPage === p.id ? 'active' : ''}"
                  onclick="StudentPortal.navigate('${p.id}')">
            <span class="nav-icon">${p.icon}</span>
            ${p.label}
            ${p.id === 'recommend' ? '<span class="nav-badge">6</span>' : ''}
          </button>
        `).join('')}
      </div>
      <div class="sidebar-section">
        <div class="sidebar-label">学生信息</div>
        <div style="padding:12px 12px 0;font-size:12px;color:var(--gray-500)">
          <div style="font-weight:600;color:var(--gray-800);font-size:13px">${DB.student.name}</div>
          <div style="margin-top:3px">${DB.student.school}</div>
          <div>${DB.student.major} · ${DB.student.grade}</div>
          <div style="margin-top:8px;display:flex;gap:6px;flex-wrap:wrap">
            <span class="badge badge-green">GPA ${DB.student.gpa}</span>
            <span class="badge badge-blue">已实习1次</span>
          </div>
        </div>
      </div>
    </div>`;
  },

  render() {
    return this.sidebarHTML() + `<div class="page-content fade-in-up">${this.renderPage()}</div>`;
  },

  navigate(page) {
    this.currentPage = page;
    App.refresh();
  },

  renderPage() {
    const pages = {
      recommend: this.renderRecommend.bind(this),
      privacy: this.renderPrivacy.bind(this),
      demand: this.renderDemand.bind(this),
      salary: this.renderSalary.bind(this),
      model: this.renderModel.bind(this),
      applications: this.renderApplications.bind(this),
    };
    return (pages[this.currentPage] || pages.recommend)();
  },

  renderRecommend() {
    const jobs = DB.student.recommendations;
    const colorMap = score => score >= 90 ? '#0DC963' : score >= 75 ? '#3370F4' : '#FFAD0D';
    return `
    <div class="page-header">
      <div class="page-title">推荐岗位</div>
      <div class="page-subtitle">AI根据你的基础模型精准匹配，共找到 ${jobs.length} 个岗位</div>
      <div class="page-actions">
        <button class="btn btn-primary" onclick="StudentPortal.triggerMatch()">⚡ 重新匹配</button>
        <button class="btn btn-outline">筛选条件</button>
        <select class="form-select" style="width:140px" id="sortSelect" onchange="StudentPortal.sortRecommendations(this.value)">
          <option value="match" ${this.currentSort === 'match' ? 'selected' : ''}>按匹配度排序</option>
          <option value="salary" ${this.currentSort === 'salary' ? 'selected' : ''}>按薪资排序</option>
          <option value="date" ${this.currentSort === 'date' ? 'selected' : ''}>按发布时间</option>
        </select>
      </div>
    </div>

    <div class="ai-banner">
      <div class="ai-banner-icon">🤖</div>
      <div>
        <div class="ai-banner-title">AI匹配引擎已为你分析 ${jobs.length} 个岗位</div>
        <div class="ai-banner-desc">综合你的技能、诉求、隐私权限，为你精选最高匹配度岗位 · 上次更新：今天 07:58</div>
      </div>
      <div class="ai-banner-action">
        <span class="badge badge-green badge-dot">引擎运行中</span>
      </div>
    </div>

    <div class="job-grid">
      ${jobs.map(j => `
        <div class="job-card" onclick="StudentPortal.openJob('${j.id}')">
          <div class="job-card-header">
            <div class="company-logo">${j.logo}</div>
            <div>
              <div class="job-card-title">${j.title}</div>
              <div class="job-card-company">${j.company} · ${j.city}</div>
            </div>
          </div>
          <div class="job-tags">
            ${j.tags.map(t => `<span class="job-tag">${t}</span>`).join('')}
            <span class="job-tag">${j.duration}</span>
            <span class="job-tag">${j.industry}</span>
          </div>
          <div class="job-footer">
            <div class="job-salary">${j.salary}</div>
            <div class="match-score">
              <div class="match-ring" style="background:${colorMap(j.match)}18;border:2px solid ${colorMap(j.match)};color:${colorMap(j.match)}">${j.match}%</div>
              <span style="font-size:11px;color:var(--gray-400)">匹配度</span>
            </div>
          </div>
          <div style="margin-top:12px;display:flex;gap:8px">
            <button class="btn btn-primary btn-sm" style="flex:1" onclick="event.stopPropagation();StudentPortal.applyJob('${j.id}')">立即投递</button>
            <button class="btn btn-outline btn-sm">收藏</button>
          </div>
        </div>
      `).join('')}
    </div>`;
  },

  renderPrivacy() {
    const p = DB.student.privacy;
    const items = [
      { key: 'allowCompanyViewScore', title: '允许企业查看成绩单', desc: '企业在匹配时可查看你的GPA和课程成绩' },
      { key: 'allowCompanyViewDemand', title: '允许企业查看实习诉求', desc: 'AI匹配时将你的期望薪资/行业开放给企业' },
      { key: 'allowCompanyViewInfo', title: '允许企业查看个人基础信息', desc: '姓名、学校、专业等基础信息对企业可见' },
      { key: 'allowSchoolViewIntern', title: '允许学校查看实习情况', desc: '校方可追踪你的实习申请和进度' },
    ];
    return `
    <div class="page-header">
      <div class="page-title">隐私权限配置</div>
      <div class="page-subtitle">控制你的个人信息在AI匹配中的可见范围，设置全局生效</div>
    </div>

    <div style="display:grid;grid-template-columns:1fr 1fr;gap:24px;margin-bottom:24px">
      <div class="card">
        <div class="card-header">
          <div>
            <div class="card-title">🔒 企业数据权限</div>
            <div class="card-subtitle">控制企业在招募过程中能看到什么</div>
          </div>
        </div>
        ${items.slice(0,3).map(item => `
          <div class="toggle-row">
            <div class="toggle-info">
              <div class="toggle-title">${item.title}</div>
              <div class="toggle-desc">${item.desc}</div>
            </div>
            <label class="toggle-switch">
              <input type="checkbox" ${p[item.key] ? 'checked' : ''} onchange="StudentPortal.togglePrivacy('${item.key}',this.checked)">
              <div class="toggle-track"></div>
              <div class="toggle-thumb"></div>
            </label>
          </div>
        `).join('')}
      </div>
      <div class="card">
        <div class="card-header">
          <div>
            <div class="card-title">🏫 校方数据权限</div>
            <div class="card-subtitle">控制学校可追踪你的哪些信息</div>
          </div>
        </div>
        ${items.slice(3).map(item => `
          <div class="toggle-row">
            <div class="toggle-info">
              <div class="toggle-title">${item.title}</div>
              <div class="toggle-desc">${item.desc}</div>
            </div>
            <label class="toggle-switch">
              <input type="checkbox" ${p[item.key] ? 'checked' : ''} onchange="StudentPortal.togglePrivacy('${item.key}',this.checked)">
              <div class="toggle-track"></div>
              <div class="toggle-thumb"></div>
            </label>
          </div>
        `).join('')}
        <div class="card" style="margin-top:16px;background:var(--gray-50)">
          <div style="font-size:12px;color:var(--gray-500)">
            ℹ️ 所有权限变更将在下次AI匹配时自动生效，不影响已投递的申请。
          </div>
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <div class="card-title">📊 数据访问日志（近7天）</div>
      </div>
      <table>
        <thead><tr><th>时间</th><th>访问方</th><th>访问内容</th><th>权限状态</th></tr></thead>
        <tbody>
          <tr><td>2026-06-06 08:10</td><td>字节跳动（AI匹配）</td><td>技能画像、实习诉求</td><td><span class="badge badge-green">已授权</span></td></tr>
          <tr><td>2026-06-05 15:32</td><td>腾讯（AI匹配）</td><td>技能画像</td><td><span class="badge badge-green">已授权</span></td></tr>
          <tr><td>2026-06-05 10:12</td><td>某企业（已拦截）</td><td>成绩单</td><td><span class="badge badge-red">已拦截</span></td></tr>
          <tr><td>2026-06-04 09:00</td><td>华东科技大学</td><td>实习申请状态</td><td><span class="badge badge-green">已授权</span></td></tr>
        </tbody>
      </table>
    </div>`;
  },

  renderDemand() {
    const d = DB.student.model.demand;
    return `
    <div class="page-header">
      <div class="page-title">实习诉求填写</div>
      <div class="page-subtitle">填写后AI将自动聚合生成你的学生基础模型，影响岗位匹配结果</div>
    </div>

    <div style="display:grid;grid-template-columns:1fr 1fr;gap:24px">
      <div>
        <div class="card" style="margin-bottom:16px">
          <div class="card-title" style="margin-bottom:16px">🎯 行业与岗位偏好</div>
          <div class="form-group">
            <label class="form-label">意向行业 <span class="required">*</span></label>
            <div class="tag-group" id="industryTags">
              ${['互联网','人工智能','金融科技','制造业','医疗健康','教育','电商','游戏'].map(t => `
                <span class="tag-chip ${d.industries.includes(t) ? 'selected' : ''}" onclick="this.classList.toggle('selected')">${t}</span>
              `).join('')}
            </div>
            <div class="form-hint">可多选，推荐不超过3个</div>
          </div>
          <div class="form-group">
            <label class="form-label">意向岗位 <span class="required">*</span></label>
            <div class="tag-group">
              ${['后端开发','前端开发','数据分析师','算法工程师','产品经理','运营','测试工程师','UI设计'].map(t => `
                <span class="tag-chip ${d.positions.includes(t) ? 'selected' : ''}" onclick="this.classList.toggle('selected')">${t}</span>
              `).join('')}
            </div>
          </div>
          <div class="form-group">
            <label class="form-label">意向城市</label>
            <div class="tag-group">
              ${['上海','北京','杭州','深圳','广州','成都','南京','武汉'].map(t => `
                <span class="tag-chip ${d.cities.includes(t) ? 'selected' : ''}" onclick="this.classList.toggle('selected')">${t}</span>
              `).join('')}
            </div>
          </div>
        </div>
        <div class="card">
          <div class="card-title" style="margin-bottom:16px">⏰ 时长要求</div>
          <div class="form-row">
            <div class="form-group">
              <label class="form-label">实习时长要求</label>
              <select class="form-select">
                <option>总时长</option><option>阶段性</option><option>暑期</option>
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">最短周数</label>
              <input type="number" class="form-input" value="${d.weeks}" min="4" max="52">
            </div>
          </div>
          <div class="form-group">
            <label class="form-label">时段要求</label>
            <div class="tag-group">
              ${['学期内（兼职）','寒暑假（全职）','毕业前（长期）'].map((t,i) => `
                <span class="tag-chip ${i===0?'selected':''}" onclick="this.classList.toggle('selected')">${t}</span>
              `).join('')}
            </div>
          </div>
        </div>
      </div>
      <div>
        <div class="card" style="margin-bottom:16px">
          <div class="card-title" style="margin-bottom:16px">💼 实习诉求（内容方向）</div>
          <div class="form-group">
            <label class="form-label">希望学习的技能方向</label>
            <div class="tag-group">
              ${['分布式系统','深度学习','系统设计','大数据处理','云原生','微服务'].map(t => `
                <span class="tag-chip" onclick="this.classList.toggle('selected')">${t}</span>
              `).join('')}
            </div>
          </div>
          <div class="form-group">
            <label class="form-label">是否需要实习证明</label>
            <div class="tag-group">
              <span class="tag-chip selected">是，需要盖章证明</span>
              <span class="tag-chip">不需要</span>
            </div>
          </div>
          <div class="form-group">
            <label class="form-label">希望的指导方式</label>
            <div class="tag-group">
              ${['1对1导师带教','团队协作学习','项目驱动学习','自主探索'].map(t => `
                <span class="tag-chip" onclick="this.classList.toggle('selected')">${t}</span>
              `).join('')}
            </div>
          </div>
          <div class="form-group">
            <label class="form-label">其他诉求</label>
            <textarea class="form-textarea" placeholder="例如：希望参与核心业务，期望转正机会等..."></textarea>
          </div>
        </div>
        <div class="card">
          <div class="card-title" style="margin-bottom:16px">🏢 企业规模偏好</div>
          <div class="tag-group">
            ${['超大型企业（万人+）','大型企业（1000人+）','中型企业（100-1000人）','小型/创业企业'].map(t => `
              <span class="tag-chip ${t.includes('大型') ? 'selected' : ''}" onclick="this.classList.toggle('selected')">${t}</span>
            `).join('')}
          </div>
        </div>
      </div>
    </div>

    <div style="margin-top:24px;display:flex;gap:12px;justify-content:flex-end">
      <button class="btn btn-outline">暂存草稿</button>
      <button class="btn btn-primary" onclick="StudentPortal.saveDemand()">💾 保存并更新模型</button>
    </div>`;
  },

  renderSalary() {
    const d = DB.student.model.demand;
    return `
    <div class="page-header">
      <div class="page-title">实习待遇要求</div>
      <div class="page-subtitle">设置你对薪资、食宿、保险的基本要求</div>
    </div>
    <div style="max-width:600px">
      <div class="card" style="margin-bottom:16px">
        <div class="card-title" style="margin-bottom:16px">💰 薪资与补贴</div>
        <div class="toggle-row">
          <div class="toggle-info">
            <div class="toggle-title">是否需要工资</div>
            <div class="toggle-desc">勾选后将过滤无薪实习岗位</div>
          </div>
          <label class="toggle-switch">
            <input type="checkbox" ${d.salary ? 'checked' : ''} onchange="DB.student.model.demand.salary=this.checked;StudentPortal.saveToLocalStorage()">
            <div class="toggle-track"></div>
            <div class="toggle-thumb"></div>
          </label>
        </div>
        <div class="form-group" style="margin-top:16px">
          <label class="form-label">期望日薪范围（元/天）</label>
          <div class="form-row">
            <input type="number" class="form-input" id="salaryMin" placeholder="最低" value="${d.salaryMin || ''}">
            <input type="number" class="form-input" id="salaryMax" placeholder="最高（不限可不填）" value="${d.salaryMax || ''}">
          </div>
        </div>
      </div>
      <div class="card" style="margin-bottom:16px">
        <div class="card-title" style="margin-bottom:16px">🏠 食宿保障</div>
        <div class="toggle-row">
          <div class="toggle-info"><div class="toggle-title">是否需要提供餐饮</div><div class="toggle-desc">要求公司提供餐补或工作餐</div></div>
          <label class="toggle-switch"><input type="checkbox" ${d.meal ? 'checked' : ''} onchange="DB.student.model.demand.meal=this.checked;StudentPortal.saveToLocalStorage()"><div class="toggle-track"></div><div class="toggle-thumb"></div></label>
        </div>
        <div class="toggle-row">
          <div class="toggle-info"><div class="toggle-title">是否需要提供住宿</div><div class="toggle-desc">要求公司提供宿舍或住房补贴</div></div>
          <label class="toggle-switch"><input type="checkbox" ${d.housing ? 'checked' : ''} onchange="DB.student.model.demand.housing=this.checked;StudentPortal.saveToLocalStorage()"><div class="toggle-track"></div><div class="toggle-thumb"></div></label>
        </div>
        <div class="toggle-row">
          <div class="toggle-info"><div class="toggle-title">是否需要购买保险</div><div class="toggle-desc">实习期间需要公司购买实习生险</div></div>
          <label class="toggle-switch"><input type="checkbox" ${d.insurance ? 'checked' : ''} onchange="DB.student.model.demand.insurance=this.checked;StudentPortal.saveToLocalStorage()"><div class="toggle-track"></div><div class="toggle-thumb"></div></label>
        </div>
      </div>
      <div class="card">
        <div class="card-title" style="margin-bottom:12px">其他待遇要求</div>
        <textarea class="form-textarea" id="otherRequirements" placeholder="例如：要求五险、需要交通补贴、希望有转正机会...">${d.otherRequirements || ''}</textarea>
      </div>
      <div style="margin-top:20px;display:flex;gap:12px;justify-content:flex-end">
        <button class="btn btn-primary" onclick="StudentPortal.saveSalary()">💾 保存</button>
      </div>
    </div>`;
  },

  saveSalary() {
    const salaryMin = document.getElementById('salaryMin')?.value;
    const salaryMax = document.getElementById('salaryMax')?.value;
    const otherRequirements = document.getElementById('otherRequirements')?.value;
    
    if (salaryMin) DB.student.model.demand.salaryMin = parseInt(salaryMin);
    if (salaryMax) DB.student.model.demand.salaryMax = parseInt(salaryMax);
    DB.student.model.demand.otherRequirements = otherRequirements || '';
    
    StudentPortal.saveToLocalStorage();
    App.toast('待遇要求已保存，模型已更新', 'success');
  },

  renderModel() {
    const skills = DB.student.model.skills;
    const colorForLevel = l => l >= 80 ? '#0DC963' : l >= 60 ? '#3370F4' : '#FFAD0D';
    return `
    <div class="page-header">
      <div class="page-title">我的基础模型</div>
      <div class="page-subtitle">AI自动聚合你的学习记录、诉求与待遇生成的结构化模型，是匹配引擎的数据源</div>
    </div>

    <div style="display:grid;grid-template-columns:1fr 1fr;gap:24px">
      <div class="card">
        <div class="card-header">
          <div><div class="card-title">🧠 技能画像</div><div class="card-subtitle">基于课程成绩与项目经历计算</div></div>
          <span class="badge badge-green">已生成</span>
        </div>
        ${skills.map(s => `
          <div class="skill-row">
            <div class="skill-name">${s.name}</div>
            <div class="skill-bar">
              <div class="progress-bar">
                <div class="progress-fill" style="width:${s.level}%;background:${colorForLevel(s.level)}"></div>
              </div>
            </div>
            <div class="skill-pct">${s.level}</div>
          </div>
        `).join('')}
      </div>
      <div>
        <div class="card" style="margin-bottom:16px">
          <div class="card-header">
            <div class="card-title">📋 诉求摘要</div>
            <button class="btn btn-ghost btn-sm" onclick="StudentPortal.navigate('demand')">编辑 →</button>
          </div>
          <div style="display:grid;gap:10px;font-size:13px">
            <div style="display:flex;justify-content:space-between"><span style="color:var(--gray-500)">意向行业</span><span>${DB.student.model.demand.industries.join('、')}</span></div>
            <div style="display:flex;justify-content:space-between"><span style="color:var(--gray-500)">意向岗位</span><span>${DB.student.model.demand.positions.join('、')}</span></div>
            <div style="display:flex;justify-content:space-between"><span style="color:var(--gray-500)">意向城市</span><span>${DB.student.model.demand.cities.join('、')}</span></div>
            <div style="display:flex;justify-content:space-between"><span style="color:var(--gray-500)">实习时长</span><span>≥${DB.student.model.demand.weeks}周</span></div>
          </div>
        </div>
        <div class="card">
          <div class="card-header">
            <div class="card-title">💡 待遇需求</div>
            <button class="btn btn-ghost btn-sm" onclick="StudentPortal.navigate('salary')">编辑 →</button>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            ${DB.student.model.demand.salary ? '<span class="badge badge-green">需要工资</span>' : ''}
            ${DB.student.model.demand.meal ? '<span class="badge badge-blue">需要餐饮</span>' : ''}
            ${DB.student.model.demand.insurance ? '<span class="badge badge-purple">需要保险</span>' : ''}
          </div>
        </div>
      </div>
    </div>

    <div class="card" style="margin-top:16px">
      <div class="card-header">
        <div class="card-title">🔄 模型更新记录</div>
      </div>
      <div class="timeline">
        <div class="tl-item"><div class="tl-dot done"></div><div class="tl-time">2026-06-06 08:10</div><div class="tl-text">AI引擎重新计算模型，匹配引擎第3次迭代完成</div></div>
        <div class="tl-item"><div class="tl-dot"></div><div class="tl-time">2026-06-04 14:22</div><div class="tl-text">你更新了实习诉求（行业+岗位），模型自动重新聚合</div></div>
        <div class="tl-item"><div class="tl-dot"></div><div class="tl-time">2026-06-01 10:00</div><div class="tl-text">初始模型生成完成（基于课程成绩+填写信息）</div></div>
      </div>
    </div>`;
  },

  renderApplications() {
    return `
    <div class="page-header">
      <div class="page-title">申请记录</div>
      <div class="page-subtitle">追踪你的所有实习申请进度</div>
    </div>
    <div class="stats-grid" style="grid-template-columns:repeat(4,1fr);margin-bottom:24px">
      <div class="stat-card"><div class="stat-label">总申请</div><div class="stat-value">3</div></div>
      <div class="stat-card"><div class="stat-label">审批中</div><div class="stat-value" style="color:var(--warning)">1</div></div>
      <div class="stat-card"><div class="stat-label">面试中</div><div class="stat-value" style="color:var(--info)">1</div></div>
      <div class="stat-card"><div class="stat-label">已录用</div><div class="stat-value" style="color:var(--success)">1</div></div>
    </div>
    <div class="card">
      <table>
        <thead><tr><th>岗位</th><th>公司</th><th>申请时间</th><th>当前状态</th><th>下一步</th><th>操作</th></tr></thead>
        <tbody>
          <tr>
            <td><strong>后端开发实习</strong></td><td>字节跳动</td><td>2026-06-01</td>
            <td><span class="badge badge-blue">面试中</span></td>
            <td>等待二面通知</td>
            <td><button class="btn btn-ghost btn-sm">查看详情</button></td>
          </tr>
          <tr>
            <td><strong>数据分析实习</strong></td><td>腾讯</td><td>2026-06-03</td>
            <td><span class="badge badge-amber">待审批</span></td>
            <td>等待校方审批</td>
            <td><button class="btn btn-ghost btn-sm">查看详情</button></td>
          </tr>
          <tr>
            <td><strong>算法实习</strong></td><td>蚂蚁集团</td><td>2026-05-28</td>
            <td><span class="badge badge-green">已录用</span></td>
            <td>签署实习协议</td>
            <td><button class="btn btn-primary btn-sm">签协议</button></td>
          </tr>
        </tbody>
      </table>
    </div>`;
  },

  openJob(id) { App.toast('岗位详情功能开发中','info'); },
  applyJob(id) { App.toast('申请已提交，等待校方审批','success'); },
  triggerMatch() { App.toast('AI重新匹配中，请稍候...','info'); },
  
  sortRecommendations(sortType) {
    this.currentSort = sortType;
    const jobs = DB.student.recommendations;
    
    switch(sortType) {
      case 'match':
        jobs.sort((a, b) => b.match - a.match);
        break;
      case 'salary':
        jobs.sort((a, b) => {
          const parseSalary = (s) => parseInt(s.match(/(\d+)/)?.[1] || 0);
          return parseSalary(b.salary) - parseSalary(a.salary);
        });
        break;
      case 'date':
        jobs.sort((a, b) => new Date(b.postDate) - new Date(a.postDate));
        break;
    }
    
    App.refresh();
    App.toast(`已按${sortType === 'match' ? '匹配度' : sortType === 'salary' ? '薪资' : '发布时间'}排序`, 'info');
  },
  saveDemand() {
    // 读取行业偏好
    const industries = [];
    document.querySelectorAll('#industryTags .tag-chip.selected').forEach(el => industries.push(el.textContent.trim()));
    
    // 读取岗位偏好（第二个tag-group）
    const positions = [];
    const positionTags = document.querySelectorAll('.card .tag-group')[1].querySelectorAll('.tag-chip.selected');
    positionTags.forEach(el => positions.push(el.textContent.trim()));
    
    // 读取城市偏好（第三个tag-group）
    const cities = [];
    const cityTags = document.querySelectorAll('.card .tag-group')[2].querySelectorAll('.tag-chip.selected');
    cityTags.forEach(el => cities.push(el.textContent.trim()));
    
    // 更新 DB 对象
    DB.student.model.demand.industries = industries;
    DB.student.model.demand.positions = positions;
    DB.student.model.demand.cities = cities;
    
    // 保存到 localStorage
    StudentPortal.saveToLocalStorage();
    
    App.toast('诉求已保存，学生基础模型已自动更新', 'success');
  },

  togglePrivacy(key, val) {
    DB.student.privacy[key] = val;
    StudentPortal.saveToLocalStorage();
    App.toast('权限设置已保存，下次匹配生效', 'success');
  },

  saveToLocalStorage() {
    const data = {
      privacy: DB.student.privacy,
      model: DB.student.model
    };
    localStorage.setItem('zhilian_student_data', JSON.stringify(data));
  },

  loadFromLocalStorage() {
    const saved = localStorage.getItem('zhilian_student_data');
    if (saved) {
      try {
        const data = JSON.parse(saved);
        if (data.privacy) DB.student.privacy = data.privacy;
        if (data.model) DB.student.model = data.model;
      } catch (e) {
        console.error('加载本地数据失败:', e);
      }
    }
  },
};
