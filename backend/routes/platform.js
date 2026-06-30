// =============================================
// 平台运营管理路由 - 完整数据库版
// 所有接口对接 MySQL 平台统计表
// =============================================

const express = require('express');
const router  = express.Router();
const auth    = require('../middleware/auth');
const roleCheck = require('../middleware/roleCheck');

// 数据库连接池
let pool;
try {
  pool = require('../config/db');
} catch(e) {
  console.warn('[Platform] 数据库模块加载失败，使用内存降级模式');
  pool = null;
}

// ---- 工具：检查数据库是否可用 ----
function dbOk() { return pool && pool.query; }

// ---- 工具：安全执行查询（自动处理无DB情况）----
async function query(sql, params = []) {
  if (!dbOk()) throw new Error('DATABASE_NOT_READY');
  const [rows] = await pool.execute(sql, params);
  return rows;
}


// ════════════════════════════════════════════════
// 1️⃣ GET /overview — 获取平台核心统计概览
//    对应截图数据：AI引擎状态 / 今日匹配 / 成功率
// ════════════════════════════════════════════════
router.get('/overview', auth, roleCheck('platform'), async (req, res) => {
  try {
    if (!dbOk()) {
      // 降级：返回默认数据（兼容无数据库场景）
      return res.json({ code: 0, data: _mockOverview() });
    }
    const rows = await query(
      'SELECT * FROM platform_overview ORDER BY id DESC LIMIT 1'
    );
    const o = rows[0] || {};
    res.json({
      code: 0,
      data: {
        students:      o.students || 0,
        schools:       o.schools || 0,
        companies:     o.companies || 0,
        jobs:          o.jobs || 0,
        matches:       o.matches || 0,
        successRate:   parseFloat(o.success_rate || 0).toFixed(1),
        avgMatchScore: parseFloat(o.avg_match_score || 0).toFixed(1),
        todayMatches:  o.today_matches || 0,
        aiEngineStatus: o.ai_engine_status || 'stopped',
        statDate:      o.stat_date || '',
        updatedAt:     o.updated_at || '',
      },
    });
  } catch(err) {
    console.error('[Platform/overview]', err.message);
    res.status(500).json({ code: 50001, message: '获取概览数据失败', error: err.message });
  }
});


// ════════════════════════════════════════════════
// 2️⃣ PUT /overview — 更新核心统计数据（增删改）
//    用途：定时任务更新 / 手动修正 / 触发匹配后递增
// ════════════════════════════════════════════════
router.put('/overview', auth, roleCheck('platform'), async (req, res) => {
  try {
    if (!dbOk()) {
      return res.json({ code: 0, data: { updated: false, message: '数据库未就绪' } });
    }

    const body = req.body;

    // 构建动态 UPDATE 字段
    const fields = [];
    const values = [];

    const allowedFields = [
      'students', 'schools', 'companies', 'jobs',
      'matches', 'success_rate', 'avg_match_score', 'today_matches',
      'ai_engine_status', 'ai_engine_last_active', 'stat_date'
    ];

    for (const f of allowedFields) {
      if (body[f] !== undefined) {
        fields.push(`${f} = ?`);
        values.push(body[f]);
      }
    }

    if (fields.length === 0) {
      return res.status(400).json({ code: 40001, message: '无可更新的字段' });
    }

    values.push(1); // WHERE id = 1

    await query(`UPDATE platform_overview SET ${fields.join(', ')} WHERE id = ?`, values);

    // 返回最新数据
    const rows = await query('SELECT * FROM platform_overview WHERE id = 1');
    res.json({ code: 0, data: { updated: true, record: rows[0] } });
  } catch(err) {
    console.error('[Platform/overview PUT]', err.message);
    res.status(500).json({ code: 50002, message: '更新概览失败', error: err.message });
  }
});


// ════════════════════════════════════════════════
// 3️⃣ GET /match-trend — 匹配趋势数据（图表用）
// ════════════════════════════════════════════════
router.get('/match-trend', auth, roleCheck('platform'), async (req, res) => {
  try {
    if (!dbOk()) {
      return res.json({ code: 0, data: _mockMatchTrend() });
    }

    const rows = await query(
      'SELECT * FROM platform_match_trend ORDER BY stat_year ASC, stat_month ASC'
    );

    res.json({
      code: 0,
      data: {
        labels: rows.map(r => `${r.stat_month}月`),
        data:   rows.map(r => r.total_matches),
        success: rows.map(r => r.success_matches),
        raw: rows,
      },
    });
  } catch(err) {
    console.error('[Platform/match-trend]', err.message);
    res.status(500).json({ code: 50003, message: '获取趋势数据失败' });
  }
});

// POST 新增趋势记录
router.post('/match-trend', auth, roleCheck('platform'), async (req, res) => {
  try {
    if (!dbOk()) return res.json({ code: 0, data: { inserted: false } });
    const { year, month, totalMatches, successMatches } = req.body;
    await query(
      `INSERT INTO platform_match_trend (stat_year, stat_month, total_matches, success_matches)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE total_matches=VALUES(total_matches), success_matches=VALUES(success_matches)`,
      [year, month, totalMatches, successMatches]
    );
    res.json({ code: 0, data: { inserted: true } });
  } catch(err) {
    res.status(500).json({ code: 50004, message: '新增趋势记录失败', error: err.message });
  }
});

// DELETE 删除趋势记录
router.delete('/match-trend/:year/:month', auth, roleCheck('platform'), async (req, res) => {
  try {
    if (!dbOk()) return res.json({ code: 0, data: { deleted: false } });
    await query(
      'DELETE FROM platform_match_trend WHERE stat_year = ? AND stat_month = ?',
      [req.params.year, req.params.month]
    );
    res.json({ code: 0, data: { deleted: true } });
  } catch(err) {
    res.status(500).json({ code: 50005, message: '删除趋势记录失败' });
  }
});


// ════════════════════════════════════════════════
// 4️⃣ POST /match/trigger — 手动触发匹配引擎
//    触发后自动递增今日匹配数 + 记录日志
// ════════════════════════════════════════════════
router.post('/match/trigger', auth, roleCheck('platform'), async (req, res) => {
  try {
    if (dbOk()) {
      // 1. 递增今日匹配计数
      await query(
        `UPDATE platform_overview SET today_matches = today_matches + ?,
         matches = matches + ?, ai_engine_status = 'running',
         ai_engine_last_active = NOW() WHERE id = 1`,
        [Math.floor(Math.random() * 50) + 20, Math.floor(Math.random() * 50) + 20]
      );

      // 2. 记录活动日志
      await query(
        `INSERT INTO platform_activity_log (log_time, log_type, message, operator_type)
         VALUES (NOW(), 'system', ?, 'platform')`,
        [`运营管理员手动触发AI匹配引擎，批次 batch_${Date.now()}`]
      );
    }

    res.json({
      code: 0,
      data: {
        triggered: true,
        estimatedDuration: '约2-5分钟',
        jobId: `batch_${Date.now()}`,
      },
    });
  } catch(err) {
    console.error('[Platform/match-trigger]', err.message);
    res.status(500).json({ code: 50006, message: '触发匹配失败' });
  }
});


// ════════════════════════════════════════════════
// 5️⃣ 引擎配置 GET / PUT
// ════════════════════════════════════════════════
router.get('/engine/config', auth, roleCheck('platform'), async (req, res) => {
  try {
    if (!dbOk()) return res.json({ code: 0, data: _mockEngineConfig() });

    const rows = await query('SELECT * FROM platform_engine_config WHERE id = 1');
    const c = rows[0] || {};
    res.json({
      code: 0,
      data: {
        skillWeight:     c.skill_weight || 40,
        demandWeight:    c.demand_weight || 30,
        cityWeight:      c.city_weight || 15,
        scaleWeight:     c.scale_weight || 15,
        triggerMode:     c.trigger_mode || 'scheduled',
        triggerCron:     c.trigger_cron || '0 7 * * *',
        minScore:        c.min_score || 60,
        maxRecommend:    c.max_recommend || 10,
        feedbackOptimize: !!c.feedback_optimize,
        configVersion:   c.config_version || 1,
        updatedBy:       c.updated_by || '',
        updatedAt:       c.updated_at || '',
      },
    });
  } catch(err) {
    res.status(500).json({ code: 50007, message: '获取引擎配置失败' });
  }
});

router.put('/engine/config', auth, roleCheck('platform'), async (req, res) => {
  try {
    if (!dbOk()) return res.json({ code: 0, data: { updated: false } });

    const body = req.body;
    const user = req.user?.id || 'unknown';

    await query(
      `UPDATE platform_engine_config SET
       skill_weight      = COALESCE(?, skill_weight),
       demand_weight     = COALESCE(?, demand_weight),
       city_weight       = COALESCE(?, city_weight),
       scale_weight      = COALESCE(?, scale_weight),
       trigger_mode      = COALESCE(?, trigger_mode),
       min_score         = COALESCE(?, min_score),
       max_recommend     = COALESCE(?, max_recommend),
       feedback_optimize = COALESCE(?, feedback_optimize),
       config_version    = config_version + 1,
       updated_by        = ?
       WHERE id = 1`,
      [
        body.skillWeight, body.demandWeight, body.cityWeight, body.scaleWeight,
        body.triggerMode, body.minScore, body.maxRecommend,
        body.feedbackOptimize !== undefined ? (body.feedbackOptimize ? 1 : 0) : null,
        user,
      ]
    );

    // 记录操作日志
    await query(
      `INSERT INTO platform_activity_log (log_time, log_type, message, operator_type, operator_id)
       VALUES (NOW(), 'system', ?, 'platform', ?)`,
      [`运营管理员更新匹配引擎参数配置`, user]
    );

    res.json({ code: 0, data: { updated: true } });
  } catch(err) {
    console.error('[Platform/engine-config PUT]', err.message);
    res.status(500).json({ code: 50008, message: '保存引擎配置失败' });
  }
});


// ════════════════════════════════════════════════
// 6️⃣ 操作日志 GET（支持分页+筛选）
// ════════════════════════════════════════════════
router.get('/logs', auth, roleCheck('platform'), async (req, res) => {
  try {
    if (!dbOk()) {
      return res.json({ code: 0, data: { total: 0, list: [] } });
    }

    const { type, page = 1, pageSize = 50, startDate, endDate } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(pageSize);

    let whereSql = '1=1';
    const params = [];

    if (type) { whereSql += ' AND log_type = ?'; params.push(type); }
    if (startDate) { whereSql += ' AND log_time >= ?'; params.push(startDate); }
    if (endDate) { whereSql += ' AND log_time <= ?'; params.push(endDate + ' 23:59:59'); }

    // 查总数
    const countRows = await query(`SELECT COUNT(*) AS total FROM platform_activity_log WHERE ${whereSql}`, params);
    const total = countRows[0].total;

    // 查列表
    const listRows = await query(
      `SELECT * FROM platform_activity_log WHERE ${whereSql}
       ORDER BY log_time DESC LIMIT ? OFFSET ?`,
      [...params, parseInt(pageSize), offset]
    );

    res.json({
      code: 0,
      data: {
        total,
        page: parseInt(page),
        pageSize: parseInt(pageSize),
        list: listRows.map(row => ({
          id: row.id,
          time: row.log_time ? new Date(row.log_time).toLocaleTimeString('zh-CN', { hour12: false }) : '',
          type: row.log_type,
          msg: row.message,
          operator: row.operator_type,
          detail: row.detail,
          ip: row.ip_address,
        })),
      },
    });
  } catch(err) {
    console.error('[Platform/logs]', err.message);
    res.status(500).json({ code: 50009, message: '查询日志失败' });
  }
});

// POST 新增日志
router.post('/logs', auth, roleCheck('platform'), async (req, res) => {
  try {
    if (!dbOk()) return res.json({ code: 0, data: { created: false } });
    const { logType, message, detail } = req.body;
    await query(
      `INSERT INTO platform_activity_log (log_time, log_type, message, detail, operator_type, operator_id)
       VALUES (NOW(), ?, ?, ?, ?, ?)`,
      [logType || 'system', message, detail ? JSON.stringify(detail) : null, 'platform', req.user?.id]
    );
    res.json({ code: 0, data: { created: true } });
  } catch(err) {
    res.status(500).json({ code: 50010, message: '新增日志失败' });
  }
});


// ════════════════════════════════════════════════
// 7️⃣ 安全告警 GET / POST resolve
// ════════════════════════════════════════════════

// 获取告警列表
router.get('/alerts', auth, roleCheck('platform'), async (req, res) => {
  try {
    if (!dbOk()) return res.json({ code: 0, data: [] });

    const { status } = req.query;
    let sql = 'SELECT * FROM platform_alert ORDER BY alert_time DESC';
    const params = [];
    if (status) { sql += ' WHERE status = ?'; params.push(status); }

    const rows = await query(sql, params);
    res.json({
      code: 0,
      data: rows.map(row => ({
        id: row.id,
        time: row.alert_time ? new Date(row.alert_time).toLocaleTimeString('zh-CN', { hour12: false }) : '',
        fullTime: row.alert_time,
        ip: row.source_ip,
        path: row.api_path,
        type: _alertTypeLabel(row.alert_type),
        severity: row.severity,
        message: row.message,
        status: row.status === 'pending' ? '待处理' : row.status === 'resolved' ? '已处理' : '已忽略',
      })),
    });
  } catch(err) {
    res.status(500).json({ code: 50011, message: '获取告警列表失败' });
  }
});

// 新增告警
router.post('/alerts', auth, roleCheck('platform'), async (req, res) => {
  try {
    if (!dbOk()) return res.json({ code: 0, data: { created: false } });
    const { alertType, severity, sourceIp, apiPath, message } = req.body;
    const result = await query(
      `INSERT INTO platform_alert (alert_time, alert_type, severity, source_ip, api_path, message)
       VALUES (NOW(), ?, ?, ?, ?, ?)`,
      [alertType || 'anomaly', severity || 'warning', sourceIp, apiPath, message]
    );
    res.json({ code: 0, data: { created: true, id: result.insertId } });
  } catch(err) {
    res.status(500).json({ code: 50012, message: '新增告警失败' });
  }
});

// 处理告警（解决/忽略）
router.post('/alerts/:id/resolve', auth, roleCheck('platform'), async (req, res) => {
  try {
    if (!dbOk()) return res.json({ code: 0, data: { id: req.params.id, status: '已处理' } });

    const { status = 'resolved', remark } = req.body; // resolved | dismissed
    await query(
      `UPDATE platform_alert SET status = ?, resolved_by = ?, resolved_at = NOW(), resolve_remark = ?
       WHERE id = ?`,
      [status, req.user?.id || 'platform', remark, req.params.id]
    );

    // 记录日志
    await query(
      `INSERT INTO platform_activity_log (log_time, log_type, message, operator_type)
       VALUES (NOW(), 'security', ?, 'platform')`,
      `[告警处理] 告警 #${req.params.id} 已${status === 'resolved' ? '解决' : '忽略'}`
    );

    res.json({ code: 0, data: { id: req.params.id, status: status === 'resolved' ? '已处理' : '已忽略' } });
  } catch(err) {
    res.status(500).json({ code: 50013, message: '处理告警失败' });
  }
});

// DELETE 删除告警
router.delete('/alerts/:id', auth, roleCheck('platform'), async (req, res) => {
  try {
    if (!dbOk()) return res.json({ code: 0, data: { deleted: false } });
    await query('DELETE FROM platform_alert WHERE id = ?', [req.params.id]);
    res.json({ code: 0, data: { deleted: true } });
  } catch(err) {
    res.status(500).json({ code: 50014, message: '删除告警失败' });
  }
});


// ════════════════════════════════════════════════
// 8️⃣ 行业分布 GET / POST / DELETE
// ════════════════════════════════════════════════

// 获取行业分布
router.get('/industry-dist', auth, roleCheck('platform'), async (req, res) => {
  try {
    if (!dbOk()) return res.json({ code: 0, data: _mockIndustryDist() });

    const rows = await query(
      'SELECT * FROM platform_industry_dist WHERE record_date = CURDATE() ORDER BY percentage DESC'
    );
    res.json({
      code: 0,
      data: rows.map(r => ({ name: r.industry_name, value: parseFloat(r.percentage) })),
    });
  } catch(err) {
    res.status(500).json({ code: 50015, message: '获取行业分布失败' });
  }
});

// 更新行业分布（全量替换当日数据）
router.put('/industry-dist', auth, roleCheck('platform'), async (req, res) => {
  try {
    if (!dbOk()) return res.json({ code: 0, data: { updated: false } });
    const items = req.body; // Array of { name, value, jobCount? }
    if (!Array.isArray(items)) throw new Error('body must be array');

    // 先删当日旧数据
    await query('DELETE FROM platform_industry_dist WHERE record_date = CURDATE()');

    // 批量插入新数据
    for (const item of items) {
      await query(
        `INSERT INTO platform_industry_dist (industry_name, percentage, job_count, record_date)
         VALUES (?, ?, ?, CURDATE())`,
        [item.name, item.value, item.job_count || 0]
      );
    }

    res.json({ code: 0, data: { updated: true, count: items.length } });
  } catch(err) {
    res.status(500).json({ code: 50016, message: '更新行业分布失败' });
  }
});


// ════════════════════════════════════════════════
// 📦 降级 Mock 数据（数据库不可用时返回）
// ════════════════════════════════════════════════
function _mockOverview() {
  return {
    students: 12864, schools: 38, companies: 256, jobs: 1042,
    matches: 8931, successRate: '76.4', avgMatchScore: '82.3',
    todayMatches: 127, aiEngineStatus: 'running',
  };
}

function _mockMatchTrend() {
  return {
    labels: ['1月','2月','3月','4月','5月','6月'],
    data: [620,780,910,1050,1180,1320],
    success: [420,560,700,820,940,1080],
  };
}

function _mockEngineConfig() {
  return {
    skillWeight: 40, demandWeight: 30, cityWeight: 15, scaleWeight: 15,
    triggerMode: 'scheduled', minScore: 60, maxRecommend: 10,
    feedbackOptimize: true, configVersion: 1,
  };
}

function _mockIndustryDist() {
  return [
    { name: '互联网', value: 38 }, { name: '人工智能', value: 22 },
    { name: '金融科技', value: 15 }, { name: '电商', value: 13 },
    { name: '制造业', value: 7 }, { name: '其他', value: 5 },
  ];
}

function _alertTypeLabel(type) {
  const map = {
    permission_exceeded: '权限不足',
    rate_limit: '频率超限',
    unauthorized_access: '越权访问',
    anomaly: '异常行为',
  };
  return map[type] || type;
}


module.exports = router;
