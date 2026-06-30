// =============================================
// 校方管理 Portal
// =============================================

const SchoolPortal = {
  currentPage: 'placement',

  sidebarHTML() {
    const pages = [
      { id: 'placement', icon: '🏢', label: '学生入职状态' },
      { id: 'jobReview', icon: '📋', label: '企业岗位审核', badge: DB.school.jobReviews.filter(r => r.status === '审核中').length },
      { id: 'resumeScreen', icon: '🤖', label: 'AI简历筛选', badge: DB.school.resumeScreening.resumes.filter(r => r.status === '待筛选').length },
      { id: 'gradeInput', icon: '📝', label: '学生成绩管理' },
      { id: 'rules', icon: '⚙️', label: '招聘规则配置' },
      { id: 'courses', icon: '📚', label: '课程技能维护' },
      { id: 'model', icon: '🧠', label: '校方能力模型' },
      { id: 'stats', icon: '📊', label: '实习数据统计' },
    ];
    return `
    <div class="sidebar">
      ${App._sidebarTopHTML()}
      <div class="sidebar-section">
        <div class="sidebar-title">校方管理后台</div>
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
            <span class="badge badge-amber">待审核岗位 ${DB.school.jobReviews.filter(r=>r.status==='审核中').length}</span>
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
      placement: this.renderPlacement.bind(this),
      jobReview: this.renderJobReview.bind(this),
      resumeScreen: this.renderResumeScreen.bind(this),
      gradeInput: this.renderGradeInput.bind(this),
      rules: this.renderRules.bind(this),
      courses: this.renderCourses.bind(this),
      model: this.renderModel.bind(this),
      stats: this.renderStats.bind(this),
    };
    return (pages[this.currentPage] || pages.placement)();
  },

  // ---- AI简历筛选页面 ----
  renderResumeScreen() {
    AiResumeScreen.init('school');
    return AiResumeScreen.render();
  },

  renderPlacement() {
    const placements = DB.school.studentPlacements;
    const statusBadge = s => ({
      '在职': '<span class="badge badge-green badge-dot">在职</span>',
      '待入职': '<span class="badge badge-amber badge-dot">待入职</span>',
      '已完成': '<span class="badge badge-gray badge-dot">已完成</span>',
      '异常': '<span class="badge badge-red badge-dot">异常</span>',
    }[s] || s);

    const safetyBadge = score => {
      if (score >= 90) return '<span class="badge badge-green" style="font-size:11px">安全 ✓</span>';
      if (score >= 75) return '<span class="badge badge-blue" style="font-size:11px">良好</span>';
      if (score >= 60) return '<span class="badge badge-amber" style="font-size:11px">注意</span>';
      return '<span class="badge badge-red" style="font-size:11px">风险</span>';
    };

    const employed = placements.filter(p => p.status === '在职').length;
    const pending = placements.filter(p => p.status === '待入职').length;
    const riskCount = placements.filter(p => p.safetyScore < 75).length;

    return `
    <div class="page-header">
      <div class="page-title">学生入职状态</div>
      <div class="page-subtitle">跟踪本校学生当前入职情况，查看岗位详情与安全评估</div>
      <div class="page-actions">
        <select class="form-select" style="width:120px" id="placementFilter" onchange="SchoolPortal.filterPlacements(this.value)">
          <option value="all">全部状态</option>
          <option value="在职">在职</option>
          <option value="待入职">待入职</option>
          <option value="已完成">已完成</option>
          <option value="异常">异常</option>
        </select>
      </div>
    </div>

    <div class="stats-grid" style="grid-template-columns:repeat(4,1fr);margin-bottom:24px">
      <div class="stat-card">
        <div class="stat-icon" style="background:var(--stu-50)">👨‍🎓</div>
        <div class="stat-label">总入职学生</div>
        <div class="stat-value">${placements.length}</div>
      </div>
      <div class="stat-card">
        <div class="stat-icon" style="background:var(--sch-50)">💼</div>
        <div class="stat-label">在职中</div>
        <div class="stat-value" style="color:var(--success)">${employed}</div>
      </div>
      <div class="stat-card">
        <div class="stat-icon" style="background:#FFF8E6">⏳</div>
        <div class="stat-label">待入职</div>
        <div class="stat-value" style="color:var(--warning)">${pending}</div>
      </div>
      <div class="stat-card">
        <div class="stat-icon" style="background:#FEF0EE">⚠️</div>
        <div class="stat-label">安全风险数</div>
        <div class="stat-value" style="color:var(--danger)">${riskCount}</div>
      </div>
    </div>

    <div class="card">
      <div class="table-wrap">
        <table>
          <thead>
            <tr><th>学生姓名</th><th>学号</th><th>入职企业</th><th>入职岗位</th><th>入职日期</th><th>安全评估</th><th>状态</th><th>操作</th></tr>
          </thead>
          <tbody id="placementTableBody">
            ${placements.length === 0 ? `
              <tr><td colspan="8" style="text-align:center;color:var(--gray-400);padding:32px">暂无学生入职记录</td></tr>
            ` : placements.map(p => `
              <tr>
                <td><strong>${p.studentName}</strong></td>
                <td style="font-family:monospace;color:var(--gray-500)">${p.studentId}</td>
                <td>
                  <div style="font-weight:500">${p.company}</div>
                  <div style="font-size:11px;color:var(--gray-400)">${p.department}</div>
                </td>
                <td>${p.position}</td>
                <td style="color:var(--gray-600)">${p.onboardDate}</td>
                <td>${safetyBadge(p.safetyScore)}</td>
                <td>${statusBadge(p.status)}</td>
                <td>
                  <button class="btn btn-outline btn-sm" onclick="SchoolPortal.viewPlacementDetail('${p.id}')">
                    📋 查看
                  </button>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>`;
  },

  // ---- 查看学生入职详情 ----
  viewPlacementDetail(pid) {
    const p = DB.school.studentPlacements.find(x => x.id === pid);
    if (!p) return;

    const safetyLevel = p.safetyScore >= 90 ? { cls: 'badge-green', text: '优秀' }
      : p.safetyScore >= 75 ? { cls: 'badge-blue', text: '良好' }
      : p.safetyScore >= 60 ? { cls: 'badge-amber', text: '需关注' }
      : { cls: 'badge-red', text: '有风险' };

    const sd = p.safetyDetail;
    const safetyItems = [
      { label: '提供住宿', ok: sd.housing },
      { label: '提供吃食', ok: sd.meals },
      { label: '封闭管理', ok: sd.closedMgmt },
    ];

    let el = document.getElementById('placementDetailModal');
    if (!el) { el = document.createElement('div'); el.id = 'placementDetailModal'; document.body.appendChild(el); }

    el.innerHTML = `
      <div style="position:fixed;inset:0;background:rgba(0,0,0,.4);z-index:3000;display:flex;align-items:center;justify-content:center;backdrop-filter:blur(4px)" onclick="if(event.target===this)SchoolPortal.closePlacementDetail()">
        <div style="background:white;border-radius:16px;width:620px;max-height:85vh;overflow-y:auto;box-shadow:0 20px 60px rgba(0,0,0,.15)">
          <!-- 标题栏 -->
          <div style="display:flex;align-items:center;justify-content:space-between;padding:24px 28px 16px;border-bottom:1px solid var(--gray-150)">
            <div>
              <div style="font-size:18px;font-weight:700">📋 学生入职详情</div>
              <div style="font-size:12px;color:var(--gray-400);margin-top:4px">安全检测日期：${p.safetyCheckDate}</div>
            </div>
            <button class="btn btn-ghost btn-sm" onclick="SchoolPortal.closePlacementDetail()" style="font-size:18px;padding:4px 8px">✕</button>
          </div>

          <!-- 内容区 -->
          <div style="padding:24px 28px">
            <!-- 基本信息 -->
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:20px">
              <div>
                <div style="font-size:11px;color:var(--gray-400);text-transform:uppercase;letter-spacing:.5px;margin-bottom:4px">学生姓名</div>
                <div style="font-size:15px;font-weight:600">${p.studentName}</div>
              </div>
              <div>
                <div style="font-size:11px;color:var(--gray-400);text-transform:uppercase;letter-spacing:.5px;margin-bottom:4px">学号</div>
                <div style="font-size:14px;font-family:var(--font-num);color:var(--gray-600)">${p.studentId}</div>
              </div>
              <div>
                <div style="font-size:11px;color:var(--gray-400);text-transform:uppercase;letter-spacing:.5px;margin-bottom:4px">学校/专业</div>
                <div style="font-size:14px">${p.school} · ${p.major}</div>
              </div>
              <div>
                <div style="font-size:11px;color:var(--gray-400);text-transform:uppercase;letter-spacing:.5px;margin-bottom:4px">当前状态</div>
                <div><span class="badge ${p.status==='在职'?'badge-green':p.status==='待入职'?'badge-amber':'badge-gray'}">${p.status}</span></div>
              </div>
            </div>

            <!-- 岗位信息卡片 -->
            <div style="background:var(--gray-50);border-radius:12px;padding:20px;margin-bottom:20px">
              <div style="font-size:13px;font-weight:600;color:var(--gray-500);margin-bottom:12px">💼 岗位信息</div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;font-size:13px">
                <div><span style="color:var(--gray-400)">企业：</span><strong>${p.company}</strong></div>
                <div><span style="color:var(--gray-400)">部门：</span>${p.department}</div>
                <div><span style="color:var(--gray-400)">岗位：</span><strong style="color:var(--pri-600)">${p.position}</strong></div>
                <div><span style="color:var(--gray-400)">薪资：</span><strong style="color:var(--com-500)">${p.salary}</strong></div>
                <div><span style="color:var(--gray-400)">入职日期：</span>${p.onboardDate}</div>
                <div><span style="color:var(--gray-400)">实习时长：</span>${p.duration}</div>
                <div><span style="color:var(--gray-400)">工作地址：</span>${p.workAddress}</div>
                <div><span style="color:var(--gray-400)">联系人：</span>${p.contactPerson} ${p.contactPhone}</div>
              </div>
              <div style="margin-top:12px;padding-top:12px;border-top:1px solid var(--gray-200)">
                <div style="font-size:12px;color:var(--gray-400);margin-bottom:4px">岗位描述</div>
                <div style="font-size:13px;color:var(--gray-700);line-height:1.7">${p.jobDesc}</div>
              </div>
            </div>

            <!-- 安全检测卡片 -->
            <div style="border:1px solid var(--gray-200);border-radius:12px;padding:20px">
              <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px">
                <div style="font-size:13px;font-weight:600;color:var(--gray-500)">🛡️ 安全状态检测</div>
                <span class="badge ${safetyLevel.cls}">${safetyLevel.text} · ${p.safetyScore}分</span>
              </div>
              <div style="display:flex;flex-direction:column;gap:10px">
                ${safetyItems.map(s => `
                  <div style="display:flex;align-items:center;gap:10px;padding:10px 14px;border-radius:8px;background:${s.ok?'var(--stu-50)':'var(--gray-50)'};border:1px solid ${s.ok?'var(--stu-200)':'var(--gray-150)'}">
                    <span style="font-size:16px">${s.ok ? '✅' : '❌'}</span>
                    <div style="flex:1;font-size:13px;font-weight:500">${s.label}</div>
                    <span style="font-size:12px;color:${s.ok?'var(--stu-500)':'var(--gray-400)'}">${s.ok ? '已满足' : '未满足'}</span>
                  </div>
                `).join('')}
              </div>
              ${p.safetyScore < 75 ? `
                <div style="margin-top:12px;padding:10px 14px;background:#FFF8E6;border:1px solid #FFD880;border-radius:8px;font-size:12px;color:var(--com-600);display:flex;align-items:center;gap:8px">
                  <span>⚠️</span> 安全评分偏低，建议校方关注该学生的实习环境
                </div>
              ` : ''}
            </div>
          </div>

          <!-- 底部 -->
          <div style="display:flex;gap:12px;justify-content:flex-end;padding:16px 28px 24px;border-top:1px solid var(--gray-150)">
            <button class="btn btn-outline btn-sm" onclick="SchoolPortal.closePlacementDetail()">关闭</button>
          </div>
        </div>
      </div>
    `;
  },

  closePlacementDetail() {
    const el = document.getElementById('placementDetailModal');
    if (el) el.innerHTML = '';
  },

  filterPlacements(status) {
    const tbody = document.getElementById('placementTableBody');
    if (!tbody) return;
    const filtered = status === 'all'
      ? DB.school.studentPlacements
      : DB.school.studentPlacements.filter(p => p.status === status);

    const statusBadge = s => ({
      '在职': '<span class="badge badge-green badge-dot">在职</span>',
      '待入职': '<span class="badge badge-amber badge-dot">待入职</span>',
      '已完成': '<span class="badge badge-gray badge-dot">已完成</span>',
      '异常': '<span class="badge badge-red badge-dot">异常</span>',
    }[s] || s);

    const safetyBadge = score => {
      if (score >= 90) return '<span class="badge badge-green" style="font-size:11px">安全 ✓</span>';
      if (score >= 75) return '<span class="badge badge-blue" style="font-size:11px">良好</span>';
      if (score >= 60) return '<span class="badge badge-amber" style="font-size:11px">注意</span>';
      return '<span class="badge badge-red" style="font-size:11px">风险</span>';
    };

    tbody.innerHTML = filtered.length === 0 ? `
      <tr><td colspan="8" style="text-align:center;color:var(--gray-400);padding:32px">无匹配记录</td></tr>
    ` : filtered.map(p => `
      <tr>
        <td><strong>${p.studentName}</strong></td>
        <td style="font-family:monospace;color:var(--gray-500)">${p.studentId}</td>
        <td>
          <div style="font-weight:500">${p.company}</div>
          <div style="font-size:11px;color:var(--gray-400)">${p.department}</div>
        </td>
        <td>${p.position}</td>
        <td style="color:var(--gray-600)">${p.onboardDate}</td>
        <td>${safetyBadge(p.safetyScore)}</td>
        <td>${statusBadge(p.status)}</td>
        <td>
          <button class="btn btn-outline btn-sm" onclick="SchoolPortal.viewPlacementDetail('${p.id}')">
            📋 查看
          </button>
        </td>
      </tr>
    `).join('');
  },

  renderRules() {
    const r = DB.school.rules;
    return `
    <div class="page-header">
      <div class="page-title">招聘规则配置</div>
      <div class="page-subtitle">配置校方的岗位过滤策略与安全检测规则，影响企业岗位在学生端的可见性</div>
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

    <!-- 学生安全状态检测规则 -->
    <div style="margin-top:24px">
      <div class="card">
        <div class="card-title" style="margin-bottom:16px">🛡️ 学生安全状态检测规则</div>
        <div style="font-size:13px;color:var(--gray-500);margin-bottom:16px">
          配置学生入职岗位的安全检测关键词，系统将在学生入职时自动检测岗位描述和福利中是否包含以下关键保障项。未满足的关键词将降低该学生的安全评分。
        </div>
        <div class="form-group">
          <label class="form-label">🔑 安全检测关键词</label>
          <div class="tag-group" id="safetyKeywordTags" style="margin-bottom:8px">
            ${(r.safetyKeywords || []).map(t => `<span class="tag-chip selected" style="border-color:var(--info);color:var(--info);background:var(--sch-50)" onclick="SchoolPortal.removeSafetyKeyword('${t}')">${t} ×</span>`).join('')}
          </div>
          <div style="display:flex;gap:8px">
            <input type="text" class="form-input" id="safetyKeywordInput" placeholder="添加安全检测关键词" onkeypress="if(event.key==='Enter')SchoolPortal.addSafetyKeyword()">
            <button class="btn btn-outline btn-sm" onclick="SchoolPortal.addSafetyKeyword()">添加</button>
          </div>
          <div class="form-hint">每个学生入职岗位将根据此关键词清单进行安全扫描，匹配到的关键词越多安全评分越高</div>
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

  // ---- 安全关键词管理 ----
  addSafetyKeyword() {
    const input = document.getElementById('safetyKeywordInput');
    const value = input.value.trim();
    if (!value) return;
    if (!DB.school.rules.safetyKeywords) DB.school.rules.safetyKeywords = [];
    if (!DB.school.rules.safetyKeywords.includes(value)) {
      DB.school.rules.safetyKeywords.push(value);
      SchoolPortal.saveToLocalStorage();
      App.refresh();
      App.toast('已添加安全检测关键词', 'success');
    } else {
      App.toast('该关键词已存在', 'warning');
    }
    input.value = '';
  },

  removeSafetyKeyword(value) {
    if (!DB.school.rules.safetyKeywords) return;
    const index = DB.school.rules.safetyKeywords.indexOf(value);
    if (index > -1) {
      DB.school.rules.safetyKeywords.splice(index, 1);
      SchoolPortal.saveToLocalStorage();
      App.refresh();
      App.toast('已移除安全检测关键词', 'info');
    }
  },

  saveRules() {
    // 确保安全检测关键词默认值不被丢失
    if (!DB.school.rules.safetyKeywords || !DB.school.rules.safetyKeywords.length) {
      DB.school.rules.safetyKeywords = ['提供住宿', '提供吃食', '封闭管理'];
    }
    SchoolPortal.saveToLocalStorage();
    App.toast('规则配置已保存并生效', 'success');
  },

  saveToLocalStorage() {
    const data = {
      rules: DB.school.rules,
      internAudits: DB.school.internAudits,
      jobReviews: DB.school.jobReviews,
      approvedJobs: DB.school.approvedJobs,
      studentGrades: DB.school.studentGrades,
      gradeSettings: DB.school.gradeSettings,
      resumeScreening: DB.school.resumeScreening,
      studentPlacements: DB.school.studentPlacements,
    };
    localStorage.setItem('zhilian_school_data', JSON.stringify(data));
  },

  loadFromLocalStorage() {
    const saved = localStorage.getItem('zhilian_school_data');
    if (saved) {
      try {
        const data = JSON.parse(saved);
        if (data.rules) {
          DB.school.rules = data.rules;
          // 确保新字段有默认值（兼容旧数据）
          if (!DB.school.rules.safetyKeywords) {
            DB.school.rules.safetyKeywords = ['提供住宿', '提供吃食', '封闭管理'];
          }
        }
        if (data.internAudits) DB.school.internAudits = data.internAudits;
        if (data.jobReviews) DB.school.jobReviews = data.jobReviews;
        if (data.approvedJobs) DB.school.approvedJobs = data.approvedJobs;
        if (data.studentGrades) DB.school.studentGrades = data.studentGrades;
        if (data.gradeSettings) DB.school.gradeSettings = data.gradeSettings;
        if (data.resumeScreening) DB.school.resumeScreening = data.resumeScreening;
        if (data.studentPlacements) DB.school.studentPlacements = data.studentPlacements;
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

  // ========================================
  // 企业岗位审核页面
  // ========================================
  renderJobReview() {
    const reviews = DB.school.jobReviews;
    const pending = reviews.filter(r => r.status === '审核中');
    const approved = reviews.filter(r => r.status === '已通过');
    const rejected = reviews.filter(r => r.status === '已拒绝');
    const statusBadge = s => ({
      '审核中': '<span class="badge badge-amber badge-dot">审核中</span>',
      '已通过': '<span class="badge badge-green badge-dot">已通过</span>',
      '已拒绝': '<span class="badge badge-red badge-dot">已拒绝</span>',
    }[s] || s);

    return `
    <div class="page-header">
      <div class="page-title">企业岗位审核</div>
      <div class="page-subtitle">审核企业提交的实习岗位，通过后对本校学生可见</div>
      <div class="page-actions">
        <select class="form-select" style="width:120px" id="reviewFilter" onchange="SchoolPortal.filterReviews(this.value)">
          <option value="all">全部状态</option>
          <option value="审核中">待审核</option>
          <option value="已通过">已通过</option>
          <option value="已拒绝">已拒绝</option>
        </select>
        <button class="btn btn-outline btn-sm">批量通过</button>
      </div>
    </div>

    <div class="stats-grid" style="grid-template-columns:repeat(3,1fr);margin-bottom:24px">
      <div class="stat-card"><div class="stat-label">待审核</div><div class="stat-value" style="color:var(--warning)">${pending.length}</div></div>
      <div class="stat-card"><div class="stat-label">已通过</div><div class="stat-value" style="color:var(--success)">${approved.length}</div></div>
      <div class="stat-card"><div class="stat-label">已拒绝</div><div class="stat-value" style="color:var(--danger)">${rejected.length}</div></div>
    </div>

    <div class="card">
      <div class="table-wrap">
        <table>
          <thead>
            <tr><th>企业</th><th>岗位名称</th><th>城市</th><th>薪资</th><th>提交日期</th><th>状态</th><th>操作</th></tr>
          </thead>
          <tbody>
            ${reviews.length === 0 ? `
              <tr><td colspan="7" style="text-align:center;color:var(--gray-400);padding:32px">暂无企业岗位提交审核</td></tr>
            ` : reviews.map(r => `
              <tr>
                <td><strong>${r.companyName}</strong></td>
                <td>${r.jobTitle}</td>
                <td>${r.city}</td>
                <td style="font-weight:600;color:var(--com-500)">${r.salary}</td>
                <td style="color:var(--gray-500)">${r.submitDate}</td>
                <td>${statusBadge(r.status)}</td>
                <td>
                  ${r.status === '审核中' ? `
                    <button class="btn btn-success btn-sm" style="margin-right:4px" onclick="SchoolPortal.approveJob('${r.jobId}')">✅ 通过</button>
                    <button class="btn btn-danger btn-sm" onclick="SchoolPortal.rejectJob('${r.jobId}')">❌ 拒绝</button>
                  ` : r.status === '已拒绝' ? `
                    <button class="btn btn-ghost btn-sm" onclick="SchoolPortal.viewRejectReason('${r.id}')">查看原因</button>
                  ` : `
                    <button class="btn btn-ghost btn-sm">查看</button>
                  `}
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>

    <!-- 已通过岗位对学生可见提示 -->
    <div class="card" style="margin-top:16px;background:var(--stu-50);border:1px solid var(--stu-100)">
      <div style="display:flex;align-items:center;gap:12px;font-size:13px">
        <span style="font-size:16px">ℹ️</span>
        <div>
          <div style="font-weight:600;color:var(--stu-600)">岗位可见性规则</div>
          <div style="color:var(--gray-600);margin-top:4px">通过审核的岗位将自动对本校学生可见，每所学校独立审核，不同学校的学生看到不同岗位</div>
        </div>
      </div>
    </div>`;
  },

  // ---- 审核通过岗位 ----
  approveJob(jobId) {
    SchoolApi.approveJob(jobId).then(res => {
      App.refresh();
      App.toast('岗位已审核通过，学生对可见！', 'success');
    }).catch(err => {
      App.toast(err.message || '操作失败', 'error');
    });
  },

  // ---- 审核拒绝岗位 ----
  rejectJob(jobId) {
    const reason = prompt('请输入拒绝原因（将通知企业）：');
    if (!reason) return; // 用户取消
    SchoolApi.rejectJob(jobId, reason).then(res => {
      App.refresh();
      App.toast('已拒绝该岗位，企业将收到通知', 'info');
    }).catch(err => {
      App.toast(err.message || '操作失败', 'error');
    });
  },

  // ---- 查看拒绝原因 ----
  viewRejectReason(reviewId) {
    const review = DB.school.jobReviews.find(r => r.id === reviewId);
    if (review) {
      alert(`拒绝原因：${review.reviewNote || '未填写'}`);
    }
  },

  filterReviews(status) {
    // 简单刷新，根据filter渲染不同数据
    App.refresh();
  },

  // ========================================
  // 学生成绩管理页面
  // ========================================
  renderGradeInput() {
    const grades = DB.school.studentGrades;
    const settings = DB.school.gradeSettings;

    return `
    <div class="page-header">
      <div class="page-title">学生成绩管理</div>
      <div class="page-subtitle">录入和管理本校学生成绩数据，独立存储于学校数据库</div>
      <div class="page-actions">
        <button class="btn btn-primary" onclick="SchoolPortal.showAddGradeModal()">+ 新增成绩</button>
        <button class="btn btn-outline" onclick="SchoolPortal.showBatchImportModal()">批量导入</button>
      </div>
    </div>

    <!-- 成绩显示设置 -->
    <div class="card" style="margin-bottom:20px">
      <div class="card-header">
        <div class="card-title">⚙️ 成绩显示设置</div>
      </div>
      <div class="toggle-row">
        <div class="toggle-info">
          <div class="toggle-title">允许学生查看自己的成绩</div>
          <div class="toggle-desc">开启后，学生在个人资料页可看到成绩信息</div>
        </div>
        <label class="toggle-switch">
          <input type="checkbox" ${settings.allowStudentView ? 'checked' : ''} onchange="SchoolPortal.toggleGradeSettings('allowStudentView', this.checked)">
          <div class="toggle-track"></div>
          <div class="toggle-thumb"></div>
        </label>
      </div>
    </div>

    <!-- 搜索 -->
    <div class="card" style="margin-bottom:20px">
      <div style="display:flex;gap:12px;align-items:center;padding:12px 16px;border-bottom:1px solid var(--gray-150)">
        <input class="form-input" id="gradeSearch" placeholder="搜索学号或姓名..." style="flex:1"
          oninput="SchoolPortal.filterGrades(this.value)">
        <span style="font-size:13px;color:var(--gray-400)">共 ${grades.length} 条成绩记录</span>
      </div>

      <div class="table-wrap">
        <table>
          <thead>
            <tr><th>学号</th><th>姓名</th><th>课程</th><th>成绩</th><th>学期</th><th>学分</th><th>操作</th></tr>
          </thead>
          <tbody id="gradeTableBody">
            ${grades.length === 0 ? `
              <tr><td colspan="7" style="text-align:center;color:var(--gray-400);padding:32px">暂无成绩记录，请点击"新增成绩"开始录入</td></tr>
            ` : grades.map(g => `
              <tr>
                <td style="font-family:monospace;color:var(--gray-500)">${g.studentId}</td>
                <td><strong>${g.studentName}</strong></td>
                <td>${g.courseName}</td>
                <td><span class="badge ${g.score>=90?'badge-green':g.score>=75?'badge-blue':'badge-amber'}">${g.score}</span></td>
                <td style="color:var(--gray-500)">${g.semester}</td>
                <td>${g.credits}</td>
                <td>
                  <button class="btn btn-ghost btn-sm" onclick="SchoolPortal.editGrade('${g.id}')">编辑</button>
                  <button class="btn btn-ghost btn-sm" style="color:var(--danger)" onclick="SchoolPortal.deleteGrade('${g.id}')">删除</button>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>`;
  },

  // ---- 新增成绩弹窗 ----
  showAddGradeModal() {
    let el = document.getElementById('gradeModal');
    if (!el) {
      el = document.createElement('div');
      el.id = 'gradeModal';
      document.body.appendChild(el);
    }

    el.innerHTML = `
      <div style="position:fixed;inset:0;background:rgba(0,0,0,.35);z-index:3000;display:flex;align-items:center;justify-content:center" onclick="if(event.target===this)SchoolPortal.closeGradeModal()">
        <div style="background:white;border-radius:16px;width:480px;padding:32px;box-shadow:0 20px 60px rgba(0,0,0,.15)">
          <div style="font-size:18px;font-weight:700;margin-bottom:20px">📝 新增成绩记录</div>
          <div style="display:grid;gap:14px">
            <div class="form-group" style="margin:0">
              <label class="form-label">学号 <span style="color:var(--danger)">*</span></label>
              <input class="form-input" id="gradeStudentId" placeholder="例如：S20210301">
            </div>
            <div class="form-group" style="margin:0">
              <label class="form-label">姓名 <span style="color:var(--danger)">*</span></label>
              <input class="form-input" id="gradeStudentName" placeholder="输入学生姓名">
            </div>
            <div class="form-group" style="margin:0">
              <label class="form-label">课程 <span style="color:var(--danger)">*</span></label>
              <select class="form-input" id="gradeCourse" style="cursor:pointer">
                <option value="">请选择课程...</option>
                ${DB.school.courses.map(c => `<option value="${c.id}" data-name="${c.name}" data-credits="${c.credits}">${c.name} (${c.credits}学分)</option>`).join('')}
              </select>
            </div>
            <div class="form-group" style="margin:0">
              <label class="form-label">成绩 <span style="color:var(--danger)">*</span></label>
              <input class="form-input" id="gradeScore" type="number" min="0" max="100" placeholder="0-100">
            </div>
            <div class="form-group" style="margin:0">
              <label class="form-label">学期</label>
              <select class="form-input" id="gradeSemester" style="cursor:pointer">
                <option value="2025秋">2025秋</option>
                <option value="2026春">2026春</option>
                <option value="2026秋">2026秋</option>
              </select>
            </div>
          </div>
          <div style="margin-top:24px;display:flex;gap:12px;justify-content:flex-end">
            <button class="btn btn-outline" onclick="SchoolPortal.closeGradeModal()">取消</button>
            <button class="btn btn-primary" onclick="SchoolPortal.saveGrade()">💾 保存</button>
          </div>
        </div>
      </div>
    `;
  },

  closeGradeModal() {
    const el = document.getElementById('gradeModal');
    if (el) el.innerHTML = '';
  },

  // ---- 保存成绩 ----
  saveGrade(gradeId) {
    const courseSelect = document.getElementById('gradeCourse');
    const selectedOption = courseSelect?.selectedOptions[0];
    const data = {
      studentId: document.getElementById('gradeStudentId')?.value?.trim() || '',
      studentName: document.getElementById('gradeStudentName')?.value?.trim() || '',
      courseId: courseSelect?.value || '',
      courseName: selectedOption?.dataset?.name || '',
      score: parseInt(document.getElementById('gradeScore')?.value) || 0,
      semester: document.getElementById('gradeSemester')?.value || '2026春',
      credits: parseInt(selectedOption?.dataset?.credits) || 0,
    };

    if (!data.studentId || !data.studentName || !data.courseId || !data.score) {
      App.toast('请填写所有必填字段', 'warning');
      return;
    }

    if (gradeId) data.id = gradeId;

    SchoolApi.saveStudentGrade(data).then(res => {
      App.toast('成绩已保存', 'success');
      this.closeGradeModal();
      App.refresh();
    }).catch(err => {
      App.toast(err.message || '保存失败', 'error');
    });
  },

  // ---- 编辑成绩 ----
  editGrade(gradeId) {
    const grade = DB.school.studentGrades.find(g => g.id === gradeId);
    if (!grade) return;

    // 复用新增弹窗但填入现有数据
    this.showAddGradeModal();

    setTimeout(() => {
      const si = document.getElementById('gradeStudentId');
      const sn = document.getElementById('gradeStudentName');
      const cs = document.getElementById('gradeCourse');
      const sc = document.getElementById('gradeScore');
      const se = document.getElementById('gradeSemester');
      if (si) si.value = grade.studentId;
      if (sn) sn.value = grade.studentName;
      if (cs) cs.value = grade.courseId;
      if (sc) sc.value = grade.score;
      if (se) se.value = grade.semester;
      // 修改保存按钮为更新
      const saveBtn = document.querySelector('#gradeModal .btn-primary');
      if (saveBtn) {
        saveBtn.onclick = () => this.saveGrade(gradeId);
        saveBtn.textContent = '💾 更新';
      }
    }, 50);
  },

  // ---- 删除成绩 ----
  deleteGrade(gradeId) {
    if (!confirm('确认删除该成绩记录？')) return;
    SchoolApi.deleteStudentGrade(gradeId).then(res => {
      App.toast('成绩记录已删除', 'info');
      App.refresh();
    }).catch(err => {
      App.toast(err.message || '删除失败', 'error');
    });
  },

  // ---- 批量导入弹窗 ----
  showBatchImportModal() {
    let el = document.getElementById('gradeModal');
    if (!el) {
      el = document.createElement('div');
      el.id = 'gradeModal';
      document.body.appendChild(el);
    }

    el.innerHTML = `
      <div style="position:fixed;inset:0;background:rgba(0,0,0,.35);z-index:3000;display:flex;align-items:center;justify-content:center" onclick="if(event.target===this)SchoolPortal.closeGradeModal()">
        <div style="background:white;border-radius:16px;width:560px;padding:32px;box-shadow:0 20px 60px rgba(0,0,0,.15)">
          <div style="font-size:18px;font-weight:700;margin-bottom:16px">📊 批量导入成绩</div>
          <div style="font-size:13px;color:var(--gray-500);margin-bottom:16px">
            请按以下格式粘贴数据，每行一条记录：<br>
            <code style="background:var(--gray-50);padding:4px 8px;border-radius:4px;font-size:12px">学号,姓名,课程名,成绩,学期,学分</code><br>
            示例：<code style="background:var(--gray-50);padding:4px 8px;border-radius:4px;font-size:12px">S20210001,学生A,数据结构与算法,88,2025秋,4</code>
          </div>
          <textarea class="form-textarea" id="batchGradeInput" placeholder="S20210001,学生A,数据结构与算法,88,2025秋,4&#10;S20210002,学生B,Web开发技术,92,2026春,2&#10;..." style="min-height:150px"></textarea>
          <div style="margin-top:24px;display:flex;gap:12px;justify-content:flex-end">
            <button class="btn btn-outline" onclick="SchoolPortal.closeGradeModal()">取消</button>
            <button class="btn btn-primary" onclick="SchoolPortal.batchImport()">📥 导入</button>
          </div>
        </div>
      </div>
    `;
  },

  // ---- 执行批量导入 ----
  batchImport() {
    const input = document.getElementById('batchGradeInput')?.value || '';
    const lines = input.split('\n').filter(l => l.trim());
    if (!lines.length) { App.toast('请输入至少一条数据', 'warning'); return; }

    const records = lines.map(line => {
      const parts = line.split(',').map(p => p.trim());
      return {
        studentId: parts[0] || '',
        studentName: parts[1] || '',
        courseId: '',
        courseName: parts[2] || '',
        score: parseInt(parts[3]) || 0,
        semester: parts[4] || '2026春',
        credits: parseInt(parts[5]) || 0,
      };
    }).filter(r => r.studentId && r.studentName && r.courseName && r.score);

    if (!records.length) { App.toast('格式错误，请检查数据', 'error'); return; }

    SchoolApi.batchImportGrades(records).then(res => {
      App.toast(`成功导入 ${res.data?.imported || records.length} 条成绩记录`, 'success');
      this.closeGradeModal();
      App.refresh();
    }).catch(err => {
      App.toast(err.message || '导入失败', 'error');
    });
  },

  // ---- 成绩显示设置切换 ----
  toggleGradeSettings(key, val) {
    DB.school.gradeSettings[key] = val;
    SchoolPortal.saveToLocalStorage();
    App.toast('成绩显示设置已更新', 'success');
  },

  // ---- 搜索过滤成绩 ----
  filterGrades(keyword) {
    const tbody = document.getElementById('gradeTableBody');
    if (!tbody) return;
    const kw = keyword.toLowerCase();
    const filtered = DB.school.studentGrades.filter(g =>
      g.studentId.toLowerCase().includes(kw) || g.studentName.toLowerCase().includes(kw)
    );
    tbody.innerHTML = filtered.length === 0 ? `
      <tr><td colspan="7" style="text-align:center;color:var(--gray-400);padding:32px">无匹配结果</td></tr>
    ` : filtered.map(g => `
      <tr>
        <td style="font-family:monospace;color:var(--gray-500)">${g.studentId}</td>
        <td><strong>${g.studentName}</strong></td>
        <td>${g.courseName}</td>
        <td><span class="badge ${g.score>=90?'badge-green':g.score>=75?'badge-blue':'badge-amber'}">${g.score}</span></td>
        <td style="color:var(--gray-500)">${g.semester}</td>
        <td>${g.credits}</td>
        <td>
          <button class="btn btn-ghost btn-sm" onclick="SchoolPortal.editGrade('${g.id}')">编辑</button>
          <button class="btn btn-ghost btn-sm" style="color:var(--danger)" onclick="SchoolPortal.deleteGrade('${g.id}')">删除</button>
        </td>
      </tr>
    `).join('');
  },
};
