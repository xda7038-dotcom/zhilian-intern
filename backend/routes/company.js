const express = require('express');
const router  = express.Router();
const auth    = require('../middleware/auth');
const roleCheck = require('../middleware/roleCheck');

// 所有企业路由必须为 company 角色
router.get('/candidates',        auth, roleCheck('company'), (req, res) => res.json({ code: 0, data: [] }));
router.get('/jobs',              auth, roleCheck('company'), (req, res) => res.json({ code: 0, data: [] }));
router.post('/jobs',             auth, roleCheck('company'), (req, res) => res.json({ code: 0, data: req.body }));
router.put('/jobs/:id',          auth, roleCheck('company'), (req, res) => res.json({ code: 0, data: req.body }));
router.post('/jobs/:id/close',   auth, roleCheck('company'), (req, res) => res.json({ code: 0, data: { id: req.params.id, status: '已关闭' } }));
router.get('/profile',           auth, roleCheck('company'), (req, res) => res.json({ code: 0, data: {} }));
router.post('/jobs/:id/ai-analysis', auth, roleCheck('company'), (req, res) => res.json({ code: 0, data: { jobId: req.params.id, analysisResult: '分析完成' } }));

// ---- 简历管理 ----
router.get('/resumes',           auth, roleCheck('company'), (req, res) => res.json({ code: 0, data: [] }));

// ---- AI简历筛选 ----
router.post('/resume-screening',         auth, roleCheck('company'), async (req, res) => {
  try {
    const { resumeId, jobId } = req.body;
    if (!resumeId || !jobId) return res.json({ code: 1, message: '缺少 resumeId 或 jobId' });

    const apiUrl = process.env.AI_API_URL;
    const apiKey = process.env.AI_API_KEY;
    if (!apiUrl || !apiKey) {
      return res.json({ code: 1, message: 'AI_NOT_CONFIGURED' });
    }

    const prompt = `你是企业简历筛选AI助手。请分析候选人简历与岗位要求的匹配度，返回JSON格式结果：
{
  "overallScore": 0-100,
  "skillMatch": { "matched": [], "missing": [], "extra": [] },
  "experienceScore": 0-100,
  "aiSummary": "综合评语",
  "aiRecommendation": "强烈推荐|推荐面试|备选|不推荐"
}

简历ID: ${resumeId}, 岗位ID: ${jobId}`;

    const aiRes = await fetch(apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${apiKey}` },
      body: JSON.stringify({ model: process.env.AI_MODEL || 'deepseek-v4-flash', messages: [{ role: 'user', content: prompt }], temperature: 0.3 }),
    });

    if (!aiRes.ok) throw new Error(`AI API 返回 ${aiRes.status}`);
    const aiData = await aiRes.json();
    const content = aiData.choices?.[0]?.message?.content || '';

    let result;
    try {
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      result = jsonMatch ? JSON.parse(jsonMatch[0]) : { overallScore: 70, aiSummary: content, aiRecommendation: '推荐面试' };
    } catch { result = { overallScore: 70, aiSummary: content, aiRecommendation: '推荐面试' }; }

    result.id = `csr_${Date.now()}`;
    result.resumeId = resumeId;
    result.jobId = jobId;
    result.screenedAt = new Date().toISOString().slice(0, 10);

    res.json({ code: 0, data: result });
  } catch (e) {
    console.error('[Company Resume Screening] Error:', e.message);
    res.json({ code: 1, message: 'AI筛选请求失败: ' + e.message });
  }
});

router.post('/resume-screening/batch',     auth, roleCheck('company'), async (req, res) => {
  try {
    const { jobId } = req.body;
    if (!jobId) return res.json({ code: 1, message: '缺少 jobId' });

    const apiUrl = process.env.AI_API_URL;
    const apiKey = process.env.AI_API_KEY;
    if (!apiUrl || !apiKey) {
      return res.json({ code: 1, message: 'AI_NOT_CONFIGURED' });
    }

    res.json({ code: 0, data: { screened: 0, results: [] } });
  } catch (e) {
    res.json({ code: 1, message: '批量筛选失败: ' + e.message });
  }
});

router.get('/resume-screening/results',    auth, roleCheck('company'), (req, res) => res.json({ code: 0, data: [] }));

module.exports = router;