/**
 * 用户模型 (SQLite 持久化版)
 * 优先级: SQLite > MySQL > 内存
 * SQLite 文件: backend/data/zhilian.db（自动创建）
 * 同一账号可在不同浏览器登录，数据持久化到磁盘
 */
const path   = require('path');
const fs     = require('fs');

// ---- 确保数据目录存在 ----
const DATA_DIR = path.join(__dirname, '..', 'data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
const DB_PATH = path.join(DATA_DIR, 'zhilian.db');

// ---- 状态 ----
let db = null;
let _storageType = 'memory';
let _ready = false;
const _readyCallbacks = [];

// ---- 内存降级数据 ----
const _memoryUsers = [
  { id: 'stu_001', username: 'student',  password: '$2a$10$gi2W1GBKin/TWiHs/L8/xu8n6nrs.PaifDZCvoM1gT/UgW6kzrAHu', role: 'student',  name: '学生用户',   portal: 'student',  is_default: 1, created_at: '2026-01-01T00:00:00.000Z' },
  { id: 'sch_001', username: 'school',   password: '$2a$10$gi2W1GBKin/TWiHs/L8/xu8n6nrs.PaifDZCvoM1gT/UgW6kzrAHu', role: 'school',   name: '教务管理员', portal: 'school',   is_default: 1, created_at: '2026-01-01T00:00:00.000Z' },
  { id: 'com_001', username: 'company',  password: '$2a$10$gi2W1GBKin/TWiHs/L8/xu8n6nrs.PaifDZCvoM1gT/UgW6kzrAHu', role: 'company',  name: '企业HR',     portal: 'company',  is_default: 1, created_at: '2026-01-01T00:00:00.000Z' },
  { id: 'plt_001', username: 'platform', password: '$2a$10$gi2W1GBKin/TWiHs/L8/xu8n6nrs.PaifDZCvoM1gT/UgW6kzrAHu', role: 'platform', name: '运营管理员', portal: 'platform', is_default: 1, created_at: '2026-01-01T00:00:00.000Z' },
];

// ---- SQLite 建表 ----
function _createTable() {
  if (!db) return;
  db.run(`CREATE TABLE IF NOT EXISTS users (
    id         TEXT PRIMARY KEY,
    username   TEXT UNIQUE NOT NULL,
    password   TEXT NOT NULL,
    role       TEXT NOT NULL,
    name       TEXT,
    portal     TEXT NOT NULL,
    is_default INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`);
  // 插入默认账号（如果表为空）
  const rows = _sqliteQuery('SELECT COUNT(*) as cnt FROM users');
  const cnt = rows.length ? rows[0].cnt : 0;
  if (cnt === 0) {
    const stmt = db.prepare('INSERT INTO users (id, username, password, role, name, portal, is_default) VALUES (?, ?, ?, ?, ?, ?, ?)');
    for (const u of _memoryUsers) {
      stmt.bind([u.id, u.username, u.password, u.role, u.name, u.portal, u.is_default]);
      stmt.step();
      stmt.reset();
    }
    stmt.free();
    _saveSqlite();
    console.log('[Users Model] 已插入 4 个默认账号');
  }
}

// ---- SQLite 持久化到磁盘 ----
function _saveSqlite() {
  if (!db || _storageType !== 'sqlite') return;
  try {
    const data = db.export();
    const buffer = Buffer.from(data);
    fs.writeFileSync(DB_PATH, buffer);
  } catch(e) {
    console.error('[Users Model] SQLite 保存失败:', e.message);
  }
}

// ---- 行→对象映射 ----
function _row2obj(row) {
  if (!row) return null;
  return {
    id:         row.id,
    username:   row.username,
    password:   row.password,
    role:       row.role,
    name:       row.name,
    portal:     row.portal,
    isDefault:  !!row.is_default,
    createdAt:  row.created_at || '',
  };
}

// ---- SQLite 查询辅助 ----
function _sqliteQuery(sql, params = []) {
  if (!db) return [];
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const results = [];
  while (stmt.step()) {
    results.push(stmt.getAsObject());
  }
  stmt.free();
  return results;
}

function _sqliteRun(sql, params = []) {
  if (!db) return 0;
  try {
    db.run(sql, params);
    _saveSqlite();
    return 1;  // sql.js 不提供 affected rows，假定成功
  } catch(e) {
    console.error('[SQLite] Run error:', e.message);
    return 0;
  }
}

// ---- 标记就绪并执行回调 ----
function _setReady() {
  _ready = true;
  _readyCallbacks.forEach(cb => cb());
  _readyCallbacks.length = 0;
}

// ---- 异步初始化 ----
async function _init() {
  // 1. 尝试 SQLite
  try {
    const initSqlJs = require('sql.js');
    const SQL = await initSqlJs();
    const buffer = fs.existsSync(DB_PATH) ? fs.readFileSync(DB_PATH) : null;
    db = buffer ? new SQL.Database(buffer) : new SQL.Database();
    _storageType = 'sqlite';
    _createTable();
    console.log('[Users Model] 使用 SQLite 存储:', DB_PATH);
    _setReady();
    return;
  } catch(e) {
    console.warn('[Users Model] SQLite 不可用:', e.message);
  }

  // 2. 尝试 MySQL
  try {
    const pool = require('../config/db');
    const conn = await pool.getConnection();
    db = pool;
    _storageType = 'mysql';
    conn.release();
    console.log('[Users Model] 使用 MySQL 存储');
    _setReady();
    return;
  } catch(e) {
    console.warn('[Users Model] MySQL 不可用:', e.message);
  }

  // 3. 降级为内存
  console.warn('[Users Model] ⚠️ 使用内存存储（数据重启后丢失）');
  _setReady();
}

// 启动初始化
_init();

// ============================================
// 公开接口
// ============================================
module.exports = {
  get storageType() { return _storageType; },
  get ready() { return _ready; },

  // ---- 等待就绪 ----
  onReady(cb) {
    if (_ready) cb();
    else _readyCallbacks.push(cb);
  },

  // ---- 获取所有用户 ----
  async getAll() {
    if (_storageType === 'sqlite') {
      return _sqliteQuery('SELECT * FROM users ORDER BY created_at DESC').map(_row2obj);
    }
    if (_storageType === 'mysql') {
      const [rows] = await db.query('SELECT * FROM users ORDER BY created_at DESC');
      return rows.map(_row2obj);
    }
    return _memoryUsers.map(u => ({ ...u, isDefault: !!u.is_default, createdAt: u.created_at }));
  },

  // ---- 按用户名查找 ----
  async findByUsername(username) {
    if (_storageType === 'sqlite') {
      const rows = _sqliteQuery('SELECT * FROM users WHERE username = ? LIMIT 1', [username]);
      return rows.length ? _row2obj(rows[0]) : null;
    }
    if (_storageType === 'mysql') {
      const [rows] = await db.query('SELECT * FROM users WHERE username = ? LIMIT 1', [username]);
      return rows.length ? _row2obj(rows[0]) : null;
    }
    const u = _memoryUsers.find(x => x.username === username);
    return u ? _row2obj(u) : null;
  },

  // ---- 按 ID 查找 ----
  async findById(id) {
    if (_storageType === 'sqlite') {
      const rows = _sqliteQuery('SELECT * FROM users WHERE id = ? LIMIT 1', [id]);
      return rows.length ? _row2obj(rows[0]) : null;
    }
    if (_storageType === 'mysql') {
      const [rows] = await db.query('SELECT * FROM users WHERE id = ? LIMIT 1', [id]);
      return rows.length ? _row2obj(rows[0]) : null;
    }
    const u = _memoryUsers.find(x => x.id === id);
    return u ? _row2obj(u) : null;
  },

  // ---- 按角色筛选 ----
  async findByRole(role) {
    if (_storageType === 'sqlite') {
      return _sqliteQuery('SELECT * FROM users WHERE role = ? ORDER BY created_at DESC', [role]).map(_row2obj);
    }
    if (_storageType === 'mysql') {
      const [rows] = await db.query('SELECT * FROM users WHERE role = ? ORDER BY created_at DESC', [role]);
      return rows.map(_row2obj);
    }
    return _memoryUsers.filter(x => x.role === role).map(_row2obj);
  },

  // ---- 新增用户 ----
  async add(user) {
    if (_storageType === 'sqlite') {
      _sqliteRun(
        'INSERT INTO users (id, username, password, role, name, portal, is_default, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [user.id, user.username, user.password, user.role, user.name || null, user.portal || user.role, user.isDefault ? 1 : 0, user.createdAt || new Date().toISOString()]
      );
      return this.findById(user.id);
    }
    if (_storageType === 'mysql') {
      await db.query(
        'INSERT INTO users (id, username, password, role, name, portal, is_default, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [user.id, user.username, user.password, user.role, user.name || null, user.portal || user.role, user.isDefault ? 1 : 0, user.createdAt || new Date()]
      );
      return this.findById(user.id);
    }
    _memoryUsers.push({ id: user.id, username: user.username, password: user.password, role: user.role, name: user.name, portal: user.portal, is_default: user.isDefault ? 1 : 0, created_at: user.createdAt || new Date().toISOString() });
    return this.findById(user.id);
  },

  // ---- 更新用户 ----
  async update(id, patch) {
    const fields = [];
    const values = [];
    for (const [k, v] of Object.entries(patch)) {
      const col = k === 'isDefault' ? 'is_default' : k === 'createdAt' ? 'created_at' : k;
      if (['name', 'password', 'is_default', 'created_at', 'portal'].includes(col)) {
        fields.push(`${col} = ?`);
        values.push(k === 'isDefault' ? (v ? 1 : 0) : v);
      }
    }
    if (fields.length === 0) return null;
    values.push(id);

    if (_storageType === 'sqlite') {
      _sqliteRun(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`, values);
      return this.findById(id);
    }
    if (_storageType === 'mysql') {
      await db.query(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`, values);
      return this.findById(id);
    }
    const idx = _memoryUsers.findIndex(x => x.id === id);
    if (idx === -1) return null;
    const patchDb = {};
    for (const [k, v] of Object.entries(patch)) {
      patchDb[k === 'isDefault' ? 'is_default' : k === 'createdAt' ? 'created_at' : k] = v;
    }
    Object.assign(_memoryUsers[idx], patchDb);
    return _row2obj(_memoryUsers[idx]);
  },

  // ---- 删除用户 ----
  async remove(id) {
    if (_storageType === 'sqlite') {
      // 先检查是否存在
      const existing = await this.findById(id);
      if (!existing) return false;
      _sqliteRun('DELETE FROM users WHERE id = ?', [id]);
      return true;
    }
    if (_storageType === 'mysql') {
      const [result] = await db.query('DELETE FROM users WHERE id = ?', [id]);
      return result.affectedRows > 0;
    }
    const idx = _memoryUsers.findIndex(x => x.id === id);
    if (idx === -1) return false;
    _memoryUsers.splice(idx, 1);
    return true;
  },

  // ---- 统计各角色数量 ----
  async countByRole() {
    const map = { student: 0, school: 0, company: 0, platform: 0 };
    if (_storageType === 'sqlite') {
      const rows = _sqliteQuery('SELECT role, COUNT(*) as cnt FROM users GROUP BY role');
      rows.forEach(r => { if (map[r.role] !== undefined) map[r.role] = r.cnt; });
    } else if (_storageType === 'mysql') {
      const [rows] = await db.query('SELECT role, COUNT(*) as cnt FROM users GROUP BY role');
      rows.forEach(r => { if (map[r.role] !== undefined) map[r.role] = r.cnt; });
    } else {
      _memoryUsers.forEach(u => { if (map[u.role] !== undefined) map[u.role]++; });
    }
    return map;
  },
};
