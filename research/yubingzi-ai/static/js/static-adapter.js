/* ============================================================================
 * 语冰子 · 静态版「浏览器直连」适配器
 * ----------------------------------------------------------------------------
 * 仅用于 GitHub Pages 上的研究页副本（research/yubingzi-ai/）。
 * GitHub Pages 只托管静态文件、没有后端，原先后端的 /api/* 全部 404/405，
 * 导致填 API Key 保存失败、无法对话。这个脚本在浏览器内实现同一套 /api 约定：
 *
 *   - 设置 / API Key / 历史对话 / 插件：只存在当前浏览器的 localStorage；
 *   - 对话：由浏览器直接请求 DeepSeek 官方 API（CORS）或本地 Ollama；
 *   - 不向任何第三方服务器发送 Key 或对话内容。
 *
 * 加载顺序：polyfills.js → vendor → markdown.js → static-builtins.js
 *          → static-adapter.js → app.js
 * 实现方式：包装 window.fetch，拦截 ./api/* 请求，返回与 FastAPI 后端一致的数据结构。
 * ========================================================================== */
(function () {
  'use strict';

  var STORE_KEY = 'ybz_static_v1';
  var DEFAULT_SYS =
    '你是一个乐于助人的 AI 助手。回答要准确、清晰、有条理，必要时使用 Markdown（标题、列表、表格、代码块）组织内容。';

  // 先保存原始 fetch，再替换
  var origFetch = window.fetch ? window.fetch.bind(window) : null;

  // ------------------------------------------------------------ 小工具
  function now() { return Date.now(); }
  function uid(prefix) {
    return (prefix || '') + now().toString(36) + Math.random().toString(36).slice(2, 8);
  }
  function clone(o) {
    try { return JSON.parse(JSON.stringify(o)); } catch (e) { return o; }
  }
  function trimStr(v) { return String(v == null ? '' : v).trim(); }

  // UTF-8 编码（旧环境无 TextEncoder 时手写兜底）
  function utf8(str) {
    if (window.TextEncoder) {
      try { return new TextEncoder().encode(str); } catch (e) { /* fallthrough */ }
    }
    var bytes = [];
    for (var i = 0; i < str.length; i++) {
      var c = str.charCodeAt(i);
      if (c < 0x80) bytes.push(c);
      else if (c < 0x800) {
        bytes.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
      } else if (c >= 0xd800 && c <= 0xdbff && i + 1 < str.length) {
        var c2 = str.charCodeAt(++i);
        var cp = 0x10000 + ((c & 0x3ff) << 10) + (c2 & 0x3ff);
        bytes.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 0x3f), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
      } else {
        bytes.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
      }
    }
    return new Uint8Array(bytes);
  }

  function makeAbortError() {
    try { return new DOMException('Aborted', 'AbortError'); } catch (e) {
      var err = new Error('Aborted');
      err.name = 'AbortError';
      return err;
    }
  }
  function isAbortError(err, signal) {
    return !!((signal && signal.aborted) || (err && err.name === 'AbortError'));
  }

  // ------------------------------------------------------------ 本地存储
  function loadStore() {
    var d = null;
    try {
      var raw = window.localStorage.getItem(STORE_KEY);
      if (raw) d = JSON.parse(raw);
    } catch (e) { d = null; }
    if (!d || typeof d !== 'object') d = {};
    var s = (d.settings && typeof d.settings === 'object') ? d.settings : {};
    return {
      settings: {
        provider: s.provider === 'ollama' ? 'ollama' : 'deepseek',
        deepseek_api_key: typeof s.deepseek_api_key === 'string' ? s.deepseek_api_key : '',
        deepseek_base_url: s.deepseek_base_url || 'https://api.deepseek.com',
        deepseek_model: s.deepseek_model || 'deepseek-chat',
        ollama_base_url: s.ollama_base_url || 'http://localhost:11434',
        ollama_model: typeof s.ollama_model === 'string' ? s.ollama_model : '',
        temperature: typeof s.temperature === 'number' ? s.temperature : 1,
        system_prompt: typeof s.system_prompt === 'string' ? s.system_prompt : DEFAULT_SYS,
        enabled_plugins: Array.isArray(s.enabled_plugins) ? s.enabled_plugins : [],
        theme_accent: s.theme_accent || 'indigo',
        theme_mode: (s.theme_mode === 'light' || s.theme_mode === 'auto' || s.theme_mode === 'dark') ? s.theme_mode : 'dark'
      },
      conversations: Array.isArray(d.conversations) ? d.conversations : [],
      messages: (d.messages && typeof d.messages === 'object') ? d.messages : {},
      customPlugins: Array.isArray(d.customPlugins) ? d.customPlugins : [],
      customTemplates: Array.isArray(d.customTemplates) ? d.customTemplates : [],
      memories: Array.isArray(d.memories) ? d.memories : []
    };
  }

  var state = loadStore();
  var persistWarned = false;

  function persist() {
    try {
      window.localStorage.setItem(STORE_KEY, JSON.stringify(state));
    } catch (e) {
      if (!persistWarned) {
        persistWarned = true;
        try { console.warn('语冰子（静态版）：浏览器本地存储写入失败，本次刷新后设置可能丢失。', e); } catch (e2) { /* ignore */ }
      }
    }
  }

  // ------------------------------------------------------------ 响应对象
  function jsonRes(status, obj) {
    var text = JSON.stringify(obj);
    return {
      ok: status >= 200 && status < 300,
      status: status,
      text: function () { return Promise.resolve(text); },
      json: function () { return Promise.resolve(JSON.parse(text)); }
    };
  }
  function detailError(status, detail) { return jsonRes(status, { detail: detail }); }

  // ------------------------------------------------------------ 设置
  function publicSettings() {
    var s = state.settings;
    var key = s.deepseek_api_key || '';
    return {
      provider: s.provider || 'deepseek',
      deepseek: {
        base_url: s.deepseek_base_url || '',
        model: s.deepseek_model || 'deepseek-chat',
        api_key_set: !!key,
        api_key_hint: key.length >= 4 ? key.slice(-4) : ''
      },
      ollama: {
        base_url: s.ollama_base_url || '',
        model: s.ollama_model || ''
      },
      temperature: typeof s.temperature === 'number' ? s.temperature : 1,
      system_prompt: s.system_prompt || '',
      enabled_plugins: (s.enabled_plugins || []).slice(),
      theme_accent: s.theme_accent || 'indigo',
      // 静态直连版没有服务器，不存在访问令牌
      access_protected: false,
      access_token_set: false,
      theme_mode: s.theme_mode || 'dark'
    };
  }

  function applySettingsPatch(body) {
    var s = state.settings;
    if (body.provider != null) {
      if (body.provider !== 'deepseek' && body.provider !== 'ollama') {
        throw { status: 400, detail: 'provider 只能是 deepseek 或 ollama' };
      }
      s.provider = body.provider;
    }
    if (body.deepseek && typeof body.deepseek === 'object') {
      var ds = body.deepseek;
      if (typeof ds.base_url === 'string' && ds.base_url.trim()) {
        var dbase = ds.base_url.trim();
        if (!/^https?:\/\//i.test(dbase)) throw { status: 400, detail: 'Base URL 需以 http:// 或 https:// 开头' };
        s.deepseek_base_url = dbase;
      }
      if (typeof ds.model === 'string' && ds.model.trim()) s.deepseek_model = ds.model.trim();
      if (typeof ds.api_key === 'string') {
        var k = ds.api_key.trim();
        if (k && k.indexOf('••') !== 0) s.deepseek_api_key = k;
      }
    }
    if (body.ollama && typeof body.ollama === 'object') {
      var ol = body.ollama;
      if (typeof ol.base_url === 'string' && ol.base_url.trim()) {
        var obase = ol.base_url.trim();
        if (!/^https?:\/\//i.test(obase)) throw { status: 400, detail: '服务地址需以 http:// 或 https:// 开头' };
        s.ollama_base_url = obase;
      }
      if (typeof ol.model === 'string') s.ollama_model = ol.model.trim();
    }
    if (body.temperature != null) {
      var t = Number(body.temperature);
      if (isNaN(t)) throw { status: 400, detail: 'temperature 必须是数字' };
      s.temperature = Math.max(0, Math.min(2, t));
    }
    if (typeof body.system_prompt === 'string') s.system_prompt = body.system_prompt.trim();
    if (Array.isArray(body.enabled_plugins)) {
      var valid = {};
      allPlugins().forEach(function (p) { valid[p.id] = true; });
      s.enabled_plugins = body.enabled_plugins.filter(function (id) { return !!valid[id]; });
    }
    if (typeof body.theme_accent === 'string' && body.theme_accent) s.theme_accent = body.theme_accent;
    if (body.theme_mode != null) {
      if (body.theme_mode !== 'dark' && body.theme_mode !== 'light' && body.theme_mode !== 'auto') {
        throw { status: 400, detail: 'theme_mode 只能是 dark / light / auto' };
      }
      s.theme_mode = body.theme_mode;
    }
    // 静态直连版没有服务器，忽略 access_password / access_token
    persist();
    return publicSettings();
  }

  // ------------------------------------------------------------ 插件
  function builtinPlugins() {
    var arr = window.__YBZ_BUILTIN_PLUGINS__;
    return Array.isArray(arr) ? arr : [];
  }
  function allPlugins() {
    var list = builtinPlugins().map(function (p) {
      return {
        id: p.id, name: p.name, icon: p.icon || '🧩', description: p.description || '',
        command: p.command || '', system_prompt: p.system_prompt || '', order: p.order || 99, builtin: true
      };
    });
    state.customPlugins.forEach(function (p) {
      list.push({
        id: p.id, name: p.name, icon: p.icon || '🧩', description: p.description || '',
        command: p.command || '', system_prompt: p.system_prompt || '', order: p.order || 50, builtin: false
      });
    });
    return list;
  }
  function publicPlugin(p, enabledSet) {
    return {
      id: p.id, name: p.name, icon: p.icon || '🧩', description: p.description || '',
      command: p.command || '', builtin: !!p.builtin,
      enabled: !!(enabledSet && enabledSet[p.id])
    };
  }
  function enabledPluginsList() {
    var enabled = state.settings.enabled_plugins || [];
    var out = [];
    enabled.forEach(function (id) {
      var p = allPlugins().filter(function (x) { return x.id === id; })[0];
      if (p && !out.some(function (x) { return x.id === p.id; })) out.push(p);
    });
    return out;
  }
  function findPlugin(id) {
    if (!id) return null;
    var list = allPlugins();
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  // ------------------------------------------------------------ 提示词模板（v1.5）
  var TPL_CATS = ['写作', '编程', '学习', '效率', '其他'];
  function builtinTemplates() {
    var arr = window.__YBZ_BUILTIN_TEMPLATES__;
    return Array.isArray(arr) ? arr : [];
  }
  function allTemplates() {
    var list = builtinTemplates().map(function (t) {
      return {
        id: t.id, name: t.name, icon: t.icon || '📝', category: t.category || '其他',
        content: t.content || '', order: t.order || 99, builtin: true
      };
    });
    state.customTemplates.forEach(function (t, i) {
      list.push({
        id: t.id, name: t.name, icon: t.icon || '📝', category: t.category || '其他',
        content: t.content || '', order: 100 + i, builtin: false, created_at: t.created_at
      });
    });
    return list;
  }
  function publicTemplate(t) {
    return {
      id: t.id, name: t.name, icon: t.icon || '📝', category: t.category || '其他',
      content: t.content || '', builtin: !!t.builtin, order: t.order || 99
    };
  }
  function findTemplate(id) {
    if (!id) return null;
    var list = allTemplates();
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }
  /** 校验并规范化模板字段，返回 { fields } 或 { error } */
  function cleanTemplateFields(body, partial) {
    var out = {};
    if (!partial || body.name !== undefined) {
      var name = trimStr(body.name);
      if (!name) return { error: '模板名称不能为空' };
      if (name.length > 24) return { error: '模板名称不能超过 24 个字' };
      out.name = name;
    }
    if (body.icon !== undefined) out.icon = trimStr(body.icon).slice(0, 4) || '📝';
    if (body.category !== undefined) {
      var cat = trimStr(body.category).slice(0, 8) || '其他';
      out.category = TPL_CATS.indexOf(cat) >= 0 ? cat : '其他';
    }
    if (!partial || body.content !== undefined) {
      var content = trimStr(body.content);
      if (!content) return { error: '模板内容不能为空' };
      if (content.length > 4000) return { error: '模板内容过长（最多 4000 字）' };
      out.content = content;
    }
    return { fields: out };
  }

  // ------------------------------------------------------------ 会话 / 消息
  function makeTitle(text) {
    var t = String(text || '').replace(/[#*`>\-\[\]()]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!t) return '新对话';
    return t.slice(0, 26) + (t.length > 26 ? '…' : '');
  }
  function convSummary(c, msgs) {
    return {
      id: c.id, title: c.title || '新对话', created_at: c.created_at, updated_at: c.updated_at,
      provider: c.provider || '', model: c.model || '',
      message_count: (msgs || []).length
    };
  }
  function findConv(id) {
    for (var i = 0; i < state.conversations.length; i++) {
      if (state.conversations[i].id === id) return state.conversations[i];
    }
    return null;
  }
  function getMsgs(convId) {
    if (!state.messages[convId]) state.messages[convId] = [];
    return state.messages[convId];
  }
  function createConv(title, provider, model) {
    var ts = now();
    var c = {
      id: uid('c_'), title: title || '新对话', created_at: ts, updated_at: ts,
      provider: provider || '', model: model || ''
    };
    state.conversations.unshift(c);
    state.messages[c.id] = [];
    persist();
    return c;
  }
  function listConversations() {
    return state.conversations
      .map(function (c) { return convSummary(c, state.messages[c.id] || []); })
      .sort(function (a, b) { return (b.updated_at || 0) - (a.updated_at || 0); });
  }
  function listMessages(convId) {
    return (state.messages[convId] || []).map(function (m) {
      return {
        id: m.id, conversation_id: convId, role: m.role, content: m.content || '',
        reasoning: m.reasoning || '', created_at: m.created_at,
        plugin_id: m.plugin_id || null, provider: m.provider || null, model: m.model || null,
        elapsed_ms: m.elapsed_ms != null ? m.elapsed_ms : null,
        prompt_tokens: m.prompt_tokens != null ? m.prompt_tokens : null,
        completion_tokens: m.completion_tokens != null ? m.completion_tokens : null
      };
    });
  }

  // ------------------------------------------------------------ 全文搜索（v1.6）
  function flatText(s) {
    return String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
  }
  function searchSnippet(text, q) {
    var flat = flatText(text);
    var needle = String(q || '').toLowerCase();
    var idx = needle ? flat.toLowerCase().indexOf(needle) : -1;
    if (idx < 0) return flat.slice(0, 88) + (flat.length > 88 ? '…' : '');
    var start = Math.max(0, idx - 44);
    var end = Math.min(flat.length, idx + needle.length + 44);
    return (start > 0 ? '…' : '') + flat.slice(start, end) + (end < flat.length ? '…' : '');
  }
  function searchLocal(rawQ) {
    var q = flatText(rawQ);
    if (!q) return { query: '', results: [] };
    var needle = q.toLowerCase();
    var results = [];
    for (var i = 0; i < state.conversations.length; i++) {
      var c = state.conversations[i];
      var msgs = state.messages[c.id] || [];
      var title = c.title || '新对话';
      var titleMatch = title.toLowerCase().indexOf(needle) !== -1;
      var hits = [];
      for (var j = 0; j < msgs.length; j++) {
        var body = String(msgs[j].content || '');
        if (body.toLowerCase().indexOf(needle) !== -1) hits.push(msgs[j]);
      }
      if (!titleMatch && !hits.length) continue;
      var first = hits.length ? hits[0] : null;
      results.push({
        id: c.id, title: title, provider: c.provider || '', model: c.model || '',
        created_at: c.created_at, updated_at: c.updated_at || 0,
        message_count: msgs.length, title_match: titleMatch, match_count: hits.length,
        message_id: first ? first.id : null, role: first ? first.role : null,
        snippet: first ? searchSnippet(first.content, q) : ''
      });
    }
    results.sort(function (a, b) { return (b.updated_at || 0) - (a.updated_at || 0); });
    return { query: q, results: results.slice(0, 30) };
  }

  // ------------------------------------------------------------ 统计
  function pad2(n) { return n < 10 ? '0' + n : '' + n; }
  function dateKey(ts) {
    var d = new Date(ts);
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }
  function getStats() {
    var convs = state.conversations.length;
    var msgCount = 0, userCount = 0, asstCount = 0, chars = 0;
    var byModelMap = {};
    var dayMap = {};
    state.conversations.forEach(function (c) {
      (state.messages[c.id] || []).forEach(function (m) {
        msgCount++;
        chars += String(m.content || '').length;
        if (m.role === 'user') {
          userCount++;
          var dk = dateKey(m.created_at || now());
          dayMap[dk] = (dayMap[dk] || 0) + 1;
        } else if (m.role === 'assistant') {
          asstCount++;
          var mk = m.model || '未记录';
          byModelMap[mk] = (byModelMap[mk] || 0) + 1;
        }
      });
    });
    var byModel = Object.keys(byModelMap).map(function (k) { return { model: k, count: byModelMap[k] }; })
      .sort(function (a, b) { return b.count - a.count; }).slice(0, 6);
    // 最近 7 天
    var days = [];
    var today = new Date();
    for (var i = 6; i >= 0; i--) {
      var d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
      var k = d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
      days.push({ date: k, count: dayMap[k] || 0 });
    }
    return {
      conversations: convs,
      messages: msgCount,
      user_messages: userCount,
      assistant_messages: asstCount,
      chars: chars,
      est_tokens: Math.floor(chars / 1.6),
      by_model: byModel,
      active_days: days,
      custom_plugins: state.customPlugins.length
    };
  }

  // ------------------------------------------------------------ 错误文案
  function parseHttpError(status, body) {
    var message = '';
    try {
      var data = JSON.parse(body || '{}');
      var err = data.error;
      if (err && typeof err === 'object' && err.message) message = err.message;
      else if (typeof err === 'string') message = err;
      if (!message) message = data.message || data.detail || '';
    } catch (e) {
      message = String(body || '').replace(/\s+/g, ' ').trim().slice(0, 300);
    }
    var hints = {
      400: '请求参数有误',
      401: 'API Key 无效或未授权，请检查设置',
      402: '账户余额不足，请前往 DeepSeek 开放平台充值',
      403: '没有访问权限',
      404: '接口地址或模型不存在，请检查 Base URL / 模型名称',
      422: '请求参数格式错误',
      429: '请求过于频繁或并发超限，请稍后再试',
      500: '模型服务内部错误，请稍后重试',
      502: '模型服务网关错误，请稍后重试',
      503: '模型服务繁忙，请稍后重试',
      504: '模型服务超时，请稍后重试'
    };
    var hint = hints[status] || ('请求失败（HTTP ' + status + '）');
    return hint + (message ? '：' + message : '');
  }
  function netHint(provider, url) {
    if (provider === 'ollama') {
      return '无法连接本地 Ollama 服务（' + url + '）。请确认已运行 ollama serve；静态直连版由浏览器直接请求 Ollama，' +
        '需要允许跨域：启动前设置环境变量 OLLAMA_ORIGINS=*。';
    }
    return '无法连接 DeepSeek API（' + url + '）。请检查网络、Base URL，或浏览器是否拦截了跨域请求。';
  }
  function trimBase(base, fallback) {
    var b = String(base || '').trim().replace(/\/+$/, '');
    return b || fallback;
  }
  function authHeaders(key) {
    var h = { 'Content-Type': 'application/json' };
    if (key) h['Authorization'] = 'Bearer ' + key;
    return h;
  }

  // ------------------------------------------------------------ 测试连接 / 模型列表
  function testDeepseek(body) {
    var key = trimStr(body && body.api_key);
    if (!key || key.indexOf('••') === 0) key = state.settings.deepseek_api_key || '';
    var base = trimBase((body && body.base_url) || state.settings.deepseek_base_url, 'https://api.deepseek.com');
    var url = base + '/models';
    if (!origFetch) return Promise.resolve({ ok: false, message: '当前浏览器不支持 fetch', models: [] });
    return origFetch(url, { method: 'GET', headers: key ? { 'Authorization': 'Bearer ' + key } : {} })
      .then(function (res) {
        return res.text().then(function (text) {
          if (!res.ok) return { ok: false, message: parseHttpError(res.status, text), models: [] };
          var ids = [];
          try {
            var d = JSON.parse(text);
            (d.data || []).forEach(function (m) { if (m && m.id) ids.push(m.id); });
          } catch (e) { /* ignore */ }
          if (!ids.length) ids = ['deepseek-chat', 'deepseek-reasoner'];
          return { ok: true, message: '连接成功，可用模型 ' + ids.length + ' 个', models: ids };
        });
      })
      .catch(function () { return { ok: false, message: netHint('deepseek', url), models: [] }; });
  }

  function fetchOllamaModels(baseUrl) {
    var base = trimBase(baseUrl || state.settings.ollama_base_url, 'http://localhost:11434');
    var url = base + '/api/tags';
    if (!origFetch) return Promise.reject(new Error('当前浏览器不支持 fetch'));
    return origFetch(url, { method: 'GET' }).then(function (res) {
      return res.text().then(function (text) {
        if (!res.ok) throw new Error(parseHttpError(res.status, text));
        var models = [];
        try {
          var d = JSON.parse(text);
          (d.models || []).forEach(function (m) { if (m && m.name) models.push(m.name); });
        } catch (e) { /* ignore */ }
        return models;
      });
    });
  }

  function testOllama(body) {
    var base = trimBase(body && body.base_url, 'http://localhost:11434');
    var url = base + '/api/tags';
    return fetchOllamaModels(base).then(function (models) {
      if (!models.length) {
        return { ok: false, message: '已连接到 Ollama，但还没有下载任何模型。可执行 ollama pull deepseek-r1:7b 后重试。', models: [] };
      }
      return { ok: true, message: '连接成功，本地已安装 ' + models.length + ' 个模型', models: models };
    }).catch(function (err) {
      var msg = (err && err.message && err.message.indexOf('无法连接') === 0) ? err.message : netHint('ollama', url);
      return { ok: false, message: msg, models: [] };
    });
  }

  // ------------------------------------------------------------ 流式响应
  function sseFrame(event, data) {
    return 'event: ' + event + '\ndata: ' + JSON.stringify(data) + '\n\n';
  }

  // 一个极简异步读队列：reader.read() 返回 Promise<{value:Uint8Array, done:boolean}>
  function createStream() {
    var chunks = [], waiters = [], status = 0, err = null; // 0=open 1=closed 2=error
    function settle() {
      while (waiters.length) {
        if (chunks.length) waiters.shift().resolve({ value: chunks.shift(), done: false });
        else if (status === 1) waiters.shift().resolve({ value: undefined, done: true });
        else if (status === 2) waiters.shift().reject(err);
        else break;
      }
    }
    return {
      push: function (text) { if (status !== 0) return; chunks.push(utf8(text)); settle(); },
      close: function () { if (status === 0) { status = 1; settle(); } },
      fail: function (e) { if (status === 0) { status = 2; err = e; settle(); } },
      reader: {
        read: function () {
          return new Promise(function (resolve, reject) {
            if (chunks.length) return resolve({ value: chunks.shift(), done: false });
            if (status === 1) return resolve({ value: undefined, done: true });
            if (status === 2) return reject(err);
            waiters.push({ resolve: resolve, reject: reject });
          });
        }
      }
    };
  }

  // ------------------------------------------------------------ 对话（浏览器直连）
  function handleChat(body, init) {
    var s = state.settings;
    var provider = trimStr(body.provider) || trimStr(s.provider) || 'deepseek';
    if (provider !== 'deepseek' && provider !== 'ollama') {
      return Promise.resolve(detailError(400, 'provider 只能是 deepseek 或 ollama'));
    }
    var model = trimStr(body.model) || (provider === 'deepseek' ? s.deepseek_model : s.ollama_model) || '';
    model = trimStr(model);
    if (provider === 'deepseek' && !model) model = 'deepseek-chat';

    var oneShotId = trimStr(body.plugin_id) || null;
    var conv = body.conversation_id ? findConv(body.conversation_id) : null;
    if (body.conversation_id && !conv) {
      return Promise.resolve(detailError(404, '会话不存在（可能已被删除）'));
    }
    var created = false, title = '', convId;
    if (conv) {
      convId = conv.id;
      title = conv.title || '新对话';
    } else {
      if (body.regenerate) return Promise.resolve(detailError(400, '缺少会话 ID'));
      var firstContent = trimStr(body.content);
      if (!firstContent) return Promise.resolve(detailError(400, '消息内容不能为空'));
      conv = createConv(makeTitle(firstContent), provider, model);
      convId = conv.id;
      title = conv.title;
      created = true;
    }
    if (body.regenerate && body.edit_message_id) {
      return Promise.resolve(detailError(400, 'regenerate 与 edit_message_id 不能同时使用'));
    }

    var msgs = getMsgs(convId);
    var userMsgId = null;
    var content = trimStr(body.content);

    if (body.edit_message_id) {
      // 编辑某条用户消息并重发：保留到这条为止，删掉它之后的所有回复
      if (!content) return Promise.resolve(detailError(400, '消息内容不能为空'));
      if (content.length > 20000) return Promise.resolve(detailError(400, '单条消息过长（最多 20000 字）'));
      var target = null;
      for (var i = 0; i < msgs.length; i++) if (msgs[i].id === body.edit_message_id) { target = msgs[i]; break; }
      if (!target || target.role !== 'user') return Promise.resolve(detailError(404, '要编辑的消息不存在'));
      var cut = msgs.indexOf(target);
      msgs.length = cut + 1;
      target.content = content;
      if (!oneShotId) oneShotId = target.plugin_id || null;
      // 编辑首条用户消息 → 用新内容重新生成标题（与首次发送一致）
      var firstUser = null;
      for (var j = 0; j < msgs.length; j++) if (msgs[j].role === 'user') { firstUser = msgs[j]; break; }
      if (firstUser && firstUser.id === target.id) {
        title = makeTitle(content);
        conv.title = title;
      }
    } else if (body.regenerate) {
      var userMsgs = msgs.filter(function (m) { return m.role === 'user'; });
      if (!userMsgs.length) return Promise.resolve(detailError(400, '当前会话没有可重新生成的内容'));
      // 去掉最后一条助手回复
      if (msgs.length && msgs[msgs.length - 1].role === 'assistant') msgs.pop();
      var lastUser = userMsgs[userMsgs.length - 1];
      content = lastUser.content || '';
      if (!oneShotId) oneShotId = lastUser.plugin_id || null;
    } else {
      if (!content) return Promise.resolve(detailError(400, '消息内容不能为空'));
      if (content.length > 20000) return Promise.resolve(detailError(400, '单条消息过长（最多 20000 字）'));
      var um = {
        id: uid('m_'), role: 'user', content: content, reasoning: '', created_at: now(),
        plugin_id: oneShotId, provider: null, model: null,
        elapsed_ms: null, prompt_tokens: null, completion_tokens: null
      };
      msgs.push(um);
      userMsgId = um.id;
      if ((conv.title === '' || conv.title === '新对话') && msgs.length === 1) {
        title = makeTitle(content);
        conv.title = title;
      }
    }

    // 组装插件与给模型的消息
    var usedPlugins = enabledPluginsList();
    if (oneShotId) {
      var oneP = findPlugin(oneShotId);
      if (oneP && !usedPlugins.some(function (p) { return p.id === oneP.id; })) usedPlugins.push(oneP);
    }
    var systemParts = [];
    var basePrompt = trimStr(s.system_prompt);
    if (basePrompt) systemParts.push(basePrompt);
    usedPlugins.forEach(function (p) { systemParts.push('【插件：' + p.name + '】\n' + (p.system_prompt || '')); });
    // 长期记忆卡（v1.7）：与后端一致，排在插件之后
    if (state.memories && state.memories.length) {
      var mlist = state.memories.slice().sort(function (a, b) { return (b.created_at || 0) - (a.created_at || 0); });
      var mlines = [];
      mlist.slice(0, 30).forEach(function (m) {
        var mtxt = trimStr(m.content);
        if (!mtxt) return;
        var mtag = trimStr(m.tag);
        mlines.push('- ' + mtxt + (mtag ? '（' + mtag + '）' : ''));
      });
      if (mlines.length) {
        systemParts.push('【长期记忆】以下是用户明确希望你记住的信息，回答时自然参考，不要刻意复述，也不要声称自己「查到了记录」：\n' + mlines.join('\n'));
      }
    }
    var apiMessages = [];
    if (systemParts.length) apiMessages.push({ role: 'system', content: systemParts.join('\n\n') });
    msgs.forEach(function (m) {
      if ((m.role === 'user' || m.role === 'assistant') && trimStr(m.content)) {
        apiMessages.push({ role: m.role, content: m.content });
      }
    });

    var temperature = typeof s.temperature === 'number' ? s.temperature : 1;
    var signal = init && init.signal;
    var stream = createStream();
    var started = now();
    var msgId = uid('m_');
    var contentParts = [], reasoningParts = [], usage = [null, null];
    var saved = false;

    function emit(ev, data) { stream.push(sseFrame(ev, data)); }

    function saveAssistant() {
      if (saved) return;
      saved = true;
      var text = contentParts.join('');
      var rtext = reasoningParts.join('');
      if (!text && !rtext) return;
      msgs.push({
        id: msgId, role: 'assistant', content: text, reasoning: rtext, created_at: now(),
        plugin_id: oneShotId, provider: provider, model: model,
        elapsed_ms: now() - started,
        prompt_tokens: usage[0], completion_tokens: usage[1]
      });
      conv.updated_at = now();
      conv.provider = provider;
      conv.model = model;
      persist();
    }

    // 立刻持久化新会话 / 用户消息 / 标题
    persist();

    function finishOk() {
      saveAssistant();
      emit('done', {
        message_id: msgId, conversation_id: convId, title: title,
        elapsed_ms: now() - started, user_message_id: userMsgId,
        usage: { prompt_tokens: usage[0], completion_tokens: usage[1] }
      });
      stream.close();
    }
    function finishError(err) {
      if (isAbortError(err, signal)) {
        // 用户点了停止：保存已生成的部分，并让读取端以 AbortError 结束
        saveAssistant();
        stream.fail(makeAbortError());
        return;
      }
      saveAssistant();
      var message = (err && err.message) || String(err);
      emit('error', { message: message });
      stream.close();
    }

    function runDeepseek() {
      var key = trimStr(s.deepseek_api_key);
      if (!key) {
        finishError(new Error('尚未配置 DeepSeek API Key。请点击左下角「设置」填写后再试。'));
        return;
      }
      if (!origFetch) { finishError(new Error('当前浏览器不支持 fetch')); return; }
      var base = trimBase(s.deepseek_base_url, 'https://api.deepseek.com');
      var url = /\/chat\/completions$/.test(base) ? base : base + '/chat/completions';
      var payload = { model: model || 'deepseek-chat', messages: apiMessages, stream: true, stream_options: { include_usage: true } };
      var isReasoner = /reasoner|r1/i.test(model || '');
      if (!isReasoner) payload.temperature = temperature;
      var headers = authHeaders(key);
      headers['Accept'] = 'text/event-stream';

      origFetch(url, { method: 'POST', headers: headers, body: JSON.stringify(payload), signal: signal })
        .then(function (res) {
          if (!res.ok) {
            return res.text().then(function (text) { throw new Error(parseHttpError(res.status, text)); });
          }
          var reader = res.body.getReader();
          var decoder = new TextDecoder('utf-8');
          var buf = '';
          function pump() {
            return reader.read().then(function (r) {
              if (r.done) return;
              buf += decoder.decode(r.value, { stream: true });
              var idx;
              while ((idx = buf.indexOf('\n')) !== -1) {
                var line = buf.slice(0, idx).trim();
                buf = buf.slice(idx + 1);
                if (!line || line.indexOf('data:') !== 0) continue;
                var data = line.slice(5).trim();
                if (data === '[DONE]') return;
                var obj;
                try { obj = JSON.parse(data); } catch (e) { continue; }
                if (obj.error) {
                  var em = (obj.error && obj.error.message) || String(obj.error);
                  throw new Error('模型返回错误：' + em);
                }
                var u = obj.usage;
                if (u && (u.prompt_tokens || u.completion_tokens)) {
                  usage[0] = u.prompt_tokens != null ? u.prompt_tokens : usage[0];
                  usage[1] = u.completion_tokens != null ? u.completion_tokens : usage[1];
                }
                var ch = (obj.choices || [])[0];
                if (!ch) continue;
                var delta = ch.delta || {};
                if (delta.reasoning_content) {
                  reasoningParts.push(delta.reasoning_content);
                  emit('reasoning', { content: delta.reasoning_content });
                }
                if (delta.content) {
                  contentParts.push(delta.content);
                  emit('delta', { content: delta.content });
                }
              }
              return pump();
            });
          }
          return pump();
        })
        .then(function () { finishOk(); })
        .catch(function (err) {
          if (!isAbortError(err, signal) && err && err.name === 'TypeError') {
            err = new Error(netHint('deepseek', url));
          }
          finishError(err);
        });
    }

    function runOllama() {
      if (!model) {
        finishError(new Error('尚未选择 Ollama 模型。请先在「设置 → 本地 Ollama」中点击刷新并选择模型。'));
        return;
      }
      if (!origFetch) { finishError(new Error('当前浏览器不支持 fetch')); return; }
      var base = trimBase(s.ollama_base_url, 'http://localhost:11434');
      var url = base + '/api/chat';
      var payload = {
        model: model, messages: apiMessages, stream: true,
        options: { temperature: temperature }
      };
      origFetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload), signal: signal })
        .then(function (res) {
          if (!res.ok) {
            return res.text().then(function (text) { throw new Error(parseHttpError(res.status, text)); });
          }
          var reader = res.body.getReader();
          var decoder = new TextDecoder('utf-8');
          var buf = '';
          function pump() {
            return reader.read().then(function (r) {
              if (r.done) return;
              buf += decoder.decode(r.value, { stream: true });
              var idx;
              while ((idx = buf.indexOf('\n')) !== -1) {
                var line = buf.slice(0, idx).trim();
                buf = buf.slice(idx + 1);
                if (!line) continue;
                var obj;
                try { obj = JSON.parse(line); } catch (e) { continue; }
                if (obj.error) throw new Error('Ollama 返回错误：' + obj.error);
                var msg = obj.message || {};
                if (msg.thinking) {
                  reasoningParts.push(msg.thinking);
                  emit('reasoning', { content: msg.thinking });
                }
                if (msg.content) {
                  contentParts.push(msg.content);
                  emit('delta', { content: msg.content });
                }
                if (obj.done) {
                  if (obj.prompt_eval_count || obj.eval_count) {
                    usage[0] = obj.prompt_eval_count != null ? obj.prompt_eval_count : usage[0];
                    usage[1] = obj.eval_count != null ? obj.eval_count : usage[1];
                  }
                  return;
                }
              }
              return pump();
            });
          }
          return pump();
        })
        .then(function () { finishOk(); })
        .catch(function (err) {
          if (!isAbortError(err, signal) && err && err.name === 'TypeError') {
            err = new Error(netHint('ollama', url));
          }
          finishError(err);
        });
    }

    // 先发 meta（会话/标题/模型/插件），再开始连模型
    emit('meta', {
      conversation_id: convId, title: title, created: created,
      provider: provider, model: model,
      plugins: usedPlugins.map(function (p) { return { id: p.id, name: p.name, icon: p.icon }; })
    });

    if (provider === 'deepseek') runDeepseek(); else runOllama();

    return Promise.resolve({
      ok: true,
      status: 200,
      body: { getReader: function () { return stream.reader; } }
    });
  }

  // ------------------------------------------------------------ 路由
  function route(url, init) {
    var method = ((init && init.method) || 'GET').toUpperCase();
    var raw = String(url);
    var clean = raw.split('#')[0];
    var qi = clean.indexOf('?');
    var query = qi >= 0 ? clean.slice(qi + 1) : '';
    var p = qi >= 0 ? clean.slice(0, qi) : clean;
    var idx = p.lastIndexOf('/api/');
    var path = idx >= 0 ? p.slice(idx + 5) : p;
    var body = {};
    if (init && init.body != null) {
      if (typeof init.body === 'string') {
        try { body = JSON.parse(init.body); } catch (e) { body = {}; }
      } else if (typeof init.body === 'object') {
        body = init.body;
      }
    }

    // 鉴权：静态直连版无访问令牌
    if (path === 'auth/status') {
      return Promise.resolve(jsonRes(200, { protected: false, authorized: true, token_mode: false }));
    }
    if (path === 'auth/login') return Promise.resolve(jsonRes(200, { ok: true }));

    if (path === 'settings') {
      if (method === 'PUT') return Promise.resolve(jsonRes(200, applySettingsPatch(body)));
      return Promise.resolve(jsonRes(200, publicSettings()));
    }
    if (path === 'settings/test') {
      if (method !== 'POST') return Promise.resolve(detailError(405, '方法不允许'));
      var tpro = trimStr(body.provider);
      if (tpro === 'deepseek') return testDeepseek(body).then(function (r) { return jsonRes(200, r); });
      if (tpro === 'ollama') return testOllama(body).then(function (r) { return jsonRes(200, r); });
      return Promise.resolve(detailError(400, '未知的 provider'));
    }
    if (path === 'models') {
      var provider = '';
      query.split('&').forEach(function (kv) {
        var pair = kv.split('=');
        if (decodeURIComponent(pair[0] || '') === 'provider') provider = decodeURIComponent(pair[1] || '');
      });
      if (provider === 'deepseek') return Promise.resolve(jsonRes(200, { models: ['deepseek-chat', 'deepseek-reasoner'], error: null }));
      if (provider === 'ollama') {
        return fetchOllamaModels('').then(function (models) {
          return jsonRes(200, { models: models, error: null });
        }).catch(function () {
          return jsonRes(200, { models: [], error: netHint('ollama', trimBase(state.settings.ollama_base_url, 'http://localhost:11434') + '/api/tags') });
        });
      }
      return Promise.resolve(detailError(400, '未知的 provider'));
    }
    if (path === 'stats') return Promise.resolve(jsonRes(200, getStats()));

    if (path === 'search') {
      var sq = '';
      query.split('&').forEach(function (kv) {
        var pair = kv.split('=');
        var key = '';
        try { key = decodeURIComponent(pair[0] || ''); } catch (e) { key = ''; }
        if (key !== 'q') return;
        try { sq = decodeURIComponent((pair[1] || '').replace(/\+/g, ' ')); } catch (e) { sq = ''; }
      });
      return Promise.resolve(jsonRes(200, searchLocal(sq.slice(0, 80))));
    }

    if (path === 'plugins') {
      if (method === 'GET') {
        var enabled = {};
        (state.settings.enabled_plugins || []).forEach(function (id) { enabled[id] = true; });
        return Promise.resolve(jsonRes(200, {
          plugins: allPlugins().map(function (pl) { return publicPlugin(pl, enabled); })
        }));
      }
      if (method === 'POST') {
        var name = trimStr(body.name), prompt = trimStr(body.system_prompt);
        if (!name) return Promise.resolve(detailError(400, '插件名称不能为空'));
        if (name.length > 24) return Promise.resolve(detailError(400, '插件名称不能超过 24 个字'));
        if (!prompt) return Promise.resolve(detailError(400, '系统提示词不能为空'));
        if (prompt.length > 4000) return Promise.resolve(detailError(400, '系统提示词过长（最多 4000 字）'));
        var command = trimStr(body.command).toLowerCase();
        if (command && command.charAt(0) !== '/') command = '/' + command;
        if (command && !/^\/[a-z0-9_\-]{1,20}$/.test(command)) {
          return Promise.resolve(detailError(400, '触发指令只能包含字母、数字、- 和 _，如 /translate'));
        }
        if (command) {
          var clash = allPlugins().filter(function (pl) { return (pl.command || '').toLowerCase() === command; })[0];
          if (clash) return Promise.resolve(detailError(400, '指令 ' + command + ' 已被插件「' + clash.name + '」占用'));
        }
        var np = {
          id: uid('p_'), name: name, icon: trimStr(body.icon).slice(0, 4) || '🧩',
          description: trimStr(body.description).slice(0, 200), command: command,
          system_prompt: prompt, order: 50, builtin: false, created_at: now()
        };
        state.customPlugins.push(np);
        persist();
        return Promise.resolve(jsonRes(200, publicPlugin(np, null)));
      }
    }
    if (path.indexOf('plugins/') === 0) {
      var pid = decodeURIComponent(path.slice('plugins/'.length));
      if (method === 'DELETE') {
        var targetP = null;
        for (var pi = 0; pi < state.customPlugins.length; pi++) if (state.customPlugins[pi].id === pid) { targetP = state.customPlugins[pi]; break; }
        var isBuiltin = builtinPlugins().some(function (pl) { return pl.id === pid; });
        if (isBuiltin) return Promise.resolve(detailError(400, '内置插件不可删除，可以将其关闭'));
        if (!targetP) return Promise.resolve(detailError(404, '插件不存在'));
        state.customPlugins = state.customPlugins.filter(function (pl) { return pl.id !== pid; });
        state.settings.enabled_plugins = (state.settings.enabled_plugins || []).filter(function (x) { return x !== pid; });
        persist();
        return Promise.resolve(jsonRes(200, { ok: true }));
      }
    }

    // 长期记忆卡（v1.7）：与后端 /api/memories 同规则
    if (path === 'memories') {
      if (method === 'GET') {
        var sortedMem = state.memories.slice().sort(function (a, b) { return (b.created_at || 0) - (a.created_at || 0); });
        return Promise.resolve(jsonRes(200, { memories: sortedMem }));
      }
      if (method === 'POST') {
        var mc = trimStr(body.content).replace(/\s+/g, ' ');
        if (!mc) return Promise.resolve(detailError(400, '记忆内容不能为空'));
        if (mc.length > 500) return Promise.resolve(detailError(400, '单条记忆最多 500 字'));
        if (state.memories.length >= 50) return Promise.resolve(detailError(400, '记忆卡最多 50 条，请先删掉一些'));
        var mt = trimStr(body.tag).replace(/\s+/g, ' ').slice(0, 12);
        var nm = { id: uid('mem_'), content: mc, tag: mt, created_at: now() };
        state.memories.unshift(nm);
        persist();
        return Promise.resolve(jsonRes(200, nm));
      }
      return Promise.resolve(detailError(405, '方法不允许'));
    }
    if (path.indexOf('memories/') === 0) {
      var memId = decodeURIComponent(path.slice('memories/'.length));
      if (method === 'DELETE') {
        var memBefore = state.memories.length;
        state.memories = state.memories.filter(function (x) { return x.id !== memId; });
        if (state.memories.length === memBefore) return Promise.resolve(detailError(404, '记忆不存在'));
        persist();
        return Promise.resolve(jsonRes(200, { ok: true }));
      }
      return Promise.resolve(detailError(405, '方法不允许'));
    }

    if (path === 'templates') {
      if (method === 'GET') {
        return Promise.resolve(jsonRes(200, { templates: allTemplates().map(publicTemplate) }));
      }
      if (method === 'POST') {
        var ct = cleanTemplateFields(body, false);
        if (ct.error) return Promise.resolve(detailError(400, ct.error));
        var nt = {
          id: uid('tpl_'), name: ct.fields.name, icon: ct.fields.icon || '📝',
          category: ct.fields.category || '其他', content: ct.fields.content, created_at: now()
        };
        state.customTemplates.push(nt);
        persist();
        return Promise.resolve(jsonRes(200, publicTemplate({
          id: nt.id, name: nt.name, icon: nt.icon, category: nt.category,
          content: nt.content, builtin: false, order: 100 + state.customTemplates.length - 1
        })));
      }
      return Promise.resolve(detailError(405, '方法不允许'));
    }
    if (path.indexOf('templates/') === 0) {
      var tid = decodeURIComponent(path.slice('templates/'.length));
      var tpl = findTemplate(tid);
      if (!tpl) return Promise.resolve(detailError(404, '模板不存在'));
      if (method === 'PUT') {
        if (tpl.builtin) return Promise.resolve(detailError(400, '内置模板不可修改，可以复制内容后新建自定义模板'));
        var ut = cleanTemplateFields(body, true);
        if (ut.error) return Promise.resolve(detailError(400, ut.error));
        for (var ti = 0; ti < state.customTemplates.length; ti++) {
          if (state.customTemplates[ti].id !== tid) continue;
          if (ut.fields.name !== undefined) state.customTemplates[ti].name = ut.fields.name;
          if (ut.fields.icon !== undefined) state.customTemplates[ti].icon = ut.fields.icon;
          if (ut.fields.category !== undefined) state.customTemplates[ti].category = ut.fields.category;
          if (ut.fields.content !== undefined) state.customTemplates[ti].content = ut.fields.content;
          break;
        }
        persist();
        return Promise.resolve(jsonRes(200, publicTemplate(findTemplate(tid))));
      }
      if (method === 'DELETE') {
        if (tpl.builtin) return Promise.resolve(detailError(400, '内置模板不可删除'));
        state.customTemplates = state.customTemplates.filter(function (x) { return x.id !== tid; });
        persist();
        return Promise.resolve(jsonRes(200, { ok: true }));
      }
      return Promise.resolve(detailError(405, '方法不允许'));
    }

    if (path === 'conversations') {
      if (method === 'GET') return Promise.resolve(jsonRes(200, { conversations: listConversations() }));
      if (method === 'POST') {
        var ctitle = trimStr(body.title) || '新对话';
        var nc = createConv(ctitle.slice(0, 60) || '新对话', '', '');
        return Promise.resolve(jsonRes(200, convSummary(nc, [])));
      }
    }
    if (/^conversations\/[^/]+\/branch$/.test(path)) {
      if (method !== 'POST') return Promise.resolve(detailError(405, '方法不允许'));
      var bcid = decodeURIComponent(path.slice('conversations/'.length, path.length - '/branch'.length));
      var srcConv = findConv(bcid);
      if (!srcConv) return Promise.resolve(detailError(404, '会话不存在'));
      var bmid = trimStr(body.message_id);
      if (!bmid) return Promise.resolve(detailError(400, '缺少消息 ID'));
      var smsgs = state.messages[bcid] || [];
      var bcut = -1;
      for (var bi = 0; bi < smsgs.length; bi++) {
        if (smsgs[bi].id === bmid) { bcut = bi; break; }
      }
      if (bcut < 0) return Promise.resolve(detailError(404, '要分叉的消息不存在'));
      var btitle = ('分支 · ' + (srcConv.title || '新对话')).trim().slice(0, 60);
      var bconv = createConv(btitle, srcConv.provider || '', srcConv.model || '');
      var bcopies = [];
      for (var bj = 0; bj <= bcut; bj++) {
        var bcm = clone(smsgs[bj]);
        bcm.id = uid('m_');
        bcopies.push(bcm);
      }
      state.messages[bconv.id] = bcopies;
      bconv.updated_at = now();
      persist();
      return Promise.resolve(jsonRes(200, { conversation: convSummary(bconv, bcopies), message_count: bcopies.length }));
    }

    if (path.indexOf('conversations/') === 0) {
      var cid = decodeURIComponent(path.slice('conversations/'.length));
      var conv = findConv(cid);
      if (!conv) return Promise.resolve(detailError(404, '会话不存在'));
      if (method === 'GET') {
        return Promise.resolve(jsonRes(200, { conversation: convSummary(conv, state.messages[cid] || []), messages: listMessages(cid) }));
      }
      if (method === 'PATCH') {
        var nt = trimStr(body.title).slice(0, 60);
        if (!nt) return Promise.resolve(detailError(400, '标题不能为空'));
        conv.title = nt;
        persist();
        return Promise.resolve(jsonRes(200, convSummary(conv, state.messages[cid] || [])));
      }
      if (method === 'DELETE') {
        state.conversations = state.conversations.filter(function (c) { return c.id !== cid; });
        delete state.messages[cid];
        persist();
        return Promise.resolve(jsonRes(200, { ok: true }));
      }
    }

    if (path === 'chat') {
      if (method !== 'POST') return Promise.resolve(detailError(405, '方法不允许'));
      return handleChat(body, init || {});
    }

    return Promise.resolve(detailError(404, '静态直连版不支持该接口：' + path));
  }

  function dispatch(url, init) {
    try {
      return Promise.resolve(route(url, init)).catch(function (err) {
        if (err && err.status && err.detail) return detailError(err.status, err.detail);
        return detailError(500, '静态直连版内部错误：' + ((err && err.message) || err));
      });
    } catch (err) {
      if (err && err.status && err.detail) return Promise.resolve(detailError(err.status, err.detail));
      return Promise.resolve(detailError(500, '静态直连版内部错误：' + ((err && err.message) || err)));
    }
  }

  // ------------------------------------------------------------ 拦截 fetch
  function isApiRequest(url) {
    var u = String(url || '');
    if (/^(data|blob):/i.test(u)) return false;
    if (/^https?:\/\//i.test(u)) {
      try {
        if (u.indexOf(window.location.origin + '/') !== 0) return false;
      } catch (e) { return false; }
    }
    return /(^|\/)api\//.test(u) || u.indexOf('./api/') === 0 || u.indexOf('api/') === 0;
  }

  window.fetch = function (input, init) {
    var url = '';
    if (typeof input === 'string') url = input;
    else if (input && typeof input === 'object') url = input.url || String(input);
    if (isApiRequest(url)) return dispatch(url, init);
    if (origFetch) return origFetch(input, init);
    return Promise.reject(new Error('当前浏览器不支持 fetch'));
  };

  // ------------------------------------------------------------ 页面提示 / DOM 适配
  function decorate() {
    try {
      var body = document.body;
      if (body) body.classList.add('ybz-static-mode');
      // 静态版没有服务器，隐藏「访问令牌」相关入口与设置项
      var tokenBtn = document.getElementById('home-token-btn');
      if (tokenBtn) tokenBtn.style.display = 'none';
      var tokenCard = document.querySelector('.tool-card[data-tool="token"]');
      if (tokenCard) tokenCard.style.display = 'none';
      var pwd = document.getElementById('set-password');
      if (pwd && pwd.closest) {
        var sec = pwd.closest('.settings-section');
        if (sec) sec.style.display = 'none';
      }
      // 设置里 API Key 的说明改为静态版本地存储
      var decs = document.querySelectorAll('#panel-deepseek .desc');
      for (var i = 0; i < decs.length; i++) {
        if (decs[i].textContent && decs[i].textContent.indexOf('platform.deepseek.com') !== -1) {
          decs[i].textContent = '在 platform.deepseek.com 创建 API Key。静态直连版只保存在你本机浏览器（localStorage），由浏览器直接请求 DeepSeek 官方 API。';
        }
      }
    } catch (e) { /* ignore */ }
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', decorate);
  } else {
    decorate();
  }
})();
