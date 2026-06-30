// =============================================
// 企业后台 Portal
// =============================================

const CompanyPortal = {
  currentPage: 'candidates',

  sidebarHTML() {
    const pages = [
      { id: 'candidates', icon: '👥', label: '候选人推荐', badge: 4 },
      { id: 'jobs', icon: '📌', label: '岗位发布管理' },
      { id: 'mapping', icon: '🔗', label: '岗位技能AI对标' },
      { id: 'portrait', icon: '🎨', label: '岗位画像预览' },
      { id: 'model', icon: '🤖', label: '企业基础模型' },
    ];
    return `
    <div class="sidebar">
      <div class="sidebar-section">
        <div class="sidebar-label">企业后台</div>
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
      jobs: this.renderJobs.bind(this),
      mapping: this.renderMapping.bind(this),
      portrait: this.renderPortrait.bind(this),
      model: this.renderModel.bind(this),
    };
    return (pages[this.currentPage] || pages.candidates)();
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
    return `
    <div class="page-header">
      <div class="page-title">岗位发布管理</div>
      <div class="page-subtitle">发布实习岗位，填写技能要求后AI自动生成岗位画像</div>
      <div class="page-actions">
        <button class="btn btn-primary" onclick="CompanyPortal.showPublishModal()">+ 发布新岗位</button>
      </div>
    </div>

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

    <div id="publishModal" style="display:none;position:fixed;inset:0;background:rgba(0,0,0,.3);z-index:2000;display:none;align-items:center;justify-content:center">
    </div>`;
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

  showPublishModal() { App.toast('岗位发布表单功能开发中','info'); },
  invite(id) { App.toast('面试邀请已发送至学生','success'); },
};
