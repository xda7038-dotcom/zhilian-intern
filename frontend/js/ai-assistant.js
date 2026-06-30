// =============================================
// AI 助手模块 - 悬浮窗 + 侧边聊天 + 管理配置
// =============================================

const AiAssistant = {
  // ---- 配置 ----
  CONFIG_KEY: 'zhilian_ai_config',    // localStorage 存储 AI API 配置
  HISTORY_KEY: 'zhilian_ai_history',  // localStorage 存储聊天记录

  // ---- 状态 ----
  _isOpen: false,
  _isLoading: false,
  _messages: [],
  _aiAvailable: null,  // null=未知, true=在线, false=未配置

  // ---- 默认配置 ----
  _defaultConfig: {
    provider: 'deepseek',                    // deepseek | openai | custom
    apiUrl: 'https://api.deepseek.com/v1/chat/completions',  // API endpoint
    apiKey: '',                                              // API Key（生产环境由后端代理调用）
    model: 'deepseek-v4-flash',             // 模型名
    systemPrompt: '你是智链实习平台的AI助手，帮助用户解答实习、求职、平台使用等相关问题。请用中文回答。',
    maxTokens: 2048,
    temperature: 0.7,
  },

  // =============================================
  // 初始化
  // =============================================
  init() {
    this._loadMessages();
    this._injectStyles();
    this._renderFab();
    this._renderPanel();

    // 管理员：注入配置页面
    if (Auth.currentUser && Auth.currentUser.role === 'platform') {
      this._injectAdminConfig();
    }

    // 异步检测 AI 可用性，更新面板"在线/未配置"状态
    this._updateAvailability();
  },

  // ---- 读取 AI 配置 ----
  getConfig() {
    try {
      const raw = localStorage.getItem(this.CONFIG_KEY);
      if (raw) return { ...this._defaultConfig, ...JSON.parse(raw) };
    } catch (e) {}
    return { ...this._defaultConfig };
  },

  // ---- 保存 AI 配置 ----
  saveConfig(config) {
    localStorage.setItem(this.CONFIG_KEY, JSON.stringify(config));
    // 管理员保存配置后，立即刷新状态
    this._updateAvailability();
  },

  // ---- 检查是否已配置（仅看 localStorage） ----
  isConfigured() {
    const cfg = this.getConfig();
    return !!(cfg.apiUrl && cfg.apiKey);
  },

  // ---- 动态检查 AI 可用性 ----
  async _updateAvailability() {
    if (ApiConfig.BASE_URL) {
      // Real 模式：调后端 /ai/available 接口
      try {
        const res = await Api.get('/ai/available');
        this._aiAvailable = res.data?.available || false;
      } catch (e) {
        this._aiAvailable = false;
      }
    } else {
      // Mock 模式：检查 localStorage 配置
      this._aiAvailable = this.isConfigured();
    }
    this._updateStatusUI();
  },

  // ---- 更新面板状态指示器 UI ----
  _updateStatusUI() {
    const dot = document.querySelector('.ai-status-dot');
    const text = document.querySelector('.ai-status-text');
    if (!dot || !text) return;

    if (this._aiAvailable === true) {
      dot.style.background = 'var(--success)';
      text.style.color = 'var(--success)';
      text.textContent = '在线';
    } else if (this._aiAvailable === false) {
      dot.style.background = 'var(--gray-400)';
      text.style.color = 'var(--gray-400)';
      text.textContent = '未配置';
    } else {
      dot.style.background = 'var(--warning, #f59e0b)';
      text.style.color = 'var(--gray-500)';
      text.textContent = '检测中...';
    }
  },

  // ---- 读取聊天记录 ----
  _loadMessages() {
    try {
      const raw = localStorage.getItem(this.HISTORY_KEY);
      if (raw) this._messages = JSON.parse(raw);
    } catch (e) {
      this._messages = [];
    }
  },

  // ---- 保存聊天记录 ----
  _saveMessages() {
    // 只保留最近50条
    if (this._messages.length > 50) {
      this._messages = this._messages.slice(-50);
    }
    localStorage.setItem(this.HISTORY_KEY, JSON.stringify(this._messages));
  },

  // =============================================
  // 悬浮按钮 FAB
  // =============================================
  _renderFab() {
    // 如果已存在则跳过
    if (document.getElementById('aiFab')) return;

    const fab = document.createElement('div');
    fab.id = 'aiFab';
    fab.className = 'ai-fab';
    fab.innerHTML = `<span class="ai-fab-icon">🤖</span>`;
    fab.title = 'AI 助手';
    fab.addEventListener('click', () => this.togglePanel());

    // 悬停放大效果
    fab.addEventListener('mouseenter', () => fab.classList.add('ai-fab-hover'));
    fab.addEventListener('mouseleave', () => fab.classList.remove('ai-fab-hover'));

    document.body.appendChild(fab);
  },

  // =============================================
  // 侧边聊天面板
  // =============================================
  _renderPanel() {
    if (document.getElementById('aiPanel')) return;

    const panel = document.createElement('div');
    panel.id = 'aiPanel';
    panel.className = 'ai-panel';
    panel.innerHTML = `
      <div class="ai-panel-header">
        <div class="ai-panel-title">
          <span class="ai-panel-avatar">🤖</span>
          <div>
            <div style="font-weight:600;font-size:14px;color:var(--gray-900)">AI 助手</div>
            <div style="font-size:11px;display:flex;align-items:center;gap:4px" id="aiStatusIndicator">
              <span style="width:6px;height:6px;border-radius:50%;display:inline-block" class="ai-status-dot"></span>
              <span class="ai-status-text">检测中...</span>
            </div>
          </div>
        </div>
        <div style="display:flex;gap:6px">
          <button class="ai-panel-btn" onclick="AiAssistant.clearChat()" title="清空对话">🗑</button>
          <button class="ai-panel-btn" onclick="AiAssistant.togglePanel()" title="关闭">✕</button>
        </div>
      </div>
      <div class="ai-panel-body" id="aiPanelBody">
        ${this._renderWelcome()}
      </div>
      <div class="ai-panel-footer">
        <div class="ai-input-wrap">
          <textarea class="ai-input" id="aiInput" placeholder="输入消息..."
            rows="1"
            onkeydown="AiAssistant._handleKeydown(event)"
            oninput="AiAssistant._autoResize(this)"></textarea>
          <button class="ai-send-btn" id="aiSendBtn" onclick="AiAssistant.sendMessage()">➤</button>
        </div>
        <div class="ai-footer-hint">AI 回复仅供参考，请注意甄别</div>
      </div>
    `;
    document.body.appendChild(panel);

    // 渲染已有消息
    this._renderMessages();
  },

  // ---- 欢迎消息 ----
  _renderWelcome() {
    const user = Auth.currentUser;
    const name = user ? user.name || user.username : '访客';
    return `
      <div class="ai-welcome">
        <div class="ai-welcome-icon">👋</div>
        <div class="ai-welcome-text">
          你好，${name}！<br>
          我是智链平台的AI助手，可以帮你解答实习、求职、平台使用等问题。
        </div>
        <div class="ai-quick-actions">
          <button class="ai-quick-btn" onclick="AiAssistant.quickAsk('如何查看推荐岗位？')">如何查看推荐岗位？</button>
          <button class="ai-quick-btn" onclick="AiAssistant.quickAsk('怎样提高匹配分数？')">怎样提高匹配分数？</button>
          <button class="ai-quick-btn" onclick="AiAssistant.quickAsk('平台有哪些功能？')">平台有哪些功能？</button>
        </div>
      </div>
    `;
  },

  // ---- 渲染聊天消息 ----
  _renderMessages() {
    const body = document.getElementById('aiPanelBody');
    if (!body) return;

    if (this._messages.length === 0) {
      body.innerHTML = this._renderWelcome();
      return;
    }

    body.innerHTML = this._messages.map(m => this._renderMessage(m)).join('');
    this._scrollToBottom();
  },

  _renderMessage(msg) {
    if (msg.role === 'user') {
      return `
        <div class="ai-msg ai-msg-user">
          <div class="ai-msg-bubble ai-msg-bubble-user">${this._escapeHtml(msg.content)}</div>
        </div>
      `;
    }
    // assistant
    return `
      <div class="ai-msg ai-msg-ai">
        <div class="ai-msg-avatar">🤖</div>
        <div class="ai-msg-bubble ai-msg-bubble-ai">${this._renderMarkdown(msg.content)}</div>
      </div>
    `;
  },

  // ---- 简易 Markdown 渲染 ----
  _renderMarkdown(text) {
    if (!text) return '';
    let html = this._escapeHtml(text);
    // 代码块
    html = html.replace(/```(\w*)\n([\s\S]*?)```/g, '<pre class="ai-code-block"><code>$2</code></pre>');
    // 行内代码
    html = html.replace(/`([^`]+)`/g, '<code class="ai-code-inline">$1</code>');
    // 粗体
    html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    // 斜体
    html = html.replace(/\*(.+?)\*/g, '<em>$1</em>');
    // 换行
    html = html.replace(/\n/g, '<br>');
    return html;
  },

  _escapeHtml(text) {
    const d = document.createElement('div');
    d.textContent = text;
    return d.innerHTML;
  },

  // ---- 面板开关 ----
  togglePanel() {
    this._isOpen = !this._isOpen;
    const panel = document.getElementById('aiPanel');
    const fab = document.getElementById('aiFab');
    if (this._isOpen) {
      panel.classList.add('ai-panel-open');
      fab.classList.add('ai-fab-active');
      // 每次打开面板刷新可用状态
      this._updateAvailability();
      setTimeout(() => {
        const input = document.getElementById('aiInput');
        if (input) input.focus();
      }, 300);
    } else {
      panel.classList.remove('ai-panel-open');
      fab.classList.remove('ai-fab-active');
    }
  },

  // ---- 发送消息 ----
  async sendMessage() {
    const input = document.getElementById('aiInput');
    if (!input) return;

    const text = input.value.trim();
    if (!text || this._isLoading) return;

    // 检查配置
    // Real 模式：由后端判断是否已配置，前端不拦截（后端有环境变量兜底）
    // Mock 模式：必须本地 localStorage 有配置才行
    if (!ApiConfig.BASE_URL && !this.isConfigured()) {
      this._appendMessage({ role: 'assistant', content: '⚠️ AI服务尚未配置。请联系平台管理员在后台配置AI接口信息。' });
      input.value = '';
      this._autoResize(input);
      return;
    }

    // 添加用户消息
    const userMsg = { role: 'user', content: text, timestamp: Date.now() };
    this._messages.push(userMsg);
    this._appendMessage(userMsg);

    // 清空输入框
    input.value = '';
    this._autoResize(input);

    // 显示加载状态
    this._isLoading = true;
    this._showLoading();

    try {
      const reply = await this._callAI(text);
      this._hideLoading();
      const aiMsg = { role: 'assistant', content: reply, timestamp: Date.now() };
      this._messages.push(aiMsg);
      this._appendMessage(aiMsg);
      this._saveMessages();
    } catch (err) {
      this._hideLoading();
      const errMsg = { role: 'assistant', content: `❌ 请求失败：${err.message}`, timestamp: Date.now() };
      this._messages.push(errMsg);
      this._appendMessage(errMsg);
    }

    this._isLoading = false;
  },

  // ---- 快速提问 ----
  quickAsk(text) {
    const input = document.getElementById('aiInput');
    if (input) {
      input.value = text;
      this.sendMessage();
    }
  },

  // ---- 调用 AI API（通过后端代理） ----
  async _callAI(userMessage) {
    const cfg = this.getConfig();

    // 构建消息历史（最近10条）
    const recentMessages = this._messages.slice(-10).map(m => ({
      role: m.role,
      content: m.content,
    }));

    // 如果后端可用，走后端代理
    if (ApiConfig.BASE_URL) {
      try {
        const res = await Api.post('/ai/chat', {
          messages: recentMessages,
          // 前端配置可能为空（非管理员用户），后端会优先用环境变量
          config: {
            apiUrl: cfg.apiUrl || '',
            apiKey: cfg.apiKey || '',
            model: cfg.model,
            systemPrompt: cfg.systemPrompt,
            maxTokens: cfg.maxTokens,
            temperature: cfg.temperature,
          },
        });
        return res.data?.reply || res.data?.content || '（AI 未返回有效回复）';
      } catch (err) {
        // 后端返回 AI_NOT_CONFIGURED → 转为友好提示
        if (err.message && err.message.includes('AI 服务未配置')) {
          throw new Error('AI 服务尚未配置，请联系平台管理员在后台配置 API 接口');
        }
        throw err;
      }
    }

    // 前端直连模式（仅开发调试用，Mock 模式）
    return this._directCall(cfg, recentMessages);
  },

  // ---- 前端直连 AI API（开发模式，生产环境应走后端代理） ----
  async _directCall(cfg, messages) {
    const body = {
      model: cfg.model,
      messages: [
        { role: 'system', content: cfg.systemPrompt },
        ...messages,
      ],
      max_tokens: cfg.maxTokens,
      temperature: cfg.temperature,
    };

    const res = await fetch(cfg.apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${cfg.apiKey}`,
      },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error?.message || `API请求失败 (${res.status})`);
    }

    const data = await res.json();
    return data.choices?.[0]?.message?.content || data.content?.[0]?.text || '（AI 未返回有效回复）';
  },

  // ---- 追加单条消息到面板 ----
  _appendMessage(msg) {
    const body = document.getElementById('aiPanelBody');
    if (!body) return;

    // 如果是第一条消息，清除欢迎内容
    if (this._messages.length <= 1 && msg.role === 'user') {
      body.innerHTML = '';
    }

    const div = document.createElement('div');
    div.innerHTML = this._renderMessage(msg);
    body.appendChild(div.firstElementChild);
    this._scrollToBottom();
  },

  // ---- 加载指示器 ----
  _showLoading() {
    const body = document.getElementById('aiPanelBody');
    if (!body) return;
    const loader = document.createElement('div');
    loader.id = 'aiLoading';
    loader.className = 'ai-msg ai-msg-ai';
    loader.innerHTML = `
      <div class="ai-msg-avatar">🤖</div>
      <div class="ai-msg-bubble ai-msg-bubble-ai">
        <div class="ai-typing">
          <span></span><span></span><span></span>
        </div>
      </div>
    `;
    body.appendChild(loader);
    this._scrollToBottom();
  },

  _hideLoading() {
    const el = document.getElementById('aiLoading');
    if (el) el.remove();
  },

  // ---- 清空对话 ----
  clearChat() {
    if (!confirm('确认清空所有对话记录？')) return;
    this._messages = [];
    this._saveMessages();
    const body = document.getElementById('aiPanelBody');
    if (body) body.innerHTML = this._renderWelcome();
  },

  // ---- 键盘事件 ----
  _handleKeydown(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      this.sendMessage();
    }
  },

  // ---- 自动调整输入框高度 ----
  _autoResize(el) {
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 120) + 'px';
  },

  // ---- 滚动到底部 ----
  _scrollToBottom() {
    const body = document.getElementById('aiPanelBody');
    if (body) {
      requestAnimationFrame(() => {
        body.scrollTop = body.scrollHeight;
      });
    }
  },

  // =============================================
  // 管理员配置页面
  // =============================================
  _injectAdminConfig() {
    // 在平台运营 Portal 的侧边栏增加 AI 配置入口
    // 由 platform.js 渲染时调用
  },

  // 渲染 AI 配置页面内容
  renderConfigPage() {
    const cfg = this.getConfig();
    return `
      <div class="page-header">
        <div class="page-title">🤖 AI 服务配置</div>
        <div class="page-subtitle">配置平台 AI 助手的 API 接口，部署后全站用户均可使用</div>
      </div>

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:24px">
        <div class="card">
          <div class="card-title" style="margin-bottom:16px">🔌 API 接口配置</div>

          <div class="form-group">
            <label class="form-label">API 服务商</label>
            <select class="form-select" id="aiProvider" onchange="AiAssistant._onProviderChange()">
              <option value="openai" ${cfg.provider === 'openai' ? 'selected' : ''}>OpenAI 兼容接口</option>
              <option value="deepseek" ${cfg.provider === 'deepseek' ? 'selected' : ''}>DeepSeek</option>
              <option value="zhipu" ${cfg.provider === 'zhipu' ? 'selected' : ''}>智谱 AI (GLM)</option>
              <option value="moonshot" ${cfg.provider === 'moonshot' ? 'selected' : ''}>Moonshot (Kimi)</option>
              <option value="custom" ${cfg.provider === 'custom' ? 'selected' : ''}>自定义接口</option>
            </select>
          </div>

          <div class="form-group">
            <label class="form-label">API 地址 <span style="color:var(--gray-400);font-size:11px">（完整 URL，含路径）</span></label>
            <input class="form-input" id="aiApiUrl" placeholder="https://api.deepseek.com/v1/chat/completions"
              value="${cfg.apiUrl || ''}">
          </div>

          <div class="form-group">
            <label class="form-label">API Key <span style="color:var(--danger)">*</span></label>
            <div style="position:relative">
              <input class="form-input" type="password" id="aiApiKey" placeholder="sk-..."
                value="${cfg.apiKey || ''}" style="padding-right:40px">
              <button onclick="AiAssistant._toggleApiKeyVisibility()"
                style="position:absolute;right:10px;top:50%;transform:translateY(-50%);background:none;border:none;cursor:pointer;color:var(--gray-400);font-size:14px"
                id="aiKeyToggleBtn">👁</button>
            </div>
            <div class="form-hint">密钥将保存在本地浏览器中，不会上传到服务器</div>
          </div>

          <div class="form-group">
            <label class="form-label">模型名称</label>
            <input class="form-input" id="aiModel" placeholder="deepseek-v4-flash"
              value="${cfg.model || 'deepseek-v4-flash'}">
          </div>
        </div>

        <div class="card">
          <div class="card-title" style="margin-bottom:16px">⚙️ 高级参数</div>

          <div class="form-group">
            <label class="form-label">系统提示词 (System Prompt)</label>
            <textarea class="form-textarea" id="aiSystemPrompt" rows="4"
              placeholder="设定AI助手的角色和行为">${cfg.systemPrompt || ''}</textarea>
          </div>

          <div class="form-group">
            <label class="form-label">最大 Token 数</label>
            <input type="number" class="form-input" id="aiMaxTokens"
              value="${cfg.maxTokens || 2048}" min="256" max="8192">
          </div>

          <div class="form-group">
            <label class="form-label">Temperature（创造性）</label>
            <div style="display:flex;align-items:center;gap:10px">
              <input type="range" min="0" max="100" value="${Math.round((cfg.temperature || 0.7) * 100)}"
                style="flex:1" oninput="document.getElementById('aiTempVal').textContent=(this.value/100).toFixed(2)">
              <span id="aiTempVal" style="font-size:13px;font-weight:600;width:36px">${(cfg.temperature || 0.7).toFixed(2)}</span>
            </div>
            <div class="form-hint">0 = 精确，1 = 创造性</div>
          </div>

          <div style="margin-top:20px;display:flex;gap:10px">
            <button class="btn btn-primary" onclick="AiAssistant.saveConfigFromUI()">💾 保存配置</button>
            <button class="btn btn-outline" onclick="AiAssistant.testConnection()">🧪 测试连接</button>
          </div>
        </div>
      </div>

      <div class="card" style="margin-top:24px">
        <div class="card-title" style="margin-bottom:16px">📋 预设接口地址</div>
        <div style="font-size:13px;color:var(--gray-600)">
          <div style="display:grid;grid-template-columns:120px 1fr;gap:8px 16px;align-items:center">
            <span style="font-weight:600;color:var(--gray-700)">OpenAI</span>
            <code style="font-size:12px;color:var(--pri-600);background:var(--pri-50);padding:4px 8px;border-radius:4px">https://api.openai.com/v1/chat/completions</code>
            <span style="font-weight:600;color:var(--gray-700)">DeepSeek</span>
            <code style="font-size:12px;color:var(--pri-600);background:var(--pri-50);padding:4px 8px;border-radius:4px">https://api.deepseek.com/v1/chat/completions</code>
            <span style="font-weight:600;color:var(--gray-700)">智谱 AI</span>
            <code style="font-size:12px;color:var(--pri-600);background:var(--pri-50);padding:4px 8px;border-radius:4px">https://open.bigmodel.cn/api/paas/v4/chat/completions</code>
            <span style="font-weight:600;color:var(--gray-700)">Moonshot</span>
            <code style="font-size:12px;color:var(--pri-600);background:var(--pri-50);padding:4px 8px;border-radius:4px">https://api.moonshot.cn/v1/chat/completions</code>
          </div>
        </div>
      </div>

      <div id="aiTestResult" style="margin-top:16px"></div>
    `;
  },

  // ---- 服务商切换自动填充 ----
  _onProviderChange() {
    const provider = document.getElementById('aiProvider')?.value;
    const urlInput = document.getElementById('aiApiUrl');
    const modelInput = document.getElementById('aiModel');
    if (!urlInput || !modelInput) return;

    const presets = {
      openai:    { url: 'https://api.openai.com/v1/chat/completions', model: 'gpt-3.5-turbo' },
      deepseek:  { url: 'https://api.deepseek.com/v1/chat/completions', model: 'deepseek-v4-flash' },
      zhipu:     { url: 'https://open.bigmodel.cn/api/paas/v4/chat/completions', model: 'glm-4-flash' },
      moonshot:  { url: 'https://api.moonshot.cn/v1/chat/completions', model: 'moonshot-v1-8k' },
      custom:    { url: '', model: '' },
    };

    const preset = presets[provider] || presets.custom;
    urlInput.value = preset.url;
    modelInput.value = preset.model;
  },

  // ---- 从 UI 保存配置 ----
  saveConfigFromUI() {
    const tempSlider = document.querySelector('#aiMaxTokens')?.parentElement?.querySelector('input[type=range]');
    const temperature = tempSlider ? (parseInt(tempSlider.value) / 100) : 0.7;

    const config = {
      provider: document.getElementById('aiProvider')?.value || 'deepseek',
      apiUrl: document.getElementById('aiApiUrl')?.value?.trim() || '',
      apiKey: document.getElementById('aiApiKey')?.value?.trim() || '',
      model: document.getElementById('aiModel')?.value?.trim() || 'deepseek-v4-flash',
      systemPrompt: document.getElementById('aiSystemPrompt')?.value?.trim() || this._defaultConfig.systemPrompt,
      maxTokens: parseInt(document.getElementById('aiMaxTokens')?.value) || 2048,
      temperature: temperature,
    };

    if (!config.apiUrl) {
      App.toast('请填写 API 地址', 'error');
      return;
    }
    if (!config.apiKey) {
      App.toast('请填写 API Key', 'error');
      return;
    }

    this.saveConfig(config);
    if (ApiConfig.BASE_URL) {
      App.toast('AI 配置已保存到本地！如需全站生效，请在服务器设置环境变量（AI_API_URL / AI_API_KEY）', 'success');
    } else {
      App.toast('AI 配置已保存！当前为前端直连模式', 'success');
    }
  },

  // ---- 测试连接 ----
  async testConnection() {
    const cfg = this.getConfig();
    if (!cfg.apiUrl || !cfg.apiKey) {
      App.toast('请先保存 API 配置', 'error');
      return;
    }

    const resultEl = document.getElementById('aiTestResult');
    if (resultEl) {
      resultEl.innerHTML = `<div class="card" style="border-color:var(--pri-200)"><div style="display:flex;align-items:center;gap:8px;color:var(--pri-600)"><div class="ai-typing"><span></span><span></span><span></span></div> 正在测试连接...</div></div>`;
    }

    try {
      const reply = await this._directCall(cfg, [
        { role: 'user', content: '你好，请用一句话回复确认连接成功。' }
      ]);

      if (resultEl) {
        resultEl.innerHTML = `
          <div class="card" style="border-color:var(--success)">
            <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px">
              <span style="color:var(--success);font-size:16px">✅</span>
              <span style="font-weight:600;color:var(--success)">连接成功！</span>
            </div>
            <div style="font-size:13px;color:var(--gray-600);background:var(--gray-50);padding:10px 14px;border-radius:8px">${this._escapeHtml(reply)}</div>
          </div>
        `;
      }
    } catch (err) {
      if (resultEl) {
        resultEl.innerHTML = `
          <div class="card" style="border-color:var(--danger)">
            <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px">
              <span style="color:var(--danger);font-size:16px">❌</span>
              <span style="font-weight:600;color:var(--danger)">连接失败</span>
            </div>
            <div style="font-size:13px;color:var(--gray-600)">${this._escapeHtml(err.message)}</div>
          </div>
        `;
      }
    }
  },

  // ---- 切换 API Key 可见 ----
  _toggleApiKeyVisibility() {
    const input = document.getElementById('aiApiKey');
    const btn = document.getElementById('aiKeyToggleBtn');
    if (!input) return;
    if (input.type === 'password') {
      input.type = 'text';
      if (btn) btn.textContent = '🙈';
    } else {
      input.type = 'password';
      if (btn) btn.textContent = '👁';
    }
  },

  // =============================================
  // 注入样式
  // =============================================
  _injectStyles() {
    if (document.getElementById('aiAssistantStyles')) return;

    const style = document.createElement('style');
    style.id = 'aiAssistantStyles';
    style.textContent = `
      /* ---- FAB 悬浮按钮 ---- */
      .ai-fab {
        position: fixed;
        right: 20px;
        top: 50%;
        transform: translateY(-50%);
        width: 50px;
        height: 50px;
        border-radius: 50%;
        background: linear-gradient(135deg, #7B52F6 0%, #3370F4 100%);
        color: #fff;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        z-index: 9998;
        box-shadow: 0 4px 20px rgba(123,82,246,.35), 0 2px 8px rgba(0,0,0,.1);
        transition: all .25s cubic-bezier(.4,0,.2,1);
        border: none;
      }
      .ai-fab-icon {
        font-size: 22px;
        line-height: 1;
        transition: transform .2s;
      }
      .ai-fab-hover {
        width: 58px;
        height: 58px;
        right: 16px;
        box-shadow: 0 6px 30px rgba(123,82,246,.45), 0 2px 12px rgba(0,0,0,.12);
      }
      .ai-fab-hover .ai-fab-icon {
        transform: scale(1.15);
      }
      .ai-fab-active {
        right: 396px;
      }
      .ai-fab::after {
        content: 'AI';
        position: absolute;
        right: calc(100% + 8px);
        top: 50%;
        transform: translateY(-50%);
        font-size: 11px;
        font-weight: 600;
        color: #7B52F6;
        background: #F3EEFF;
        padding: 2px 8px;
        border-radius: 10px;
        border: 1px solid #C9AAFF;
        white-space: nowrap;
        opacity: 0;
        transition: opacity .2s;
        pointer-events: none;
      }
      .ai-fab-hover::after {
        opacity: 1;
      }

      /* ---- 侧边面板 ---- */
      .ai-panel {
        position: fixed;
        right: -380px;
        top: 0;
        bottom: 0;
        width: 380px;
        background: #fff;
        border-left: 1px solid var(--gray-200);
        box-shadow: -8px 0 30px rgba(0,0,0,.08);
        z-index: 9999;
        display: flex;
        flex-direction: column;
        transition: right .3s cubic-bezier(.4,0,.2,1);
      }
      .ai-panel-open {
        right: 0;
      }

      /* 头部 */
      .ai-panel-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 14px 18px;
        border-bottom: 1px solid var(--gray-150);
        background: var(--gray-0);
        flex-shrink: 0;
      }
      .ai-panel-title {
        display: flex;
        align-items: center;
        gap: 10px;
      }
      .ai-panel-avatar {
        width: 36px;
        height: 36px;
        border-radius: 50%;
        background: linear-gradient(135deg, #7B52F6, #3370F4);
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 18px;
      }
      .ai-panel-btn {
        width: 30px;
        height: 30px;
        border-radius: 8px;
        border: 1px solid var(--gray-200);
        background: transparent;
        color: var(--gray-500);
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 13px;
        transition: all .15s;
      }
      .ai-panel-btn:hover {
        background: var(--gray-100);
        color: var(--gray-800);
      }

      /* 消息区域 */
      .ai-panel-body {
        flex: 1;
        overflow-y: auto;
        padding: 16px 18px;
        background: var(--gray-50);
      }

      /* 欢迎消息 */
      .ai-welcome {
        text-align: center;
        padding: 30px 10px;
      }
      .ai-welcome-icon {
        font-size: 40px;
        margin-bottom: 12px;
      }
      .ai-welcome-text {
        font-size: 14px;
        color: var(--gray-600);
        line-height: 1.7;
        margin-bottom: 20px;
      }
      .ai-quick-actions {
        display: flex;
        flex-direction: column;
        gap: 8px;
        align-items: center;
      }
      .ai-quick-btn {
        padding: 8px 18px;
        border-radius: 20px;
        border: 1.5px solid var(--pri-200);
        background: #fff;
        color: var(--pri-600);
        font-size: 13px;
        cursor: pointer;
        transition: all .15s;
        max-width: 260px;
        width: 100%;
      }
      .ai-quick-btn:hover {
        background: var(--pri-50);
        border-color: var(--pri-400);
      }

      /* 消息气泡 */
      .ai-msg {
        margin-bottom: 14px;
        display: flex;
        gap: 8px;
      }
      .ai-msg-user {
        justify-content: flex-end;
      }
      .ai-msg-ai {
        justify-content: flex-start;
      }
      .ai-msg-avatar {
        width: 28px;
        height: 28px;
        border-radius: 50%;
        background: linear-gradient(135deg, #7B52F6, #3370F4);
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 14px;
        flex-shrink: 0;
      }
      .ai-msg-bubble {
        max-width: 280px;
        padding: 10px 14px;
        border-radius: 14px;
        font-size: 13px;
        line-height: 1.6;
        word-break: break-word;
      }
      .ai-msg-bubble-user {
        background: linear-gradient(135deg, #7B52F6, #3370F4);
        color: #fff;
        border-bottom-right-radius: 4px;
      }
      .ai-msg-bubble-ai {
        background: #fff;
        color: var(--gray-800);
        border: 1px solid var(--gray-200);
        border-bottom-left-radius: 4px;
      }

      /* AI 代码块 */
      .ai-code-block {
        background: var(--gray-900);
        color: #e8e8e8;
        padding: 10px 14px;
        border-radius: 8px;
        font-size: 12px;
        overflow-x: auto;
        margin: 6px 0;
      }
      .ai-code-inline {
        background: var(--gray-100);
        color: var(--pri-600);
        padding: 1px 5px;
        border-radius: 3px;
        font-size: 12px;
      }

      /* 打字动画 */
      .ai-typing {
        display: flex;
        gap: 4px;
        padding: 4px 0;
      }
      .ai-typing span {
        width: 7px;
        height: 7px;
        border-radius: 50%;
        background: var(--gray-400);
        animation: aiTypingBounce .6s ease-in-out infinite;
      }
      .ai-typing span:nth-child(2) { animation-delay: .15s; }
      .ai-typing span:nth-child(3) { animation-delay: .3s; }

      @keyframes aiTypingBounce {
        0%, 100% { transform: translateY(0); opacity: .4; }
        50% { transform: translateY(-6px); opacity: 1; }
      }

      /* 输入区域 */
      .ai-panel-footer {
        padding: 12px 18px 16px;
        border-top: 1px solid var(--gray-150);
        background: var(--gray-0);
        flex-shrink: 0;
      }
      .ai-input-wrap {
        display: flex;
        gap: 8px;
        align-items: flex-end;
        background: var(--gray-50);
        border: 1.5px solid var(--gray-200);
        border-radius: 12px;
        padding: 6px 8px 6px 14px;
        transition: border-color .15s;
      }
      .ai-input-wrap:focus-within {
        border-color: var(--pri-400);
        background: #fff;
      }
      .ai-input {
        flex: 1;
        border: none;
        background: transparent;
        font-size: 13px;
        color: var(--gray-800);
        resize: none;
        outline: none;
        line-height: 1.5;
        font-family: var(--font);
        max-height: 120px;
      }
      .ai-input::placeholder {
        color: var(--gray-400);
      }
      .ai-send-btn {
        width: 32px;
        height: 32px;
        border-radius: 8px;
        background: linear-gradient(135deg, #7B52F6, #3370F4);
        color: #fff;
        border: none;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 14px;
        transition: all .15s;
        flex-shrink: 0;
      }
      .ai-send-btn:hover {
        transform: scale(1.05);
        box-shadow: 0 2px 8px rgba(123,82,246,.3);
      }
      .ai-footer-hint {
        font-size: 10px;
        color: var(--gray-400);
        text-align: center;
        margin-top: 8px;
      }

      /* ---- 响应式 ---- */
      @media (max-width: 600px) {
        .ai-panel {
          width: 100%;
          right: -100%;
        }
        .ai-fab-active {
          right: 20px;
        }
      }
    `;
    document.head.appendChild(style);
  },
};
