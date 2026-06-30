-- =============================================
-- 智链实习平台 - 用户表
-- 运行: mysql -u root < backend/sql/users.sql
-- =============================================

-- 创建数据库（如不存在）
CREATE DATABASE IF NOT EXISTS zhilian
  DEFAULT CHARACTER SET utf8mb4
  DEFAULT COLLATE utf8mb4_unicode_ci;

USE zhilian;

-- ---- 用户表 ----
CREATE TABLE IF NOT EXISTS users (
  id         VARCHAR(32)   NOT NULL COMMENT '用户ID (如 stu_001)',
  username   VARCHAR(50)   NOT NULL COMMENT '登录用户名',
  password   VARCHAR(120)  NOT NULL COMMENT 'bcrypt 加密密码',
  role       VARCHAR(20)   NOT NULL COMMENT '角色: student/school/company/platform',
  name       VARCHAR(80)   DEFAULT NULL COMMENT '显示名称',
  portal     VARCHAR(20)   NOT NULL COMMENT '所属端: student/school/company/platform',
  is_default TINYINT(1)    NOT NULL DEFAULT 0 COMMENT '1=系统默认账号(不可删)',
  created_at DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '注册时间',

  PRIMARY KEY (id),
  UNIQUE KEY uk_username (username),
  KEY idx_role (role)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='用户账户表';

-- ---- 默认账号（密码均为 123456）----
-- bcrypt hash: $2a$10$tpBOu7Q7tMIijNANjg.OtOO6z0Pkh747lclasuYGJfvgWbNctJrKS
INSERT INTO users (id, username, password, role, name, portal, is_default) VALUES
('stu_001', 'student',  '$2a$10$tpBOu7Q7tMIijNANjg.OtOO6z0Pkh747lclasuYGJfvgWbNctJrKS', 'student',  '学生用户',   'student',  1),
('sch_001', 'school',   '$2a$10$tpBOu7Q7tMIijNANjg.OtOO6z0Pkh747lclasuYGJfvgWbNctJrKS', 'school',   '教务管理员', 'school',   1),
('com_001', 'company',  '$2a$10$tpBOu7Q7tMIijNANjg.OtOO6z0Pkh747lclasuYGJfvgWbNctJrKS', 'company',  '企业HR',     'company',  1),
('plt_001', 'platform', '$2a$10$tpBOu7Q7tMIijNANjg.OtOO6z0Pkh747lclasuYGJfvgWbNctJrKS', 'platform', '运营管理员', 'platform', 1)
ON DUPLICATE KEY UPDATE username=VALUES(username);
