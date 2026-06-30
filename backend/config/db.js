// =============================================
// MySQL 数据库连接池
// 使用 mysql2/promise（异步友好）
// =============================================

const mysql = require('mysql2/promise');

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '3306'),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'zhilian',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  charset: 'utf8mb4',
});

// 测试连接
pool.getConnection()
  .then(conn => {
    console.log('[MySQL] 连接成功:', conn.config.database || '(无默认库)');
    conn.release();
  })
  .catch(err => {
    console.warn('[MySQL] 连接失败 (部分功能降级为内存模式):', err.message);
  });

module.exports = pool;
