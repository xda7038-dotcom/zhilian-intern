-- =============================================
-- 智链平台 - 平台运营统计数据库
-- 独立于业务表，专门存储平台级统计数据
-- 用法: mysql -u root < backend/sql/platform_stats.sql
-- =============================================

CREATE DATABASE IF NOT EXISTS zhilian
  DEFAULT CHARACTER SET utf8mb4
  DEFAULT COLLATE utf8mb4_unicode_ci;

USE zhilian;

-- =============================================
-- 一、平台核心概览统计（单行存储，总是只有1条记录）
-- 对应截图: AI引擎运行中 / 今日匹配 127 次 / 成功率 76.4%
-- =============================================
DROP TABLE IF EXISTS platform_overview;
CREATE TABLE platform_overview (
    id              INT PRIMARY KEY AUTO_INCREMENT,
    -- 核心计数指标
    students        INT NOT NULL DEFAULT 0 COMMENT '注册学生总数',
    schools         INT NOT NULL DEFAULT 0 COMMENT '合作院校数',
    companies       INT NOT NULL DEFAULT 0 COMMENT '合作企业数',
    jobs            INT NOT NULL DEFAULT 0 COMMENT '在招岗位数',
    -- 匹配指标
    matches         INT NOT NULL DEFAULT 0 COMMENT '累计匹配总次数',
    success_rate    DECIMAL(5,2) NOT NULL DEFAULT 0.00 COMMENT '匹配成功率(%)',
    avg_match_score DECIMAL(5,2) NOT NULL DEFAULT 0.00 COMMENT '平均匹配分',
    today_matches   INT NOT NULL DEFAULT 0 COMMENT '今日匹配次数',
    -- AI 引擎状态（对应截图的绿色圆点）
    ai_engine_status VARCHAR(20) NOT NULL DEFAULT 'running' COMMENT '引擎状态: running/stopped/error/idle',
    ai_engine_last_active DATETIME COMMENT '引擎最后活跃时间',
    -- 统计时间戳
    stat_date       DATE NOT NULL COMMENT '统计日期(YYYY-MM-DD)',
    updated_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB COMMENT='平台核心统计概览（单行存储，id=1为当前数据）';

-- 插入初始数据（对应前端 DB.platform.overview）
INSERT INTO platform_overview (id, students, schools, companies, jobs, matches, success_rate, avg_match_score, today_matches, ai_engine_status, ai_engine_last_active, stat_date)
VALUES (
    1,
    12864,      -- 注册学生
    38,         -- 合作院校
    256,        -- 合作企业
    1042,       -- 在招岗位
    8931,       -- 总匹配次数
    76.40,      -- 成功率%
    82.30,      -- 平均匹配分
    127,        -- 今日匹配
    'running',  -- AI引擎运行中
    NOW(),      -- 最后活跃
    CURDATE()   -- 今天日期
) ON DUPLICATE KEY UPDATE id=id;


-- =============================================
-- 二、平台匹配趋势数据（按月存储，用于趋势图表）
-- 对应前端 DB.platform.matchTrend + Chart.js 图表
-- =============================================
DROP TABLE IF EXISTS platform_match_trend;
CREATE TABLE platform_match_trend (
    id              INT PRIMARY KEY AUTO_INCREMENT,
    stat_year       INT NOT NULL COMMENT '年份',
    stat_month      TINYINT NOT NULL COMMENT '月份(1-12)',
    total_matches   INT NOT NULL DEFAULT 0 COMMENT '当月总匹配次数',
    success_matches INT NOT NULL DEFAULT 0 COMMENT '当月成功匹配次数',
    success_rate    DECIMAL(5,2) GENERATED ALWAYS AS (
        CASE WHEN total_matches > 0 THEN ROUND(success_matches / total_matches * 100, 2) ELSE 0 END
    ) STORED COMMENT '自动计算的成功率',
    created_at      DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_year_month (stat_year, stat_month)
) ENGINE=InnoDB COMMENT='月度匹配趋势统计';

-- 初始种子数据（近6个月，对应前端 matchTrend）
INSERT INTO platform_match_trend (stat_year, stat_month, total_matches, success_matches) VALUES
    (2026, 1, 620, 420),
    (2026, 2, 780, 560),
    (2026, 3, 910, 700),
    (2026, 4, 1050, 820),
    (2026, 5, 1180, 940),
    (2026, 6, 1320, 1080)
ON DUPLICATE KEY UPDATE total_matches=VALUES(total_matches), success_matches=VALUES(success_matches);


-- =============================================
-- 三、行业分布统计
-- 对应前端 DB.platform.industryDist
-- =============================================
DROP TABLE IF EXISTS platform_industry_dist;
CREATE TABLE platform_industry_dist (
    id              INT PRIMARY KEY AUTO_INCREMENT,
    industry_name   VARCHAR(50) NOT NULL COMMENT '行业名称',
    percentage      DECIMAL(5,2) NOT NULL DEFAULT 0.00 COMMENT '占比(%)',
    job_count       INT NOT NULL DEFAULT 0 COMMENT '岗位数量',
    company_count   INT NOT NULL DEFAULT 0 COMMENT '企业数量',
    record_date     DATE NOT NULL COMMENT '统计日期',
    updated_at      DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    created_at      DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_industry_date (industry_name, record_date)
) ENGINE=InnoDB COMMENT='行业分布统计';

-- 初始种子数据
INSERT INTO platform_industry_dist (industry_name, percentage, job_count, company_count, record_date) VALUES
    ('互联网',     38.00, 396, 97),
    ('人工智能',   22.00, 229, 56),
    ('金融科技',   15.00, 156, 38),
    ('电商',       13.00, 135, 33),
    ('制造业',      7.00, 73, 18),
    ('其他',        5.00, 53, 14)
ON DUPLICATE KEY UPDATE percentage=VALUES(percentage);


-- =============================================
-- 四、匹配引擎配置参数
-- 对应前端 DB.platform.engineConfig + renderEngine() 页面
-- =============================================
DROP TABLE IF EXISTS platform_engine_config;
CREATE TABLE platform_engine_config (
    id              INT PRIMARY KEY AUTO_INCREMENT DEFAULT 1,
    -- 维度权重配置（总和应 = 100）
    skill_weight    TINYINT NOT NULL DEFAULT 40 COMMENT '技能匹配权重(%)',
    demand_weight   TINYINT NOT NULL DEFAULT 30 COMMENT '诉求匹配权重(%)',
    city_weight     TINYINT NOT NULL DEFAULT 15 COMMENT '地域偏好权重(%)',
    scale_weight    TINYINT NOT NULL DEFAULT 15 COMMENT '企业规模权重(%)',
    -- 引擎调度设置
    trigger_mode    VARCHAR(20) NOT NULL DEFAULT 'scheduled' COMMENT '触发模式: scheduled/realtime/manual',
    trigger_cron    VARCHAR(50) DEFAULT '0 7 * * *' COMMENT '定时触发Cron表达式',
    min_score       TINYINT NOT NULL DEFAULT 60 COMMENT '最低匹配分阈值(0-100)',
    max_recommend   TINYINT NOT NULL DEFAULT 10 COMMENT '每生最大推荐岗位数',
    -- 反馈优化
    feedback_optimize TINYINT(1) NOT NULL DEFAULT 1 COMMENT '是否启用反馈优化迭代',
    -- 版本与更新
    config_version  INT NOT NULL DEFAULT 1 COMMENT '配置版本号',
    updated_by      VARCHAR(50) COMMENT '最后更新人',
    updated_at      DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    created_at      DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB COMMENT='AI匹配引擎参数配置';

-- 初始种子数据
INSERT INTO platform_engine_config (id, skill_weight, demand_weight, city_weight, scale_weight, trigger_mode, min_score, max_recommend, feedback_optimize)
VALUES (1, 40, 30, 15, 15, 'scheduled', 60, 10, 1)
ON DUPLICATE KEY UPDATE id=id;


-- =============================================
-- 五、平台实时动态日志
-- 对应前端 sidebar "引擎状态"区域 + dashboard "实时动态"卡片
-- =============================================
DROP TABLE IF EXISTS platform_activity_log;
CREATE TABLE platform_activity_log (
    id              INT PRIMARY KEY AUTO_INCREMENT,
    log_time        DATETIME NOT NULL COMMENT '日志时间',
    log_type        VARCHAR(20) NOT NULL COMMENT '类型: match/school/company/ai/audit/security/system',
    message         TEXT NOT NULL COMMENT '日志内容摘要',
    detail          JSON COMMENT '详细数据(JSON)',
    operator_type   VARCHAR(20) COMMENT '操作者类型: student/school/company/platform/ai_engine/system',
    operator_id     BIGINT COMMENT '操作者ID',
    ip_address      VARCHAR(45) COMMENT '来源IP',
    created_at      DATETIME DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_log_time (log_time),
    INDEX idx_log_type (log_type),
    INDEX idx_created (created_at)
) ENGINE=InnoDB COMMENT='平台活动实时日志';

-- 初始种子数据（对应 recentLogs）
INSERT INTO platform_activity_log (log_time, log_type, message, operator_type) VALUES
    (CONCAT(CURDATE(), ' 08:23:11'), 'match',     '学生张晓宇 <-> 字节跳动后端岗位 匹配完成，得分94',           'ai_engine'),
    (CONCAT(CURDATE(), ' 08:19:44'), 'school',    '校方华东科技大学更新课程能力模型（软件工程课）',            'school'),
    (CONCAT(CURDATE(), ' 08:15:02'), 'company',   '企业腾讯发布新岗位：数据分析实习 x5',                     'company'),
    (CONCAT(CURDATE(), ' 08:10:23'), 'ai',        'AI引擎完成第3批次匹配，共处理学生2847人',                'ai_engine'),
    (CONCAT(CURDATE(), ' 07:58:30'), 'audit',     '学生李明实习申请已通过校方审批',                          'school'),
    (CONCAT(CURDATE(), ' 07:44:11'), 'security',  '数据安全层拦截异常访问请求 3次，已记录',                  'system');


-- =============================================
-- 六、平台安全告警
-- 对应前端 security 页面 + alerts API
-- =============================================
DROP TABLE IF EXISTS platform_alert;
CREATE TABLE platform_alert (
    id              INT PRIMARY KEY AUTO_INCREMENT,
    alert_time      DATETIME NOT NULL COMMENT '告警时间',
    alert_type      VARCHAR(30) NOT NULL COMMENT '告警类型: permission_exceeded/rate_limit/unauthorized_access/anomaly',
    severity        VARCHAR(10) NOT NULL DEFAULT 'warning' COMMENT '严重程度: info/warning/critical',
    source_ip       VARCHAR(45) COMMENT '来源IP',
    api_path        VARCHAR(200) COMMENT '访问接口',
    message         TEXT NOT NULL COMMENT '告警内容',
    status          VARCHAR(20) NOT NULL DEFAULT 'pending' COMMENT '状态: pending/resolved/dismissed',
    resolved_by     VARCHAR(50) COMMENT '处理人',
    resolved_at     DATETIME COMMENT '处理时间',
    resolve_remark  TEXT COMMENT '处理备注',
    created_at      DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_status (status),
    INDEX idx_alert_time (alert_time),
    INDEX idx_severity (severity)
) ENGINE=InnoDB COMMENT='平台安全异常告警';

-- 初始种子数据
INSERT INTO platform_alert (alert_time, alert_type, severity, source_ip, api_path, message, status) VALUES
    (CONCAT(CURDATE(), ' 08:10:23'), 'unauthorized_access', 'critical', '192.168.1.xx', '/api/student/score',  '权限不足：非授权用户尝试访问学生成绩', 'pending'),
    (CONCAT(CURDATE(), ' 07:44:11'), 'rate_limit',        'warning',   '10.0.0.xx',    '/api/student/list',   '频率超限：短时间内大量请求学生列表',   'pending'),
    (CONCAT(CURDATE(), ' 06:23:05'), 'unauthorized_access', 'critical', '172.16.x.xx',  '/api/match/result',   '越权访问：尝试获取全量匹配结果',         'pending');


-- =============================================
-- 完成！
-- =============================================
SELECT '✅ 平台统计数据库初始化完成!' AS result;
SELECT COUNT(*) AS '核心概览行数' FROM platform_overview;
SELECT COUNT(*) AS '趋势数据月数' FROM platform_match_trend;
SELECT COUNT(*) AS '行业分类数' FROM platform_industry_dist;
SELECT COUNT(*) AS '引擎配置项' FROM platform_engine_config;
SELECT COUNT(*) AS '活动日志条数' FROM platform_activity_log;
SELECT COUNT(*) AS '未处理告警' FROM platform_alert WHERE status = 'pending';
