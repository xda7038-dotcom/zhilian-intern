// =============================================
// 注册问卷模块 - SurveyModal
// 注册成功后弹出，根据角色展示不同问卷
// 基于《智链实习平台》论文模板设计
// =============================================

const SurveyModal = {

  // ---- 问卷定义 ----
  _surveys: {

    // ========== 学生问卷 ==========
    student: {
      title: '学生信息采集问卷',
      desc:  '帮助 AI 建立你的专属实习模型，问卷仅需约 2 分钟，结果将用于精准岗位推荐',
      sections: [
        {
          id: 'privacy',
          title: '🔐 隐私授权',
          desc: '为了实现 AI 精准岗位推荐，您是否允许平台在脱敏前提下读取 / 比对以下信息？',
          type: 'checkbox',
          options: [
            { value: 'skills',   label: '我的技能画像（编程语言、工具等）' },
            { value: 'demand',   label: '我的实习诉求与期望待遇' },
            { value: 'range',    label: '我的实习范围（城市、行业偏好）' },
            { value: 'score',    label: '我的学业成绩（仅供学校与企业对标，不对外公开）' },
            { value: 'awards',   label: '我的获奖与荣誉证书' },
          ],
        },
        {
          id: 'demand',
          title: '🎯 实习诉求',
          desc: '你最看重实习的哪些方面？（可多选）',
          type: 'checkbox',
          options: [
            { value: 'skill_grow',   label: '技能成长与实战经验' },
            { value: 'salary',       label: '实习薪资待遇' },
            { value: 'brand',        label: '大厂品牌背书（头部企业）' },
            { value: 'convert',      label: '转正机会' },
            { value: 'flexible',     label: '时间弹性（兼顾学业）' },
            { value: 'location',     label: '实习地点（离校近/可远程）' },
          ],
        },
        {
          id: 'range',
          title: '📍 实习范围',
          type: 'mixed',
          fields: [
            { id: 'city',     label: '期望实习城市',   type: 'text',   placeholder: '例如：上海、北京、不限' },
            { id: 'industry', label: '期望行业方向',   type: 'text',   placeholder: '例如：互联网、金融、AI' },
            { id: 'duration', label: '可实习时长',     type: 'select', options: ['1个月以内', '1-3个月', '3-6个月', '6个月以上', '不限'] },
            { id: 'mode',     label: '实习形式',       type: 'select', options: ['线下', '远程', '线上线下均可'] },
          ],
        },
        {
          id: 'salary',
          title: '💰 实习待遇要求',
          type: 'mixed',
          fields: [
            { id: 'salaryMin', label: '期望最低日薪（元/天）', type: 'number', placeholder: '例如：150' },
            { id: 'salaryMax', label: '期望最高日薪（元/天）', type: 'number', placeholder: '例如：300' },
            {
              id: 'welfare', label: '期望福利（可多选）', type: 'checkbox_inline',
              options: ['交通补贴', '餐饮补贴', '住宿补贴', '弹性打卡', '带薪假期', '转正机会'],
            },
          ],
        },
        {
          id: 'skills',
          title: '🛠️ 技能自评',
          desc: '请标注你掌握的技能（选填，可帮助提升匹配精度）',
          type: 'checkbox',
          options: [
            { value: 'python',   label: 'Python' },
            { value: 'java',     label: 'Java' },
            { value: 'js',       label: 'JavaScript / TypeScript' },
            { value: 'cpp',      label: 'C / C++' },
            { value: 'sql',      label: 'SQL / 数据库' },
            { value: 'ml',       label: '机器学习 / AI' },
            { value: 'frontend', label: '前端开发（React/Vue等）' },
            { value: 'backend',  label: '后端开发' },
            { value: 'product',  label: '产品 / 运营' },
            { value: 'design',   label: 'UI/UX 设计' },
            { value: 'data',     label: '数据分析' },
            { value: 'finance',  label: '金融 / 会计' },
          ],
        },
      ],
    },

    // ========== 校方问卷 ==========
    school: {
      title: '学校信息采集问卷',
      desc:  '帮助平台建立学校侧模型，用于课程体系与企业岗位的精准对标',
      sections: [
        {
          id: 'school_info',
          title: '🏫 学校基本信息',
          type: 'mixed',
          fields: [
            { id: 'school_name',  label: '学校名称',       type: 'text',   placeholder: '请输入学校名称' },
            { id: 'school_type',  label: '院校类型',       type: 'select', options: ['985/211高校', '普通本科', '高职/专科', '研究生院校', '其他'] },
            { id: 'main_majors',  label: '主要专业方向',   type: 'text',   placeholder: '例如：计算机、软件工程、金融' },
            { id: 'intern_scale', label: '年均实习学生规模', type: 'select', options: ['100人以下', '100-500人', '500-1000人', '1000人以上'] },
          ],
        },
        {
          id: 'course_align',
          title: '📚 课程体系与企业对标',
          desc: '贵校是否已建立与企业岗位需求对标的课程体系？',
          type: 'radio',
          options: [
            { value: 'yes_full',    label: '已建立，且定期与企业对齐更新' },
            { value: 'yes_partial', label: '部分建立，仅针对重点专业' },
            { value: 'planning',    label: '正在规划中' },
            { value: 'no',          label: '尚未建立' },
          ],
        },
        {
          id: 'audit_rule',
          title: '✅ 实习审批规则偏好',
          desc: '贵校希望如何管理学生的实习申请审批？（可多选）',
          type: 'checkbox',
          options: [
            { value: 'whitelist_only',  label: '只允许白名单企业（精选合作企业）' },
            { value: 'blacklist_block', label: '屏蔽黑名单企业（违规/不良记录）' },
            { value: 'manual_review',   label: '所有申请需人工审批' },
            { value: 'auto_whitelist',  label: '白名单企业自动通过，其他人工审批' },
            { value: 'notify_only',     label: '仅通知，学生自主决定' },
          ],
        },
        {
          id: 'data_share',
          title: '🔗 数据共享意愿',
          desc: '贵校愿意将哪些数据共享给平台 AI 用于匹配优化？（可多选）',
          type: 'checkbox',
          options: [
            { value: 'course_list',   label: '课程列表与学分体系' },
            { value: 'grade_avg',     label: '学生平均成绩（脱敏）' },
            { value: 'skill_tags',    label: '毕业生技能标签图谱' },
            { value: 'intern_result', label: '历届实习去向与评价' },
          ],
        },
        {
          id: 'pain_points',
          title: '❗ 当前实习管理痛点',
          desc: '目前贵校在实习管理中最大的挑战是什么？（最多选3项）',
          type: 'checkbox',
          options: [
            { value: 'track',       label: '难以追踪学生实习状态' },
            { value: 'quality',     label: '实习质量参差不齐' },
            { value: 'enterprise',  label: '优质企业资源不足' },
            { value: 'compliance',  label: '合规审批流程繁琐' },
            { value: 'feedback',    label: '缺乏实习反馈机制' },
            { value: 'data',        label: '数据统计困难' },
          ],
        },
      ],
    },

    // ========== 企业问卷 ==========
    company: {
      title: '企业信息采集问卷',
      desc:  '帮助平台建立企业侧模型，精准匹配符合岗位需求的优质实习生',
      sections: [
        {
          id: 'company_base',
          title: '🏢 企业基本信息',
          type: 'mixed',
          fields: [
            { id: 'company_name',  label: '企业名称',     type: 'text',   placeholder: '例如：字节跳动' },
            { id: 'industry',      label: '所属行业',     type: 'select', options: ['互联网/科技', '金融/银行', '制造/硬件', '医疗/生物', '教育', '零售/电商', '咨询', '其他'] },
            { id: 'scale',         label: '企业规模',     type: 'select', options: ['初创（<50人）', '中小（50-500人）', '中型（500-5000人）', '大型（5000人以上）'] },
            { id: 'intern_quota',  label: '年均招实习生数', type: 'select', options: ['10人以下', '10-50人', '50-200人', '200人以上'] },
          ],
        },
        {
          id: 'campus_recruit',
          title: '🎓 校园招募偏好',
          desc: '贵司在校园实习招募中最看重的因素是什么？（最多选3项）',
          type: 'checkbox',
          options: [
            { value: 'school_rank',  label: '学校知名度/排名' },
            { value: 'gpa',          label: '学业成绩（GPA）' },
            { value: 'project_exp',  label: '项目实战经验' },
            { value: 'skill_match',  label: '技能与岗位匹配度' },
            { value: 'soft_skill',   label: '沟通表达与学习能力' },
            { value: 'convert_will', label: '转正意愿' },
          ],
        },
        {
          id: 'job_type',
          title: '💼 主要实习岗位类型',
          desc: '贵司最常开放的实习岗位类型（可多选）：',
          type: 'checkbox',
          options: [
            { value: 'backend',   label: '后端开发' },
            { value: 'frontend',  label: '前端/移动开发' },
            { value: 'algo',      label: '算法/AI/大数据' },
            { value: 'product',   label: '产品经理' },
            { value: 'operation', label: '运营/市场' },
            { value: 'design',    label: 'UI/UX设计' },
            { value: 'finance',   label: '财务/投研' },
            { value: 'hr',        label: '人力资源' },
            { value: 'sales',     label: '销售/BD' },
          ],
        },
        {
          id: 'ai_match',
          title: '🤖 AI 匹配意愿',
          desc: '贵司是否愿意接入平台 AI 推荐候选人？',
          type: 'radio',
          options: [
            { value: 'full',     label: '完全接入，AI 筛选后直接联系候选人' },
            { value: 'suggest',  label: '接入，但需 HR 人工复审后决定' },
            { value: 'partial',  label: '部分接入（仅特定岗位使用）' },
            { value: 'no',       label: '暂不接入，保持传统招募流程' },
          ],
        },
        {
          id: 'data_open',
          title: '📤 数据开放意愿',
          desc: '贵司愿意向平台提供哪些数据，用于课程-岗位对标优化？（可多选）',
          type: 'checkbox',
          options: [
            { value: 'jd',         label: '岗位详细描述（JD）' },
            { value: 'skill_req',  label: '技能要求清单' },
            { value: 'feedback',   label: '实习生评价与表现反馈' },
            { value: 'convert',    label: '转正率数据' },
          ],
        },
      ],
    },
  },

  // ---- 显示问卷 ----
  show(user) {
    const survey = this._surveys[user.role];
    if (!survey) return; // platform 角色跳过

    let el = document.getElementById('surveyModal');
    if (!el) {
      el = document.createElement('div');
      el.id = 'surveyModal';
      document.body.appendChild(el);
    }

    el.innerHTML = this._renderModal(user, survey);
    el.style.display = 'block';
  },

  hide() {
    const el = document.getElementById('surveyModal');
    if (el) el.style.display = 'none';
  },

  // ---- 跳过问卷 ----
  skip(userId) {
    UsersDB.update(userId, { surveySkipped: true, surveySkippedAt: new Date().toISOString() });
    this.hide();
  },

  // ---- 提交问卷 ----
  submit(userId, role) {
    const answers = {};
    const survey = this._surveys[role];
    if (!survey) { this.hide(); return; }

    survey.sections.forEach(section => {
      if (section.type === 'checkbox') {
        answers[section.id] = Array.from(
          document.querySelectorAll(`input[name="${section.id}"]:checked`)
        ).map(el => el.value);
      } else if (section.type === 'radio') {
        const checked = document.querySelector(`input[name="${section.id}"]:checked`);
        answers[section.id] = checked ? checked.value : null;
      } else if (section.type === 'mixed') {
        answers[section.id] = {};
        section.fields.forEach(f => {
          if (f.type === 'checkbox_inline') {
            answers[section.id][f.id] = Array.from(
              document.querySelectorAll(`input[name="${section.id}_${f.id}"]:checked`)
            ).map(el => el.value);
          } else {
            const el = document.getElementById(`survey_${section.id}_${f.id}`);
            answers[section.id][f.id] = el ? el.value : '';
          }
        });
      }
    });

    // 保存到 UsersDB
    UsersDB.update(userId, {
      surveyAnswers: answers,
      surveyDone: true,
      surveyDoneAt: new Date().toISOString(),
    });

    // Mock模式直接完成；真实模式可调用 Api.post('/survey/submit', { role, answers })
    this.hide();

    if (typeof App !== 'undefined') {
      App.toast('问卷提交成功，AI 已收到你的信息！✓', 'success');

      // 学生角色：问卷提交后自动触发AI个性化推荐
      if (role === 'student' && typeof StudentApi !== 'undefined') {
        StudentApi.getAIMatchedJobs(answers).then(res => {
          if (res?.data && typeof DB !== 'undefined') {
            DB.student.recommendations = res.data;
            if (typeof StudentPortal !== 'undefined') StudentPortal.saveToLocalStorage();
            App.refresh();
            App.toast('AI已根据问卷答案更新岗位推荐！', 'success');
          }
        }).catch(() => {
          // 推荐更新失败不阻塞，静默处理
          console.log('[Survey] AI推荐更新暂不可用');
        });
      }
    }
  },

  // ---- 渲染弹窗 HTML ----
  _renderModal(user, survey) {
    const sectionsHtml = survey.sections.map((sec, idx) => `
      <div class="survey-section fade-in-up" style="animation-delay:${idx * 0.05}s">
        <div class="survey-section-title">${sec.title}</div>
        ${sec.desc ? `<div class="survey-section-desc">${sec.desc}</div>` : ''}
        ${this._renderSection(sec)}
      </div>
    `).join('');

    return `
      <div class="survey-overlay">
        <div class="survey-box">

          <!-- 头部问候 -->
          <div class="survey-header">
            <div class="survey-greeting">
              <span class="survey-wave">👋</span>
              <div>
                <div class="survey-hello">您好，<span style="color:var(--pri-500)">${user.name}</span>！</div>
                <div class="survey-sub">欢迎加入智链实习平台，完成以下简短问卷帮助 AI 更精准地为您服务</div>
              </div>
            </div>
            <div class="survey-meta">
              <span class="survey-badge">${survey.title}</span>
              <span style="font-size:12px;color:var(--gray-400)">约 2 分钟</span>
            </div>
          </div>

          <!-- 进度提示 -->
          <div class="survey-progress-bar">
            <div class="survey-progress-fill" id="surveyProgressFill" style="width:0%"></div>
          </div>

          <!-- 问卷主体（可滚动） -->
          <div class="survey-body" id="surveyBody" onscroll="SurveyModal._updateProgress()">
            ${sectionsHtml}
          </div>

          <!-- 底部操作 -->
          <div class="survey-footer">
            <button class="btn btn-secondary" style="height:38px;font-size:13px"
              onclick="SurveyModal.skip('${user.id}')">稍后再填</button>
            <button class="btn btn-primary" style="height:38px;font-size:13px;min-width:120px"
              onclick="SurveyModal.submit('${user.id}', '${user.role}')">✓ 提交问卷</button>
          </div>

        </div>
      </div>
    `;
  },

  // ---- 渲染各类型题目 ----
  _renderSection(sec) {
    if (sec.type === 'checkbox') {
      return `<div class="survey-options">${
        sec.options.map(opt => `
          <label class="survey-option">
            <input type="checkbox" name="${sec.id}" value="${opt.value}">
            <span>${opt.label}</span>
          </label>
        `).join('')
      }</div>`;
    }

    if (sec.type === 'radio') {
      return `<div class="survey-options">${
        sec.options.map(opt => `
          <label class="survey-option">
            <input type="radio" name="${sec.id}" value="${opt.value}">
            <span>${opt.label}</span>
          </label>
        `).join('')
      }</div>`;
    }

    if (sec.type === 'mixed') {
      return `<div class="survey-fields">${
        sec.fields.map(f => {
          if (f.type === 'text' || f.type === 'number') {
            return `
              <div class="survey-field">
                <label class="survey-field-label">${f.label}</label>
                <input class="form-input" type="${f.type}"
                  id="survey_${sec.id}_${f.id}"
                  placeholder="${f.placeholder || ''}">
              </div>`;
          }
          if (f.type === 'select') {
            return `
              <div class="survey-field">
                <label class="survey-field-label">${f.label}</label>
                <select class="form-input" id="survey_${sec.id}_${f.id}" style="cursor:pointer">
                  <option value="">请选择...</option>
                  ${f.options.map(o => `<option value="${o}">${o}</option>`).join('')}
                </select>
              </div>`;
          }
          if (f.type === 'checkbox_inline') {
            return `
              <div class="survey-field survey-field-full">
                <label class="survey-field-label">${f.label}</label>
                <div class="survey-options survey-options-sm">${
                  f.options.map(o => `
                    <label class="survey-option survey-option-sm">
                      <input type="checkbox" name="${sec.id}_${f.id}" value="${o}">
                      <span>${o}</span>
                    </label>`).join('')
                }</div>
              </div>`;
          }
          return '';
        }).join('')
      }</div>`;
    }

    return '';
  },

  // ---- 滚动进度条 ----
  _updateProgress() {
    const body = document.getElementById('surveyBody');
    const fill = document.getElementById('surveyProgressFill');
    if (!body || !fill) return;
    const pct = Math.min(100, (body.scrollTop / (body.scrollHeight - body.clientHeight)) * 100);
    fill.style.width = pct + '%';
  },
};
