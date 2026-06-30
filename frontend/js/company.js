// =============================================
// 企业后台 Portal
// =============================================

const CompanyPortal = {
  currentPage: 'candidates',

  sidebarHTML() {
    const pages = [
      { id: 'candidates', icon: '👥', label: '候选人推荐', badge: 4 },
      { id: 'resumeScreen', icon: '🤖', label: 'AI简历筛选', badge: DB.company.resumeScreening.resumes.filter(r => r.status === '待筛选').length },
      { id: 'jobs', icon: '📌', label: '岗位发布管理' },
      { id: 'mapping', icon: '🔗', label: '岗位技能AI对标' },
      { id: 'portrait', icon: '🎨', label: '岗位画像预览' },
      { id: 'model', icon: '🧠', label: '企业基础模型' },
    ];
    return `
    <div class="sidebar">
      ${App._sidebarTopHTML()}
      <div class="sidebar-section">
        <div class="sidebar-title">企业后台</div>
        ${pages.map(p => `
          <button class="nav-item ${this.currentPage === p.id ? 'active' : ''}"
                  onclick="CompanyPortal.navigate('${p.id}')">
            <span class="nav-icon">${p.icon}</span>
            ${p.label}
            ${p.badge ? `<span class="nav-badge">${p.badge}</span>` : ''}
          </button>
        `).join('')}
      </div>
      <div class="sidebar-section">
        <div class="sidebar-label">企业信息</div>
        <div style="padding:12px;font-size:12px;color:var(--gray-500)">
          <div style="font-weight:600;color:var(--gray-800);font-size:13px">${DB.company.name}</div>
          <div>${DB.company.industry} · ${DB.company.scale}</div>
          <div style="margin-top:8px;display:flex;gap:6px;flex-wrap:wrap">
            <span class="badge badge-amber">在招 ${DB.company.jobs.length} 岗位</span>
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
      candidates: this.renderCandidates.bind(this),
      resumeScreen: this.renderResumeScreen.bind(this),
      jobs: this.renderJobs.bind(this),
      mapping: this.renderMapping.bind(this),
      portrait: this.renderPortrait.bind(this),
      model: this.renderModel.bind(this),
    };
    return (pages[this.currentPage] || pages.candidates)();
  },

  // ---- AI简历筛选页面 ----
  renderResumeScreen() {
    AiResumeScreen.init('company');
    return AiResumeScreen.render();
  },

  renderCandidates() {
    const cands = DB.company.candidates;
    const statusBadge = s => ({
      '已推荐': '<span class="badge badge-amber">已推荐</span>',
      '已投递': '<span class="badge badge-blue">已投递</span>',
      '面试中': '<span class="badge badge-purple">面试中</span>',
      '已录用': '<span class="badge badge-green">已录用</span>',
    }[s] || s);
    return `
    <div class="page-header">
      <div class="page-title">候选人推荐</div>
      <div class="page-subtitle">AI根据岗位需求模型精准推荐的学生候选人</div>
    </div>

    <div class="ai-banner">
      <div class="ai-banner-icon">✨</div>
      <div>
        <div class="ai-banner-title">AI已为你精选 ${cands.length} 位高匹配候选人</div>
        <div class="ai-banner-desc">基于岗位技能权重 × 学校课程能力模型 × 学生个人诉求三维匹配</div>
      </div>
      <div class="ai-banner-action">
        <button class="btn btn-primary" onclick="App.toast('重新匹配候选人中...','info')">刷新匹配</button>
      </div>
    </div>

    <div class="card">
      <table>
        <thead>
          <tr><th>候选人</th><th>学校/专业</th><th>年级</th><th>AI匹配分</th><th>核心技能</th><th>状态</th><th>操作</th></tr>
        </thead>
        <tbody>
          ${cands.map(c => `
            <tr>
              <td>
                <div style="display:flex;align-items:center;gap:10px">
                  <div class="avatar" style="width:28px;height:28px;font-size:11px">${c.name[0]}</div>
                  <strong>${c.name}</strong>
                </div>
              </td>
              <td>${c.school} · <span style="color:var(--gray-500)">${c.major}</span></td>
              <td>${c.grade}</td>
              <td>
                <div style="display:flex;align-items:center;gap:6px">
                  <div class="match-ring" style="width:32px;height:32px;font-size:11px;background:${c.matchScore>=90?'#EDFAF3':'var(--pri-50)'};border:2px solid ${c.matchScore>=90?'var(--success)':'var(--pri-500)'};color:${c.matchScore>=90?'var(--stu-600)':'var(--pri-600)'}">${c.matchScore}</div>
                </div>
              </td>
              <td>
                <div style="display:flex;flex-wrap:wrap;gap:4px">
                  ${c.skills.map(s => `<span class="badge badge-blue">${s}</span>`).join('')}
                </div>
              </td>
              <td>${statusBadge(c.status)}</td>
              <td>
                <button class="btn btn-primary btn-sm" style="margin-right:4px" onclick="CompanyPortal.invite('${c.id}')">邀请面试</button>
                <button class="btn btn-outline btn-sm">查看简历</button>
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>`;
  },

  renderJobs() {
    const jobs = DB.company.jobs;
    const postedJobs = DB.company.postedJobs;
    const reviewStatusBadge = s => ({
      '审核中': '<span class="badge badge-amber badge-dot">审核中</span>',
      '已通过': '<span class="badge badge-green badge-dot">已通过</span>',
      '已拒绝': '<span class="badge badge-red badge-dot">已拒绝</span>',
    }[s] || `<span class="badge badge-gray">${s || '未知'}</span>`);

    return `
    <div class="page-header">
      <div class="page-title">岗位发布管理</div>
      <div class="page-subtitle">发布实习岗位，填写技能要求后AI自动生成岗位画像</div>
      <div class="page-actions">
        <button class="btn btn-primary" onclick="CompanyPortal.showPublishModal()">+ 发布新岗位</button>
      </div>
    </div>

    <!-- 已发布待审核岗位 -->
    ${postedJobs.length > 0 ? `
    <div style="margin-bottom:16px">
      <div style="font-size:14px;font-weight:600;color:var(--gray-700);margin-bottom:12px">📋 已发布岗位（${postedJobs.length}）</div>
      ${postedJobs.map(p => `
        <div class="card" style="margin-bottom:12px">
          <div class="card-header">
            <div>
              <div class="card-title">${p.title}</div>
              <div class="card-subtitle">${p.dept} · ${p.city} · ${p.salary}</div>
            </div>
            <div style="display:flex;gap:8px;align-items:center">
              ${reviewStatusBadge(p.reviewStatus)}
              ${p.reviewStatus === '已拒绝' ? `<button class="btn btn-ghost btn-sm" onclick="CompanyPortal.showPublishModal()">修改重发</button>` : ''}
            </div>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:16px;font-size:12px;color:var(--gray-600);line-height:1.8">
            <div>工作类型：${p.workType}<br>学历要求：${p.education}<br>招聘人数：${p.headcount}人<br>实习时长：${p.duration}</div>
            <div>技能要求：<br>${p.skills.map(s => `<span class="badge badge-blue">${s}</span>`).join(' ')}</div>
            <div>福利待遇：<br>${p.benefits.map(b => `<span class="badge badge-green">${b}</span>`).join(' ')}</div>
          </div>
        </div>
      `).join('')}
    </div>
    ` : ''}

    <!-- 已有岗位 -->
    <div style="font-size:14px;font-weight:600;color:var(--gray-700);margin-bottom:12px">📌 活跃岗位（${jobs.length}）</div>
    ${jobs.map(j => `
      <div class="card" style="margin-bottom:16px">
        <div class="card-header">
          <div>
            <div class="card-title">${j.title}</div>
            <div class="card-subtitle">${j.dept} · ${j.city} · ${j.salary}</div>
          </div>
          <div style="display:flex;gap:8px;align-items:center">
            <span class="badge badge-green badge-dot">${j.status}</span>
            <button class="btn btn-outline btn-sm">编辑</button>
            <button class="btn btn-ghost btn-sm" onclick="CompanyPortal.navigate('portrait')">预览画像</button>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:20px">
          <div>
            <div style="font-size:11px;color:var(--gray-400);margin-bottom:8px">技能要求（权重）</div>
            ${j.skills.map(s => `
              <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px">
                <span style="font-size:12px">${s.name} ${s.required ? '<span style="color:var(--danger)">*</span>' : ''}</span>
                <div style="display:flex;align-items:center;gap:6px">
                  <div class="progress-bar" style="width:50px">
                    <div class="progress-fill" style="width:${s.weight*10}%;background:var(--com-500)"></div>
                  </div>
                  <span style="font-size:11px;color:var(--gray-400)">${s.weight}/10</span>
                </div>
              </div>
            `).join('')}
          </div>
          <div style="text-align:center;padding:12px 0;border-left:1px solid var(--gray-150);border-right:1px solid var(--gray-150)">
            <div style="font-size:32px;font-weight:700;color:var(--pri-600)">${j.matched}</div>
            <div style="font-size:11px;color:var(--gray-400)">AI匹配候选人</div>
            <div style="margin-top:8px;font-size:22px;color:var(--gray-400)">${j.applied}</div>
            <div style="font-size:11px;color:var(--gray-400)">已投递</div>
          </div>
          <div style="padding-left:16px">
            <div style="font-size:11px;color:var(--gray-400);margin-bottom:8px">岗位信息</div>
            <div style="font-size:12px;color:var(--gray-600);line-height:2">
              <div>招募人数：${j.headcount} 人</div>
              <div>岗位状态：<span class="badge badge-green">${j.status}</span></div>
            </div>
            <div style="margin-top:12px">
              <button class="btn btn-primary btn-sm" style="width:100%" onclick="CompanyPortal.navigate('mapping')">查看AI课程对标</button>
            </div>
          </div>
        </div>
      </div>
    `).join('')}
    `;
  },

  renderMapping() {
    const job = DB.company.jobs[0];
    return `
    <div class="page-header">
      <div class="page-title">岗位技能 AI 对标</div>
      <div class="page-subtitle">AI自动将企业技能需求 → 映射至合作高校课程，计算学生能力覆盖度</div>
    </div>

    <div class="ai-banner">
      <div class="ai-banner-icon">🔗</div>
      <div>
        <div class="ai-banner-title">当前对标岗位：${job.title}</div>
        <div class="ai-banner-desc">AI已建立企业技能 → 学校课程映射，并计算能力匹配度</div>
      </div>
      <div class="ai-banner-action">
        <select class="form-select" style="width:160px">
          ${DB.company.jobs.map(j => `<option>${j.title}</option>`).join('')}
        </select>
      </div>
    </div>

    <div style="display:grid;grid-template-columns:1fr auto 1fr;gap:24px;align-items:start">
      <div class="card">
        <div class="card-title" style="margin-bottom:16px">🏢 企业技能需求</div>
        ${job.skills.map(s => `
          <div style="display:flex;align-items:center;justify-content:space-between;padding:10px 0;border-bottom:1px solid var(--gray-150)">
            <div>
              <div style="font-size:13px;font-weight:500">${s.name} ${s.required ? '<span style="color:var(--danger);font-size:11px">必须</span>' : '<span style="color:var(--gray-400);font-size:11px">加分</span>'}</div>
              <div style="font-size:11px;color:var(--gray-400);margin-top:2px">重要度 ${s.weight}/10</div>
            </div>
            <div class="progress-bar" style="width:60px">
              <div class="progress-fill" style="width:${s.weight*10}%;background:var(--com-500)"></div>
            </div>
          </div>
        `).join('')}
      </div>

      <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;padding:40px 0">
        <div style="font-size:24px">→</div>
        <div style="font-size:10px;color:var(--gray-400);text-align:center">AI<br>对标</div>
      </div>

      <div class="card">
        <div class="card-title" style="margin-bottom:16px">🏫 对标学校课程</div>
        ${job.courseMapping.map(m => `
          <div style="padding:10px 0;border-bottom:1px solid var(--gray-150)">
            <div style="display:flex;align-items:center;justify-content:space-between">
              <div>
                <div style="font-size:11px;color:var(--gray-400)">企业需求：${m.skill}</div>
                <div style="font-size:13px;font-weight:500;margin-top:2px">${m.course}</div>
              </div>
              <span class="badge ${m.score>=90?'badge-green':m.score>=75?'badge-blue':'badge-amber'}">${m.score}分</span>
            </div>
            <div class="progress-bar" style="margin-top:6px">
              <div class="progress-fill" style="width:${m.score}%;background:${m.score>=90?'var(--success)':m.score>=75?'var(--pri-500)':'var(--warning)'}"></div>
            </div>
          </div>
        `).join('')}
        <button class="btn btn-primary btn-sm" style="margin-top:12px;width:100%" onclick="App.toast('AI正在重新计算对标关系...','info')">⚡ 更新对标关系</button>
      </div>
    </div>`;
  },

  renderPortrait() {
    const job = DB.company.jobs[0];
    const total = job.skills.reduce((a,s) => a+s.weight, 0);
    return `
    <div class="page-header">
      <div class="page-title">岗位画像预览</div>
      <div class="page-subtitle">AI基于技能权重自动生成的岗位能力画像</div>
    </div>

    <div style="display:grid;grid-template-columns:1fr 1fr;gap:24px">
      <div class="card">
        <div class="card-header">
          <div>
            <div class="card-title">${job.title}</div>
            <div class="card-subtitle">${DB.company.name} · ${job.dept}</div>
          </div>
          <span class="badge badge-green badge-dot">${job.status}</span>
        </div>
        <div style="margin-bottom:20px">
          <div style="font-size:12px;color:var(--gray-500);margin-bottom:10px">核心能力要求（权重分布）</div>
          ${job.skills.map(s => `
            <div class="skill-row">
              <div class="skill-name">${s.name}</div>
              <div class="skill-bar">
                <div class="progress-bar">
                  <div class="progress-fill" style="width:${(s.weight/total)*100}%;background:var(--com-500)"></div>
                </div>
              </div>
              <div class="skill-pct">${Math.round((s.weight/total)*100)}%</div>
            </div>
          `).join('')}
        </div>
        <div style="border-top:1px solid var(--gray-150);padding-top:16px">
          <div style="font-size:12px;color:var(--gray-500);margin-bottom:8px">岗位标签</div>
          <div class="tag-group">
            <span class="tag-chip selected">技术类</span>
            <span class="tag-chip selected">${job.city}</span>
            <span class="tag-chip selected">${DB.company.industry}</span>
            <span class="tag-chip selected">薪资：${job.salary}</span>
          </div>
        </div>
      </div>
      <div class="card">
        <div class="card-title" style="margin-bottom:16px">📈 画像统计</div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:20px">
          <div class="stat-card card-sm">
            <div class="stat-label">匹配候选人</div>
            <div class="stat-value" style="font-size:28px;color:var(--pri-600)">${job.matched}</div>
          </div>
          <div class="stat-card card-sm">
            <div class="stat-label">投递数</div>
            <div class="stat-value" style="font-size:28px">${job.applied}</div>
          </div>
        </div>
        <div style="font-size:12px;color:var(--gray-500);margin-bottom:10px">候选人技能覆盖率</div>
        ${['Python', 'Java', 'MySQL'].map((s, i) => `
          <div class="skill-row">
            <div class="skill-name">${s}</div>
            <div class="skill-bar"><div class="progress-bar">
              <div class="progress-fill" style="width:${[78,65,88][i]}%;background:var(--sch-500)"></div>
            </div></div>
            <div class="skill-pct">${[78,65,88][i]}%</div>
          </div>
        `).join('')}
        <div style="margin-top:16px">
          <button class="btn btn-primary" style="width:100%" onclick="App.toast('岗位画像已提交至平台候选池','success')">🚀 上架到平台候选池</button>
        </div>
      </div>
    </div>`;
  },

  renderModel() {
    return `
    <div class="page-header">
      <div class="page-title">企业基础模型</div>
      <div class="page-subtitle">由岗位需求 + 技能模型 + 对标结构聚合而成，供AI匹配引擎使用</div>
    </div>

    <div class="ai-banner">
      <div class="ai-banner-icon">🏢</div>
      <div>
        <div class="ai-banner-title">企业基础模型已生成</div>
        <div class="ai-banner-desc">${DB.company.name} · ${DB.company.jobs.length} 个活跃岗位 · 已推送至AI引擎</div>
      </div>
      <div class="ai-banner-action">
        <button class="btn btn-primary" onclick="App.toast('模型重新生成中...','info')">重新生成</button>
      </div>
    </div>

    <div style="display:grid;grid-template-columns:1fr 1fr;gap:24px">
      <div class="card">
        <div class="card-title" style="margin-bottom:16px">📊 企业技能需求全貌</div>
        ${[
          {name:'Python/数据分析',w:9},{name:'Java后端',w:8},{name:'数据库SQL',w:8},
          {name:'算法基础',w:7},{name:'系统设计',w:6},{name:'前端技能',w:4},
        ].map(s => `
          <div class="skill-row">
            <div class="skill-name">${s.name}</div>
            <div class="skill-bar"><div class="progress-bar"><div class="progress-fill" style="width:${s.w*10}%;background:var(--com-500)"></div></div></div>
            <div class="skill-pct">${s.w}/10</div>
          </div>
        `).join('')}
      </div>
      <div class="card">
        <div class="card-title" style="margin-bottom:16px">🔄 模型更新日志</div>
        <div class="timeline">
          <div class="tl-item"><div class="tl-dot done"></div><div class="tl-time">2026-06-06 08:00</div><div class="tl-text">AI引擎拉取最新企业模型，匹配批次3完成</div></div>
          <div class="tl-item"><div class="tl-dot"></div><div class="tl-time">2026-06-05 16:30</div><div class="tl-text">数据分析实习岗位技能权重更新</div></div>
          <div class="tl-item"><div class="tl-dot"></div><div class="tl-time">2026-06-04 10:15</div><div class="tl-text">后端岗位AI课程对标关系重新计算</div></div>
          <div class="tl-item"><div class="tl-dot"></div><div class="tl-time">2026-06-01 09:00</div><div class="tl-text">企业基础模型首次生成入库</div></div>
        </div>
      </div>
    </div>`;
  },

  showPublishModal() {
    let el = document.getElementById('publishJobModal');
    if (!el) {
      el = document.createElement('div');
      el.id = 'publishJobModal';
      document.body.appendChild(el);
    }

    const cities = ['上海','北京','杭州','深圳','广州','成都','南京','武汉','苏州','长沙'];
    const educationLevels = ['不限','大专','本科','硕士','博士'];
    const benefitOptions = ['餐补','住宿补贴','交通补贴','转正机会','弹性工作','带薪假期','健身福利','股票期权'];

    el.innerHTML = `
      <div style="position:fixed;inset:0;background:rgba(0,0,0,.35);z-index:3000;display:flex;align-items:center;justify-content:center" onclick="if(event.target===this)CompanyPortal.closePublishModal()">
        <div class="publish-job-modal" style="background:white;border-radius:16px;width:720px;max-height:85vh;overflow:auto;padding:32px;box-shadow:0 20px 60px rgba(0,0,0,.15)">
          <!-- 头部 -->
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:24px">
            <div>
              <div style="font-size:20px;font-weight:700;color:var(--gray-800)">📌 发布新岗位</div>
              <div style="font-size:13px;color:var(--gray-500);margin-top:4px">发布后将提交至合作学校审核，审核通过后学生可见</div>
            </div>
            <button class="btn btn-ghost" onclick="CompanyPortal.closePublishModal()" style="font-size:20px">×</button>
          </div>

          <!-- 表单 -->
          <div style="display:grid;gap:16px">

            <!-- 第一行: 岗位名称 + 部门 -->
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px">
              <div class="form-group" style="margin:0">
                <label class="form-label">岗位名称 <span style="color:var(--danger)">*</span></label>
                <input class="form-input" id="pubTitle" placeholder="例如：后端开发实习生">
              </div>
              <div class="form-group" style="margin:0">
                <label class="form-label">所属部门 <span style="color:var(--danger)">*</span></label>
                <input class="form-input" id="pubDept" placeholder="例如：技术部">
              </div>
            </div>

            <!-- 第二行: 城市 + 工作地址 -->
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px">
              <div class="form-group" style="margin:0">
                <label class="form-label">工作城市 <span style="color:var(--danger)">*</span></label>
                <select class="form-input" id="pubCity" style="cursor:pointer">
                  <option value="">请选择...</option>
                  ${cities.map(c => `<option value="${c}">${c}</option>`).join('')}
                </select>
              </div>
              <div class="form-group" style="margin:0">
                <label class="form-label">详细工作地址</label>
                <input class="form-input" id="pubWorkAddress" placeholder="例如：浦东新区张江高科">
              </div>
            </div>

            <!-- 第三行: 工作类型 + 薪资范围 + 人数 -->
            <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:16px">
              <div class="form-group" style="margin:0">
                <label class="form-label">工作类型 <span style="color:var(--danger)">*</span></label>
                <select class="form-input" id="pubWorkType" style="cursor:pointer">
                  <option value="全职实习">全职实习</option>
                  <option value="兼职实习">兼职实习</option>
                </select>
              </div>
              <div class="form-group" style="margin:0">
                <label class="form-label">薪资范围（元/天） <span style="color:var(--danger)">*</span></label>
                <div style="display:flex;gap:8px;align-items:center">
                  <input class="form-input" id="pubSalaryMin" type="number" placeholder="最低" style="width:80px">
                  <span style="color:var(--gray-400)">—</span>
                  <input class="form-input" id="pubSalaryMax" type="number" placeholder="最高" style="width:80px">
                  <span style="font-size:12px;color:var(--gray-400)">元/天</span>
                </div>
              </div>
              <div class="form-group" style="margin:0">
                <label class="form-label">招聘人数 <span style="color:var(--danger)">*</span></label>
                <input class="form-input" id="pubHeadcount" type="number" placeholder="人数" min="1">
              </div>
            </div>

            <!-- 第四行: 学历要求 + 实习时长 -->
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px">
              <div class="form-group" style="margin:0">
                <label class="form-label">学历要求</label>
                <select class="form-input" id="pubEducation" style="cursor:pointer">
                  ${educationLevels.map(e => `<option value="${e}">${e}</option>`).join('')}
                </select>
              </div>
              <div class="form-group" style="margin:0">
                <label class="form-label">实习时长</label>
                <div style="display:flex;gap:8px;align-items:center">
                  <input class="form-input" id="pubDuration" type="number" placeholder="周数" min="4" max="52" style="width:80px">
                  <span style="font-size:12px;color:var(--gray-400)">周</span>
                </div>
              </div>
            </div>

            <!-- 岗位描述 -->
            <div class="form-group" style="margin:0">
              <label class="form-label">岗位描述 <span style="color:var(--danger)">*</span></label>
              <textarea class="form-textarea" id="pubDescription" placeholder="请详细描述岗位工作内容、职责范围..." style="min-height:100px"></textarea>
            </div>

            <!-- 任职要求 -->
            <div class="form-group" style="margin:0">
              <label class="form-label">任职要求 <span style="color:var(--danger)">*</span></label>
              <textarea class="form-textarea" id="pubRequirements" placeholder="每行一条要求，例如：&#10;熟悉Python或Java&#10;了解数据库基础知识&#10;有良好编码习惯" style="min-height:80px"></textarea>
              <div class="form-hint">每行一条要求，提交后自动拆分为列表</div>
            </div>

            <!-- 技能标签 -->
            <div class="form-group" style="margin:0">
              <label class="form-label">技能标签 <span style="color:var(--danger)">*</span></label>
              <div id="pubSkillTags" class="tag-group" style="margin-bottom:8px">
                <!-- 已添加的标签会在这里显示 -->
              </div>
              <div style="display:flex;gap:8px">
                <input class="form-input" id="pubSkillInput" placeholder="输入技能名称" style="flex:1"
                  onkeypress="if(event.key==='Enter'){event.preventDefault();CompanyPortal.addSkillTag()}">
                <button class="btn btn-outline btn-sm" onclick="CompanyPortal.addSkillTag()">添加</button>
              </div>
              <div class="form-hint" style="margin-top:4px">常用：Python · Java · SQL · React · Vue · Spring · MySQL · 算法 · 数据分析</div>
            </div>

            <!-- 福利待遇 -->
            <div class="form-group" style="margin:0">
              <label class="form-label">福利待遇</label>
              <div class="tag-group" id="pubBenefits">
                ${benefitOptions.map(b => `<span class="tag-chip" onclick="this.classList.toggle('selected')">${b}</span>`).join('')}
              </div>
            </div>
          </div>

          <!-- 底部操作 -->
          <div style="margin-top:24px;display:flex;gap:12px;justify-content:flex-end;border-top:1px solid var(--gray-150);padding-top:20px">
            <button class="btn btn-outline" onclick="CompanyPortal.saveDraft()">📝 存草稿</button>
            <button class="btn btn-primary" onclick="CompanyPortal.publishJob()">🚀 发布职位 → 提交学校审核</button>
          </div>
        </div>
      </div>
    `;
  },

  closePublishModal() {
    const el = document.getElementById('publishJobModal');
    if (el) el.innerHTML = '';
  },

  // ---- 添加技能标签 ----
  _skillTags: [],
  addSkillTag() {
    const input = document.getElementById('pubSkillInput');
    const value = input.value.trim();
    if (!value) return;
    if (this._skillTags.includes(value)) { App.toast('该技能已添加', 'warning'); return; }
    this._skillTags.push(value);
    input.value = '';
    this._renderSkillTags();
  },

  removeSkillTag(tag) {
    this._skillTags = this._skillTags.filter(t => t !== tag);
    this._renderSkillTags();
  },

  _renderSkillTags() {
    const container = document.getElementById('pubSkillTags');
    if (!container) return;
    container.innerHTML = this._skillTags.map(t => `
      <span class="tag-chip selected" style="cursor:pointer" onclick="CompanyPortal.removeSkillTag('${t}')">${t} ×</span>
    `).join('');
  },

  // ---- 保存草稿 ----
  saveDraft() {
    const data = this._collectFormData();
    if (!data.title) { App.toast('请至少填写岗位名称', 'warning'); return; }
    CompanyApi.saveJobDraft(data).then(res => {
      App.toast('草稿已保存', 'success');
      this.closePublishModal();
    });
  },

  // ---- 发布职位（提交学校审核） ----
  publishJob() {
    const data = this._collectFormData();
    // 必填校验
    if (!data.title) { App.toast('请填写岗位名称', 'warning'); return; }
    if (!data.city) { App.toast('请选择工作城市', 'warning'); return; }
    if (!data.salary) { App.toast('请填写薪资范围', 'warning'); return; }
    if (!data.headcount) { App.toast('请填写招聘人数', 'warning'); return; }
    if (!data.description) { App.toast('请填写岗位描述', 'warning'); return; }
    if (!data.requirements.length) { App.toast('请填写任职要求', 'warning'); return; }
    if (!data.skills.length) { App.toast('请添加至少一个技能标签', 'warning'); return; }

    CompanyApi.publishJob(data).then(res => {
      if (res?.data) {
        App.toast('职位已发布，等待学校审核！', 'success');
        this.closePublishModal();
        // 清空技能标签缓存
        this._skillTags = [];
        App.refresh();
      }
    }).catch(err => {
      App.toast(err.message || '发布失败，请重试', 'error');
    });
  },

  // ---- 收集表单数据 ----
  _collectFormData() {
    const salaryMin = document.getElementById('pubSalaryMin')?.value;
    const salaryMax = document.getElementById('pubSalaryMax')?.value;
    const salary = salaryMin && salaryMax ? `${salaryMin}-${salaryMax}元/天` : (salaryMin ? `${salaryMin}元/天起` : '');
    const requirementsText = document.getElementById('pubRequirements')?.value || '';
    const requirements = requirementsText.split('\n').filter(r => r.trim());
    const benefits = Array.from(document.querySelectorAll('#pubBenefits .tag-chip.selected')).map(el => el.textContent.trim());

    return {
      title: document.getElementById('pubTitle')?.value?.trim() || '',
      dept: document.getElementById('pubDept')?.value?.trim() || '',
      city: document.getElementById('pubCity')?.value || '',
      workAddress: document.getElementById('pubWorkAddress')?.value?.trim() || '',
      workType: document.getElementById('pubWorkType')?.value || '全职实习',
      salary,
      salaryMin: parseInt(salaryMin) || 0,
      salaryMax: parseInt(salaryMax) || 0,
      headcount: parseInt(document.getElementById('pubHeadcount')?.value) || 0,
      education: document.getElementById('pubEducation')?.value || '不限',
      duration: (document.getElementById('pubDuration')?.value || '12') + '周',
      description: document.getElementById('pubDescription')?.value?.trim() || '',
      requirements,
      skills: [...this._skillTags],
      benefits,
    };
  },

  invite(id) { App.toast('面试邀请已发送至学生','success'); },
};
