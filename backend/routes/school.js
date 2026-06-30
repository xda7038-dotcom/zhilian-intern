const express = require('express');
const router  = express.Router();
const auth    = require('../middleware/auth');
const roleCheck = require('../middleware/roleCheck');

// 所有校方路由必须为 school 角色
router.get('/audits',               auth, roleCheck('school'), (req, res) => res.json({ code: 0, data: [] }));
router.post('/audits/:id/approve',  auth, roleCheck('school'), (req, res) => res.json({ code: 0, data: { id: req.params.id, status: '已通过' } }));
router.post('/audits/:id/reject',   auth, roleCheck('school'), (req, res) => res.json({ code: 0, data: { id: req.params.id, status: '已拒绝' } }));
router.get('/rules',                auth, roleCheck('school'), (req, res) => res.json({ code: 0, data: {} }));
router.put('/rules',                auth, roleCheck('school'), (req, res) => res.json({ code: 0, data: { updated: true } }));
router.put('/rules/blacklist',      auth, roleCheck('school'), (req, res) => res.json({ code: 0, data: { updated: true } }));
router.put('/rules/whitelist',      auth, roleCheck('school'), (req, res) => res.json({ code: 0, data: { updated: true } }));
router.get('/courses',              auth, roleCheck('school'), (req, res) => res.json({ code: 0, data: [] }));
router.get('/stats',                auth, roleCheck('school'), (req, res) => res.json({ code: 0, data: {} }));

// ---- 简历管理 ----
router.get('/resumes',              auth, roleCheck('school'), (req, res) => res.json({ code: 0, data: [] }));

// ---- AI简历筛选 ----
router.post('/resume-screening',            auth, roleCheck('school'), async (req, res) => {
  try {
    const { resumeId, jobId } = req.body;
    if (!resumeId || !jobId) return res.json({ code: 1, message: '缺少 resumeId 或 jobId' });

    // 获取 AI 配置（环境变量优先）
    const apiUrl = process.env.AI_API_URL;
    const apiKey = process.env.AI_API_KEY;
    if (!apiUrl || !apiKey) {
      return res.json({ code: 1, message: 'AI_NOT_CONFIGURED', data: { hint: '请在后端 .env 配置 AI_API_URL 和 AI_API_KEY' } });
    }

    // 构建筛选 prompt
    const prompt = `你是简历筛选AI助手。请分析以下候选人简历与岗位要求的匹配度，返回JSON格式结果：
{
  "overallScore": 0-100综合评分,
  "skillMatch": { "matched": ["匹配的技能"], "missing": ["缺失的技能"], "extra": ["额外的技能"] },
  "experienceScore": 0-100经验评分,
  "aiSummary": "综合评语",
  "aiRecommendation": "强烈推荐|推荐面试|备选|不推荐"
}

简历ID: ${resumeId}
岗位ID: ${jobId}
请根据岗位技能要求与候选人技能进行精确匹配分析。`;

    // 调用 AI API
    const aiRes = await fetch(apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${apiKey}` },
      body: JSON.stringify({ model: process.env.AI_MODEL || 'deepseek-v4-flash', messages: [{ role: 'user', content: prompt }], temperature: 0.3 }),
    });

    if (!aiRes.ok) throw new Error(`AI API 返回 ${aiRes.status}`);
    const aiData = await aiRes.json();
    const content = aiData.choices?.[0]?.message?.content || '';

    // 尝试解析 JSON 结果
    let result;
    try {
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      result = jsonMatch ? JSON.parse(jsonMatch[0]) : { overallScore: 70, aiSummary: content, aiRecommendation: '推荐面试' };
    } catch { result = { overallScore: 70, aiSummary: content, aiRecommendation: '推荐面试' }; }

    result.id = `sr_${Date.now()}`;
    result.resumeId = resumeId;
    result.jobId = jobId;
    result.screenedAt = new Date().toISOString().slice(0, 10);

    res.json({ code: 0, data: result });
  } catch (e) {
    console.error('[School Resume Screening] Error:', e.message);
    res.json({ code: 1, message: 'AI筛选请求失败: ' + e.message });
  }
});

router.post('/resume-screening/batch',      auth, roleCheck('school'), async (req, res) => {
  try {
    const { jobId } = req.body;
    if (!jobId) return res.json({ code: 1, message: '缺少 jobId' });

    const apiUrl = process.env.AI_API_URL;
    const apiKey = process.env.AI_API_KEY;
    if (!apiUrl || !apiKey) {
      return res.json({ code: 1, message: 'AI_NOT_CONFIGURED' });
    }

    const prompt = `你是批量简历筛选AI助手。请对岗位ID ${jobId} 的所有待筛选简历进行批量匹配分析。
返回JSON数组格式：
[{ "resumeId": "xxx", "overallScore": 85, "skillMatch": {...}, "aiRecommendation": "强烈推荐" }]`;

    const aiRes = await fetch(apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${apiKey}` },
      body: JSON.stringify({ model: process.env.AI_MODEL || 'deepseek-v4-flash', messages: [{ role: 'user', content: prompt }], temperature: 0.3 }),
    });

    if (!aiRes.ok) throw new Error(`AI API 返回 ${aiRes.status}`);
    const aiData = await aiRes.json();
    const content = aiData.choices?.[0]?.message?.content || '';

    let results;
    try {
      const jsonMatch = content.match(/\[[\s\S]*\]/);
      results = jsonMatch ? JSON.parse(jsonMatch[0]) : [];
    } catch { results = []; }

    res.json({ code: 0, data: { screened: results.length, results } });
  } catch (e) {
    console.error('[School Batch Screening] Error:', e.message);
    res.json({ code: 1, message: '批量筛选失败: ' + e.message });
  }
});

router.get('/resume-screening/results',     auth, roleCheck('school'), (req, res) => res.json({ code: 0, data: [] }));
router.put('/resume-screening/settings',    auth, roleCheck('school'), (req, res) => res.json({ code: 0, data: { updated: true } }));

module.exports = router;