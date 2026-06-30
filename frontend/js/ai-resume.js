// =============================================
// AI简历筛选模块 - 校方/企业通用
// 支持单份筛选、批量筛选、结果查看
// =============================================

const AiResumeScreen = {
  // ---- 内部状态 ----
  _isLoading: false,
  _selectedJob: null,
  _filterStatus: 'all',
  _filterKeyword: '',
  _detailResultId: null,
  _mode: 'school',  // 'school' | 'company'

  // ---- 初始化 ----
  init(mode = 'school') {
    this._mode = mode;
    this._isLoading = false;
    this._selectedJob = null;
    this._filterStatus = 'all';
    this._filterKeyword = '';
    this._detailResultId = null;
  },

  // ---- 获取当前数据源 ----
  _dataSource() {
    return this._mode === 'school' ? DB.school.resumeScreening : DB.company.resumeScreening;
  },

  _apiSource() {
    return this._mode === 'school' ? SchoolApi : CompanyApi;
  },

  _jobsSource() {
    return this._mode === 'school' ? DB.company.jobs : DB.company.jobs;
  },

  _roleLabel() {
    return this._mode === 'school' ? '校方' : '企业';
  },

  // ---- 主渲染方法 ----
  render() {
    const ds = this._dataSource();
    const resumes = ds.resumes;
    const results = ds.screeningResults;
    const pendingCount = resumes.filter(r => r.status === '待筛选').length;
    const screenedCount = resumes.filter(r => r.status === '已筛选').length;
    const highMatchCount = results.filter(r => r.overallScore >= 85).length;

    return `
      <div class="resume-screen-page">
        <div class="page-header">
          <h1 class="page-title">🤖 AI简历筛选</h1>
          <p class="page-desc">基于岗位技能需求，AI自动分析候选人匹配度，生成智能推荐</p>
        </div>

        <!-- 统计概览 -->
        <div class="resume-stats-row">
          <div class="resume-stat-card">
            <div class="resume-stat-num">${resumes.length}</div>
            <div class="resume-stat-label">简历总数</div>
          </div>
          <div class="resume-stat-card resume-stat-pending">
            <div class="resume-stat-num">${pendingCount}</div>
            <div class="resume-stat-label">待筛选</div>
          </div>
          <div class="resume-stat-card resume-stat-done">
            <div class="resume-stat-num">${screenedCount}</div>
            <div class="resume-stat-label">已筛选</div>
          </div>
          <div class="resume-stat-card resume-stat-hot">
            <div class="resume-stat-num">${highMatchCount}</div>
            <div class="resume-stat-label">高匹配(≥85)</div>
          </div>
        </div>

        <!-- 操作面板 -->
        <div class="resume-action-panel">
          <div class="resume-action-left">
            <label class="resume-action-label">筛选目标岗位：</label>
            <select id="resumeJobSelect" class="resume-job-select" onchange="AiResumeScreen._onJobChange()">
              <option value="">-- 选择岗位 --</option>
              ${this._jobsSource().map(j => `<option value="${j.id}" ${this._selectedJob === j.id ? 'selected' : ''}>${j.title} (${j.city})</option>`).join('\n')}
            </select>
            <button class="btn btn-pri resume-batch-btn" onclick="AiResumeScreen.batchScreen()" ${!this._selectedJob || pendingCount === 0 ? 'disabled' : ''}>
              ⚡ 批量AI筛选 (${pendingCount}份)
            </button>
          </div>
          <div class="resume-action-right">
            <input type="text" id="resumeSearchInput" class="resume-search-input" placeholder="搜索姓名/专业/技能..." value="${this._filterKeyword}" oninput="AiResumeScreen._onSearch()">
            <select id="resumeStatusFilter" class="resume-status-filter" onchange="AiResumeScreen._onStatusFilter()">
              <option value="all" ${this._filterStatus === 'all' ? 'selected' : ''}>全部</option>
              <option value="待筛选" ${this._filterStatus === '待筛选' ? 'selected' : ''}>待筛选</option>
              <option value="已筛选" ${this._filterStatus === '已筛选' ? 'selected' : ''}>已筛选</option>
            </select>
          </div>
        </div>

        <!-- 简历列表 -->
        <div class="resume-list-section">
          ${this._renderResumeList()}
        </div>

        <!-- 筛选结果 -->
        ${results.length > 0 ? this._renderResultsSection() : ''}
      </div>
    `;
  },

  // ---- 简历列表渲染 ----
  _renderResumeList() {
    const ds = this._dataSource();
    let resumes = [...ds.resumes];

    // 过滤
    if (this._filterStatus !== 'all') resumes = resumes.filter(r => r.status === this._filterStatus);
    if (this._filterKeyword) {
      const kw = this._filterKeyword.toLowerCase();
      const nameKey = this._mode === 'school' ? 'studentName' : 'candidateName';
      resumes = resumes.filter(r => r[nameKey].toLowerCase().includes(kw) || r.major.toLowerCase().includes(kw) || r.skills.some(s => s.toLowerCase().includes(kw)));
    }

    if (resumes.length === 0) {
      return `<div class="resume-empty"><p>📋 暂无符合条件的简历</p></div>`;
    }

    return resumes.map(r => this._renderResumeCard(r)).join('\n');
  },

  // ---- 单份简历卡片 ----
  _renderResumeCard(resume) {
    const nameKey = this._mode === 'school' ? 'studentName' : 'candidateName';
    const name = resume[nameKey];
    const statusClass = resume.status === '已筛选' ? 'resume-card-screened' : 'resume-card-pending';
    const statusBadge = resume.status === '已筛选'
      ? '<span class="badge badge-green">已筛选</span>'
      : '<span class="badge badge-orange">待筛选</span>';

    // 查找筛选结果（如果有）
    const ds = this._dataSource();
    const result = ds.screeningResults.find(sr => sr.resumeId === resume.id);
    const scoreDisplay = result
      ? `<div class="resume-score-display score-${result.aiRecommendation === '强烈推荐' ? 'high' : result.aiRecommendation === '推荐面试' ? 'mid' : result.aiRecommendation === '备选' ? 'low' : 'reject'}">${result.overallScore}分</div>`
      : '';

    return `
      <div class="resume-card ${statusClass}">
        <div class="resume-card-top">
          <div class="resume-card-avatar">${name[0]}</div>
          <div class="resume-card-info">
            <div class="resume-card-name">${name} ${statusBadge}</div>
            <div class="resume-card-meta">${resume.major} · ${resume.grade} · GPA ${resume.gpa}</div>
            ${this._mode === 'company' ? `<div class="resume-card-meta">来自：${resume.school}</div>` : ''}
          </div>
          ${scoreDisplay}
        </div>
        <div class="resume-card-skills">
          ${resume.skills.map(s => `<span class="resume-skill-tag">${s}</span>`).join('')}
        </div>
        <div class="resume-card-exp">
          💼 ${resume.experience || '无实习经历'}
        </div>
        <div class="resume-card-actions">
          ${resume.status === '待筛选' && this._selectedJob
            ? `<button class="btn btn-sm btn-pri" onclick="AiResumeScreen.screenOne('${resume.id}')">🤖 AI筛选</button>`
            : ''}
          ${result
            ? `<button class="btn btn-sm btn-sec" onclick="AiResumeScreen.showDetail('${result.id}')">📊 查看分析</button>`
            : ''}
          <button class="btn btn-sm btn-ghost" onclick="AiResumeScreen.showResumeDetail('${resume.id}')">📋 详情</button>
        </div>
      </div>
    `;
  },

  // ---- 筛选结果区域 ----
  _renderResultsSection() {
    const ds = this._dataSource();
    let results = [...ds.screeningResults];
    if (this._selectedJob) results = results.filter(r => r.jobId === this._selectedJob);
    results.sort((a, b) => b.overallScore - a.overallScore);

    const recommended = results.filter(r => r.overallScore >= 85);
    const acceptable = results.filter(r => r.overallScore >= 70 && r.overallScore < 85);
    const notRecommended = results.filter(r => r.overallScore < 70);

    return `
      <div class="resume-results-section">
        <div class="resume-results-header">
          <h2 class="resume-results-title">📊 筛选结果排行</h2>
          <span class="resume-results-count">共 ${results.length} 份</span>
        </div>

        ${recommended.length > 0 ? `
          <div class="resume-result-group group-high">
            <div class="resume-result-group-label">🌟 强烈推荐 (${recommended.length})</div>
            ${recommended.map(r => this._renderResultRow(r)).join('\n')}
          </div>
        ` : ''}

        ${acceptable.length > 0 ? `
          <div class="resume-result-group group-mid">
            <div class="resume-result-group-label">👍 推荐面试 (${acceptable.length})</div>
            ${acceptable.map(r => this._renderResultRow(r)).join('\n')}
          </div>
        ` : ''}

        ${notRecommended.length > 0 ? `
          <div class="resume-result-group group-low">
            <div class="resume-result-group-label">⚠️ 不推荐/备选 (${notRecommended.length})</div>
            ${notRecommended.map(r => this._renderResultRow(r)).join('\n')}
          </div>
        ` : ''}
      </div>
    `;
  },

  // ---- 结果行渲染 ----
  _renderResultRow(result) {
    const ds = this._dataSource();
    const resume = ds.resumes.find(r => r.id === result.resumeId);
    if (!resume) return '';
    const nameKey = this._mode === 'school' ? 'studentName' : 'candidateName';
    const name = resume[nameKey];

    const scoreClass = result.overallScore >= 85 ? 'score-high' : result.overallScore >= 70 ? 'score-mid' : 'score-low';
    const recBadge = result.aiRecommendation === '强烈推荐' ? 'badge-green'
      : result.aiRecommendation === '推荐面试' ? 'badge-blue'
      : result.aiRecommendation === '备选' ? 'badge-orange' : 'badge-red';

    return `
      <div class="resume-result-row" onclick="AiResumeScreen.showDetail('${result.id}')">
        <div class="resume-result-avatar">${name[0]}</div>
        <div class="resume-result-info">
          <div class="resume-result-name">${name} <span class="badge ${recBadge}">${result.aiRecommendation}</span></div>
          <div class="resume-result-match">
            匹配技能：${result.skillMatch.matched.join('、') || '无'}
            ${result.skillMatch.missing.length > 0 ? ` · 缺失：${result.skillMatch.missing.join('、')}` : ''}
          </div>
        </div>
        <div class="resume-result-score ${scoreClass}">
          <div class="resume-score-circle">${result.overallScore}</div>
          <div class="resume-score-unit">分</div>
        </div>
      </div>
    `;
  },

  // ---- 交互方法 ----

  _onJobChange() {
    const sel = document.getElementById('resumeJobSelect');
    this._selectedJob = sel ? sel.value : null;
    App.refresh();
  },

  _onSearch() {
    const input = document.getElementById('resumeSearchInput');
    this._filterKeyword = input ? input.value : '';
    App.refresh();
  },

  _onStatusFilter() {
    const sel = document.getElementById('resumeStatusFilter');
    this._filterStatus = sel ? sel.value : 'all';
    App.refresh();
  },

  // ---- 单份筛选 ----
  async screenOne(resumeId) {
    if (!this._selectedJob) {
      App.toast('请先选择目标岗位', 'warning');
      return;
    }

    this._isLoading = true;
    App.refresh();

    try {
      const res = await this._apiSource().screenResume(resumeId, this._selectedJob);
      if (res.code === 0) {
        App.toast('AI筛选完成！综合评分 ' + res.data.overallScore + ' 分', 'success');
      } else {
        App.toast(res.message || '筛选失败', 'error');
      }
    } catch (e) {
      App.toast('筛选请求出错：' + e.message, 'error');
    }

    this._isLoading = false;
    App.refresh();
  },

  // ---- 批量筛选 ----
  async batchScreen() {
    if (!this._selectedJob) {
      App.toast('请先选择目标岗位', 'warning');
      return;
    }

    const ds = this._dataSource();
    const pendingCount = ds.resumes.filter(r => r.status === '待筛选').length;
    if (pendingCount === 0) {
      App.toast('没有待筛选的简历', 'warning');
      return;
    }

    this._isLoading = true;
    App.refresh();

    try {
      const res = await this._apiSource().batchScreenResumes(this._selectedJob);
      if (res.code === 0) {
        App.toast(`批量筛选完成！共处理 ${res.data.screened} 份简历`, 'success');
      } else {
        App.toast(res.message || '批量筛选失败', 'error');
      }
    } catch (e) {
      App.toast('批量筛选出错：' + e.message, 'error');
    }

    this._isLoading = false;
    App.refresh();
  },

  // ---- 筛选结果详情弹窗 ----
  showDetail(resultId) {
    const ds = this._dataSource();
    const result = ds.screeningResults.find(r => r.id === resultId);
    if (!result) { App.toast('结果不存在', 'error'); return; }

    const resume = ds.resumes.find(r => r.id === result.resumeId);
    const job = this._jobsSource().find(j => j.id === result.jobId);
    const nameKey = this._mode === 'school' ? 'studentName' : 'candidateName';
    const name = resume ? resume[nameKey] : '未知';

    const scoreColor = result.overallScore >= 85 ? '#0DC963' : result.overallScore >= 70 ? '#3370F4' : result.overallScore >= 60 ? '#F5A623' : '#E74C3C';
    const recColor = result.aiRecommendation === '强烈推荐' ? '#0DC963' : result.aiRecommendation === '推荐面试' ? '#3370F4' : result.aiRecommendation === '备选' ? '#F5A623' : '#E74C3C';

    // 技能匹配可视化
    const allSkills = job ? job.skills.map(s => s.name) : [];
    const skillBars = allSkills.map(skill => {
      const isMatched = result.skillMatch.matched.includes(skill);
      const isMissing = result.skillMatch.missing.includes(skill);
      const isExtra = result.skillMatch.extra.includes(skill);
      const jobSkill = job ? job.skills.find(s => s.name === skill) : null;
      const weight = jobSkill ? jobSkill.weight : 5;
      const barColor = isMatched ? '#0DC963' : isMissing ? '#E74C3C' : '#F5A623';
      const barWidth = isMatched ? (weight * 10) : 20;
      const label = isMatched ? '✅ 匹配' : isMissing ? '❌ 缺失' : '⚡ 加分';

      return `
        <div class="resume-detail-skill-row">
          <div class="resume-detail-skill-name">${skill}</div>
          <div class="resume-detail-skill-bar-wrap">
            <div class="resume-detail-skill-bar" style="width: ${barWidth}%; background: ${barColor};"></div>
          </div>
          <div class="resume-detail-skill-label" style="color: ${barColor};">${label}</div>
        </div>
      `;
    }).join('\n');

    // 额外技能
    const extraSkillsHtml = result.skillMatch.extra.length > 0
      ? `<div class="resume-detail-extra">
          <div class="resume-detail-extra-label">⚡ 额外加分技能：</div>
          ${result.skillMatch.extra.map(s => `<span class="resume-skill-tag resume-skill-extra">${s}</span>`).join('')}
        </div>`
      : '';

    let modal = document.getElementById('resumeDetailModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'resumeDetailModal';
      document.body.appendChild(modal);
    }
    modal.innerHTML = `
      <div class="resume-detail-modal-overlay" onclick="AiResumeScreen.closeDetail()"></div>
      <div class="resume-detail-modal">
        <div class="resume-detail-modal-header">
          <h2>🤖 AI筛选分析报告</h2>
          <button class="resume-detail-close" onclick="AiResumeScreen.closeDetail()">✕</button>
        </div>

        <div class="resume-detail-body">
          <!-- 评分概览 -->
          <div class="resume-detail-score-section">
            <div class="resume-detail-score-circle" style="border-color: ${scoreColor};">
              <div class="resume-detail-score-num" style="color: ${scoreColor};">${result.overallScore}</div>
              <div class="resume-detail-score-unit">综合评分</div>
            </div>
            <div class="resume-detail-score-meta">
              <div class="resume-detail-name-row">${name} → ${job ? job.title : '未知岗位'}</div>
              <div class="resume-detail-recommendation" style="color: ${recColor}; background: ${recColor}15;">
                AI推荐：${result.aiRecommendation}
              </div>
              <div class="resume-detail-date">筛选时间：${result.screenedAt}</div>
            </div>
          </div>

          <!-- 技能匹配分析 -->
          <div class="resume-detail-section">
            <h3>技能匹配分析</h3>
            <div class="resume-detail-skills-chart">
              ${skillBars}
            </div>
            ${extraSkillsHtml}
          </div>

          <!-- 经验评估 -->
          <div class="resume-detail-section">
            <h3>经验评估</h3>
            <div class="resume-detail-exp-bar">
              <div class="resume-detail-exp-label">经验得分</div>
              <div class="resume-detail-exp-track">
                <div class="resume-detail-exp-fill" style="width: ${result.experienceScore}%; background: ${result.experienceScore >= 70 ? '#0DC963' : result.experienceScore >= 50 ? '#3370F4' : '#F5A623'};"></div>
              </div>
              <div class="resume-detail-exp-num">${result.experienceScore}分</div>
            </div>
          </div>

          <!-- AI综合评语 -->
          <div class="resume-detail-section">
            <h3>AI综合评语</h3>
            <div class="resume-detail-summary">${result.aiSummary}</div>
          </div>
        </div>

        <div class="resume-detail-footer">
          <button class="btn btn-sec" onclick="AiResumeScreen.closeDetail()">关闭</button>
        </div>
      </div>
    `;
  },

  closeDetail() {
    const modal = document.getElementById('resumeDetailModal');
    if (modal) modal.innerHTML = '';
  },

  // ---- 简历详情弹窗（原始简历信息） ----
  showResumeDetail(resumeId) {
    const ds = this._dataSource();
    const resume = ds.resumes.find(r => r.id === resumeId);
    if (!resume) { App.toast('简历不存在', 'error'); return; }

    const nameKey = this._mode === 'school' ? 'studentName' : 'candidateName';
    const name = resume[nameKey];
    const idKey = this._mode === 'school' ? 'studentId' : 'id';

    // 课程成绩（仅校方模式）
    const coursesHtml = this._mode === 'school' && resume.courses
      ? `
        <div class="resume-detail-section">
          <h3>课程成绩</h3>
          <div class="resume-detail-courses">
            ${resume.courses.map(c => `
              <div class="resume-detail-course-row">
                <span class="resume-detail-course-name">${c.name}</span>
                <span class="resume-detail-course-score ${c.score >= 90 ? 'score-a' : c.score >= 80 ? 'score-b' : 'score-c'}">${c.score}分</span>
              </div>
            `).join('')}
          </div>
        </div>
      `
      : '';

    let modal = document.getElementById('resumeInfoModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'resumeInfoModal';
      document.body.appendChild(modal);
    }
    modal.innerHTML = `
      <div class="resume-detail-modal-overlay" onclick="AiResumeScreen.closeResumeDetail()"></div>
      <div class="resume-detail-modal resume-info-modal">
        <div class="resume-detail-modal-header">
          <h2>📋 简历详情</h2>
          <button class="resume-detail-close" onclick="AiResumeScreen.closeResumeDetail()">✕</button>
        </div>

        <div class="resume-detail-body">
          <div class="resume-info-top">
            <div class="resume-info-avatar-lg">${name[0]}</div>
            <div class="resume-info-main">
              <h3>${name}</h3>
              <p>${resume.major} · ${resume.grade} · GPA ${resume.gpa}</p>
              ${this._mode === 'company' ? `<p>来自：${resume.school}</p>` : ''}
              ${this._mode === 'school' ? `<p>学号：${resume.studentId}</p>` : ''}
            </div>
          </div>

          <div class="resume-detail-section">
            <h3>技能标签</h3>
            <div class="resume-info-skills">
              ${resume.skills.map(s => `<span class="resume-skill-tag">${s}</span>`).join('')}
            </div>
          </div>

          <div class="resume-detail-section">
            <h3>实习/项目经历</h3>
            <p class="resume-info-exp">💼 ${resume.experience || '无实习经历'}</p>
          </div>

          <div class="resume-detail-section">
            <h3>自我评价</h3>
            <p class="resume-info-eval">${resume.selfEvaluation || '未填写'}</p>
          </div>

          ${coursesHtml}
        </div>

        <div class="resume-detail-footer">
          ${resume.status === '待筛选' && this._selectedJob
            ? `<button class="btn btn-pri" onclick="AiResumeScreen.screenOne('${resume.id}'); AiResumeScreen.closeResumeDetail();">🤖 立即AI筛选</button>`
            : ''}
          <button class="btn btn-sec" onclick="AiResumeScreen.closeResumeDetail()">关闭</button>
        </div>
      </div>
    `;
  },

  closeResumeDetail() {
    const modal = document.getElementById('resumeInfoModal');
    if (modal) modal.innerHTML = '';
  },
};
