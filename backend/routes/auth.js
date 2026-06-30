const express  = require('express');
const bcrypt   = require('bcryptjs');
const jwt      = require('jsonwebtoken');
const router   = express.Router();
const Users    = require('../models/users');
const { secret, expiresIn } = require('../config/jwt');
const authMw   = require('../middleware/auth');

// POST /api/v1/auth/login
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ message: '请输入用户名和密码' });
    }
    const user = await Users.findByUsername(username);
    if (!user) return res.status(401).json({ message: '用户名或密码错误' });
    const ok = await bcrypt.compare(password, user.password);
    if (!ok) return res.status(401).json({ message: '用户名或密码错误' });
    const token = jwt.sign({ id: user.id, role: user.role }, secret, { expiresIn });
    res.json({ code: 0, data: { ...user, password: undefined, token } });
  } catch (err) {
    console.error('[Auth] 登录异常:', err);
    res.status(500).json({ message: '服务器错误' });
  }
});

// POST /api/v1/auth/register
router.post('/register', async (req, res) => {
  try {
    const { username, password, name, role } = req.body;
    if (!username || !password || !role) {
      return res.status(400).json({ message: '用户名、密码、角色均为必填' });
    }
    if (password.length < 6) {
      return res.status(400).json({ message: '密码至少 6 位' });
    }
    if (!/^[a-zA-Z0-9_]{4,20}$/.test(username)) {
      return res.status(400).json({ message: '用户名格式：字母、数字、下划线，4-20位' });
    }
    if (!['student', 'school', 'company', 'platform'].includes(role)) {
      return res.status(400).json({ message: '角色参数无效' });
    }
    const existing = await Users.findByUsername(username);
    if (existing) {
      return res.status(400).json({ message: '用户名已被占用' });
    }

    const hash = await bcrypt.hash(password, 10);
    const rolePortalMap = { student: 'student', school: 'school', company: 'company', platform: 'platform' };
    const newUser = {
      id:        `${role.slice(0,3)}_${Date.now()}`,
      username,
      name:      name || username,
      role,
      password:  hash,
      portal:    rolePortalMap[role] || 'student',
      createdAt: new Date().toISOString(),
      isDefault: false,
    };
    await Users.add(newUser);
    const token = jwt.sign({ id: newUser.id, role: newUser.role }, secret, { expiresIn });
    res.json({ code: 0, data: { ...newUser, password: undefined, token } });
  } catch (err) {
    console.error('[Auth] 注册异常:', err);
    res.status(500).json({ message: '服务器错误' });
  }
});

// ==================================================
// 以下为用户管理 CRUD（需 platform 角色）
// ==================================================

// GET /api/v1/auth/users — 获取全部用户（分角色可选）
router.get('/users', authMw, async (req, res) => {
  try {
    if (req.user.role !== 'platform') {
      return res.status(403).json({ message: '无权访问' });
    }
    const { role } = req.query;
    let users;
    if (role && role !== 'all') {
      users = await Users.findByRole(role);
    } else {
      users = await Users.getAll();
    }
    // 脱敏：去掉密码
    res.json({ code: 0, data: users.map(u => ({ ...u, password: undefined })) });
  } catch (err) {
    console.error('[Auth] 获取用户列表异常:', err);
    res.status(500).json({ message: '服务器错误' });
  }
});

// GET /api/v1/auth/users/stats — 角色统计
router.get('/users/stats', authMw, async (req, res) => {
  try {
    if (req.user.role !== 'platform') {
      return res.status(403).json({ message: '无权访问' });
    }
    const stats = await Users.countByRole();
    res.json({ code: 0, data: stats });
  } catch (err) {
    console.error('[Auth] 统计异常:', err);
    res.status(500).json({ message: '服务器错误' });
  }
});

// POST /api/v1/auth/users — 管理员新增用户
router.post('/users', authMw, async (req, res) => {
  try {
    if (req.user.role !== 'platform') {
      return res.status(403).json({ message: '无权操作' });
    }
    const { username, password, name, role } = req.body;
    if (!username || !password || !role) {
      return res.status(400).json({ message: '用户名、密码、角色均为必填' });
    }
    if (password.length < 6) {
      return res.status(400).json({ message: '密码至少 6 位' });
    }
    const existing = await Users.findByUsername(username);
    if (existing) {
      return res.status(400).json({ message: '用户名已被占用' });
    }
    const hash = await bcrypt.hash(password, 10);
    const newUser = {
      id:        `${role.slice(0,3)}_${Date.now()}`,
      username,
      name:      name || username,
      role,
      password:  hash,
      portal:    role,
      createdAt: new Date().toISOString(),
      isDefault: false,
    };
    const saved = await Users.add(newUser);
    res.json({ code: 0, data: { ...saved, password: undefined } });
  } catch (err) {
    console.error('[Auth] 新增用户异常:', err);
    res.status(500).json({ message: '服务器错误' });
  }
});

// PUT /api/v1/auth/users/:id — 管理员修改用户
router.put('/users/:id', authMw, async (req, res) => {
  try {
    if (req.user.role !== 'platform') {
      return res.status(403).json({ message: '无权操作' });
    }
    const { id } = req.params;
    const patch = {};
    if (req.body.name !== undefined) patch.name = req.body.name;
    if (req.body.password) {
      if (req.body.password.length < 6) {
        return res.status(400).json({ message: '密码至少 6 位' });
      }
      patch.password = await bcrypt.hash(req.body.password, 10);
    }
    const updated = await Users.update(id, patch);
    if (!updated) return res.status(404).json({ message: '用户不存在' });
    res.json({ code: 0, data: { ...updated, password: undefined } });
  } catch (err) {
    console.error('[Auth] 修改用户异常:', err);
    res.status(500).json({ message: '服务器错误' });
  }
});

// DELETE /api/v1/auth/users/:id — 管理员删除用户
router.delete('/users/:id', authMw, async (req, res) => {
  try {
    if (req.user.role !== 'platform') {
      return res.status(403).json({ message: '无权操作' });
    }
    const { id } = req.params;
    // 检查是否默认账号
    const user = await Users.findById(id);
    if (!user) return res.status(404).json({ message: '用户不存在' });
    if (user.isDefault) {
      return res.status(400).json({ message: '系统默认账号不可删除' });
    }
    const ok = await Users.remove(id);
    res.json({ code: 0, data: { deleted: ok } });
  } catch (err) {
    console.error('[Auth] 删除用户异常:', err);
    res.status(500).json({ message: '服务器错误' });
  }
});

module.exports = router;
