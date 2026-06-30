const express = require('express');
const router  = express.Router();
const auth    = require('../middleware/auth');
const roleCheck = require('../middleware/roleCheck');

// 所有学生路由必须为 student 角色
router.get('/profile',           auth, roleCheck('student'), (req, res) => res.json({ code: 0, data: { id: req.user.id } }));
router.get('/recommendations',   auth, roleCheck('student'), (req, res) => res.json({ code: 0, data: [] }));
router.post('/demand',           auth, roleCheck('student'), (req, res) => res.json({ code: 0, data: { updated: true } }));
router.patch('/salary-demand',   auth, roleCheck('student'), (req, res) => res.json({ code: 0, data: { updated: true } }));
router.patch('/privacy',         auth, roleCheck('student'), (req, res) => res.json({ code: 0, data: { updated: true } }));
router.post('/applications',     auth, roleCheck('student'), (req, res) => res.json({ code: 0, data: { applicationId: `app_${Date.now()}` } }));
router.get('/applications',      auth, roleCheck('student'), (req, res) => res.json({ code: 0, data: [] }));
router.get('/data-access-logs',  auth, roleCheck('student'), (req, res) => res.json({ code: 0, data: [] }));

module.exports = router;