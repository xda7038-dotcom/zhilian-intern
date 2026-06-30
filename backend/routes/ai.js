/**
 * AI 聊天代理路由
 * 接收前端请求 → 转发到配置的 AI API → 返回结果
 * 好处：API Key 不暴露给前端（通过后端环境变量覆盖）
 */
const express = require('express');
const router  = express.Router();
const auth    = require('../middleware/auth');
const roleCheck = require('../middleware/roleCheck');

// ---- AI 聊天接口（全站可用，所有角色均可调用） ----
router.post('/chat', auth, async (req, res) => {
  try {
    const { messages, config } = req.body;

    // 校验
    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ message: '消息列表不能为空' });
    }

    // 优先使用环境变量中的配置（安全），否则用前端传来的配置
    const apiUrl    = process.env.AI_API_URL    || config?.apiUrl;
    const apiKey    = process.env.AI_API_KEY    || config?.apiKey;
    const model     = process.env.AI_MODEL      || config?.model || 'deepseek-v4-flash';
    const systemMsg = config?.systemPrompt || '你是智链实习平台的AI助手，帮助用户解答实习、求职、平台使用等相关问题。请用中文回答。';
    const maxTokens = parseInt(config?.maxTokens) || 2048;
    const temperature = parseFloat(config?.temperature) || 0.7;

    if (!apiUrl || !apiKey) {
      return res.status(400).json({
        message: 'AI 服务未配置，请先在平台管理后台配置 API 接口',
        code: 'AI_NOT_CONFIGURED',
      });
    }

    // 构建请求体
    const body = {
      model,
      messages: [
        { role: 'system', content: systemMsg },
        ...messages.slice(-20), // 最多保留最近20条上下文
      ],
      max_tokens: maxTokens,
      temperature,
    };

    // 转发到 AI API（Node 18+ 原生 fetch，回退到 node-fetch）
    let fetchFn;
    try {
      fetchFn = globalThis.fetch || (await import('node-fetch')).default;
    } catch (e) {
      return res.status(500).json({ message: '服务器缺少 fetch 支持，请安装 node-fetch' });
    }
    const aiRes = await fetchFn(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify(body),
    });

    if (!aiRes.ok) {
      let errMsg = `AI API 请求失败 (${aiRes.status})`;
      try {
        const errData = await aiRes.json();
        errMsg = errData.error?.message || errData.message || errMsg;
      } catch (e) {}
      return res.status(502).json({ message: errMsg });
    }

    const data = await aiRes.json();

    // 兼容 OpenAI / DeepSeek / 智谱 / Moonshot 格式
    let reply = '';
    if (data.choices && data.choices[0]) {
      reply = data.choices[0].message?.content || data.choices[0].text || '';
    } else if (data.content && data.content[0]) {
      // 智谱 GLM 格式
      reply = data.content[0].text || '';
    }

    if (!reply) {
      return res.status(502).json({ message: 'AI 返回了空回复' });
    }

    res.json({
      code: 0,
      data: { reply, model: data.model || model },
    });

  } catch (err) {
    console.error('[AI Chat Error]', err.message);
    res.status(500).json({ message: err.message || 'AI 服务内部错误' });
  }
});

// ---- 获取 AI 配置状态（仅平台管理员可查看，不暴露 Key） ----
router.get('/status', auth, roleCheck('platform'), (req, res) => {
  const configured = !!(process.env.AI_API_URL && process.env.AI_API_KEY);
  res.json({
    code: 0,
    data: {
      configured,
      model: process.env.AI_MODEL || '',
      provider: process.env.AI_PROVIDER || '',
    },
  });
});

// ---- AI 可用性检查（所有已登录用户可调用，不暴露敏感信息） ----
// 前端根据此接口动态展示 AI 面板的"在线/未配置"状态
router.get('/available', auth, (req, res) => {
  const configured = !!(process.env.AI_API_URL && process.env.AI_API_KEY);
  res.json({
    code: 0,
    data: {
      available: configured,
      model: configured ? (process.env.AI_MODEL || '') : '',
    },
  });
});

module.exports = router;
