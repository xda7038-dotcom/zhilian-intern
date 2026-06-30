-- =============================================
-- 智链实习 AI匹配平台 数据库设计
-- 设计理念：三类模型结构化存储 + DDD领域分层
-- =============================================

-- 启用字符集
SET NAMES utf8mb4;
SET CHARACTER SET utf8mb4;

-- =============================================
-- 一、基础业务表
-- =============================================

-- 学生基础信息 + 隐私授权配置
CREATE TABLE student_base (
    id              BIGINT PRIMARY KEY AUTO_INCREMENT COMMENT '学生ID',
    student_no      VARCHAR(20) UNIQUE NOT NULL COMMENT '学号',
    name            VARCHAR(50) NOT NULL COMMENT '姓名',
    name_masked     VARCHAR(50) COMMENT '脱敏姓名',
    school_id       BIGINT NOT NULL COMMENT '所属学校',
    major           VARCHAR(100) NOT NULL COMMENT '专业',
    grade           VARCHAR(20) NOT NULL COMMENT '年级（大一/大二/大三/大四）',
    gpa             DECIMAL(3,2) COMMENT 'GPA',
    phone           VARCHAR(20) COMMENT '手机号',
    phone_masked    VARCHAR(20) COMMENT '脱敏手机号',
    email           VARCHAR(100) COMMENT '邮箱',
    -- 隐私授权配置（对应前端隐私权限设置页）
    allow_company_view_score    TINYINT(1) DEFAULT 0 COMMENT '允许企业查看成绩单',
    allow_company_view_demand   TINYINT(1) DEFAULT 1 COMMENT '允许企业查看实习诉求',
    allow_company_view_info     TINYINT(1) DEFAULT 0 COMMENT '允许企业查看个人基础信息',
    allow_school_view_intern    TINYINT(1) DEFAULT 1 COMMENT '允许学校查看实习情况',
    privacy_version INT DEFAULT 1 COMMENT '隐私配置版本号（变更时递增）',
    -- 账户
    status          TINYINT DEFAULT 1 COMMENT '状态 1正常 0禁用',
    created_at      DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_school (school_id),
    INDEX idx_student_no (student_no)
) ENGINE=InnoDB COMMENT='学生基础信息与隐私授权';


-- 学生实习诉求
CREATE TABLE student_demand (
    id              BIGINT PRIMARY KEY AUTO_INCREMENT,
    student_id      BIGINT NOT NULL COMMENT '学生ID',
    -- 岗位/行业/城市诉求
    industry_pref   JSON COMMENT '意向行业列表 ["互联网","AI"]',
    position_pref   JSON COMMENT '意向岗位列表',
    city_pref       JSON COMMENT '意向城市列表',
    company_scale   JSON COMMENT '企业规模偏好列表',
    -- 时长诉求
    duration_type   VARCHAR(20) COMMENT '时长类型 total/stage/summer',
    duration_weeks  INT COMMENT '最短周数',
    period_pref     JSON COMMENT '时段偏好列表',
    -- 技能方向诉求
    skill_direction JSON COMMENT '希望学习的技能方向',
    need_cert       TINYINT(1) DEFAULT 0 COMMENT '是否需要实习证明',
    mentor_style    JSON COMMENT '指导方式偏好',
    other_demand    TEXT COMMENT '其他诉求',
    -- 版本管理
    version         INT DEFAULT 1 COMMENT '版本号',
    created_at      DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uk_student (student_id),
    INDEX idx_student_id (student_id)
) ENGINE=InnoDB COMMENT='学生实习诉求（岗位/行业/时长）';


-- 学生薪资待遇要求
CREATE TABLE student_salary_demand (
    id              BIGINT PRIMARY KEY AUTO_INCREMENT,
    student_id      BIGINT NOT NULL COMMENT '学生ID',
    need_salary     TINYINT(1) DEFAULT 1 COMMENT '是否需要工资',
    salary_min      INT COMMENT '期望最低日薪（元/天）',
    salary_max      INT COMMENT '期望最高日薪（0=不限）',
    need_meal       TINYINT(1) DEFAULT 0 COMMENT '是否需要餐饮补贴',
    need_housing    TINYINT(1) DEFAULT 0 COMMENT '是否需要住宿',
    need_insurance  TINYINT(1) DEFAULT 1 COMMENT '是否需要购买保险',
    other_welfare   TEXT COMMENT '其他待遇要求',
    created_at      DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uk_student (student_id)
) ENGINE=InnoDB COMMENT='学生薪资与待遇要求';


-- 学校基础信息
CREATE TABLE school_info (
    id              BIGINT PRIMARY KEY AUTO_INCREMENT,
    school_code     VARCHAR(30) UNIQUE NOT NULL COMMENT '学校代码',
    name            VARCHAR(100) NOT NULL COMMENT '学校名称',
    dept_name       VARCHAR(100) COMMENT '院系名称',
    province        VARCHAR(30),
    city            VARCHAR(30),
    contact_name    VARCHAR(50) COMMENT '对接老师',
    contact_phone   VARCHAR(20),
    status          TINYINT DEFAULT 1,
    created_at      DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB COMMENT='学校基础信息';


-- 校方招聘过滤规则
CREATE TABLE school_rule (
    id              BIGINT PRIMARY KEY AUTO_INCREMENT,
    school_id       BIGINT NOT NULL COMMENT '学校ID',
    filter_by_major TINYINT(1) DEFAULT 1 COMMENT '是否过滤专业不匹配岗位',
    cross_major_policy VARCHAR(20) DEFAULT 'partial' COMMENT '跨专业策略 none/partial/open',
    industry_blacklist JSON COMMENT '行业黑名单 ["博彩","烟草"]',
    industry_whitelist JSON COMMENT '行业白名单',
    keyword_blacklist JSON COMMENT '关键词黑名单',
    extra_rules     JSON COMMENT '其他规则扩展字段',
    version         INT DEFAULT 1,
    created_at      DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uk_school (school_id)
) ENGINE=InnoDB COMMENT='校方招聘过滤策略配置';


-- 校方课程信息
CREATE TABLE school_course (
    id              BIGINT PRIMARY KEY AUTO_INCREMENT,
    school_id       BIGINT NOT NULL COMMENT '学校ID',
    course_code     VARCHAR(30) NOT NULL COMMENT '课程代码',
    course_name     VARCHAR(100) NOT NULL COMMENT '课程名称',
    credits         DECIMAL(3,1) COMMENT '学分',
    course_level    VARCHAR(20) COMMENT '课程级别 core/elective',
    -- 知识点与技能映射
    knowledge_points JSON COMMENT '知识点列表',
    skill_tags      JSON COMMENT '对应技能标签',
    ability_desc    TEXT COMMENT '能力培养描述',
    ability_level   VARCHAR(20) COMMENT '能力级别 basic/intermediate/advanced',
    -- AI对标相关
    last_mapping_at DATETIME COMMENT '最后AI对标时间',
    mapping_version INT DEFAULT 0 COMMENT '对标版本号',
    status          TINYINT DEFAULT 1,
    created_at      DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uk_school_course (school_id, course_code),
    INDEX idx_school_id (school_id)
) ENGINE=InnoDB COMMENT='学校课程与知识点技能映射';


-- 企业基础信息
CREATE TABLE company_info (
    id              BIGINT PRIMARY KEY AUTO_INCREMENT,
    company_code    VARCHAR(30) UNIQUE NOT NULL COMMENT '企业代码',
    name            VARCHAR(100) NOT NULL COMMENT '企业名称',
    industry        VARCHAR(50) COMMENT '所属行业',
    scale           VARCHAR(30) COMMENT '企业规模 small/mid/large/xlarge',
    city            VARCHAR(30),
    logo_url        VARCHAR(255),
    description     TEXT COMMENT '企业简介',
    culture         TEXT COMMENT '企业文化',
    website         VARCHAR(255),
    hr_contact_name VARCHAR(50),
    hr_contact_phone VARCHAR(20),
    status          TINYINT DEFAULT 1,
    created_at      DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB COMMENT='企业基础信息';


-- 岗位信息（薪资、技能要求）
CREATE TABLE job_info (
    id              BIGINT PRIMARY KEY AUTO_INCREMENT,
    company_id      BIGINT NOT NULL COMMENT '企业ID',
    job_code        VARCHAR(30) UNIQUE NOT NULL COMMENT '岗位代码',
    title           VARCHAR(100) NOT NULL COMMENT '岗位名称',
    dept            VARCHAR(100) COMMENT '所属部门',
    job_type        VARCHAR(30) DEFAULT 'intern' COMMENT '岗位类型',
    city            VARCHAR(30) COMMENT '工作城市',
    headcount       INT DEFAULT 1 COMMENT '招募人数',
    -- 薪资
    salary_type     VARCHAR(20) DEFAULT 'daily' COMMENT '薪资类型 daily/monthly',
    salary_min      INT COMMENT '最低薪资',
    salary_max      INT COMMENT '最高薪资（0=面议）',
    welfare         JSON COMMENT '福利列表 ["提供餐饮","报销交通"]',
    -- 技能要求（结构化）
    skill_requirements JSON COMMENT '[{"name":"Python","required":true,"weight":9}]',
    -- 岗位描述
    job_desc        TEXT COMMENT '岗位职责描述',
    requirements    TEXT COMMENT '任职要求',
    growth_path     TEXT COMMENT '成长路径',
    -- 审核与上架
    status          VARCHAR(20) DEFAULT 'draft' COMMENT '状态 draft/pending/open/closed',
    publish_at      DATETIME COMMENT '上架时间',
    expire_at       DATETIME COMMENT '截止时间',
    -- AI生成
    portrait_json   JSON COMMENT 'AI生成的岗位画像JSON',
    portrait_at     DATETIME COMMENT '画像生成时间',
    created_at      DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_company (company_id),
    INDEX idx_status (status),
    INDEX idx_city (city)
) ENGINE=InnoDB COMMENT='岗位信息（薪资与技能要求）';


-- 岗位技能→校内课程对标关系
CREATE TABLE job_ability_mapping (
    id              BIGINT PRIMARY KEY AUTO_INCREMENT,
    job_id          BIGINT NOT NULL COMMENT '岗位ID',
    company_id      BIGINT NOT NULL,
    school_id       BIGINT NOT NULL COMMENT '对标学校',
    -- 对标关系
    job_skill       VARCHAR(100) NOT NULL COMMENT '企业技能名称',
    course_id       BIGINT COMMENT '对标课程ID',
    course_name     VARCHAR(100) COMMENT '对标课程名称',
    mapping_score   INT COMMENT '对标匹配分（0-100）',
    mapping_weight  DECIMAL(4,2) COMMENT '映射权重',
    -- AI计算
    ai_reason       TEXT COMMENT 'AI对标理由',
    ai_version      VARCHAR(20) COMMENT 'AI模型版本',
    computed_at     DATETIME COMMENT '计算时间',
    created_at      DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_job (job_id),
    INDEX idx_school (school_id)
) ENGINE=InnoDB COMMENT='企业技能到校内课程的AI对标映射关系';


-- 实习申请与审批
CREATE TABLE student_intern_audit (
    id              BIGINT PRIMARY KEY AUTO_INCREMENT,
    apply_no        VARCHAR(30) UNIQUE NOT NULL COMMENT '申请单号',
    student_id      BIGINT NOT NULL,
    job_id          BIGINT NOT NULL,
    company_id      BIGINT NOT NULL,
    school_id       BIGINT NOT NULL,
    -- 申请信息
    apply_date      DATE NOT NULL COMMENT '申请日期',
    plan_start_date DATE COMMENT '计划开始日期',
    plan_end_date   DATE COMMENT '计划结束日期',
    apply_reason    TEXT COMMENT '申请理由',
    -- AI匹配数据
    match_score     INT COMMENT 'AI匹配分',
    match_version   VARCHAR(20) COMMENT '匹配版本',
    -- 审批流程
    status          VARCHAR(20) DEFAULT 'pending' COMMENT '状态 pending/approved/rejected/ongoing/completed',
    school_auditor  BIGINT COMMENT '校方审批人ID',
    school_audit_at DATETIME COMMENT '校方审批时间',
    school_audit_remark TEXT COMMENT '审批备注',
    -- 实习进度
    actual_start    DATE,
    actual_end      DATE,
    intern_progress INT DEFAULT 0 COMMENT '实习进度0-100',
    -- 实习评价
    company_score   INT COMMENT '企业对学生评分（1-5）',
    company_comment TEXT,
    student_score   INT COMMENT '学生对企业评分（1-5）',
    student_comment TEXT,
    school_score    INT COMMENT '校方综合评分',
    created_at      DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_student (student_id),
    INDEX idx_job (job_id),
    INDEX idx_school (school_id),
    INDEX idx_status (status)
) ENGINE=InnoDB COMMENT='实习申请审批与进度跟踪';


-- =============================================
-- 二、AI模型专用表（三大模型）
-- =============================================

-- 学生基础模型（AI匹配数据源）
CREATE TABLE student_model (
    id              BIGINT PRIMARY KEY AUTO_INCREMENT,
    student_id      BIGINT UNIQUE NOT NULL COMMENT '学生ID',
    -- 模型核心数据
    skill_vector    JSON NOT NULL COMMENT '技能向量 [{"name":"Python","score":85,"source":"course"}]',
    demand_snapshot JSON NOT NULL COMMENT '诉求快照（来自student_demand）',
    welfare_snapshot JSON NOT NULL COMMENT '待遇要求快照（来自student_salary_demand）',
    privacy_snapshot JSON NOT NULL COMMENT '隐私配置快照（来自student_base）',
    -- 扩展偏好
    growth_pref     JSON COMMENT '成长偏好（导师风格/学习方式）',
    extra_features  JSON COMMENT '其他特征向量（扩展字段）',
    -- 质量与版本
    model_score     INT COMMENT '模型完整度评分（0-100）',
    version         INT DEFAULT 1 COMMENT '模型版本号',
    generated_at    DATETIME COMMENT '模型生成时间',
    prev_version_id BIGINT COMMENT '上一版本ID（用于回溯）',
    created_at      DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_student (student_id),
    INDEX idx_generated_at (generated_at)
) ENGINE=InnoDB COMMENT='学生基础模型（AI匹配核心数据源）';


-- 校方课程能力模型
CREATE TABLE school_ability_model (
    id              BIGINT PRIMARY KEY AUTO_INCREMENT,
    school_id       BIGINT NOT NULL COMMENT '学校ID',
    -- 能力模型数据
    course_ability_map JSON NOT NULL COMMENT '课程能力映射 [{"courseId":1,"skills":[...]}]',
    skill_coverage  JSON COMMENT '技能覆盖度 {"Python":88,"Java":75}',
    management_policy JSON COMMENT '管理策略摘要（来自school_rule）',
    -- 统计
    total_courses   INT COMMENT '总课程数',
    total_skills    INT COMMENT '覆盖技能数',
    model_score     INT COMMENT '模型完整度',
    version         INT DEFAULT 1,
    generated_at    DATETIME,
    created_at      DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uk_school (school_id),
    INDEX idx_generated_at (generated_at)
) ENGINE=InnoDB COMMENT='校方课程能力模型（AI对标数据源）';


-- 企业岗位需求模型
CREATE TABLE company_job_model (
    id              BIGINT PRIMARY KEY AUTO_INCREMENT,
    company_id      BIGINT NOT NULL COMMENT '企业ID',
    -- 岗位汇总数据
    job_skill_aggregate JSON NOT NULL COMMENT '岗位技能汇总 [{"skill":"Python","avgWeight":8.5}]',
    industry_tags   JSON COMMENT '行业标签',
    city_distribution JSON COMMENT '城市分布',
    welfare_summary JSON COMMENT '待遇汇总',
    -- 模型数据
    model_score     INT COMMENT '模型完整度',
    active_jobs     INT COMMENT '活跃岗位数',
    version         INT DEFAULT 1,
    generated_at    DATETIME,
    created_at      DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uk_company (company_id),
    INDEX idx_generated_at (generated_at)
) ENGINE=InnoDB COMMENT='企业岗位需求模型（AI匹配数据源）';


-- =============================================
-- 三、中间关联表
-- =============================================

-- 校企能力对标映射权重（AI计算结果）
CREATE TABLE ability_mapping (
    id              BIGINT PRIMARY KEY AUTO_INCREMENT,
    school_id       BIGINT NOT NULL,
    company_id      BIGINT NOT NULL,
    -- 对标维度
    skill_name      VARCHAR(100) NOT NULL COMMENT '企业技能名',
    school_course_ids JSON COMMENT '对标课程ID列表',
    -- 权重与分数
    mapping_weight  DECIMAL(5,4) COMMENT '映射权重（0-1）',
    coverage_score  INT COMMENT '能力覆盖分（0-100）',
    -- AI计算
    ai_model_ver    VARCHAR(20),
    computed_at     DATETIME,
    created_at      DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_school_company (school_id, company_id),
    INDEX idx_skill (skill_name)
) ENGINE=InnoDB COMMENT='校企能力对标映射关系（AI对标核心）';


-- =============================================
-- 四、AI匹配引擎结果表
-- =============================================

-- 匹配结果表
CREATE TABLE match_result (
    id              BIGINT PRIMARY KEY AUTO_INCREMENT,
    batch_no        VARCHAR(30) NOT NULL COMMENT '匹配批次号',
    student_id      BIGINT NOT NULL,
    job_id          BIGINT NOT NULL,
    company_id      BIGINT NOT NULL,
    -- 匹配分数（多维度）
    total_score     INT NOT NULL COMMENT '综合匹配分（0-100）',
    skill_score     INT COMMENT '技能维度得分',
    demand_score    INT COMMENT '诉求维度得分',
    location_score  INT COMMENT '地域维度得分',
    welfare_score   INT COMMENT '待遇维度得分',
    -- 匹配详情
    score_detail    JSON COMMENT '各维度详细评分JSON',
    recommend_reason TEXT COMMENT 'AI推荐理由',
    -- 权限检查
    privacy_passed  TINYINT(1) DEFAULT 1 COMMENT '是否通过隐私权限校验',
    school_rule_passed TINYINT(1) DEFAULT 1 COMMENT '是否通过校方规则校验',
    -- 结果状态
    status          VARCHAR(20) DEFAULT 'pending' COMMENT 'pending/shown/applied/expired',
    shown_at        DATETIME COMMENT '推送给学生时间',
    -- 版本
    model_version   VARCHAR(20) COMMENT '使用的模型版本',
    engine_version  VARCHAR(20) COMMENT '引擎版本',
    created_at      DATETIME DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_student (student_id),
    INDEX idx_job (job_id),
    INDEX idx_batch (batch_no),
    INDEX idx_total_score (total_score)
) ENGINE=InnoDB COMMENT='AI匹配结果（推荐岗位记录）';


-- =============================================
-- 五、反馈优化表
-- =============================================

-- 用户行为反馈
CREATE TABLE match_feedback (
    id              BIGINT PRIMARY KEY AUTO_INCREMENT,
    student_id      BIGINT NOT NULL,
    job_id          BIGINT NOT NULL,
    match_result_id BIGINT COMMENT '关联匹配结果ID',
    -- 行为类型
    action_type     VARCHAR(20) NOT NULL COMMENT 'view/apply/interview/offer/reject',
    action_at       DATETIME NOT NULL,
    -- 结果数据
    interview_result VARCHAR(20) COMMENT 'pass/fail/canceled',
    final_result    VARCHAR(20) COMMENT 'offer/reject/withdraw',
    feedback_score  INT COMMENT '学生主动评分（1-5）',
    feedback_text   TEXT,
    -- 参数
    weight_delta    JSON COMMENT 'AI计算的权重调整量',
    processed       TINYINT(1) DEFAULT 0 COMMENT '是否已被优化引擎处理',
    created_at      DATETIME DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_student (student_id),
    INDEX idx_job (job_id),
    INDEX idx_action_type (action_type),
    INDEX idx_processed (processed)
) ENGINE=InnoDB COMMENT='匹配反馈数据（用于优化引擎迭代）';


-- =============================================
-- 六、安全与日志表
-- =============================================

-- 数据访问日志
CREATE TABLE data_access_log (
    id              BIGINT PRIMARY KEY AUTO_INCREMENT,
    request_id      VARCHAR(50) COMMENT '请求追踪ID',
    -- 访问方
    accessor_type   VARCHAR(20) COMMENT 'student/school/company/platform/ai_engine',
    accessor_id     BIGINT COMMENT '访问者ID',
    -- 访问对象
    target_type     VARCHAR(30) COMMENT '访问的数据类型',
    target_id       BIGINT COMMENT '访问的数据ID',
    -- 权限结果
    permission_result VARCHAR(20) COMMENT 'allow/deny/mask（脱敏）',
    deny_reason     VARCHAR(100) COMMENT '拒绝原因',
    -- 请求信息
    api_path        VARCHAR(200),
    ip_address      VARCHAR(45),
    user_agent      VARCHAR(500),
    -- 脱敏处理
    data_masked     TINYINT(1) DEFAULT 0 COMMENT '是否做了脱敏处理',
    mask_fields     JSON COMMENT '被脱敏的字段列表',
    -- 时间
    accessed_at     DATETIME DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_accessor (accessor_type, accessor_id),
    INDEX idx_target (target_type, target_id),
    INDEX idx_accessed_at (accessed_at),
    INDEX idx_permission (permission_result)
) ENGINE=InnoDB COMMENT='数据访问日志（安全审计）';


-- 系统操作日志
CREATE TABLE operation_log (
    id              BIGINT PRIMARY KEY AUTO_INCREMENT,
    operator_type   VARCHAR(20) COMMENT '操作者类型',
    operator_id     BIGINT,
    operation       VARCHAR(50) COMMENT '操作类型',
    resource_type   VARCHAR(50),
    resource_id     BIGINT,
    before_data     JSON COMMENT '操作前数据',
    after_data      JSON COMMENT '操作后数据',
    result          VARCHAR(20) DEFAULT 'success',
    error_msg       TEXT,
    ip_address      VARCHAR(45),
    operated_at     DATETIME DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_operator (operator_type, operator_id),
    INDEX idx_operated_at (operated_at)
) ENGINE=InnoDB COMMENT='系统操作日志';


-- =============================================
-- 七、示例数据
-- =============================================

-- 插入示例学校
INSERT INTO school_info (school_code, name, dept_name, province, city) VALUES
('ECIT001', '华东科技大学', '计算机学院', '上海', '上海'),
('BJPU002', '北京理工大学', '信息学院', '北京', '北京');

-- 插入示例企业
INSERT INTO company_info (company_code, name, industry, scale, city) VALUES
('BYTEDANCE', '字节跳动', '互联网', 'xlarge', '北京'),
('TENCENT', '腾讯', '互联网', 'xlarge', '深圳'),
('ALIBABA', '阿里巴巴', '电商/云计算', 'xlarge', '杭州');

-- 插入示例校方规则
INSERT INTO school_rule (school_id, filter_by_major, cross_major_policy, industry_blacklist, industry_whitelist) VALUES
(1, 1, 'partial', '["博彩","烟草","贷款"]', '["互联网","人工智能","金融科技"]');
