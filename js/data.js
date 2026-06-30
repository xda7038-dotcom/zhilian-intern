// =============================================
// 模拟数据层 - 所有业务模型的Mock数据
// =============================================

const DB = {
  // ---- 学生数据 ----
  student: {
    name: '张晓宇', school: '华东科技大学', major: '计算机科学', grade: '大三',
    avatar: '张', gpa: 3.8, internCount: 1,
    privacy: {
      allowCompanyViewScore: true,
      allowCompanyViewDemand: true,
      allowCompanyViewInfo: false,
      allowSchoolViewIntern: true,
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
    name: '华东科技大学', dept: '计算机学院',
    rules: {
      filterByMajor: true,
      filterDispatch: '部分放宽',
      blacklist: ['博彩', '烟草', '贷款'],
      whitelist: ['互联网', '人工智能', '金融科技', '制造业'],
    },
    courses: [
      { id: 'c001', name: '数据结构与算法', credits: 4, skills: ['算法思维', '时间复杂度分析', '树/图结构'], level: '核心' },
      { id: 'c002', name: '操作系统', credits: 3, skills: ['进程管理', '内存管理', 'Linux操作'], level: '核心' },
      { id: 'c003', name: '数据库系统', credits: 3, skills: ['SQL', '数据库设计', '事务处理', 'MySQL'], level: '核心' },
      { id: 'c004', name: '机器学习', credits: 3, skills: ['监督学习', '深度学习', 'Python/sklearn'], level: '选修' },
      { id: 'c005', name: 'Web开发技术', credits: 2, skills: ['HTML/CSS', 'JavaScript', 'React', 'Node.js'], level: '选修' },
      { id: 'c006', name: '软件工程', credits: 3, skills: ['需求分析', '敏捷开发', 'Git', 'Spring Boot'], level: '核心' },
    ],
    internAudits: [
      { id: 'a001', student: '李明', studentId: 'S20210301', company: '字节跳动', position: '后端实习', applyDate: '2026-05-20', status: '待审批', matchScore: 91 },
      { id: 'a002', student: '王芳', studentId: 'S20210208', company: '腾讯', position: '前端实习', applyDate: '2026-05-21', status: '已通过', matchScore: 87 },
      { id: 'a003', student: '陈伟', studentId: 'S20210145', company: '阿里巴巴', position: '数据实习', applyDate: '2026-05-22', status: '待审批', matchScore: 79 },
      { id: 'a004', student: '赵琳', studentId: 'S20210366', company: '美团', position: '产品实习', applyDate: '2026-05-18', status: '实习中', matchScore: 83 },
      { id: 'a005', student: '孙浩', studentId: 'S20210422', company: '网易', position: 'Java实习', applyDate: '2026-05-15', status: '已完成', matchScore: 88 },
    ],
    stats: { total: 342, ongoing: 87, completed: 198, pending: 23, satisfaction: 4.3 }
  },

  // ---- 企业数据 ----
  company: {
    name: '字节跳动', industry: '互联网', scale: '超大型企业',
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
    candidates: [
      { id: 's001', name: '张晓宇', school: '华东科技大学', major: '计算机科学', grade: '大三', matchScore: 94, skills: ['Python', 'Java', 'MySQL'], status: '已推荐' },
      { id: 's002', name: '李明', school: '同济大学', major: '软件工程', grade: '大四', matchScore: 89, skills: ['Java', 'Spring', 'MySQL'], status: '已投递' },
      { id: 's003', name: '陈慧', school: '复旦大学', major: '数据科学', grade: '大三', matchScore: 86, skills: ['Python', '数据分析', 'R'], status: '面试中' },
      { id: 's004', name: '王浩', school: '浙江大学', major: '信息工程', grade: '大三', matchScore: 82, skills: ['Python', 'MySQL', '算法'], status: '已推荐' },
    ]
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
      { time: '08:23', type: 'match', msg: '学生张晓宇 ↔ 字节跳动后端岗位 匹配完成，得分94' },
      { time: '08:19', msg: '校方华东科技大学更新课程能力模型', type: 'school' },
      { time: '08:15', msg: '企业腾讯发布新岗位：数据分析实习（5人）', type: 'company' },
      { time: '08:10', msg: 'AI引擎完成第3批次匹配，共处理学生2847人', type: 'ai' },
      { time: '07:58', msg: '学生李明实习申请已通过校方审批', type: 'audit' },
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
