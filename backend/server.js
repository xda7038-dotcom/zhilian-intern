/**
 * 智链实习平台 - 全栈入口（前端 + 后端一体）
 * 运行: node server.js  (或 npm run dev)
 * 默认端口: 3001
 *
 * 生产模式：同时提供前端页面 + API 接口
 * 开发模式：API 接口 + 前端 Mock（frontend/js/api.js 的 isMock 控制）
 */

require('dotenv').config();
const express = require('express');
const path    = require('path');
const cors    = require('cors');
const app     = express();

// ---- 中间件 ----
app.use(cors({ origin: '*' }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ============================================
// 静态文件服务（前端页面）
// ============================================
const FRONTEND_DIR = path.join(__dirname, '..', 'frontend');
app.use(express.static(FRONTEND_DIR));

// ---- API 路由 ----
app.use('/api/v1/auth',     require('./routes/auth'));
app.use('/api/v1/student',  require('./routes/student'));
app.use('/api/v1/school',   require('./routes/school'));
app.use('/api/v1/company',  require('./routes/company'));
app.use('/api/v1/platform', require('./routes/platform'));
app.use('/api/v1/survey',   require('./routes/survey'));
app.use('/api/v1/ai',       require('./routes/ai'));

// ---- 健康检查 ----
app.get('/health', (req, res) => res.json({ status: 'ok', time: new Date().toISOString() }));

// ---- SPA 回退：所有非 API 请求返回 index.html ----
app.get('*', (req, res) => {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ message: '接口不存在' });
  }
  res.sendFile(path.join(FRONTEND_DIR, 'index.html'));
});

// ---- 启动 ----
const PORT = process.env.PORT || 3001;
const Users = require('./models/users');

// 等待 Users 模块就绪后再启动
Users.onReady(() => {
  app.listen(PORT, () => {
    console.log(`═══════════════════════════════════════════`);
    console.log(`  智链实习平台已启动`);
    console.log(`  前端页面: http://localhost:${PORT}`);
    console.log(`  API 接口: http://localhost:${PORT}/api/v1`);
    console.log(`  存储模式: ${Users.storageType}`);
    console.log(`═══════════════════════════════════════════`);
  });
});
