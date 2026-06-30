// =============================================
// 模拟数据层 - 所有业务模型的Mock数据
// =============================================

// ---- 工具：从 UsersDB 同步真实用户数据 ----
const _DataSync = {
  // 学校池（用于为没有填写学校的用户随机分配）
  _schools: ['复旦大学', '同济大学', '上海交通大学', '浙江大学', '华东师范大学', '南京大学', '东南大学', '华中科技大学', '武汉大学', '中山大学', '四川大学', '西安交通大学'],
  // 专业池
  _majors: { '计算机科学': ['大三','大四'], '软件工程': ['大四'], '数据科学': ['大三'], '信息工程': ['大三','大四'], '人工智能': ['大三','大四'], '电子信息': ['大三'] },
  // 技能模板（按专业分配）
  _skillTemplates: {
    '计算机科学': [['Python','Java','MySQL','算法'],['Java','Spring Boot','MySQL','Redis'],['Python','MySQL','算法','C++']],
    '软件工程': [['Java','Spring','MySQL','Git'],['Java','Spring Boot','MySQL','Redis'],['Python','Java','Docker','K8s']],
    '数据科学': [['Python','数据分析','R','SQL','TensorFlow'],['Python','SQL','数据分析','机器学习'],['R','Python','统计学','SQL']],
    '信息工程': [['Python','MySQL','算法','通信原理'],['嵌入式开发','C/C++','Linux','Python'],['网络工程','Python','安全']],
    '人工智能': [['Python','TensorFlow','PyTorch','机器学习'],['深度学习','NLP','Python','算法']],
    '电子信息': [['电路设计','PCB','FPGA','MATLAB'],['信号处理','Python','嵌入式开发']],
  },
  // 经历模板
  _expTemplates: [
    '校ACM程序设计竞赛获奖',
    '校内创新项目组长',
    '1次互联网公司实习',
    '2个月后端开发实习',
    '参与开源社区项目贡献者',
    '校级数据竞赛一等奖',
    '3个月前端开发实习',
    '校算法竞赛银奖获得者',
    '课程设计优秀作品',
    '实验室科研项目助理',
  ],

  // 从 UsersDB 获取所有学生角色用户
  _getStudentUsers() {
    try {
      return (typeof UsersDB !== 'undefined' ? UsersDB.getAll() : []).filter(u => u.role === 'student');
    } catch(e) { return []; }
  },

  // 为单个学生用户生成简历数据
  _genResume(user, index) {
    const majorKeys = Object.keys(this._majors);
    const major = majorKeys[index % majorKeys.length];
    const grades = this._majors[major];
    const grade = grades[index % grades.length];
    const school = this._schools[index % this._schools.length];
    const gpa = (3.0 + Math.random() * 1.0).toFixed(1) * 1; // 3.0~4.0
    const skills = this._skillTemplates[major][index % this._skillTemplates[major].length];
    const exp = this._expTemplates[index % this._expTemplates.length];

    return {
      id: 'rs_' + user.id,
      studentId: user.id,
      studentName: user.name || user.username || '未命名',
      major, grade, gpa, skills,
      school,
      courses: this._genCourses(major),
      experience: exp,
      selfEvaluation: `${skills[0]}和${skills[1]}方向能力突出，有${exp}`,
      status: index % 3 === 2 ? '已筛选' : '待筛选',
    };
  },

  // 为企业端生成候选人数据
  _genCandidate(user, index) {
    const majorKeys = Object.keys(this._majors);
    const major = majorKeys[index % majorKeys.length];
    const grades = this._majors[major];
    const grade = grades[index % grades.length];
    const school = this._schools[(index + 3) % this._schools.length];
    const skills = this._skillTemplates[major][index % this._skillTemplates[major].length];
    const statuses = ['已推荐', '已投递', '面试中', '已录用'];
    const status = statuses[index % statuses.length];
    const matchScore = Math.max(60, 95 - index * 4);

    return {
      id: 'c_' + user.id,
      name: user.name || user.username || '未命名',
      school, major, grade,
      matchScore, skills, status,
    };
  },

  // 生成课程成绩
  _genCourses(major) {
    const courseMap = {
      '计算机科学': [{ name:'数据结构与算法', score: 85+Math.floor(Math.random()*15) }, { name:'操作系统', score:75+Math.floor(Math.random()*20) }, { name:'软件工程', score:80+Math.floor(Math.random()*18) }],
      '软件工程': [{ name:'软件工程', score:88+Math.floor(Math.random()*12) }, { name:'数据库系统', score:82+Math.floor(Math.random()*16) }, { name:'操作系统', score:78+Math.floor(Math.random()*18) }],
      '数据科学': [{ name:'机器学习', score:75+Math.floor(Math.random()*22) }, { name:'数据库系统', score:80+Math.floor(Math.random()*16) }, { name:'统计学', score:82+Math.floor(Math.random()*14) }],
      '信息工程': [{ name:'数据库系统', score:78+Math.floor(Math.random()*18) }, { name:'Web开发技术', score:75+Math.floor(Math.random()*20) }, { name:'计算机网络', score:80+Math.floor(Math.random()*16) }],
      '人工智能': [{ name:'机器学习', score:85+Math.floor(Math.random()*14) }, { name:'深度学习', score:78+Math.floor(Math.random()*18) }, { name:'算法分析', score:82+Math.floor(Math.random()*14) }],
      '电子信息': [{ name:'信号与系统', score:78+Math.floor(Math.random()*18) }, { name:'数字逻辑', score:82+Math.floor(Math.random()*14) }, { name:'嵌入式系统', score:75+Math.floor(Math.random()*20) }],
    };
    return courseMap[major] || courseMap['计算机科学'];
  },

  // ---- 主入口：同步所有数据源 ----
  syncAll() {
    const students = this._getStudentUsers();

    // 如果没有真实学生用户，返回 null（保持原始 Mock 数据不变）
    if (students.length === 0) return false;

    // --- 生成校方简历筛选数据 ---
    DB.school.resumeScreening.resumes = students.map((u, i) => this._genResume(u, i));

    // --- 校方实习审批 ---
    DB.school.internAudits = students.slice(0, Math.min(students.length, 5)).map((u, i) => ({
      id: 'a_' + u.id, student: u.name || u.username, studentId: u.id,
      company: ['字节跳动','腾讯','阿里巴巴','美团','网易','京东'][i%6],
      position: ['后端实习','前端实习','数据实习','产品实习','Java实习','算法实习'][i%6],
      applyDate: `2026-05-${15+i}`, status: ['待审批','已通过','待审批','实习中','已完成'][i%5],
      matchScore: Math.max(70, 92-i*3),
    }));

    // --- 学生成绩记录 ---
    DB.school.studentGrades = [];
    students.forEach((u, ui) => {
      const r = DB.school.resumeScreening.resumes[ui];
      if (!r) return;
      (r.courses || []).forEach(c => {
        DB.school.studentGrades.push({
          id: 'g_' + u.id + '_' + c.name, studentId: u.id, studentName: r.studentName,
          courseId: 'c' + String(100+ui), courseName: c.name,
          score: c.score, semester: '2026春', credits: 3,
        });
      });
    });

    // --- 企业端候选人列表 ---
    DB.company.candidates = students.map((u, i) => this._genCandidate(u, i));

    // --- 企业端简历筛选 ---
    DB.company.resumeScreening.resumes = students.map((u, i) => {
      const r = this._genResume(u, i);
      return Object.assign({
        id: 'crs_' + u.id,
        candidateName: r.studentName,
        applyJob: 'j001',
        applyDate: `2026-06-${String(1+i).padStart(2,'0')}`,
      }, r);
    });

    // --- 平台日志（使用真实用户名）---
    if (students.length > 0) {
      const s0 = students[0].name || students[0].username;
      const s1 = students[Math.min(1, students.length-1)].name || students[Math.min(1, students.length-1)].username;
      DB.platform.recentLogs = [
        { time: '08:23', type: 'match', msg: `学生 ${s0} ↔ 字节跳动后端岗位 匹配完成，得分94` },
        { time: '08:19', type: 'school', msg: `校方更新课程能力模型` },
        { time: '08:15', type: 'company', msg: `企业发布新岗位：数据分析实习（5人）` },
        { time: '08:10', type: 'ai', msg: `AI引擎完成第3批次匹配，共处理学生${12864}人` },
        { time: '07:58', type: 'audit', msg: students.length>1 ? `学生 ${s1} 实习申请已通过校方审批` : '最新实习申请已通过校方审批' },
        { time: '07:44', type: 'security', msg: '数据安全层拦截异常访问请求 3 次，已记录' },
      ];
    }

    // --- 更新当前登录用户的相关信息 ---
    if (Auth.currentUser) {
      const u = Auth.currentUser;
      const uname = u.name || u.username || '';
      if (u.role === 'student') {
        DB.student.name = uname;
      } else if (u.role === 'school') {
        DB.school.name = uname || '学校管理后台';
        DB.school.dept = '';
      } else if (u.role === 'company') {
        DB.company.name = uname || '企业';
        DB.company.industry = '';
        DB.company.scale = '';
      }
    }

    return true;
  }
};

const DB = {
  // ---- 学生数据（默认值，会被 _DataSync.syncAll 覆盖）----
  student: {
    name: '', school: '', major: '', grade: '',
    avatar: '', gpa: 3.5, internCount: 0,
    privacy: {
      allowCompanyViewScore: true,
      allowCompanyViewDemand: true,
      allowCompanyViewInfo: false,
      allowSchoolViewIntern: true,
    },
    grades: [
      { courseId: 'c001', courseName: '数据结构与算法', score: 92, semester: '2025秋', credits: 4 },
      { courseId: 'c002', courseName: '操作系统', score: 85, semester: '2025秋', credits: 3 },
      { courseId: 'c003', courseName: '数据库系统', score: 95, semester: '2026春', credits: 3 },
      { courseId: 'c004', courseName: '机器学习', score: 78, semester: '2026春', credits: 3 },
      { courseId: 'c005', courseName: 'Web开发技术', score: 70, semester: '2026春', credits: 2 },
      { courseId: 'c006', courseName: '软件工程', score: 88, semester: '2025秋', credits: 3 },
    ],
    salaryTrends: {
      '后端开发实习生': {
        national: { labels: ['2025Q1','2025Q2','2025Q3','2025Q4','2026Q1','2026Q2'], data: [220,240,260,280,290,300] },
        cities: [{ city: '上海', avg: 300 }, { city: '北京', avg: 280 }, { city: '杭州', avg: 260 }, { city: '深圳', avg: 270 }, { city: '广州', avg: 220 }],
      },
      '数据分析实习生': {
        national: { labels: ['2025Q1','2025Q2','2025Q3','2025Q4','2026Q1','2026Q2'], data: [200,230,250,260,270,280] },
        cities: [{ city: '北京', avg: 280 }, { city: '上海', avg: 270 }, { city: '杭州', avg: 240 }, { city: '深圳', avg: 250 }, { city: '成都', avg: 180 }],
      },
      '算法工程师实习': {
        national: { labels: ['2025Q1','2025Q2','2025Q3','2025Q4','2026Q1','2026Q2'], data: [280,300,320,330,340,350] },
        cities: [{ city: '杭州', avg: 350 }, { city: '上海', avg: 330 }, { city: '北京', avg: 320 }, { city: '深圳', avg: 310 }, { city: '广州', avg: 260 }],
      },
      'Java后端实习': {
        national: { labels: ['2025Q1','2025Q2','2025Q3','2025Q4','2026Q1','2026Q2'], data: [180,200,220,240,250,260] },
        cities: [{ city: '上海', avg: 260 }, { city: '北京', avg: 250 }, { city: '杭州', avg: 230 }, { city: '深圳', avg: 240 }, { city: '南京', avg: 200 }],
      },
      '数据研发实习': {
        national: { labels: ['2025Q1','2025Q2','2025Q3','2025Q4','2026Q1','2026Q2'], data: [210,230,250,270,280,290] },
        cities: [{ city: '北京', avg: 290 }, { city: '上海', avg: 280 }, { city: '杭州', avg: 250 }, { city: '深圳', avg: 260 }],
      },
      '前端开发实习': {
        national: { labels: ['2025Q1','2025Q2','2025Q3','2025Q4','2026Q1','2026Q2'], data: [160,180,200,220,230,240] },
        cities: [{ city: '杭州', avg: 240 }, { city: '上海', avg: 230 }, { city: '北京', avg: 220 }, { city: '深圳', avg: 210 }],
      },
    },
    model: {
      skills: [
        { name: 'Python', level: 85 }, { name: 'Java', level: 72 },
        { name: '数据分析', level: 78 }, { name: 'MySQL', level: 65 },
        { name: '机器学习', level: 60 }, { name: 'React', level: 55 },
      ],
      demand: {
        industries: ['互联网', '人工智能', '金融科技'],
        positions: ['后端开发', '数据分析师', '算法工程师'],
        cities: ['上海', '北京', '杭州'],
        scale: ['大型企业', '中型企业'],
        duration: '总时长', weeks: 12,
        salary: true, meal: true, housing: false, insurance: true,
      }
    },
    recommendations: [
      { id: 'j001', title: '后端开发实习生', company: '字节跳动', logo: '字', industry: '互联网', city: '上海', salary: '300元/天', match: 94, tags: ['Python', 'Java', 'MySQL'], duration: '12周', headcount: 3, status: 'open', postDate: '2026-06-01' },
      { id: 'j002', title: '数据分析实习生', company: '腾讯', logo: '腾', industry: '互联网', city: '北京', salary: '280元/天', match: 88, tags: ['Python', '数据分析', 'SQL'], duration: '16周', headcount: 5, status: 'open', postDate: '2026-06-03' },
      { id: 'j003', title: '算法工程师实习', company: '蚂蚁集团', logo: '蚂', industry: '金融科技', city: '杭州', salary: '350元/天', match: 82, tags: ['机器学习', 'Python', '算法'], duration: '12周', headcount: 2, status: 'open', postDate: '2026-05-28' },
      { id: 'j004', title: 'Java后端实习', company: '美团', logo: '美', industry: '互联网', city: '上海', salary: '260元/天', match: 76, tags: ['Java', 'Spring', 'MySQL'], duration: '8周', headcount: 4, status: 'open', postDate: '2026-06-05' },
      { id: 'j005', title: '数据研发实习', company: '京东', logo: '京', industry: '电商', city: '北京', salary: '290元/天', match: 71, tags: ['大数据', 'Spark', 'Python'], duration: '12周', headcount: 3, status: 'open', postDate: '2026-06-04' },
      { id: 'j006', title: '前端开发实习', company: '网易', logo: '网', industry: '互联网', city: '杭州', salary: '240元/天', match: 65, tags: ['React', 'Vue', 'JS'], duration: '10周', headcount: 2, status: 'open', postDate: '2026-06-06' },
    ]
  },

  // ---- 校方数据 ----
  school: {
    name: '', dept: '',
    rules: {
      filterByMajor: true,
      filterDispatch: '部分放宽',
      blacklist: ['博彩', '烟草', '贷款'],
      whitelist: ['互联网', '人工智能', '金融科技', '制造业'],
      safetyKeywords: ['提供住宿', '提供吃食', '封闭管理'],
    },
    courses: [
      { id: 'c001', name: '数据结构与算法', credits: 4, skills: ['算法思维', '时间复杂度分析', '树/图结构'], level: '核心' },
      { id: 'c002', name: '操作系统', credits: 3, skills: ['进程管理', '内存管理', 'Linux操作'], level: '核心' },
      { id: 'c003', name: '数据库系统', credits: 3, skills: ['SQL', '数据库设计', '事务处理', 'MySQL'], level: '核心' },
      { id: 'c004', name: '机器学习', credits: 3, skills: ['监督学习', '深度学习', 'Python/sklearn'], level: '选修' },
      { id: 'c005', name: 'Web开发技术', credits: 2, skills: ['HTML/CSS', 'JavaScript', 'React', 'Node.js'], level: '选修' },
      { id: 'c006', name: '软件工程', credits: 3, skills: ['需求分析', '敏捷开发', 'Git', 'Spring Boot'], level: '核心' },
    ],
    internAudits: [],
    stats: { total: 342, ongoing: 87, completed: 198, pending: 23, satisfaction: 4.3 },
    studentGrades: [],
    jobReviews: [
      { id: 'jr001', jobId: 'j001', companyName: '字节跳动', jobTitle: '后端开发实习生', city: '上海', salary: '300元/天', submitDate: '2026-06-01', status: '审核中', reviewNote: '' },
      { id: 'jr002', jobId: 'j002', companyName: '字节跳动', jobTitle: '数据分析实习生', city: '北京', salary: '280元/天', submitDate: '2026-06-03', status: '审核中', reviewNote: '' },
    ],
    approvedJobs: ['j001'],  // 已通过审核的岗位ID列表
    gradeSettings: { allowStudentView: true },
    resumeScreening: {
      resumes: [],          // 由 _DataSync.syncAll() 从 UsersDB 动态生成
      screeningResults: [],  // 由 AI 筛选后动态填充
      screeningSettings: {
        autoScreenOnApply: false,
        minRecommendScore: 70,
        screeningModel: 'skill-experience-course',
      }
    },
    // 学生入职状态记录
    studentPlacements: [
      { id: 'p001', studentId: 'S20210301', studentName: '张同学', school: '复旦大学', major: '计算机科学',
        company: '字节跳动', position: '后端开发实习生', department: '技术部',
        onboardDate: '2026-06-15', duration: '12周', salary: '300元/天',
        status: '在职', safetyScore: 85, safetyDetail: { housing: true, meals: true, closedMgmt: false },
        workAddress: '上海市浦东新区张江高科技园区', contactPerson: 'HR-李经理', contactPhone: '138****5678',
        jobDesc: '参与公司核心业务后端系统开发，使用Python/Java实现API服务，参与微服务架构设计与优化',
        safetyCheckDate: '2026-06-10' },
      { id: 'p002', studentId: 'S20210302', studentName: '李同学', school: '复旦大学', major: '软件工程',
        company: '腾讯', position: '数据分析实习生', department: '数据平台部',
        onboardDate: '2026-06-20', duration: '16周', salary: '280元/天',
        status: '在职', safetyScore: 70, safetyDetail: { housing: false, meals: true, closedMgmt: false },
        workAddress: '北京市海淀区中关村', contactPerson: 'HR-王经理', contactPhone: '139****1234',
        jobDesc: '协助数据团队完成数据分析与可视化项目，使用Python进行数据挖掘和报表开发',
        safetyCheckDate: '2026-06-15' },
      { id: 'p003', studentId: 'S20210305', studentName: '王同学', school: '复旦大学', major: '人工智能',
        company: '蚂蚁集团', position: '算法工程师实习', department: 'AI研究院',
        onboardDate: '2026-06-01', duration: '12周', salary: '350元/天',
        status: '在职', safetyScore: 92, safetyDetail: { housing: true, meals: true, closedMgmt: true },
        workAddress: '杭州市西湖区西溪路', contactPerson: 'HR-赵经理', contactPhone: '137****9012',
        jobDesc: '参与推荐算法优化项目，负责特征工程和模型训练，产出算法方案报告',
        safetyCheckDate: '2026-05-28' },
      { id: 'p004', studentId: 'S20210288', studentName: '赵同学', school: '复旦大学', major: '软件工程',
        company: '美团', position: 'Java后端实习', department: '到店事业群',
        onboardDate: '2026-06-18', duration: '8周', salary: '260元/天',
        status: '在职', safetyScore: 65, safetyDetail: { housing: false, meals: false, closedMgmt: false },
        workAddress: '上海市长宁区', contactPerson: 'HR-陈经理', contactPhone: '136****3456',
        jobDesc: '参与到店业务后端服务开发，使用Java/Spring Boot实现业务功能',
        safetyCheckDate: '2026-06-12' },
      { id: 'p005', studentId: 'S20210310', studentName: '刘同学', school: '复旦大学', major: '数据科学',
        company: '京东', position: '数据研发实习', department: '数据中台',
        onboardDate: '2026-06-22', duration: '12周', salary: '290元/天',
        status: '待入职', safetyScore: 78, safetyDetail: { housing: true, meals: false, closedMgmt: false },
        workAddress: '北京市亦庄经济开发区', contactPerson: 'HR-孙经理', contactPhone: '135****7890',
        jobDesc: '参与数据中台建设，使用Spark进行大数据处理和ETL开发',
        safetyCheckDate: '2026-06-18' },
      { id: 'p006', studentId: 'S20210315', studentName: '陈同学', school: '复旦大学', major: '电子信息',
        company: '网易', position: '前端开发实习', department: '游戏事业部',
        onboardDate: '2026-06-08', duration: '10周', salary: '240元/天',
        status: '在职', safetyScore: 82, safetyDetail: { housing: true, meals: true, closedMgmt: false },
        workAddress: '杭州市滨江区', contactPerson: 'HR-周经理', contactPhone: '134****2345',
        jobDesc: '参与游戏平台前端开发，使用React和TypeScript构建用户界面',
        safetyCheckDate: '2026-06-05' },
    ],
  },

  // ---- 企业数据 ----
  company: {
    name: '', industry: '', scale: '',
    jobDrafts: [],
    postedJobs: [
      { id: 'pj001', jobId: 'j001', title: '后端开发实习生', dept: '技术部', city: '上海', salary: '300元/天', description: '参与公司核心业务后端系统开发，使用Python/Java实现API服务', requirements: ['熟悉Python或Java', '了解数据库基础知识', '有良好编码习惯'], benefits: ['餐补', '弹性工作', '转正机会'], workAddress: '上海市浦东新区', workType: '全职实习', education: '本科及以上', duration: '12周', headcount: 3, skills: ['Python','Java','MySQL'], submitDate: '2026-06-01', reviewStatus: '审核中' },
      { id: 'pj002', jobId: 'j002', title: '数据分析实习生', dept: '数据平台部', city: '北京', salary: '280元/天', description: '协助数据团队完成数据分析与可视化项目，使用Python进行数据挖掘', requirements: ['掌握Python基础', '熟悉SQL查询', '了解统计学基础'], benefits: ['餐补', '住宿补贴', '带薪假期'], workAddress: '北京市海淀区', workType: '全职实习', education: '本科及以上', duration: '16周', headcount: 5, skills: ['Python','SQL','数据分析'], submitDate: '2026-06-03', reviewStatus: '审核中' },
    ],
    jobs: [
      { id: 'j001', title: '后端开发实习生', dept: '技术部', city: '上海', salary: '300元/天', status: '招募中', applied: 28, matched: 12, headcount: 3,
        skills: [
          { name: 'Python', required: true, weight: 9 }, { name: 'Java', required: true, weight: 8 },
          { name: 'MySQL', required: true, weight: 7 }, { name: 'Redis', required: false, weight: 5 },
          { name: '算法', required: false, weight: 6 },
        ],
        courseMapping: [
          { skill: 'Python', course: '机器学习/数据分析课', score: 92 },
          { skill: 'Java', course: '软件工程课程', score: 88 },
          { skill: 'MySQL', course: '数据库系统', score: 95 },
        ]
      },
      { id: 'j002', title: '数据分析实习生', dept: '数据平台部', city: '北京', salary: '280元/天', status: '招募中', applied: 41, matched: 18, headcount: 5,
        skills: [
          { name: 'Python', required: true, weight: 9 }, { name: 'SQL', required: true, weight: 9 },
          { name: '数据可视化', required: false, weight: 6 }, { name: '统计学', required: false, weight: 7 },
        ],
        courseMapping: [
          { skill: 'Python', course: '机器学习', score: 90 },
          { skill: 'SQL', course: '数据库系统', score: 95 },
        ]
      },
    ],
    candidates: [],           // 由 _DataSync.syncAll() 从 UsersDB 动态生成
    resumeScreening: {
      resumes: [],            // 由 _DataSync.syncAll() 从 UsersDB 动态生成
      screeningResults: [
        { id: 'csr001', resumeId: 'crs003', jobId: 'j002', overallScore: 88, skillMatch: { matched: ['Python', 'SQL', '数据分析'], missing: ['数据可视化'], extra: ['TensorFlow', 'R'] }, experienceScore: 60, aiSummary: '数据分析核心技能匹配度高，Python和SQL能力突出。缺少数据可视化经验，但TensorFlow和R是加分项。', aiRecommendation: '推荐面试', screenedAt: '2026-06-08' },
        { id: 'csr002', resumeId: 'crs004', jobId: 'j001', overallScore: 75, skillMatch: { matched: ['Python', 'MySQL', '算法'], missing: ['Java', 'Redis'], extra: ['C++'] }, experienceScore: 50, aiSummary: '算法和Python能力好，但缺少Java和Redis经验。建议作为备选候选人。', aiRecommendation: '备选', screenedAt: '2026-06-08' },
      ],
    }
  },

  // ---- 平台数据 ----
  platform: {
    overview: {
      students: 12864, schools: 38, companies: 256, jobs: 1042,
      matches: 8931, successRate: 76.4, avgMatchScore: 82.3,
      todayMatches: 127,
    },
    matchTrend: {
      labels: ['1月', '2月', '3月', '4月', '5月', '6月'],
      data: [620, 780, 910, 1050, 1180, 1320],
      success: [420, 560, 700, 820, 940, 1080],
    },
    industryDist: [
      { name: '互联网', value: 38 },
      { name: '人工智能', value: 22 },
      { name: '金融科技', value: 15 },
      { name: '电商', value: 13 },
      { name: '制造业', value: 7 },
      { name: '其他', value: 5 },
    ],
    recentLogs: [
      { time: '08:23', type: 'match', msg: 'AI引擎完成批次匹配，共匹配 127 人' },
      { time: '08:19', msg: '校方更新课程能力模型', type: 'school' },
      { time: '08:15', msg: '企业发布新岗位：数据分析实习（5人）', type: 'company' },
      { time: '08:10', msg: 'AI引擎完成第3批次匹配，共处理学生2847人', type: 'ai' },
      { time: '07:58', msg: '最新实习申请已通过校方审批', type: 'audit' },
      { time: '07:44', msg: '数据安全层拦截异常访问请求 3次，已记录', type: 'security' },
    ],
    engineConfig: {
      skillWeight:    40,
      demandWeight:   30,
      cityWeight:     15,
      scaleWeight:    15,
      triggerMode:    '定时触发',
      minScore:       60,
      maxRecommend:   10,
      feedbackOptimize: true,
    }
  }
};
