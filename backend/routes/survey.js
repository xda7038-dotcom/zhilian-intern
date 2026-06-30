const express = require('express');
const router  = express.Router();
const auth    = require('../middleware/auth');
const roleCheck = require('../middleware/roleCheck');

// 问卷答案存储（生产替换为数据库）
const surveyAnswers = [];

// POST /api/v1/survey/submit - 所有非 platform 角色可提交问卷
router.post('/submit', auth, roleCheck(['student', 'school', 'company']), (req, res) => {
  const { role, answers } = req.body;
  surveyAnswers.push({ userId: req.user.id, role, answers, submittedAt: new Date().toISOString() });
  res.json({ code: 0, message: '问卷提交成功', data: { saved: true } });
});

// GET /api/v1/survey/answers - 仅平台管理员可查看
router.get('/answers', auth, roleCheck('platform'), (req, res) => {
  res.json({ code: 0, data: surveyAnswers });
});

module.exports = router;