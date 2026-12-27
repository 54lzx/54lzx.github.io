(() => {
  var __async = (__this, __arguments, generator) => {
    return new Promise((resolve, reject) => {
      var fulfilled = (value) => {
        try {
          step(generator.next(value));
        } catch (e) {
          reject(e);
        }
      };
      var rejected = (value) => {
        try {
          step(generator.throw(value));
        } catch (e) {
          reject(e);
        }
      };
      var step = (x) => x.done ? resolve(x.value) : Promise.resolve(x.value).then(fulfilled, rejected);
      step((generator = generator.apply(__this, __arguments)).next());
    });
  };
  (function() {
    "use strict";
    const $ = (sel, root) => (root || document).querySelector(sel);
    const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
    const esc = (s) => MD.escapeHtml(s);
    function div(cls) {
      const d = document.createElement("div");
      if (cls) d.className = cls;
      return d;
    }
    function span(cls, text) {
      const s = document.createElement("span");
      if (cls) s.className = cls;
      if (text != null) s.textContent = text;
      return s;
    }
    function iconHtml(icon, extraClass) {
      const cls = "i" + (extraClass ? " " + extraClass : "");
      if (icon && icon.indexOf("svg:") === 0) {
        return '<svg class="' + cls + '"><use href="#i-' + esc(icon.slice(4)) + '"/></svg>';
      }
      return esc(icon || "🧩");
    }
    function pluginLabelHtml(p) {
      return iconHtml(p.icon) + " " + esc(p.name);
    }
    function getToken() {
      try {
        return localStorage.getItem("ybz-token") || "";
      } catch (e) {
        return "";
      }
    }
    function setToken(token) {
      try {
        if (token) localStorage.setItem("ybz-token", token);
        else localStorage.removeItem("ybz-token");
      } catch (e) {
      }
    }
    function api(path, opts) {
      return __async(this, null, function* () {
        opts = opts || {};
        const init2 = { method: opts.method || "GET", headers: {} };
        const token = opts.token !== void 0 ? opts.token : getToken();
        if (token) init2.headers["X-API-Token"] = token;
        if (opts.body !== void 0) {
          init2.headers["Content-Type"] = "application/json";
          init2.body = JSON.stringify(opts.body);
        }
        const res = yield fetch("./api" + path, init2);
        let data = null;
        const text = yield res.text();
        if (text) {
          try {
            data = JSON.parse(text);
          } catch (e) {
            data = null;
          }
        }
        if (!res.ok) {
          let msg = "请求失败（HTTP " + res.status + "）";
          if (data && data.detail) {
            msg = typeof data.detail === "string" ? data.detail : JSON.stringify(data.detail);
          }
          if (res.status === 401 && !opts.skipAuth) {
            openTokenGate("这个应用需要访问令牌才能使用，请填写后再试。");
          }
          const err = new Error(msg);
          err.status = res.status;
          throw err;
        }
        return data;
      });
    }
    const state = {
      theme: "dark",
      // 实际生效的明暗：dark | light
      themeMode: "dark",
      // 用户选择：dark | light | auto（与后端 settings.theme_mode 同步）
      accent: "indigo",
      settings: null,
      stats: null,
      conversations: [],
      convQuery: "",
      searchResults: null,
      // v1.6 全文搜索结果：null=未返回，数组=已返回（[] 为空结果）
      searchLoading: false,
      searchFailed: false,
      searchSeq: 0,
      currentId: null,
      currentTitle: "新对话",
      messages: [],
      editingId: null,
      plugins: [],
      templates: [],
      // 提示词模板（v1.5）
      tmplQuery: "",
      editingTemplateId: null,
      memories: [],
      // 长期记忆卡（v1.7）
      pcOpen: false,
      // 提示词体检面板是否展开（v1.7）
      ollamaModels: null,
      // {models, error} | null
      streaming: false,
      abortController: null,
      autoScroll: true,
      slashItems: [],
      slashIndex: 0,
      loading: true,
      bootError: null,
      homeTab: "home",
      sidebarCollapsed: false
    };
    const THEME_KEY = "ds-assistant-theme";
    const THEME_MODE_KEY = "ds-assistant-theme-mode";
    const SIDEBAR_COLLAPSED_KEY = "ds-assistant-sidebar-collapsed";
    const IS_MAC = (function() {
      try {
        return /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent || "");
      } catch (e) {
        return false;
      }
    })();
    const el = {};
    function cacheDom() {
      const ids = [
        "sidebar",
        "sidebar-overlay",
        "btn-menu",
        "conv-list",
        "btn-new-chat",
        "btn-plugins-side",
        "btn-settings-side",
        "conv-title",
        "model-btn",
        "model-label",
        "model-dot",
        "model-pop",
        "theme-btn",
        "theme-icon-use",
        "chat",
        "welcome",
        "suggestions",
        "messages",
        "plugin-chips",
        "composer",
        "input",
        "btn-send",
        "send-icon-use",
        "btn-plugin-composer",
        "slash-menu",
        "toast-root",
        "modal-settings",
        "provider-tabs",
        "panel-deepseek",
        "panel-ollama",
        "set-api-key",
        "set-eye",
        "eye-use",
        "set-deepseek-url",
        "ds-model-cards",
        "btn-test-deepseek",
        "test-result-deepseek",
        "set-ollama-url",
        "set-ollama-model",
        "btn-refresh-ollama",
        "ollama-hint",
        "test-result-ollama",
        "set-temp",
        "set-temp-val",
        "set-sysprompt",
        "btn-save-settings",
        "modal-plugins",
        "plugin-list-view",
        "plugin-grid",
        "btn-new-plugin",
        "plugin-form",
        "pf-name",
        "pf-icon",
        "pf-command",
        "pf-desc",
        "pf-prompt",
        "btn-plugin-form-back",
        "btn-create-plugin",
        "modal-confirm",
        "confirm-title",
        "confirm-message",
        "btn-confirm-ok",
        "btn-confirm-cancel",
        "accent-grid",
        "set-password",
        "set-clear-password",
        "password-state",
        "password-desc",
        "lock-screen",
        "lock-form",
        "lock-password",
        "lock-submit",
        "lock-error",
        "app",
        "home-tools",
        "home-status",
        "boot-error",
        "boot-error-text",
        "boot-error-actions",
        "welcome-suggestions",
        "quick-tools",
        "btn-quick-tools",
        "modal-token",
        "set-token",
        "btn-save-token",
        "btn-token-settings",
        "lock-token-help",
        "lock-go-settings",
        "home-token-btn",
        "home-key-btn",
        "home-token-state",
        "boot-retry",
        "modal-plugins",
        "quick-tool-list",
        "nav-home",
        "nav-plugins",
        "nav-settings",
        "btn-quick-tool",
        "btn-composer-send",
        "conv-search",
        "conv-search-wrap",
        "conv-search-clear",
        "btn-collapse-side",
        "btn-export-chat",
        "side-stats",
        "home-stats",
        "home-models",
        "theme-mode-segment",
        // v1.5 提示词模板
        "btn-template-composer",
        "template-pop",
        "tmpl-search",
        "tmpl-list",
        "btn-manage-templates",
        "modal-templates",
        "template-list-view",
        "template-grid",
        "btn-new-template",
        "template-form",
        "tf-form-title",
        "tf-name",
        "tf-icon",
        "tf-category",
        "tf-content",
        "btn-template-form-back",
        "btn-save-template",
        // v1.7 长期记忆 / 提示词体检
        "btn-memory-side",
        "modal-memories",
        "memory-input",
        "memory-tag",
        "btn-add-memory",
        "memory-list",
        "prompt-check",
        "pc-pill",
        "pc-score",
        "pc-tip",
        "pc-panel"
      ];
      ids.forEach((id) => {
        const key = id.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
        el[key] = document.getElementById(id);
      });
    }
    function toast(message, type, ms) {
      const t = document.createElement("div");
      t.className = "toast" + (type === "error" ? " error" : "");
      t.textContent = message;
      el.toastRoot.appendChild(t);
      const life = ms || 2200;
      setTimeout(() => {
        t.style.transition = "opacity .25s ease";
        t.style.opacity = "0";
        setTimeout(() => t.remove(), 260);
      }, life);
    }
    function prefersLight() {
      try {
        return !!(window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches);
      } catch (e) {
        return false;
      }
    }
    function applyTheme(theme) {
      theme = theme === "light" ? "light" : "dark";
      state.theme = theme;
      document.documentElement.setAttribute("data-theme", theme);
      const light = document.getElementById("hljs-light");
      const dark = document.getElementById("hljs-dark");
      if (light && dark) {
        light.disabled = theme === "dark";
        dark.disabled = theme !== "dark";
      }
      if (el.themeIconUse) el.themeIconUse.setAttribute("href", theme === "dark" ? "#i-sun" : "#i-moon");
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute("content", theme === "dark" ? "#0b0e14" : "#ffffff");
      if (el.themeBtn) el.themeBtn.title = theme === "dark" ? "切换到浅色外观" : "切换到深色外观";
      try {
        localStorage.setItem(THEME_KEY, theme);
      } catch (e) {
      }
      highlightThemeMode();
    }
    function resolveTheme(mode) {
      if (mode === "auto") return prefersLight() ? "light" : "dark";
      return mode === "light" ? "light" : "dark";
    }
    function applyThemeMode(mode, persist, onlyMode) {
      if (mode !== "light" && mode !== "auto") mode = "dark";
      state.themeMode = mode;
      try {
        localStorage.setItem(THEME_MODE_KEY, mode);
      } catch (e) {
      }
      applyTheme(resolveTheme(mode));
      highlightThemeMode();
      if (state.settings) state.settings.theme_mode = mode;
      if (persist === false || !state.settings) return;
      const body = onlyMode ? { theme_mode: mode } : { theme_mode: mode, theme_accent: state.accent };
      api("/settings", { method: "PUT", body }).then((res) => {
        if (res && res.theme_mode) state.settings = res;
      }).catch(function() {
      });
    }
    function highlightThemeMode() {
      if (!el.themeModeSegment) return;
      $$("button", el.themeModeSegment).forEach((b) => {
        b.classList.toggle("active", b.dataset.mode === state.themeMode);
      });
    }
    function initTheme() {
      let mode = null;
      let savedTheme = null;
      try {
        mode = localStorage.getItem(THEME_MODE_KEY);
        savedTheme = localStorage.getItem(THEME_KEY);
      } catch (e) {
      }
      if (!mode && (savedTheme === "light" || savedTheme === "dark")) mode = savedTheme;
      if (!mode) mode = "dark";
      state.themeMode = mode;
      const initial = document.documentElement.getAttribute("data-theme");
      applyTheme(resolveTheme(mode) || (initial === "light" ? "light" : "dark"));
      try {
        if (window.matchMedia) {
          const mq = window.matchMedia("(prefers-color-scheme: dark)");
          const onChange = () => {
            if (state.themeMode === "auto") applyTheme(resolveTheme("auto"));
          };
          if (mq.addEventListener) mq.addEventListener("change", onChange);
          else if (mq.addListener) mq.addListener(onChange);
        }
      } catch (e) {
      }
    }
    const ACCENTS = [
      { id: "indigo", name: "靛蓝", a: "#4d6bfe", b: "#7b5cff" },
      { id: "blue", name: "晴空蓝", a: "#1976e8", b: "#38a5ff" },
      { id: "sky", name: "天青", a: "#0ea5d9", b: "#22d3ee" },
      { id: "violet", name: "紫罗兰", a: "#7c3aed", b: "#c084fc" },
      { id: "purple", name: "魅紫", a: "#a21caf", b: "#e879f9" },
      { id: "rose", name: "玫瑰", a: "#e11d64", b: "#fb7185" },
      { id: "green", name: "青翠", a: "#0f9d68", b: "#34d399" },
      { id: "amber", name: "琥珀", a: "#d97706", b: "#fbbf24" },
      { id: "slate", name: "石墨", a: "#475569", b: "#7c8aa0" }
    ];
    function applyAccent(accent) {
      if (!ACCENTS.some((x) => x.id === accent)) accent = "indigo";
      state.accent = accent;
      document.documentElement.setAttribute("data-accent", accent);
      try {
        localStorage.setItem("ds-assistant-accent", accent);
      } catch (e) {
      }
      highlightAccent();
    }
    function highlightAccent() {
      if (!el.accentGrid) return;
      $$(".accent-swatch", el.accentGrid).forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.accent === state.accent);
      });
    }
    function renderAccentGrid() {
      if (!el.accentGrid) return;
      el.accentGrid.innerHTML = ACCENTS.map(
        (a) => '<button class="accent-swatch" type="button" data-accent="' + a.id + '" style="--sw-a:' + a.a + ";--sw-b:" + a.b + '" title="' + a.name + '"><span class="dot"></span><span class="name">' + a.name + '</span><svg class="i tick"><use href="#i-check"/></svg></button>'
      ).join("");
      highlightAccent();
    }
    function chooseAccent(accent) {
      return __async(this, null, function* () {
        const prev = state.accent;
        applyAccent(accent);
        if (state.settings) state.settings.theme_accent = accent;
        if (!state.settings) return;
        try {
          const res = yield api("/settings", { method: "PUT", body: { theme_accent: accent } });
          if (res && res.theme_accent) state.settings = res;
          const name = (ACCENTS.find((x) => x.id === accent) || {}).name || accent;
          toast("主题色已切换为「" + name + "」", "info", 1600);
        } catch (err) {
          if (err && err.status !== 401) {
            applyAccent(prev);
            toast("主题色保存失败：" + err.message, "error", 3e3);
          }
        }
      });
    }
    function openTokenGate(hint) {
      if (!el.lockScreen) return;
      closeAllOverlays();
      closeModelPopover();
      stopStreaming();
      el.lockScreen.classList.remove("hidden");
      if (el.app) el.app.classList.add("blurred");
      el.lockPassword.value = "";
      el.lockError.textContent = hint || "";
      setTimeout(() => {
        try {
          el.lockPassword.focus();
        } catch (e) {
        }
      }, 60);
    }
    function closeTokenGate() {
      if (!el.lockScreen) return;
      el.lockScreen.classList.add("hidden");
      if (el.app) el.app.classList.remove("blurred");
      el.lockError.textContent = "";
    }
    function submitLock(e) {
      return __async(this, null, function* () {
        if (e) e.preventDefault();
        const pwd = el.lockPassword.value.trim();
        if (!pwd) {
          el.lockError.textContent = "请输入访问令牌";
          return;
        }
        el.lockSubmit.disabled = true;
        el.lockError.textContent = "";
        try {
          yield api("/auth/login", { method: "POST", body: { password: pwd }, skipAuth: true, token: pwd });
          setToken(pwd);
          closeTokenGate();
          el.lockPassword.value = "";
          yield loadAppData();
        } catch (err) {
          el.lockError.textContent = err.message || "访问令牌不正确";
          const card = el.lockScreen.querySelector(".lock-card");
          if (card) {
            card.classList.remove("shake");
            void card.offsetWidth;
            card.classList.add("shake");
          }
          el.lockPassword.select();
        } finally {
          el.lockSubmit.disabled = false;
        }
      });
    }
    function openTokenModal() {
      if (!el.modalToken) return;
      closeAllOverlays();
      el.setToken.value = "";
      el.setToken.type = "password";
      const has = getToken();
      el.setToken.placeholder = has ? "已保存令牌（••••），输入新令牌可替换" : "粘贴访问令牌";
      openOverlay("modal-token");
      setTimeout(() => {
        try {
          el.setToken.focus();
        } catch (e) {
        }
      }, 80);
    }
    function saveTokenFromModal() {
      const input = el.setToken;
      if (!input) return;
      const v = input.value.trim();
      setToken(v);
      el.setToken.value = "";
      closeOverlay("modal-token");
      if (!v) {
        toast("已清空访问令牌", "info", 1600);
        return;
      }
      toast("访问令牌已保存", "info", 1600);
      loadAppData();
    }
    function groupConversations(convs) {
      const now = /* @__PURE__ */ new Date();
      const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
      const startOfYesterday = startOfToday - 864e5;
      const sevenDaysAgo = startOfToday - 6 * 864e5;
      const groups = [
        { label: "今天", items: [] },
        { label: "昨天", items: [] },
        { label: "近 7 天", items: [] },
        { label: "更早", items: [] }
      ];
      convs.forEach((c) => {
        const t = c.updated_at || 0;
        if (t >= startOfToday) groups[0].items.push(c);
        else if (t >= startOfYesterday) groups[1].items.push(c);
        else if (t >= sevenDaysAgo) groups[2].items.push(c);
        else groups[3].items.push(c);
      });
      return groups.filter((g) => g.items.length);
    }
    function convItem(c) {
      const item = div("conv-item" + (c.id === state.currentId ? " active" : ""));
      item.dataset.id = c.id;
      const title = div("conv-title");
      title.textContent = c.title || "新对话";
      title.title = c.title || "";
      const actions = div("conv-actions");
      actions.innerHTML = '<button class="icon-btn" data-conv-action="rename" type="button" title="重命名"><svg class="i i-sm"><use href="#i-pen"/></svg></button><button class="icon-btn" data-conv-action="delete" type="button" title="删除"><svg class="i i-sm"><use href="#i-trash"/></svg></button>';
      item.append(title, actions);
      return item;
    }
    function filteredConversations() {
      const q = (state.convQuery || "").trim().toLowerCase();
      if (!q) return state.conversations;
      return state.conversations.filter((c) => {
        const hay = ((c.title || "") + " " + (c.model || "") + " " + (c.provider || "")).toLowerCase();
        return hay.indexOf(q) !== -1;
      });
    }
    const SEARCH_DEBOUNCE_MS = 220;
    let searchTimer = null;
    function resetSearchState() {
      state.searchResults = null;
      state.searchLoading = false;
      state.searchFailed = false;
      state.searchSeq = (state.searchSeq || 0) + 1;
      if (searchTimer) {
        clearTimeout(searchTimer);
        searchTimer = null;
      }
    }
    function runConversationSearch() {
      return __async(this, null, function* () {
        searchTimer = null;
        const q = (state.convQuery || "").trim();
        if (!q) return;
        const seq = (state.searchSeq || 0) + 1;
        state.searchSeq = seq;
        try {
          const data = yield api("/search?q=" + encodeURIComponent(q));
          if (seq !== state.searchSeq) return;
          state.searchResults = Array.isArray(data && data.results) ? data.results : [];
          state.searchFailed = false;
        } catch (err) {
          if (seq !== state.searchSeq) return;
          state.searchResults = null;
          state.searchFailed = true;
        }
        state.searchLoading = false;
        renderConvList();
      });
    }
    function scheduleConversationSearch() {
      if (searchTimer) {
        clearTimeout(searchTimer);
        searchTimer = null;
      }
      const q = (state.convQuery || "").trim();
      if (!q) {
        resetSearchState();
        renderConvList();
        return;
      }
      state.searchResults = null;
      state.searchFailed = false;
      state.searchLoading = true;
      state.searchSeq = (state.searchSeq || 0) + 1;
      renderConvList();
      searchTimer = setTimeout(runConversationSearch, SEARCH_DEBOUNCE_MS);
    }
    function highlightMatch(text, query) {
      const src = String(text == null ? "" : text);
      const needle = String(query || "").toLowerCase();
      if (!needle) return esc(src);
      const lower = src.toLowerCase();
      if (lower.length !== src.length) return esc(src);
      let out = "";
      let from = 0;
      let at = lower.indexOf(needle, from);
      while (at !== -1) {
        out += esc(src.slice(from, at)) + "<mark>" + esc(src.slice(at, at + needle.length)) + "</mark>";
        from = at + needle.length;
        at = lower.indexOf(needle, from);
      }
      return out + esc(src.slice(from));
    }
    function appendSearchMeta(text) {
      const meta = div("search-meta");
      meta.textContent = text;
      el.convList.appendChild(meta);
    }
    function appendGroupedConvs(list) {
      groupConversations(list).forEach((g) => {
        const label = div("conv-group-label");
        label.textContent = g.label;
        el.convList.appendChild(label);
        g.items.forEach((c) => el.convList.appendChild(convItem(c)));
      });
    }
    function searchResultItem(r, live, q) {
      const item = div("conv-item search-item" + (r.id === state.currentId ? " active" : ""));
      item.dataset.id = r.id;
      if (r.message_id) item.dataset.locate = r.message_id;
      const title = div("conv-title");
      const text = span("search-title-text");
      text.innerHTML = highlightMatch(live.title || r.title || "新对话", q);
      title.appendChild(text);
      const count = Number(r.match_count) || 0;
      if (count > 0) title.appendChild(span("search-badge", count + " 处命中"));
      const snippet = div("conv-snippet");
      if (r.snippet) snippet.innerHTML = highlightMatch(r.snippet, q);
      else snippet.textContent = "仅标题匹配";
      item.append(title, snippet);
      item.title = "点击打开对话并定位到命中的消息";
      return item;
    }
    function renderSearchResults(q, results) {
      const items = [];
      results.forEach((r) => {
        const live = state.conversations.find((c) => c.id === r.id);
        if (live) items.push({ r, live });
      });
      if (!items.length) {
        el.convList.innerHTML = '<div class="conv-empty"><svg class="i"><use href="#i-search"/></svg>没有找到包含「' + esc(q) + "」的对话<br>试试更短的关键词</div>";
        return;
      }
      appendSearchMeta("找到 " + items.length + " 个相关对话 · 点击定位");
      items.forEach((x) => el.convList.appendChild(searchResultItem(x.r, x.live, q)));
    }
    function renderConvList() {
      if (!el.convList) return;
      el.convList.innerHTML = "";
      if (!state.conversations.length) {
        el.convList.innerHTML = '<div class="conv-empty"><svg class="i"><use href="#i-message"/></svg>还没有对话记录<br>点击上方按钮开始第一次聊天</div>';
        return;
      }
      if ((state.convQuery || "").trim()) {
        if (Array.isArray(state.searchResults)) {
          renderSearchResults(state.convQuery.trim(), state.searchResults);
          return;
        }
        const local = filteredConversations();
        if (!local.length) {
          el.convList.innerHTML = '<div class="conv-empty"><svg class="i"><use href="#i-search"/></svg>' + (state.searchLoading ? "正在搜索全部对话内容…" : "没有匹配「" + esc(state.convQuery) + "」的对话<br>换个关键词试试") + "</div>";
          return;
        }
        if (state.searchLoading) appendSearchMeta("正在搜索全部对话内容…");
        appendGroupedConvs(local);
        return;
      }
      const list = filteredConversations();
      if (!list.length) {
        el.convList.innerHTML = '<div class="conv-empty"><svg class="i"><use href="#i-search"/></svg>没有匹配「' + esc(state.convQuery) + "」的对话<br>换个关键词试试</div>";
        return;
      }
      appendGroupedConvs(list);
    }
    function fmtNum(n) {
      n = Number(n) || 0;
      if (n >= 1e6) return (n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + "M";
      if (n >= 1e4) return (n / 1e4).toFixed(n >= 1e5 ? 0 : 1) + "w";
      if (n >= 1e3) return (n / 1e3).toFixed(1) + "k";
      return String(n);
    }
    function refreshStats() {
      return __async(this, null, function* () {
        try {
          const s = yield api("/stats");
          state.stats = s;
          renderStats();
        } catch (e) {
        }
      });
    }
    function renderStats() {
      const s = state.stats;
      if (!s) return;
      const convs = s.conversations || 0;
      const msgs = s.messages || 0;
      const tokens = s.est_tokens || 0;
      if (el.sideStats) {
        el.sideStats.innerHTML = '<div class="side-stat" title="对话数"><b>' + esc(fmtNum(convs)) + '</b><span>对话</span></div><div class="side-stat" title="消息条数"><b>' + esc(fmtNum(msgs)) + '</b><span>消息</span></div><div class="side-stat" title="按字数估算的 tokens（约）"><b>' + esc(fmtNum(tokens)) + "</b><span>tokens</span></div>";
      }
      if (el.homeStats) {
        const activeDays = (s.active_days || []).filter((d) => d.count > 0).length;
        el.homeStats.innerHTML = '<span class="home-stat"><svg class="i"><use href="#i-message"/></svg><b>' + esc(fmtNum(convs)) + '</b>对话</span><span class="home-stat"><svg class="i"><use href="#i-layers"/></svg><b>' + esc(fmtNum(msgs)) + '</b>消息</span><span class="home-stat" title="按字数估算的 tokens"><svg class="i"><use href="#i-bar-chart"/></svg><b>' + esc(fmtNum(tokens)) + "</b>估算 tokens</span>" + (activeDays ? '<span class="home-stat"><svg class="i"><use href="#i-clock"/></svg><b>' + activeDays + "</b>天有对话</span>" : "");
      }
      if (el.homeModels) {
        const by = (s.by_model || []).slice(0, 4);
        if (!by.length) {
          el.homeModels.innerHTML = "";
        } else {
          el.homeModels.innerHTML = '<span class="hm-title"><svg class="i"><use href="#i-cpu"/></svg>常用模型</span>' + by.map((m) => '<span class="hm-pill">' + esc(m.model || "未知") + " <b>×" + esc(fmtNum(m.count)) + "</b></span>").join("");
        }
      }
    }
    function formatDuration(ms) {
      if (ms == null || isNaN(ms)) return "";
      ms = Number(ms);
      if (ms < 1e3) return ms + " ms";
      if (ms < 6e4) return (ms / 1e3).toFixed(1) + " 秒";
      return Math.floor(ms / 6e4) + " 分 " + Math.round(ms % 6e4 / 1e3) + " 秒";
    }
    function buildConversationMarkdown(conv, messages) {
      const lines = [];
      lines.push("# " + (conv.title || "新对话"));
      lines.push("");
      const date = new Date(conv.updated_at || conv.created_at || Date.now());
      const pad = (n) => n < 10 ? "0" + n : "" + n;
      lines.push("- 导出时间：" + date.getFullYear() + "-" + pad(date.getMonth() + 1) + "-" + pad(date.getDate()) + " " + pad(date.getHours()) + ":" + pad(date.getMinutes()));
      if (conv.model) lines.push("- 模型：" + conv.model);
      lines.push("- 消息数：" + messages.length);
      lines.push("");
      lines.push("---");
      lines.push("");
      messages.forEach((m) => {
        const who = m.role === "user" ? "🧑 用户" : "✨ 语冰子";
        lines.push("### " + who + (m.model ? "（" + m.model + "）" : ""));
        lines.push("");
        if (m.reasoning) {
          lines.push("<details><summary>深度思考过程</summary>");
          lines.push("");
          lines.push(m.reasoning);
          lines.push("");
          lines.push("</details>");
          lines.push("");
        }
        lines.push(m.content || "");
        lines.push("");
      });
      return lines.join("\n");
    }
    function saveTextFile(filename, text) {
      try {
        const blob = new Blob([text], { type: "text/markdown;charset=utf-8" });
        if (window.navigator && window.navigator.msSaveOrOpenBlob) {
          window.navigator.msSaveOrOpenBlob(blob, filename);
          return true;
        }
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = filename;
        a.style.display = "none";
        document.body.appendChild(a);
        a.click();
        setTimeout(() => {
          try {
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
          } catch (e) {
          }
        }, 400);
        return true;
      } catch (e) {
        return false;
      }
    }
    function exportConversation() {
      return __async(this, null, function* () {
        if (!state.currentId) {
          toast("当前没有可导出的对话", "info", 1500);
          return;
        }
        try {
          const data = yield api("/conversations/" + state.currentId);
          const conv = data.conversation || { title: state.currentTitle };
          const messages = data.messages || [];
          if (!messages.length) {
            toast("这个对话还没有内容", "info", 1500);
            return;
          }
          const md = buildConversationMarkdown(conv, messages);
          const safe = (conv.title || "对话").replace(/[\\/:*?"<>|\r\n]+/g, " ").trim().slice(0, 40) || "对话";
          const d = /* @__PURE__ */ new Date();
          const stamp = d.getFullYear() + ("0" + (d.getMonth() + 1)).slice(-2) + ("0" + d.getDate()).slice(-2);
          const ok = saveTextFile("语冰子-" + safe + "-" + stamp + ".md", md);
          if (ok) toast("已导出为 Markdown 文件", "info", 1800);
          else toast("当前环境不支持直接下载，可复制对话内容", "error", 2600);
        } catch (err) {
          toast(err.message || "导出失败", "error");
        }
      });
    }
    function copyWholeConversation() {
      if (!state.messages.length) {
        toast("当前没有可复制的对话", "info", 1500);
        return;
      }
      const md = buildConversationMarkdown(
        { title: state.currentTitle, model: currentModel() },
        state.messages
      );
      copyText(md);
      toast("已复制整段对话（Markdown）", "info", 1600);
    }
    function refreshConversations() {
      return __async(this, null, function* () {
        try {
          const res = yield api("/conversations");
          state.conversations = res.conversations || [];
          renderConvList();
        } catch (e) {
        }
      });
    }
    function startRename(item, conv) {
      const titleEl = item.querySelector(".conv-title");
      if (!titleEl) return;
      const input = document.createElement("input");
      input.className = "conv-title-input";
      input.value = conv.title || "";
      input.maxLength = 60;
      titleEl.replaceWith(input);
      input.focus();
      input.select();
      let done = false;
      const finish = (save) => {
        if (done) return;
        done = true;
        const v = input.value.trim();
        const restore = () => renderConvList();
        if (!save || !v || v === conv.title) {
          restore();
          return;
        }
        api("/conversations/" + conv.id, { method: "PATCH", body: { title: v } }).then((updated) => {
          conv.title = updated && updated.title || v;
          if (state.currentId === conv.id) {
            state.currentTitle = conv.title;
            el.convTitle.textContent = conv.title;
          }
        }).catch((err) => toast(err.message, "error")).then(restore);
      };
      input.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          finish(true);
        } else if (e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          finish(false);
        }
      });
      input.addEventListener("blur", () => finish(true));
      input.addEventListener("click", (e) => e.stopPropagation());
    }
    function deleteConversation(conv) {
      return __async(this, null, function* () {
        yield ensureIdle();
        const ok = yield confirmDialog({
          title: "删除对话",
          message: "确定要删除对话「<strong>" + esc(conv.title || "新对话") + "</strong>」吗？<br>删除后聊天记录无法恢复。",
          okText: "删除"
        });
        if (!ok) return;
        try {
          yield api("/conversations/" + conv.id, { method: "DELETE" });
          state.conversations = state.conversations.filter((c) => c.id !== conv.id);
          if (state.currentId === conv.id) newChat(true);
          renderConvList();
          toast("对话已删除");
        } catch (err) {
          toast(err.message, "error");
        }
      });
    }
    function showWelcome() {
      el.welcome.classList.remove("hidden");
      document.body.classList.add("is-home");
      refreshHomeState();
      renderStats();
      updateExportState();
    }
    function hideWelcome() {
      el.welcome.classList.add("hidden");
      document.body.classList.remove("is-home");
    }
    function refreshHomeState() {
      if (!el.homeStatus) return;
      const s = state.settings;
      let html = "";
      if (state.loading) {
        html = '<span class="home-state-line"><svg class="i i-sm"><use href="#i-refresh"/></svg>正在加载首页…</span>';
      } else if (!s) {
        html = '<span class="home-state-line warn"><svg class="i i-sm"><use href="#i-alert"/></svg>首页数据没加载出来，点下方按钮重试</span>';
      } else {
        const provider = s.provider === "ollama" ? "ollama" : "deepseek";
        const model = provider === "ollama" ? s.ollama.model || "未选择模型" : s.deepseek.model || "deepseek-chat";
        const keyOk = provider === "ollama" ? true : !!s.deepseek.api_key_set;
        html = '<span class="home-state-line ' + (keyOk ? "ok" : "warn") + '"><svg class="i i-sm"><use href="#' + (keyOk ? "i-check" : "i-alert") + '"/></svg>' + (provider === "ollama" ? "本地 Ollama" : keyOk ? "DeepSeek Key 已保存" : "未配置 API Key") + (keyOk ? "" : '<button type="button" data-home-act="key">去填写</button>') + '</span><span class="home-state-line"><svg class="i i-sm"><use href="#i-sparkles"/></svg>' + esc(model) + "</span>" + (s.access_protected ? '<span class="home-state-line ok"><svg class="i i-sm"><use href="#i-shield"/></svg>访问令牌已开启</span>' : "") + (state.bootError ? '<span class="home-state-line warn"><svg class="i i-sm"><use href="#i-alert"/></svg>接口异常，点右下方按钮重试</span>' : "");
      }
      el.homeStatus.innerHTML = html;
      if (el.bootError) {
        if (state.bootError) {
          el.bootError.classList.remove("hidden");
          el.bootErrorText.textContent = state.bootError;
        } else {
          el.bootError.classList.add("hidden");
        }
      }
      if (el.homeTokenState) {
        const hasToken = !!getToken();
        const protectedNow = !!(s && s.access_protected);
        el.homeTokenState.textContent = protectedNow ? hasToken ? "已开启（本机已填令牌）" : "已开启（尚未填写令牌）" : "未设置访问令牌";
      }
    }
    function onHomeStatusClick(e) {
      const btn = e.target.closest("[data-home-act]");
      if (!btn) return;
      if (btn.dataset.homeAct === "key") openSettings();
      else if (btn.dataset.homeAct === "token") openTokenModal();
    }
    function renderBootError(message) {
      state.bootError = message || "未知错误";
      refreshHomeState();
    }
    function clearBootError() {
      state.bootError = null;
      refreshHomeState();
    }
    function ensureIdle() {
      return __async(this, null, function* () {
        if (!state.streaming) return;
        stopStreaming();
        let guard = 0;
        while (state.streaming && guard < 150) {
          yield new Promise((r) => setTimeout(r, 30));
          guard++;
        }
      });
    }
    function newChat(silent) {
      ensureIdle().then(() => {
        state.currentId = null;
        state.currentTitle = "新对话";
        state.messages = [];
        state.editingId = null;
        el.convTitle.textContent = "新对话";
        renderConvList();
        renderMessages();
        updateExportState();
        closeSidebarMobile();
        if (!silent) {
          el.input.focus();
        }
      });
    }
    function openConversation(id) {
      return __async(this, null, function* () {
        yield ensureIdle();
        try {
          const data = yield api("/conversations/" + id);
          state.currentId = id;
          state.currentTitle = data.conversation.title || "新对话";
          state.messages = data.messages || [];
          state.editingId = null;
          el.convTitle.textContent = state.currentTitle;
          renderConvList();
          renderMessages();
          closeSidebarMobile();
          el.input.focus();
        } catch (err) {
          toast(err.message, "error");
          refreshConversations();
        }
      });
    }
    function locateMessage(msgId) {
      if (!msgId || !el.messages) return;
      const safe = window.CSS && CSS.escape ? CSS.escape(msgId) : String(msgId).replace(/["\\]/g, "\\$&");
      const node = el.messages.querySelector('.msg[data-id="' + safe + '"]');
      if (!node) {
        toast("这条消息可能已被编辑或删除", "info", 1800);
        return;
      }
      setTimeout(() => {
        try {
          node.scrollIntoView({ block: "center", behavior: "smooth" });
        } catch (e) {
          try {
            node.scrollIntoView();
          } catch (e2) {
          }
        }
        node.classList.remove("msg-locate");
        void node.offsetWidth;
        node.classList.add("msg-locate");
        setTimeout(() => node.classList.remove("msg-locate"), 2600);
      }, 80);
    }
    function pluginById(id) {
      return state.plugins.find((p) => p.id === id) || null;
    }
    function reasoningBlock(reasoning, labelText) {
      const details = document.createElement("details");
      details.className = "reasoning";
      details.innerHTML = '<summary><svg class="i chev"><use href="#i-chevron-right"/></svg><span class="label"></span></summary><div class="reasoning-body"></div>';
      details.querySelector(".label").textContent = labelText || "深度思考过程";
      details.querySelector(".reasoning-body").textContent = reasoning || "";
      return details;
    }
    function usageHtml(msg) {
      let html = "";
      if (msg.elapsed_ms != null && msg.elapsed_ms !== "") {
        html += '<span title="生成耗时"><svg class="i"><use href="#i-clock"/></svg>' + esc(formatDuration(msg.elapsed_ms)) + "</span>";
      }
      if (msg.completion_tokens != null && msg.completion_tokens !== "") {
        html += (html ? '<span class="sep">·</span>' : "") + '<span title="本次生成消耗的 tokens">' + esc(fmtNum(msg.completion_tokens)) + " tokens</span>";
      }
      return html;
    }
    function buildAssistantNode(msg) {
      const row = div("msg assistant");
      row.dataset.id = msg.id || "";
      const avatar = div("avatar");
      avatar.innerHTML = '<svg class="i"><use href="#i-sparkles"/></svg>';
      const body = div("msg-body");
      const meta = div("msg-meta");
      meta.appendChild(span("msg-name", "语冰子"));
      if (msg.plugin_id) {
        const p = pluginById(msg.plugin_id);
        if (p) {
          const tag = span("msg-plugin-tag");
          tag.innerHTML = pluginLabelHtml(p);
          meta.appendChild(tag);
        }
      }
      const usage = span("msg-usage", "");
      usage.innerHTML = usageHtml(msg);
      meta.appendChild(usage);
      body.appendChild(meta);
      if (msg.reasoning) body.appendChild(reasoningBlock(msg.reasoning));
      const md = div("md");
      md.innerHTML = MD.render(msg.content || "");
      MD.enhance(md);
      body.appendChild(md);
      const actions = div("msg-actions");
      actions.innerHTML = '<button class="action-btn" data-action="copy" type="button"><svg class="i"><use href="#i-copy"/></svg>复制</button><button class="action-btn" data-action="branch" type="button" title="从这条回复分叉出新对话：带上到这里的上下文，原对话保持不变"><svg class="i"><use href="#i-branch"/></svg>分叉</button><button class="action-btn" data-action="export" type="button" title="把当前整段对话导出为 Markdown 文件"><svg class="i"><use href="#i-download"/></svg>导出对话</button>';
      body.appendChild(actions);
      row.append(avatar, body);
      return row;
    }
    function buildMessageNode(msg) {
      if (msg.role === "user") {
        const row = div("msg user");
        row.dataset.id = msg.id || "";
        const wrap = div("user-wrap");
        const bubble = div("bubble");
        if (msg.plugin_id) {
          const p = pluginById(msg.plugin_id);
          if (p) {
            const tag = span("bubble-tag");
            tag.innerHTML = pluginLabelHtml(p);
            bubble.appendChild(tag);
            bubble.appendChild(document.createElement("br"));
          }
        }
        bubble.appendChild(document.createTextNode(msg.content || ""));
        const actions = div("msg-actions");
        actions.innerHTML = '<button class="action-btn" data-action="edit" type="button" title="修改这条消息并重新发送"><svg class="i"><use href="#i-edit"/></svg>编辑</button><button class="action-btn" data-action="copy-user" type="button"><svg class="i"><use href="#i-copy"/></svg>复制</button>';
        wrap.append(bubble, actions);
        row.appendChild(wrap);
        return row;
      }
      return buildAssistantNode(msg);
    }
    function branchFromMessage(msg) {
      return __async(this, null, function* () {
        if (!msg || !msg.id) return;
        if (state.streaming) {
          toast("正在生成中，请先停止再分叉", "info", 1600);
          return;
        }
        if (!state.currentId) {
          toast("分叉用于已保存的对话", "info", 1600);
          return;
        }
        try {
          const res = yield api("/conversations/" + state.currentId + "/branch", {
            method: "POST",
            body: { message_id: msg.id }
          });
          yield refreshConversations();
          if (res && res.conversation && res.conversation.id) {
            yield openConversation(res.conversation.id);
            toast("已分叉出新对话（带上 " + (res.message_count || 0) + " 条上下文）", "success");
          } else {
            toast("分叉失败：没有返回新对话", "error");
          }
        } catch (err) {
          toast(err.message, "error");
        }
      });
    }
    function startEditMessage(msgId) {
      if (state.streaming) {
        toast("正在生成中，请先停止再编辑", "info", 1600);
        return;
      }
      if (!msgId || msgId.indexOf("tmp_") === 0) {
        toast("这条消息还没保存到服务器，暂时不能编辑重发", "info", 2e3);
        return;
      }
      const idx = state.messages.findIndex((m) => m.id === msgId);
      if (idx === -1) return;
      const msg = state.messages[idx];
      if (msg.role !== "user") return;
      const row = el.messages.querySelector('.msg.user[data-id="' + (window.CSS && CSS.escape ? CSS.escape(msgId) : msgId) + '"]');
      if (!row) return;
      closeEditBox(true);
      state.editingId = msgId;
      const wrap = row.querySelector(".user-wrap") || row;
      wrap.classList.add("editing");
      const editor = div("msg-edit");
      editor.innerHTML = '<textarea rows="2" spellcheck="false" aria-label="编辑消息"></textarea><div class="msg-edit-bar"><span class="hint"><span class="kbd">Enter</span> 重新发送 · <span class="kbd">Esc</span> 取消 · 发送后这条消息之后的回复会重新生成</span><button class="btn btn-ghost btn-sm" data-edit-action="cancel" type="button">取消</button><button class="btn btn-primary btn-sm" data-edit-action="save" type="button">保存并重发</button></div>';
      const ta = editor.querySelector("textarea");
      ta.value = msg.content || "";
      wrap.appendChild(editor);
      setTimeout(() => {
        try {
          ta.focus();
          ta.setSelectionRange(ta.value.length, ta.value.length);
          ta.style.height = "auto";
          ta.style.height = Math.min(ta.scrollHeight + 2, 220) + "px";
        } catch (e) {
        }
      }, 30);
      ta.addEventListener("input", () => {
        ta.style.height = "auto";
        ta.style.height = Math.min(ta.scrollHeight + 2, 220) + "px";
      });
      ta.addEventListener("keydown", (e) => {
        if (e.isComposing || e.keyCode === 229) return;
        if (e.key === "Enter" && !e.shiftKey) {
          e.preventDefault();
          e.stopPropagation();
          submitEdit();
        } else if (e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          closeEditBox(true);
        }
      });
      editor.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-edit-action]");
        if (!btn) return;
        if (btn.dataset.editAction === "cancel") closeEditBox(true);
        else if (btn.dataset.editAction === "save") submitEdit();
      });
      setTimeout(() => {
        try {
          ta.focus();
        } catch (e) {
        }
      }, 60);
    }
    function closeEditBox(restore) {
      const id = state.editingId;
      state.editingId = null;
      if (!id) return;
      const row = el.messages.querySelector('.msg.user[data-id="' + (window.CSS && CSS.escape ? CSS.escape(id) : id) + '"]');
      if (!row) return;
      const editor = row.querySelector(".msg-edit");
      if (editor) editor.remove();
      const wrap = row.querySelector(".user-wrap");
      if (wrap) wrap.classList.remove("editing");
      if (restore) {
        $$(".user-wrap", row).forEach((w) => {
          w.style.display = "";
        });
        const idx = state.messages.findIndex((m) => m.id === id);
        if (idx !== -1) {
        }
      }
    }
    function submitEdit() {
      return __async(this, null, function* () {
        const id = state.editingId;
        if (!id || state.streaming) return;
        const row = el.messages.querySelector('.msg.user[data-id="' + (window.CSS && CSS.escape ? CSS.escape(id) : id) + '"]');
        if (!row) return;
        const ta = row.querySelector(".msg-edit textarea");
        if (!ta) return;
        const text = ta.value.trim();
        if (!text) {
          toast("消息内容不能为空", "error", 1800);
          ta.focus();
          return;
        }
        const idx = state.messages.findIndex((m) => m.id === id);
        if (idx === -1) return;
        const orig = state.messages[idx];
        if (text === (orig.content || "").trim()) {
          closeEditBox(true);
          toast("内容没有修改", "info", 1400);
          return;
        }
        closeEditBox(false);
        state.messages = state.messages.slice(0, idx + 1);
        orig.content = text;
        const fresh = buildMessageNode(orig);
        row.parentNode.replaceChild(fresh, row);
        let cut = false;
        Array.from(el.messages.children).forEach((n) => {
          if (cut) n.remove();
          else if (n === fresh) cut = true;
        });
        hideWelcome();
        scrollIfAuto();
        const pluginId = orig.plugin_id || null;
        yield streamChat({ content: text, edit_message_id: id, plugin_id: pluginId });
      });
    }
    function renderMessages() {
      el.messages.innerHTML = "";
      state.editingId = null;
      if (!state.messages.length) {
        showWelcome();
        updateExportState();
        return;
      }
      hideWelcome();
      state.messages.forEach((m) => el.messages.appendChild(buildMessageNode(m)));
      markRegenerateButton();
      updateExportState();
      scrollToBottom(true);
    }
    function updateExportState() {
      if (!el.btnExportChat) return;
      const enabled = !!state.currentId && state.messages.length > 0;
      el.btnExportChat.disabled = !enabled;
      el.btnExportChat.title = enabled ? "导出当前对话为 Markdown" : "先开始一段对话后再导出";
    }
    function markRegenerateButton() {
      $$('[data-action="regenerate"]', el.messages).forEach((b) => b.remove());
      $$(".msg-actions.force-visible", el.messages).forEach((a) => a.classList.remove("force-visible"));
      const asst = Array.from(el.messages.children).filter(
        (n) => n.classList.contains("assistant")
      );
      const last = asst[asst.length - 1];
      if (!last || state.streaming) return;
      const actions = last.querySelector(".msg-actions");
      if (!actions) return;
      actions.classList.add("force-visible");
      if (!actions.querySelector('[data-action="branch"]')) {
        const b = document.createElement("button");
        b.className = "action-btn";
        b.type = "button";
        b.dataset.action = "branch";
        b.title = "从这条回复分叉出新对话：带上到这里的上下文，原对话保持不变";
        b.innerHTML = '<svg class="i"><use href="#i-branch"/></svg>分叉';
        actions.appendChild(b);
      }
      if (!actions.querySelector('[data-action="export"]')) {
        const ex = document.createElement("button");
        ex.className = "action-btn";
        ex.type = "button";
        ex.dataset.action = "export";
        ex.title = "把当前整段对话导出为 Markdown 文件";
        ex.innerHTML = '<svg class="i"><use href="#i-download"/></svg>导出对话';
        actions.appendChild(ex);
      }
      if (!actions.querySelector('[data-action="regenerate"]')) {
        const btn = document.createElement("button");
        btn.className = "action-btn";
        btn.type = "button";
        btn.dataset.action = "regenerate";
        btn.innerHTML = '<svg class="i"><use href="#i-refresh"/></svg>重新生成';
        actions.appendChild(btn);
      }
    }
    function isNearBottom() {
      return el.chat.scrollHeight - el.chat.scrollTop - el.chat.clientHeight < 120;
    }
    function scrollToBottom(force) {
      if (force) state.autoScroll = true;
      requestAnimationFrame(() => {
        if (state.autoScroll) el.chat.scrollTop = el.chat.scrollHeight;
      });
    }
    function scrollIfAuto() {
      if (state.autoScroll) el.chat.scrollTop = el.chat.scrollHeight;
    }
    function createLiveMessage() {
      const row = div("msg assistant streaming");
      const avatar = div("avatar");
      avatar.innerHTML = '<svg class="i"><use href="#i-sparkles"/></svg>';
      const body = div("msg-body");
      const meta = div("msg-meta");
      meta.appendChild(span("msg-name", "语冰子"));
      const pluginTag = span("msg-plugin-tag", "");
      pluginTag.classList.add("hidden");
      meta.appendChild(pluginTag);
      const usageSlot = span("msg-usage", "");
      meta.appendChild(usageSlot);
      body.appendChild(meta);
      const md = div("md streaming");
      md.innerHTML = '<div class="typing"><span></span><span></span><span></span></div>';
      const actions = div("msg-actions");
      actions.innerHTML = '<button class="action-btn" data-action="copy" type="button"><svg class="i"><use href="#i-copy"/></svg>复制</button>';
      body.append(md, actions);
      row.append(avatar, body);
      el.messages.appendChild(row);
      const live = {
        row,
        body,
        md,
        actions,
        pluginTag,
        usageSlot,
        content: "",
        reasoning: "",
        pluginId: null,
        savedId: "",
        reasoningEls: null,
        reasoningStart: 0,
        firstContentAt: 0,
        timer: null,
        done: false
      };
      live.setPlugins = function(plugins) {
        if (!plugins || !plugins.length) return;
        live.pluginId = plugins[0].id || null;
        pluginTag.innerHTML = plugins.map((p) => pluginLabelHtml(p)).join(" · ");
        pluginTag.classList.remove("hidden");
      };
      live.collapseReasoning = function() {
        if (!live.reasoningEls) return;
        const els = live.reasoningEls;
        const end = live.firstContentAt || performance.now();
        const secs = Math.max(0.1, (end - live.reasoningStart) / 1e3);
        els.details.open = false;
        els.details.classList.remove("thinking");
        els.label.textContent = "已深度思考（用时 " + (secs < 10 ? secs.toFixed(1) : Math.round(secs)) + " 秒）";
      };
      live.addReasoning = function(text) {
        if (!text) return;
        live.reasoning += text;
        if (!live.reasoningEls) {
          const details = document.createElement("details");
          details.className = "reasoning thinking";
          details.open = true;
          details.innerHTML = '<summary><svg class="i chev"><use href="#i-chevron-right"/></svg><span class="label">正在深度思考…</span></summary><div class="reasoning-body"></div>';
          body.insertBefore(details, md);
          live.reasoningEls = {
            details,
            label: details.querySelector(".label"),
            body: details.querySelector(".reasoning-body")
          };
          live.reasoningStart = performance.now();
        }
        live.reasoningEls.body.textContent = live.reasoning;
        live.reasoningEls.body.scrollTop = live.reasoningEls.body.scrollHeight;
        scrollIfAuto();
      };
      live.renderMarkdown = function(streaming) {
        if (!live.content) return;
        live.md.innerHTML = MD.render(live.content);
        MD.enhance(live.md, { streaming: !!streaming });
      };
      live.scheduleRender = function() {
        if (live.timer) return;
        live.timer = setTimeout(() => {
          live.timer = null;
          live.renderMarkdown(!live.done);
          scrollIfAuto();
        }, 60);
      };
      live.addContent = function(text) {
        if (!text) return;
        if (!live.content) {
          live.firstContentAt = performance.now();
          live.collapseReasoning();
          live.md.innerHTML = "";
        }
        live.content += text;
        live.scheduleRender();
      };
      live.clearTimer = function() {
        if (live.timer) {
          clearTimeout(live.timer);
          live.timer = null;
        }
      };
      live.finishFinalRender = function() {
        live.clearTimer();
        live.md.classList.remove("streaming");
        if (live.content) {
          live.md.innerHTML = MD.render(live.content);
          MD.enhance(live.md, { streaming: false });
        } else {
          live.md.remove();
        }
        live.collapseReasoning();
      };
      live.finishDone = function(data) {
        if (live.done) return;
        live.done = true;
        live.row.dataset.id = data && data.message_id || "";
        live.row.classList.remove("streaming");
        live.finishFinalRender();
        if (data) {
          let usage = live.body.querySelector(".msg-usage");
          if (!usage) {
            usage = span("msg-usage", "");
            const metaEl = live.body.querySelector(".msg-meta");
            if (metaEl) metaEl.appendChild(usage);
          }
          if (usage) {
            usage.innerHTML = usageHtml({
              elapsed_ms: data.elapsed_ms,
              completion_tokens: data.usage ? data.usage.completion_tokens : null
            });
          }
        }
        scrollIfAuto();
      };
      live.finishStopped = function() {
        if (live.done) return;
        live.done = true;
        live.row.classList.remove("streaming");
        live.finishFinalRender();
        if (live.content || live.reasoning) {
          const note = div("stopped-note");
          note.textContent = "已停止生成";
          body.insertBefore(note, actions);
        }
        scrollIfAuto();
      };
      live.finishError = function(message, hasPartial) {
        if (live.done) return;
        live.done = true;
        live.row.classList.remove("streaming");
        live.finishFinalRender();
        const card = buildErrorCard(message);
        body.insertBefore(card, actions);
        scrollIfAuto();
      };
      return live;
    }
    function buildErrorCard(message) {
      const card = div("error-card");
      card.innerHTML = '<svg class="i"><use href="#i-alert"/></svg><div class="error-body"><div class="error-title">请求失败</div><div class="error-text"></div><div class="error-actions"></div></div>';
      card.querySelector(".error-text").textContent = message;
      const actions = card.querySelector(".error-actions");
      const retry = document.createElement("button");
      retry.className = "btn btn-ghost btn-sm";
      retry.type = "button";
      retry.dataset.action = "retry";
      retry.textContent = "重试";
      actions.appendChild(retry);
      if (/设置|API Key|Ollama|Base URL|模型|Model/i.test(message)) {
        const s = document.createElement("button");
        s.className = "btn btn-ghost btn-sm";
        s.type = "button";
        s.dataset.action = "open-settings";
        s.textContent = "打开设置";
        actions.appendChild(s);
      }
      return card;
    }
    function parseSSE(frame) {
      let event = "message";
      const dataLines = [];
      frame.split("\n").forEach((line) => {
        if (line.startsWith("event:")) event = line.slice(6).trim();
        else if (line.startsWith("data:")) dataLines.push(line.slice(5).trim());
      });
      if (!dataLines.length) return null;
      try {
        return { event, data: JSON.parse(dataLines.join("\n")) };
      } catch (e) {
        return null;
      }
    }
    function currentProvider() {
      return state.settings && state.settings.provider || "deepseek";
    }
    function currentModel() {
      if (!state.settings) return "";
      return currentProvider() === "deepseek" ? state.settings.deepseek.model : state.settings.ollama.model;
    }
    function handleMeta(data, live) {
      if (!state.currentId || data.created) {
        state.currentId = data.conversation_id;
        const exists = state.conversations.some((c) => c.id === data.conversation_id);
        if (!exists) {
          state.conversations.unshift({
            id: data.conversation_id,
            title: data.title || "新对话",
            updated_at: Date.now()
          });
        }
        refreshConversations();
      }
      if (data.title) {
        state.currentTitle = data.title;
        el.convTitle.textContent = data.title;
        const conv = state.conversations.find((c) => c.id === data.conversation_id);
        if (conv) {
          conv.title = data.title;
          renderConvList();
        }
      }
      if (data.plugins && data.plugins.length) live.setPlugins(data.plugins);
    }
    function streamChat(payload) {
      return __async(this, null, function* () {
        if (state.streaming) return;
        state.streaming = true;
        updateSendState();
        hideWelcome();
        state.autoScroll = true;
        const live = createLiveMessage();
        scrollToBottom(true);
        const ctrl = new AbortController();
        state.abortController = ctrl;
        let doneData = null;
        let errorMessage = null;
        let aborted = false;
        try {
          const chatHeaders = { "Content-Type": "application/json" };
          const chatToken = getToken();
          if (chatToken) chatHeaders["X-API-Token"] = chatToken;
          const res = yield fetch("./api/chat", {
            method: "POST",
            headers: chatHeaders,
            body: JSON.stringify(Object.assign({ conversation_id: state.currentId }, payload)),
            signal: ctrl.signal
          });
          if (!res.ok) {
            let msg = "请求失败（HTTP " + res.status + "）";
            try {
              const j = yield res.json();
              if (j && j.detail) msg = typeof j.detail === "string" ? j.detail : JSON.stringify(j.detail);
            } catch (e) {
            }
            throw new Error(msg);
          }
          const reader = res.body.getReader();
          const decoder = new TextDecoder();
          let buf = "";
          for (; ; ) {
            const chunk = yield reader.read();
            if (chunk.done) break;
            buf += decoder.decode(chunk.value, { stream: true });
            let idx;
            while ((idx = buf.indexOf("\n\n")) !== -1) {
              const frame = buf.slice(0, idx);
              buf = buf.slice(idx + 2);
              const ev = parseSSE(frame);
              if (!ev) continue;
              if (ev.event === "meta") {
                handleMeta(ev.data, live);
              } else if (ev.event === "reasoning") {
                live.addReasoning(ev.data.content || "");
              } else if (ev.event === "delta") {
                live.addContent(ev.data.content || "");
              } else if (ev.event === "done") {
                doneData = ev.data;
              } else if (ev.event === "error") {
                errorMessage = ev.data.message || "未知错误";
                if (ev.data.saved && ev.data.message_id) live.savedId = ev.data.message_id;
              }
            }
          }
        } catch (err) {
          if (err && err.name === "AbortError") {
            aborted = true;
          } else {
            errorMessage = err && err.message || String(err);
          }
        } finally {
          state.streaming = false;
          state.abortController = null;
          updateSendState();
          const baseMsg = {
            role: "assistant",
            plugin_id: live.pluginId || null,
            provider: currentProvider(),
            model: currentModel()
          };
          if (aborted) {
            live.finishStopped();
            if (live.content || live.reasoning) {
              state.messages.push(
                Object.assign({ id: "tmp_" + Date.now(), content: live.content, reasoning: live.reasoning }, baseMsg)
              );
            } else {
              live.row.remove();
            }
          } else if (errorMessage) {
            const hasPartial = !!(live.content || live.reasoning);
            if (hasPartial && live.savedId) live.row.dataset.id = live.savedId;
            live.finishError(errorMessage, hasPartial);
            if (hasPartial) {
              state.messages.push(
                Object.assign(
                  {
                    id: live.row.dataset.id || "tmp_" + Date.now(),
                    content: live.content,
                    reasoning: live.reasoning
                  },
                  baseMsg
                )
              );
            } else {
              live.row.classList.remove("streaming");
            }
          } else if (doneData) {
            live.finishDone(doneData);
            state.messages.push(
              Object.assign(
                {
                  id: doneData.message_id,
                  content: live.content,
                  reasoning: live.reasoning,
                  elapsed_ms: doneData.elapsed_ms != null ? doneData.elapsed_ms : null,
                  prompt_tokens: doneData.usage ? doneData.usage.prompt_tokens : null,
                  completion_tokens: doneData.usage ? doneData.usage.completion_tokens : null
                },
                baseMsg
              )
            );
            if (doneData.title) {
              state.currentTitle = doneData.title;
              el.convTitle.textContent = doneData.title;
            }
            if (doneData.user_message_id) {
              for (let i = state.messages.length - 1; i >= 0; i--) {
                const um = state.messages[i];
                if (um.role === "user" && String(um.id || "").indexOf("tmp_") === 0) {
                  um.id = doneData.user_message_id;
                  break;
                }
              }
              const urows = $$(".msg.user", el.messages);
              for (let j = urows.length - 1; j >= 0; j--) {
                const rid = urows[j].dataset.id || "";
                if (rid.indexOf("tmp_") === 0) {
                  urows[j].dataset.id = doneData.user_message_id;
                  break;
                }
              }
            }
          } else {
            live.finishStopped();
          }
          updateExportState();
          refreshConversations();
          refreshStats();
          markRegenerateButton();
          scrollIfAuto();
          if (!state.streaming) el.input.focus();
        }
      });
    }
    function stopStreaming() {
      if (state.abortController) {
        state.abortController.abort();
      }
    }
    function sendMessage(rawText) {
      return __async(this, null, function* () {
        if (state.streaming) return;
        let text = (rawText || "").trim();
        if (!text) return;
        let pluginId = null;
        const m = text.match(/^(\/[a-z0-9_\-]+)(?:\s+([\s\S]*))?$/i);
        if (m) {
          const cmd = m[1].toLowerCase();
          const p = state.plugins.find((x) => (x.command || "").toLowerCase() === cmd);
          if (p) {
            const rest = (m[2] || "").trim();
            if (!rest) {
              toast("已选择插件「" + p.name + "」，请在指令后输入内容");
              return;
            }
            pluginId = p.id;
            text = rest;
          }
        }
        const userMsg = {
          id: "tmp_u_" + Date.now(),
          role: "user",
          content: text,
          plugin_id: pluginId
        };
        state.messages.push(userMsg);
        hideWelcome();
        el.messages.appendChild(buildMessageNode(userMsg));
        updateExportState();
        scrollToBottom(true);
        yield streamChat({ content: text, plugin_id: pluginId });
      });
    }
    function sendFromInput() {
      if (state.streaming) return;
      const text = el.input.value;
      if (!text.trim()) return;
      el.input.value = "";
      autoResize();
      updateSendState();
      closeSlash();
      sendMessage(text);
    }
    function regenerate() {
      if (state.streaming || !state.currentId) {
        if (!state.currentId && !state.streaming) {
          const lastUser = state.messages.slice().reverse().find((m) => m.role === "user");
          if (!lastUser) {
            toast("没有可重新生成的内容");
            return;
          }
          removeTrailingAssistants();
          streamChat({ content: lastUser.content, plugin_id: lastUser.plugin_id || null });
        }
        return;
      }
      const lastUserIdx = state.messages.map((m) => m.role).lastIndexOf("user");
      if (lastUserIdx === -1) {
        toast("没有可重新生成的内容");
        return;
      }
      removeTrailingAssistants();
      streamChat({ regenerate: true });
    }
    function removeTrailingAssistants() {
      const nodes = Array.from(el.messages.children);
      let lastUserIdx = -1;
      nodes.forEach((n, i) => {
        if (n.classList.contains("user")) lastUserIdx = i;
      });
      if (lastUserIdx >= 0) nodes.slice(lastUserIdx + 1).forEach((n) => n.remove());
      else el.messages.innerHTML = "";
      while (state.messages.length && state.messages[state.messages.length - 1].role === "assistant") {
        state.messages.pop();
      }
    }
    function autoResize() {
      const ta = el.input;
      ta.style.height = "auto";
      ta.style.height = Math.min(ta.scrollHeight, 200) + "px";
    }
    function updateSendState() {
      const btn = el.btnSend;
      if (state.streaming) {
        btn.disabled = false;
        btn.classList.add("stop");
        el.sendIconUse.setAttribute("href", "#i-stop");
        btn.setAttribute("aria-label", "停止生成");
      } else {
        btn.classList.remove("stop");
        el.sendIconUse.setAttribute("href", "#i-send");
        btn.setAttribute("aria-label", "发送");
        btn.disabled = !el.input.value.trim();
      }
      renderPromptCheck();
    }
    function closeSlash() {
      el.slashMenu.classList.remove("open");
      state.slashItems = [];
      state.slashIndex = 0;
    }
    function updateSlashMenu() {
      const val = el.input.value;
      const m = val.match(/^\/([a-z0-9_\-]*)$/i);
      if (!m) {
        closeSlash();
        return;
      }
      const q = m[1].toLowerCase();
      const items = state.plugins.filter((p) => p.command).filter((p) => {
        const c = p.command.slice(1).toLowerCase();
        return c.startsWith(q) || (p.name || "").toLowerCase().includes(q);
      }).sort((a, b) => {
        const as = a.command.slice(1).toLowerCase().startsWith(q) ? 0 : 1;
        const bs = b.command.slice(1).toLowerCase().startsWith(q) ? 0 : 1;
        return as - bs;
      });
      if (!items.length) {
        closeSlash();
        return;
      }
      state.slashItems = items;
      if (state.slashIndex >= items.length) state.slashIndex = 0;
      renderSlash();
      closeTemplatesPopover();
      el.slashMenu.classList.add("open");
    }
    function renderSlash() {
      el.slashMenu.innerHTML = "";
      state.slashItems.forEach((p, i) => {
        const item = div("slash-item" + (i === state.slashIndex ? " active" : ""));
        item.dataset.index = i;
        item.innerHTML = '<span class="slash-icon">' + iconHtml(p.icon) + '</span><div><div class="slash-name">' + esc(p.name) + '</div><div class="slash-desc">' + esc(p.description || "") + '</div></div><span class="cmd">' + esc(p.command) + "</span>";
        el.slashMenu.appendChild(item);
      });
    }
    function chooseSlash(index) {
      const p = state.slashItems[index];
      if (!p) return;
      el.input.value = p.command + " ";
      closeSlash();
      autoResize();
      updateSendState();
      el.input.focus();
    }
    function renderChips() {
      el.pluginChips.innerHTML = "";
      state.plugins.filter((p) => p.enabled).forEach((p) => {
        const chip = document.createElement("span");
        chip.className = "chip";
        chip.innerHTML = '<span class="chip-label">' + pluginLabelHtml(p) + '</span><button type="button" title="关闭插件" data-remove-plugin="' + esc(p.id) + '"><svg class="i"><use href="#i-x"/></svg></button>';
        el.pluginChips.appendChild(chip);
      });
    }
    function renderPluginGrid() {
      el.pluginGrid.innerHTML = "";
      state.plugins.forEach((p) => {
        const card = div("plugin-card" + (p.enabled ? " enabled" : ""));
        card.dataset.id = p.id;
        card.innerHTML = '<div class="plugin-top"><div class="plugin-icon">' + iconHtml(p.icon) + '</div><div class="plugin-head"><div class="plugin-name">' + esc(p.name) + (p.builtin ? '<span class="plugin-tag">内置</span>' : '<span class="plugin-tag custom">自定义</span>') + "</div>" + (p.command ? '<code class="plugin-cmd">' + esc(p.command) + "</code>" : "") + '</div><div class="plugin-side">' + (!p.builtin ? '<button class="icon-btn" type="button" data-del-plugin="' + esc(p.id) + '" title="删除插件"><svg class="i i-sm"><use href="#i-trash"/></svg></button>' : "") + '<label class="switch"><input type="checkbox" data-toggle-plugin="' + esc(p.id) + '"' + (p.enabled ? " checked" : "") + '><span class="track"></span></label></div></div><div class="plugin-desc">' + esc(p.description || "") + "</div>";
        el.pluginGrid.appendChild(card);
      });
    }
    function setPluginEnabled(id, enabled) {
      return __async(this, null, function* () {
        const current = state.plugins.filter((p) => p.enabled).map((p) => p.id);
        const next = enabled ? Array.from(new Set(current.concat([id]))) : current.filter((x) => x !== id);
        try {
          const s = yield api("/settings", { method: "PUT", body: { enabled_plugins: next } });
          state.settings = s;
          state.plugins.forEach((p2) => {
            p2.enabled = next.indexOf(p2.id) !== -1;
          });
          renderChips();
          renderPluginGrid();
          const p = pluginById(id);
          if (p) toast(enabled ? "已开启插件「" + p.name + "」" : "已关闭插件「" + p.name + "」", "info", 1600);
        } catch (err) {
          toast(err.message, "error");
          renderPluginGrid();
        }
      });
    }
    function refreshPlugins() {
      return __async(this, null, function* () {
        try {
          const res = yield api("/plugins");
          state.plugins = res.plugins || [];
          renderChips();
          renderPluginGrid();
        } catch (e) {
        }
      });
    }
    function openPluginsModal() {
      return __async(this, null, function* () {
        openOverlay("modal-plugins");
        showPluginList();
        yield refreshPlugins();
      });
    }
    function showPluginList() {
      el.pluginListView.hidden = false;
      el.pluginForm.hidden = true;
    }
    function showPluginForm() {
      el.pluginListView.hidden = true;
      el.pluginForm.hidden = false;
      el.pluginForm.reset();
      el.pfIcon.value = "🧩";
      el.pfName.focus();
    }
    function createPlugin(e) {
      return __async(this, null, function* () {
        e.preventDefault();
        const body = {
          name: el.pfName.value.trim(),
          icon: el.pfIcon.value.trim() || "🧩",
          command: el.pfCommand.value.trim(),
          description: el.pfDesc.value.trim(),
          system_prompt: el.pfPrompt.value.trim()
        };
        if (!body.name) {
          toast("请填写插件名称", "error");
          el.pfName.focus();
          return;
        }
        if (!body.system_prompt) {
          toast("请填写系统提示词", "error");
          el.pfPrompt.focus();
          return;
        }
        const btn = el.btnCreatePlugin;
        btn.disabled = true;
        try {
          yield api("/plugins", { method: "POST", body });
          yield refreshPlugins();
          showPluginList();
          toast("插件已创建，可在列表中开启");
        } catch (err) {
          toast(err.message, "error", 3500);
        } finally {
          btn.disabled = false;
        }
      });
    }
    function deleteCustomPlugin(id) {
      return __async(this, null, function* () {
        const p = pluginById(id);
        if (!p) return;
        const ok = yield confirmDialog({
          title: "删除插件",
          message: "确定要删除自定义插件「<strong>" + esc(p.name) + "</strong>」吗？<br>删除后无法恢复。",
          okText: "删除"
        });
        if (!ok) return;
        try {
          yield api("/plugins/" + id, { method: "DELETE" });
          yield refreshPlugins();
          toast("插件已删除");
        } catch (err) {
          toast(err.message, "error");
        }
      });
    }
    const TPL_PLACEHOLDER = "{{内容}}";
    const TPL_HINT = "（在此输入要处理的内容）";
    const TPL_CATEGORIES = ["写作", "编程", "学习", "效率", "其他"];
    function filteredTemplates() {
      const q = (state.tmplQuery || "").trim().toLowerCase();
      if (!q) return state.templates;
      return state.templates.filter((t) => {
        const hay = ((t.name || "") + " " + (t.category || "") + " " + (t.content || "")).toLowerCase();
        return hay.indexOf(q) !== -1;
      });
    }
    function renderTemplateList() {
      if (!el.tmplList) return;
      const list = filteredTemplates();
      el.tmplList.innerHTML = "";
      if (!list.length) {
        const empty = div("tmpl-empty");
        empty.textContent = state.tmplQuery ? "没有匹配的模板，换个关键词试试" : "还没有模板，点右上角「管理模板」新建一个";
        el.tmplList.appendChild(empty);
        return;
      }
      TPL_CATEGORIES.forEach((cat) => {
        const group = list.filter((t) => (t.category || "其他") === cat);
        if (!group.length) return;
        const head = div("tmpl-group-title");
        head.textContent = cat + " · " + group.length;
        el.tmplList.appendChild(head);
        group.forEach((t) => {
          const item = document.createElement("button");
          item.type = "button";
          item.className = "tmpl-item";
          item.dataset.tmplId = t.id;
          const preview = String(t.content || "").replace(/\s+/g, " ").trim();
          item.innerHTML = '<span class="tmpl-ico">' + esc(t.icon || "📝") + '</span><span class="tmpl-main"><span class="tmpl-name">' + esc(t.name || "") + (t.builtin ? "" : '<em class="tmpl-tag">自定义</em>') + '</span><span class="tmpl-preview">' + esc(preview.slice(0, 90)) + (preview.length > 90 ? "…" : "") + "</span></span>";
          el.tmplList.appendChild(item);
        });
      });
    }
    function openTemplatesPopover() {
      if (!el.templatePop) return;
      if (el.quickTools) el.quickTools.classList.remove("open");
      closeSlash();
      state.tmplQuery = "";
      if (el.tmplSearch) el.tmplSearch.value = "";
      renderTemplateList();
      el.templatePop.classList.add("open");
      try {
        if (el.tmplSearch) el.tmplSearch.focus();
      } catch (e) {
      }
    }
    function closeTemplatesPopover() {
      if (el.templatePop) el.templatePop.classList.remove("open");
    }
    function toggleTemplatesPopover() {
      if (!el.templatePop) return;
      if (el.templatePop.classList.contains("open")) closeTemplatesPopover();
      else openTemplatesPopover();
    }
    function applyTemplate(t) {
      if (!t || !el.input) return;
      let text = t.content || "";
      const cur = (el.input.value || "").trim();
      let selFrom = -1;
      let selTo = -1;
      if (text.indexOf(TPL_PLACEHOLDER) !== -1) {
        if (cur) {
          text = text.split(TPL_PLACEHOLDER).join(cur);
        } else {
          const parts = text.split(TPL_PLACEHOLDER);
          text = parts.map((part, i) => i === 0 ? part : (i === 1 ? TPL_HINT : "") + part).join("");
          selFrom = text.indexOf(TPL_HINT);
          selTo = selFrom + TPL_HINT.length;
        }
      }
      el.input.value = text;
      closeTemplatesPopover();
      closeSlash();
      autoResize();
      updateSendState();
      el.input.focus();
      try {
        if (selFrom < 0) {
          selFrom = text.length;
          selTo = text.length;
        }
        el.input.setSelectionRange(selFrom, selTo);
      } catch (e) {
      }
    }
    function refreshTemplates() {
      return __async(this, null, function* () {
        try {
          const res = yield api("/templates");
          state.templates = res && res.templates || [];
        } catch (e) {
        }
      });
    }
    function showTemplateList() {
      if (!el.templateForm) return;
      el.templateListView.hidden = false;
      el.templateForm.hidden = true;
      state.editingTemplateId = null;
    }
    function renderTemplateGrid() {
      if (!el.templateGrid) return;
      el.templateGrid.innerHTML = "";
      state.templates.forEach((t) => {
        const card = div("plugin-card template-card");
        card.dataset.id = t.id;
        card.innerHTML = '<div class="plugin-top"><div class="plugin-icon">' + esc(t.icon || "📝") + '</div><div class="plugin-head"><div class="plugin-name">' + esc(t.name || "") + (t.builtin ? '<span class="plugin-tag">内置</span>' : '<span class="plugin-tag custom">自定义</span>') + '<span class="plugin-tag">' + esc(t.category || "其他") + '</span></div></div><div class="plugin-side">' + (t.builtin ? "" : '<button class="icon-btn" type="button" data-edit-template="' + esc(t.id) + '" title="编辑模板"><svg class="i i-sm"><use href="#i-edit"/></svg></button><button class="icon-btn" type="button" data-del-template="' + esc(t.id) + '" title="删除模板"><svg class="i i-sm"><use href="#i-trash"/></svg></button>') + '</div></div><div class="plugin-desc tmpl-full">' + esc(t.content || "") + "</div>";
        el.templateGrid.appendChild(card);
      });
    }
    function openTemplatesModal() {
      return __async(this, null, function* () {
        openOverlay("modal-templates");
        showTemplateList();
        renderTemplateGrid();
        yield refreshTemplates();
        renderTemplateGrid();
      });
    }
    function showTemplateForm(tpl) {
      if (!el.templateForm) return;
      el.templateListView.hidden = true;
      el.templateForm.hidden = false;
      el.templateForm.reset();
      state.editingTemplateId = tpl ? tpl.id : null;
      el.tfFormTitle.textContent = tpl ? "编辑模板" : "新建模板";
      el.tfName.value = tpl ? tpl.name || "" : "";
      el.tfIcon.value = tpl ? tpl.icon || "📝" : "📝";
      el.tfCategory.value = tpl ? tpl.category || "其他" : "写作";
      el.tfContent.value = tpl ? tpl.content || "" : "";
      try {
        el.tfName.focus();
      } catch (e) {
      }
    }
    function saveTemplate(e) {
      return __async(this, null, function* () {
        e.preventDefault();
        const body = {
          name: el.tfName.value.trim(),
          icon: el.tfIcon.value.trim() || "📝",
          category: el.tfCategory.value || "其他",
          content: el.tfContent.value.trim()
        };
        if (!body.name) {
          toast("请填写模板名称", "error");
          el.tfName.focus();
          return;
        }
        if (!body.content) {
          toast("请填写模板内容", "error");
          el.tfContent.focus();
          return;
        }
        const btn = el.btnSaveTemplate;
        btn.disabled = true;
        try {
          if (state.editingTemplateId) {
            yield api("/templates/" + encodeURIComponent(state.editingTemplateId), {
              method: "PUT",
              body
            });
            toast("模板已更新");
          } else {
            yield api("/templates", { method: "POST", body });
            toast("模板已创建");
          }
          yield refreshTemplates();
          showTemplateList();
          renderTemplateGrid();
          if (el.templatePop && el.templatePop.classList.contains("open")) renderTemplateList();
        } catch (err) {
          toast(err.message, "error", 3500);
        } finally {
          btn.disabled = false;
        }
      });
    }
    function deleteCustomTemplate(id) {
      return __async(this, null, function* () {
        const t = state.templates.filter((x) => x.id === id)[0];
        if (!t) return;
        const ok = yield confirmDialog({
          title: "删除模板",
          message: "确定要删除自定义模板「<strong>" + esc(t.name) + "</strong>」吗？<br>删除后无法恢复。",
          okText: "删除"
        });
        if (!ok) return;
        try {
          yield api("/templates/" + encodeURIComponent(id), { method: "DELETE" });
          yield refreshTemplates();
          renderTemplateGrid();
          if (el.templatePop && el.templatePop.classList.contains("open")) renderTemplateList();
          toast("模板已删除");
        } catch (err) {
          toast(err.message, "error");
        }
      });
    }
    function renderMemoryList() {
      if (!el.memoryList) return;
      const list = state.memories || [];
      if (!list.length) {
        el.memoryList.innerHTML = '<div class="memory-empty"><svg class="i"><use href="#i-bookmark"/></svg>还没有记忆卡<br>把常说的背景、偏好写在上面的框里，以后每次对话都会自动带上</div>';
        return;
      }
      el.memoryList.innerHTML = list.map(
        (m) => '<div class="memory-item" data-mem-id="' + esc(m.id) + '">' + (m.tag ? '<span class="memory-tag">' + esc(m.tag) + "</span>" : "") + '<span class="memory-text">' + esc(m.content) + '</span><button class="icon-btn memory-del" type="button" title="忘掉这条记忆" aria-label="忘掉这条记忆"><svg class="i i-sm"><use href="#i-trash"/></svg></button></div>'
      ).join("");
    }
    function refreshMemories() {
      return __async(this, null, function* () {
        try {
          const res = yield api("/memories");
          state.memories = res && res.memories || [];
        } catch (e) {
        }
        renderMemoryList();
      });
    }
    function openMemoriesModal() {
      return __async(this, null, function* () {
        renderMemoryList();
        openOverlay("modal-memories");
        yield refreshMemories();
        if (el.memoryInput) el.memoryInput.focus();
      });
    }
    function addMemory() {
      return __async(this, null, function* () {
        if (!el.memoryInput) return;
        const content = (el.memoryInput.value || "").trim();
        if (!content) {
          toast("先写点要记住的内容", "info", 1600);
          el.memoryInput.focus();
          return;
        }
        if (content.length > 500) {
          toast("单条记忆最多 500 字", "error");
          return;
        }
        try {
          yield api("/memories", {
            method: "POST",
            body: { content, tag: el.memoryTag && el.memoryTag.value || "" }
          });
          el.memoryInput.value = "";
          if (el.memoryTag) el.memoryTag.value = "";
          yield refreshMemories();
          toast("记住了，下次对话会自动带上", "success");
          el.memoryInput.focus();
        } catch (err) {
          toast(err.message, "error");
        }
      });
    }
    function deleteMemory(id) {
      return __async(this, null, function* () {
        try {
          yield api("/memories/" + encodeURIComponent(id), { method: "DELETE" });
          yield refreshMemories();
          toast("已忘掉这条记忆", "info", 1500);
        } catch (err) {
          toast(err.message, "error");
        }
      });
    }
    const PC_VERBS = ["写", "改", "总结", "翻译", "解释", "分析", "对比", "比较", "列出", "列举", "生成", "优化", "润色", "检查", "审查", "找", "设计", "规划", "计算", "推荐", "评估", "提取", "整理", "归纳", "扩写", "续写", "缩写", "转换", "实现", "修复", "排查", "讲", "介绍", "说明", "回答", "制作", "帮", "怎么", "如何", "为什么", "区别", "是什么", "原因", "建议"];
    const PC_CONTEXT = ["我是", "我的", "我们", "这是", "下面", "如下", "以下", "这段", "这篇", "这份", "上图", "如图", "代码", "文章", "邮件", "数据", "项目", "背景", "原句", "原文", "题目", "需求", "报告", "文案", "简历", "论文", "产品", "客户", "学生", "孩子", "合同", "方案"];
    const PC_FORMAT = ["字", "点", "条", "行", "步", "段", "句", "列表", "表格", "分点", "编号", "标题", "json", "markdown", "大纲", "格式", "简短", "详细", "通俗", "专业", "口语", "英文", "中文", "代码", "emoji", "示例", "例子", "版本", "风格"];
    const PC_VAGUE = ["随便", "都可以", "都行", "差不多", "大概", "看着办", "你懂的", "什么的", "之类"];
    function pcHas(text, words) {
      const low = text.toLowerCase();
      for (let i = 0; i < words.length; i++) {
        if (low.indexOf(words[i]) !== -1) return true;
      }
      return false;
    }
    function evaluatePrompt(raw) {
      const text = String(raw || "").trim();
      if (!text) return null;
      const len = text.length;
      const items = [];
      let score = 100;
      if (pcHas(text, PC_VERBS)) {
        items.push({ id: "verb", ok: true, title: "任务动作明确" });
      } else {
        score -= 30;
        items.push({
          id: "verb",
          ok: false,
          title: "没说清要做什么",
          hint: "开头直接写动作：总结 / 改写 / 解释 / 对比 / 列出…"
        });
      }
      if (len < 8) {
        score -= 30;
        items.push({ id: "len", ok: false, title: "描述太短", hint: "至少补一句背景或要处理的对象" });
      } else if (len < 20) {
        score -= 15;
        items.push({ id: "len", ok: false, title: "信息量偏少", hint: "补一句背景，AI 会答得更准" });
      } else {
        items.push({ id: "len", ok: true, title: "信息量充足" });
      }
      if (pcHas(text, PC_CONTEXT) || len >= 60) {
        items.push({ id: "ctx", ok: true, title: "背景对象清楚" });
      } else {
        score -= 20;
        items.push({
          id: "ctx",
          ok: false,
          title: "缺少背景对象",
          hint: "说说这是什么、给谁看、想达到什么效果",
          insert: "\n背景："
        });
      }
      if (pcHas(text, PC_FORMAT)) {
        items.push({ id: "fmt", ok: true, title: "有输出要求" });
      } else {
        score -= 15;
        items.push({
          id: "fmt",
          ok: false,
          title: "没提输出要求",
          hint: "加一句格式 / 长度要求，例如「用 1/2/3 分点，200 字以内」",
          insert: "\n输出要求：用 1/2/3 分点说明，200 字以内。"
        });
      }
      if (pcHas(text, PC_VAGUE)) {
        score -= 10;
        items.push({
          id: "vague",
          ok: false,
          title: "有含糊 / 客套的词",
          hint: "把「随便 / 都行 / 差不多」换成明确的标准"
        });
      }
      score = Math.max(0, Math.min(100, score));
      return { score, items, failed: items.filter((i) => !i.ok) };
    }
    function pcGrade(score) {
      if (score >= 85) return { key: "good", label: "很清晰" };
      if (score >= 65) return { key: "ok", label: "还不错" };
      return { key: "weak", label: "可改进" };
    }
    function renderPromptPanel(res) {
      if (!el.pcPanel) return;
      if (!state.pcOpen) {
        el.pcPanel.hidden = true;
        el.pcPanel.innerHTML = "";
        return;
      }
      const grade = pcGrade(res.score);
      let html = '<div class="pc-panel-head"><span class="pc-panel-title">提示词体检</span><span class="pc-panel-score">' + res.score + " 分 · " + grade.label + '</span><span class="pc-panel-sub">本地检查，不上传你的输入</span></div><div class="pc-items">';
      res.items.forEach((it, idx) => {
        html += '<div class="pc-item ' + (it.ok ? "ok" : "bad") + '"><span class="pc-ico">' + (it.ok ? "✓" : "!") + '</span><span class="pc-item-main"><span class="pc-item-title">' + esc(it.title) + "</span>" + (it.hint && !it.ok ? '<span class="pc-item-hint">' + esc(it.hint) + "</span>" : "") + "</span>" + (!it.ok && it.insert ? '<button class="pc-adopt" type="button" data-pc-adopt="' + idx + '">补上</button>' : "") + "</div>";
      });
      html += "</div>";
      el.pcPanel.innerHTML = html;
      el.pcPanel.hidden = false;
      $$("[data-pc-adopt]", el.pcPanel).forEach((btn) => {
        btn.addEventListener("click", () => {
          const it = res.items[Number(btn.dataset.pcAdopt)];
          adoptPromptFix(it);
        });
      });
    }
    function renderPromptCheck() {
      if (!el.promptCheck || !el.input) return;
      const res = evaluatePrompt(el.input.value);
      if (!res) {
        el.promptCheck.hidden = true;
        state.pcOpen = false;
        if (el.pcPill) el.pcPill.setAttribute("aria-expanded", "false");
        if (el.pcPanel) {
          el.pcPanel.hidden = true;
          el.pcPanel.innerHTML = "";
        }
        return;
      }
      const grade = pcGrade(res.score);
      el.promptCheck.hidden = false;
      el.promptCheck.dataset.grade = grade.key;
      if (el.pcScore) el.pcScore.textContent = res.score + " 分";
      if (el.pcTip) {
        el.pcTip.textContent = res.failed.length ? res.failed[0].title + " · " + res.failed[0].hint : "需求很清楚，可以直接发送";
      }
      if (el.pcPill) el.pcPill.setAttribute("aria-expanded", state.pcOpen ? "true" : "false");
      renderPromptPanel(res);
    }
    function togglePromptPanel(force) {
      state.pcOpen = force === void 0 ? !state.pcOpen : !!force;
      renderPromptCheck();
    }
    function adoptPromptFix(item) {
      if (!item || !item.insert || !el.input) return;
      const next = el.input.value.replace(/\s+$/, "") + item.insert;
      el.input.value = next;
      autoResize();
      updateSendState();
      updateSlashMenu();
      el.input.focus();
      try {
        el.input.setSelectionRange(next.length, next.length);
      } catch (e) {
      }
    }
    function closeModelPopover() {
      el.modelPop.classList.remove("open");
    }
    function renderModelPopover() {
      const s = state.settings;
      if (!s) return;
      const isCurrent = (provider, model) => s.provider === provider && (provider === "deepseek" && s.deepseek.model === model || provider === "ollama" && s.ollama.model === model);
      const dsModels = [
        { id: "deepseek-chat", desc: "日常对话与写作 · 响应快" },
        { id: "deepseek-reasoner", desc: "深度思考模式 · 擅长推理与代码" }
      ];
      if (s.deepseek.model && dsModels.every((m) => m.id !== s.deepseek.model)) {
        dsModels.push({ id: s.deepseek.model, desc: "自定义模型" });
      }
      let html = '<div class="pop-section-title">DeepSeek 官方 API</div>';
      dsModels.forEach((m) => {
        html += '<button class="pop-item' + (isCurrent("deepseek", m.id) ? " active" : "") + '" type="button" data-provider="deepseek" data-model="' + esc(m.id) + '"><div class="pop-main"><div class="pop-name">' + esc(m.id) + '</div><div class="pop-desc">' + esc(m.desc) + '</div></div><svg class="i check"><use href="#i-check"/></svg></button>';
      });
      html += '<div class="pop-divider"></div>';
      html += '<div class="pop-section-title">本地 Ollama</div>';
      const om = state.ollamaModels;
      if (!om) {
        html += '<div class="pop-note">正在检测本地模型…</div>';
      } else if (om.error) {
        html += '<div class="pop-note">未连接本地 Ollama：' + esc(om.error) + "</div>";
      } else {
        let list = (om.models || []).slice();
        if (s.ollama.model && list.indexOf(s.ollama.model) === -1) list.unshift(s.ollama.model);
        if (!list.length) {
          html += '<div class="pop-note">还没有本地模型。运行 <code>ollama pull deepseek-r1:7b</code> 后重新打开此菜单。</div>';
        }
        list.forEach((name) => {
          html += '<button class="pop-item' + (isCurrent("ollama", name) ? " active" : "") + '" type="button" data-provider="ollama" data-model="' + esc(name) + '"><div class="pop-main"><div class="pop-name">' + esc(name) + '</div><div class="pop-desc">本地推理 · 不消耗 API 额度</div></div><svg class="i check"><use href="#i-check"/></svg></button>';
        });
      }
      html += '<div class="pop-divider"></div>';
      html += '<button class="pop-link" type="button" data-open="settings">模型与 API 设置…</button><button class="pop-link" type="button" data-open="plugins">插件中心…</button>';
      el.modelPop.innerHTML = html;
      el.modelPop.querySelectorAll(".pop-item").forEach((btn) => {
        btn.addEventListener("click", () => {
          chooseModel(btn.dataset.provider, btn.dataset.model);
        });
      });
      el.modelPop.querySelectorAll(".pop-link").forEach((btn) => {
        btn.addEventListener("click", () => {
          closeModelPopover();
          if (btn.dataset.open === "settings") openSettings();
          else openPluginsModal();
        });
      });
    }
    function toggleModelPopover() {
      return __async(this, null, function* () {
        if (el.modelPop.classList.contains("open")) {
          closeModelPopover();
          return;
        }
        state.ollamaModels = null;
        renderModelPopover();
        el.modelPop.classList.add("open");
        const token = Date.now();
        state._ollamaFetchToken = token;
        try {
          const res = yield api("/models?provider=ollama");
          if (state._ollamaFetchToken !== token) return;
          state.ollamaModels = { models: res.models || [], error: res.error || null };
        } catch (err) {
          if (state._ollamaFetchToken !== token) return;
          state.ollamaModels = { models: [], error: err.message };
        }
        if (el.modelPop.classList.contains("open")) renderModelPopover();
      });
    }
    function chooseModel(provider, model) {
      return __async(this, null, function* () {
        closeModelPopover();
        const s = state.settings;
        if (!s) return;
        if (s.provider === provider && (provider === "deepseek" && s.deepseek.model === model || provider === "ollama" && s.ollama.model === model)) {
          return;
        }
        const body = provider === "deepseek" ? { provider, deepseek: { model, base_url: s.deepseek.base_url } } : { provider, ollama: { model, base_url: s.ollama.base_url } };
        try {
          state.settings = yield api("/settings", { method: "PUT", body });
          renderModelLabel();
          toast("已切换至 " + model, "info", 1800);
        } catch (err) {
          toast(err.message, "error");
        }
      });
    }
    function renderModelLabel() {
      const s = state.settings;
      if (!s) return;
      const provider = s.provider;
      const model = provider === "deepseek" ? s.deepseek.model || "deepseek-chat" : s.ollama.model || "未选择模型";
      el.modelLabel.textContent = model;
      el.modelDot.classList.toggle("ollama", provider === "ollama");
      el.modelBtn.title = provider === "deepseek" ? "DeepSeek 官方 API" : "本地 Ollama";
    }
    function openOverlay(id) {
      document.getElementById(id).classList.add("open");
    }
    function closeOverlay(id) {
      document.getElementById(id).classList.remove("open");
    }
    function closeAllOverlays() {
      $$(".overlay.open").forEach((o) => o.classList.remove("open"));
    }
    let confirmResolver = null;
    function confirmDialog(opts) {
      return new Promise((resolve) => {
        confirmResolver = resolve;
        el.confirmTitle.textContent = opts.title || "确认操作";
        el.confirmMessage.innerHTML = opts.message || "";
        el.btnConfirmOk.textContent = opts.okText || "确定";
        el.btnConfirmOk.className = "btn " + (opts.danger === false ? "btn-primary" : "btn-danger");
        openOverlay("modal-confirm");
      });
    }
    function resolveConfirm(value) {
      closeOverlay("modal-confirm");
      const r = confirmResolver;
      confirmResolver = null;
      if (r) r(value);
    }
    let settingsTab = "deepseek";
    function setTestResult(node, message, kind) {
      node.className = "test-result" + (kind ? " " + kind : "");
      node.textContent = message;
    }
    function renderDeepseekModelCards(current) {
      const models = [
        { id: "deepseek-chat", desc: "日常对话与写作，响应快，性价比高" },
        { id: "deepseek-reasoner", desc: "深度思考模式，擅长推理、数学与代码" }
      ];
      if (current && models.every((m) => m.id !== current)) {
        models.push({ id: current, desc: "自定义模型" });
      }
      el.dsModelCards.innerHTML = models.map(
        (m) => '<label class="model-card' + (m.id === current ? " checked" : "") + '"><input type="radio" name="ds-model" value="' + esc(m.id) + '"' + (m.id === current ? " checked" : "") + '><svg class="i mc-check"><use href="#i-check"/></svg><div class="mc-name">' + esc(m.id) + '</div><div class="mc-desc">' + esc(m.desc) + "</div></label>"
      ).join("");
    }
    function syncModelCardChecked() {
      if (!el.dsModelCards) return;
      const checked = el.dsModelCards.querySelector('input[name="ds-model"]:checked');
      const val = checked ? checked.value : "";
      $$(".model-card", el.dsModelCards).forEach((card) => {
        const input = card.querySelector("input");
        card.classList.toggle("checked", !!input && input.value === val);
      });
    }
    function fillOllamaModels(models, keep) {
      const sel = el.setOllamaModel;
      sel.innerHTML = "";
      const list = (models || []).slice();
      if (keep && list.indexOf(keep) === -1) list.unshift(keep);
      if (!list.length) {
        const opt = document.createElement("option");
        opt.value = "";
        opt.textContent = "（未检测到本地模型）";
        sel.appendChild(opt);
        return;
      }
      list.forEach((name) => {
        const opt = document.createElement("option");
        opt.value = name;
        opt.textContent = name;
        if (name === keep) opt.selected = true;
        sel.appendChild(opt);
      });
      if (!keep) sel.value = list[0];
    }
    function switchSettingsTab(tab) {
      settingsTab = tab;
      $$("#provider-tabs button").forEach((b) => {
        b.classList.toggle("active", b.dataset.tab === tab);
      });
      el.panelDeepseek.hidden = tab !== "deepseek";
      el.panelOllama.hidden = tab !== "ollama";
    }
    function updateTempFill() {
      const v = parseFloat(el.setTemp.value);
      el.setTempVal.textContent = v.toFixed(1);
      el.setTemp.style.setProperty("--fill", Math.round(v / 2 * 100) + "%");
    }
    function settingsOrDefault() {
      if (state.settings) return state.settings;
      return {
        provider: "deepseek",
        deepseek: { base_url: "", model: "deepseek-chat", api_key_set: false, api_key_hint: "" },
        ollama: { base_url: "", model: "" },
        temperature: 1,
        system_prompt: "",
        enabled_plugins: [],
        theme_accent: "indigo",
        theme_mode: state.themeMode || "dark",
        access_protected: false,
        access_token_set: false
      };
    }
    function openSettings() {
      closeModelPopover();
      const s = settingsOrDefault();
      el.setApiKey.value = "";
      el.setApiKey.type = "password";
      el.eyeUse.setAttribute("href", "#i-eye");
      el.setApiKey.placeholder = s.deepseek.api_key_set ? "已保存（尾号 " + (s.deepseek.api_key_hint || "****") + "），留空则不修改" : "sk-...";
      el.setDeepseekUrl.value = s.deepseek.base_url || "";
      renderDeepseekModelCards(s.deepseek.model || "deepseek-chat");
      el.setOllamaUrl.value = s.ollama.base_url || "";
      fillOllamaModels(s.ollama.model ? [s.ollama.model] : [], s.ollama.model || "");
      setTestResult(el.testResultOllama, "", "");
      setTestResult(el.testResultDeepseek, "", "");
      el.setTemp.value = String(s.temperature != null ? s.temperature : 1);
      updateTempFill();
      el.setSysprompt.value = s.system_prompt || "";
      el.setPassword.value = "";
      el.setPassword.placeholder = "设置后需要先填访问令牌才能使用（至少 6 位）";
      el.passwordState.textContent = s.access_protected ? "已设置" : "未设置";
      el.passwordState.classList.toggle("on", !!s.access_protected);
      el.setClearPassword.classList.toggle("show", !!s.access_protected);
      const mode = s.theme_mode || state.themeMode || "dark";
      $$("#theme-mode-segment button").forEach((b) => {
        b.classList.toggle("active", b.dataset.mode === mode);
      });
      switchSettingsTab(s.provider === "ollama" ? "ollama" : "deepseek");
      openOverlay("modal-settings");
    }
    function testDeepseek() {
      return __async(this, null, function* () {
        const node = el.testResultDeepseek;
        const btn = el.btnTestDeepseek;
        setTestResult(node, "正在测试连接…", "loading");
        btn.disabled = true;
        try {
          const res = yield api("/settings/test", {
            method: "POST",
            body: {
              provider: "deepseek",
              base_url: el.setDeepseekUrl.value.trim(),
              api_key: el.setApiKey.value.trim() || void 0
            }
          });
          if (res.ok) setTestResult(node, "✓ " + res.message, "ok");
          else setTestResult(node, "✗ " + res.message, "err");
        } catch (err) {
          setTestResult(node, "✗ " + err.message, "err");
        } finally {
          btn.disabled = false;
        }
      });
    }
    function refreshOllama() {
      return __async(this, null, function* () {
        const node = el.testResultOllama;
        const btn = el.btnRefreshOllama;
        setTestResult(node, "正在检测 Ollama 服务…", "loading");
        btn.disabled = true;
        try {
          const res = yield api("/settings/test", {
            method: "POST",
            body: { provider: "ollama", base_url: el.setOllamaUrl.value.trim() }
          });
          if (res.ok) {
            setTestResult(node, "✓ " + res.message, "ok");
            const keep = el.setOllamaModel.value || state.settings && state.settings.ollama.model || "";
            fillOllamaModels(res.models || [], keep);
          } else {
            setTestResult(node, "✗ " + res.message, "err");
          }
        } catch (err) {
          setTestResult(node, "✗ " + err.message, "err");
        } finally {
          btn.disabled = false;
        }
      });
    }
    function collectSettingsPatch() {
      const provider = settingsTab;
      let model = "deepseek-chat";
      if (provider === "deepseek") {
        const checked = el.dsModelCards.querySelector('input[name="ds-model"]:checked');
        model = checked ? checked.value : "deepseek-chat";
      }
      const patch = {
        provider,
        deepseek: {
          base_url: el.setDeepseekUrl.value.trim(),
          model
        },
        ollama: {
          base_url: el.setOllamaUrl.value.trim(),
          model: el.setOllamaModel.value || ""
        },
        temperature: parseFloat(el.setTemp.value),
        system_prompt: el.setSysprompt.value
      };
      const key = el.setApiKey.value.trim();
      if (key) patch.deepseek.api_key = key;
      return patch;
    }
    function syncPanelPrefs() {
      if (!state.settings) return;
      try {
        api("/settings", { method: "PUT", body: { theme_accent: state.accent, theme_mode: state.themeMode } }).then((res) => {
          if (res) state.settings = res;
        }).catch(function() {
        });
      } catch (e) {
      }
    }
    function saveSettings() {
      return __async(this, null, function* () {
        const btn = el.btnSaveSettings;
        const patch = collectSettingsPatch();
        const pwd = el.setPassword.value;
        if (pwd) {
          if (pwd.length < 6) {
            toast("访问密码至少 6 位", "error", 3e3);
            el.setPassword.focus();
            return;
          }
          patch.access_password = pwd;
          setToken(pwd);
        }
        btn.disabled = true;
        try {
          state.settings = yield api("/settings", { method: "PUT", body: patch });
          renderModelLabel();
          closeOverlay("modal-settings");
          refreshHomeState();
          toast(pwd ? "设置已保存，访问令牌已生效" : "设置已保存");
          if (pwd) {
            el.passwordState.textContent = "已设置";
            el.passwordState.classList.add("on");
            el.setClearPassword.classList.add("show");
          }
        } catch (err) {
          toast(err.message, "error", 3500);
        } finally {
          btn.disabled = false;
        }
      });
    }
    function clearPassword() {
      return __async(this, null, function* () {
        const ok = yield confirmDialog({
          title: "取消访问令牌",
          message: "取消后，任何能打开链接的人都可以直接使用，且会消耗你的 API 额度。<br>确定要取消访问令牌吗？",
          okText: "取消令牌",
          danger: false
        });
        if (!ok) return;
        try {
          state.settings = yield api("/settings", { method: "PUT", body: { access_password: "" } });
          setToken("");
          el.setPassword.value = "";
          el.passwordState.textContent = "未设置";
          el.passwordState.classList.remove("on");
          el.setClearPassword.classList.remove("show");
          refreshHomeState();
          toast("访问令牌已取消");
        } catch (err) {
          toast(err.message, "error", 3e3);
        }
      });
    }
    function bindEvents() {
      el.themeBtn.addEventListener("click", () => {
        applyThemeMode(state.theme === "dark" ? "light" : "dark", true, true);
      });
      if (el.themeModeSegment) {
        el.themeModeSegment.addEventListener("click", (e) => {
          const btn = e.target.closest("button[data-mode]");
          if (!btn) return;
          applyThemeMode(btn.dataset.mode, true, true);
        });
      }
      function setSidebarCollapsed(on) {
        state.sidebarCollapsed = !!on;
        document.body.classList.toggle("sidebar-collapsed", !!on);
        try {
          localStorage.setItem(SIDEBAR_COLLAPSED_KEY, on ? "1" : "0");
        } catch (e) {
        }
      }
      function toggleSidebarCollapsed() {
        setSidebarCollapsed(!state.sidebarCollapsed);
      }
      try {
        if (localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === "1") setSidebarCollapsed(true);
      } catch (e) {
      }
      if (el.btnCollapseSide) el.btnCollapseSide.addEventListener("click", toggleSidebarCollapsed);
      if (el.convSearch) {
        el.convSearch.addEventListener("input", () => {
          state.convQuery = el.convSearch.value || "";
          if (el.convSearchWrap) el.convSearchWrap.classList.toggle("has-value", !!state.convQuery);
          scheduleConversationSearch();
        });
        el.convSearch.addEventListener("keydown", (e) => {
          if (e.key === "Escape") {
            e.stopPropagation();
            el.convSearch.value = "";
            state.convQuery = "";
            if (el.convSearchWrap) el.convSearchWrap.classList.remove("has-value");
            resetSearchState();
            renderConvList();
            el.convSearch.blur();
          }
        });
      }
      if (el.convSearchClear) {
        el.convSearchClear.addEventListener("click", () => {
          if (!el.convSearch) return;
          el.convSearch.value = "";
          state.convQuery = "";
          if (el.convSearchWrap) el.convSearchWrap.classList.remove("has-value");
          resetSearchState();
          renderConvList();
          el.convSearch.focus();
        });
      }
      if (el.btnExportChat) el.btnExportChat.addEventListener("click", exportConversation);
      document.addEventListener("keydown", (e) => {
        if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
        if (e.isComposing) return;
        const k = (e.key || "").toLowerCase();
        if (k === "k") {
          e.preventDefault();
          const overlayOpen = !!document.querySelector(".overlay.open");
          if (overlayOpen) {
            closeAllOverlays();
            return;
          }
          const inSearch = document.activeElement === el.convSearch;
          if (inSearch) {
            el.convSearch.blur();
          }
          openSettings();
        } else if (k === "/") {
          e.preventDefault();
          if (el.lockScreen && !el.lockScreen.classList.contains("hidden")) return;
          try {
            el.input.focus();
          } catch (err) {
          }
        } else if (k === "b") {
          e.preventDefault();
          if (el.lockScreen && !el.lockScreen.classList.contains("hidden")) return;
          toggleSidebarCollapsed();
        }
      });
      if (el.accentGrid) {
        el.accentGrid.addEventListener("click", (e) => {
          const sw = e.target.closest(".accent-swatch");
          if (!sw || sw.dataset.accent === state.accent) return;
          chooseAccent(sw.dataset.accent);
        });
      }
      if (el.lockForm) el.lockForm.addEventListener("submit", submitLock);
      if (el.setClearPassword) el.setClearPassword.addEventListener("click", clearPassword);
      if (el.homeTools) {
        el.homeTools.addEventListener("click", (e) => {
          const card = e.target.closest("[data-tool]");
          if (!card || state.streaming) return;
          const tool = card.dataset.tool;
          if (tool === "settings") {
            openSettings();
          } else if (tool === "plugins") {
            openPluginsModal();
          } else if (tool === "token") {
            openTokenModal();
          } else if (tool === "suggest") {
            if (el.suggestions) {
              try {
                el.suggestions.scrollIntoView(false);
              } catch (e2) {
              }
            }
          }
        });
      }
      if (el.homeStatus) el.homeStatus.addEventListener("click", onHomeStatusClick);
      if (el.homeTokenBtn) el.homeTokenBtn.addEventListener("click", openTokenModal);
      if (el.homeKeyBtn) el.homeKeyBtn.addEventListener("click", openSettings);
      if (el.btnQuickTools) el.btnQuickTools.addEventListener("click", openQuickToolsPopover);
      if (el.btnSaveToken) el.btnSaveToken.addEventListener("click", saveTokenFromModal);
      if (el.btnTokenSettings) el.btnTokenSettings.addEventListener("click", () => {
        closeOverlay("modal-token");
        openSettings();
      });
      if (el.lockGoSettings) el.lockGoSettings.addEventListener("click", () => {
        closeTokenGate();
        openSettings();
      });
      if (el.bootRetry) el.bootRetry.addEventListener("click", loadAppData);
      if (el.bootErrorActions) {
        el.bootErrorActions.addEventListener("click", (e) => {
          const btn = e.target.closest("[data-boot-action]");
          if (!btn) return;
          const act = btn.dataset.bootAction;
          if (act === "settings") openSettings();
          else if (act === "token") openTokenModal();
          else if (act === "retry") loadAppData();
        });
      }
      el.btnMenu.addEventListener("click", () => {
        el.sidebar.classList.add("open");
        el.sidebarOverlay.classList.add("show");
      });
      el.sidebarOverlay.addEventListener("click", closeSidebarMobile);
      el.btnNewChat.addEventListener("click", () => newChat());
      el.btnPluginsSide.addEventListener("click", openPluginsModal);
      el.btnSettingsSide.addEventListener("click", openSettings);
      if (el.btnMemorySide) el.btnMemorySide.addEventListener("click", openMemoriesModal);
      if (el.btnAddMemory) el.btnAddMemory.addEventListener("click", addMemory);
      if (el.memoryInput) {
        el.memoryInput.addEventListener("keydown", (e) => {
          if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && !e.isComposing) {
            e.preventDefault();
            addMemory();
          }
        });
      }
      if (el.memoryList) {
        el.memoryList.addEventListener("click", (e) => {
          const btn = e.target.closest(".memory-del");
          if (!btn) return;
          const item = btn.closest(".memory-item");
          if (item && item.dataset.memId) deleteMemory(item.dataset.memId);
        });
      }
      if (el.pcPill) {
        el.pcPill.addEventListener("click", () => togglePromptPanel());
      }
      el.convList.addEventListener("click", (e) => {
        const item = e.target.closest(".conv-item");
        if (!item) return;
        const conv = state.conversations.find((c) => c.id === item.dataset.id);
        if (!conv) return;
        const actionBtn = e.target.closest("[data-conv-action]");
        if (actionBtn) {
          e.stopPropagation();
          if (actionBtn.dataset.convAction === "rename") startRename(item, conv);
          else if (actionBtn.dataset.convAction === "delete") deleteConversation(conv);
          return;
        }
        if (state.streaming) return;
        const locate = item.dataset.locate || "";
        if (locate) {
          openConversation(conv.id).then(() => locateMessage(locate));
        } else {
          openConversation(conv.id);
        }
      });
      el.modelBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        toggleModelPopover();
      });
      document.addEventListener("click", (e) => {
        if (!el.modelPop.classList.contains("open")) return;
        if (e.target.closest("#model-pop") || e.target.closest("#model-btn")) return;
        closeModelPopover();
      });
      el.suggestions.addEventListener("click", (e) => {
        const card = e.target.closest(".suggestion");
        if (!card || state.streaming) return;
        const prompt = card.dataset.prompt || "";
        if (prompt) sendMessage(prompt);
      });
      el.messages.addEventListener("click", (e) => {
        const codeCopy = e.target.closest(".code-copy");
        if (codeCopy) {
          const code = codeCopy.closest(".code-block").querySelector("code");
          copyText(code ? code.innerText : "");
          codeCopy.textContent = "已复制";
          setTimeout(() => {
            codeCopy.textContent = "复制代码";
          }, 1500);
          return;
        }
        const actionEl = e.target.closest("[data-action]");
        if (!actionEl) return;
        const action = actionEl.dataset.action;
        const row = actionEl.closest(".msg");
        const rowId = row ? row.dataset.id : "";
        if (action === "copy") {
          const msg = row && state.messages.find((m) => m.id === row.dataset.id);
          const text = msg ? msg.content : "";
          copyText(text);
          const original = actionEl.innerHTML;
          actionEl.innerHTML = '<svg class="i"><use href="#i-check"/></svg>已复制';
          setTimeout(() => {
            actionEl.innerHTML = original;
          }, 1500);
        } else if (action === "copy-user") {
          const msg = row && state.messages.find((m) => m.id === row.dataset.id);
          copyText(msg ? msg.content : "");
          const original = actionEl.innerHTML;
          actionEl.innerHTML = '<svg class="i"><use href="#i-check"/></svg>已复制';
          setTimeout(() => {
            actionEl.innerHTML = original;
          }, 1500);
        } else if (action === "edit") {
          startEditMessage(rowId);
        } else if (action === "branch") {
          const msg = row && state.messages.find((m) => m.id === row.dataset.id);
          branchFromMessage(msg);
        } else if (action === "export") {
          exportConversation();
        } else if (action === "regenerate") {
          regenerate();
        } else if (action === "retry") {
          regenerate();
        } else if (action === "open-settings") {
          openSettings();
        }
      });
      el.chat.addEventListener(
        "scroll",
        () => {
          state.autoScroll = isNearBottom();
        },
        { passive: true }
      );
      el.input.addEventListener("input", () => {
        autoResize();
        updateSendState();
        updateSlashMenu();
      });
      el.input.addEventListener("keydown", (e) => {
        if (e.isComposing || e.keyCode === 229) return;
        if (e.key === "Escape" && el.templatePop && el.templatePop.classList.contains("open")) {
          e.preventDefault();
          closeTemplatesPopover();
          return;
        }
        const slashOpen = el.slashMenu.classList.contains("open");
        if (slashOpen) {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            state.slashIndex = (state.slashIndex + 1) % state.slashItems.length;
            renderSlash();
            return;
          }
          if (e.key === "ArrowUp") {
            e.preventDefault();
            state.slashIndex = (state.slashIndex - 1 + state.slashItems.length) % state.slashItems.length;
            renderSlash();
            return;
          }
          if (e.key === "Enter" || e.key === "Tab") {
            e.preventDefault();
            chooseSlash(state.slashIndex);
            return;
          }
          if (e.key === "Escape") {
            e.preventDefault();
            closeSlash();
            return;
          }
        }
        if (e.key === "Enter" && !e.shiftKey) {
          e.preventDefault();
          if (!state.streaming) sendFromInput();
        }
      });
      el.slashMenu.addEventListener("mousedown", (e) => {
        const item = e.target.closest(".slash-item");
        if (!item) return;
        e.preventDefault();
        chooseSlash(parseInt(item.dataset.index, 10));
      });
      el.input.addEventListener("blur", () => {
        setTimeout(closeSlash, 120);
      });
      el.btnSend.addEventListener("click", () => {
        if (state.streaming) stopStreaming();
        else sendFromInput();
      });
      el.btnPluginComposer.addEventListener("click", openPluginsModal);
      if (el.btnTemplateComposer) {
        el.btnTemplateComposer.addEventListener("click", (e) => {
          e.stopPropagation();
          toggleTemplatesPopover();
        });
      }
      if (el.templatePop) {
        el.templatePop.addEventListener("click", (e) => {
          const item = e.target.closest(".tmpl-item");
          if (!item) return;
          const t = state.templates.filter((x) => x.id === item.dataset.tmplId)[0];
          if (t) applyTemplate(t);
        });
      }
      if (el.tmplSearch) {
        el.tmplSearch.addEventListener("input", () => {
          state.tmplQuery = el.tmplSearch.value || "";
          renderTemplateList();
        });
        el.tmplSearch.addEventListener("keydown", (e) => {
          if (e.key === "Escape") {
            e.stopPropagation();
            e.preventDefault();
            closeTemplatesPopover();
            el.input.focus();
          } else if (e.key === "Enter") {
            e.preventDefault();
            const first = filteredTemplates()[0];
            if (first) applyTemplate(first);
          }
        });
      }
      if (el.btnManageTemplates) {
        el.btnManageTemplates.addEventListener("click", () => {
          closeTemplatesPopover();
          openTemplatesModal();
        });
      }
      if (el.btnNewTemplate) el.btnNewTemplate.addEventListener("click", () => showTemplateForm(null));
      if (el.btnTemplateFormBack) {
        el.btnTemplateFormBack.addEventListener("click", () => {
          showTemplateList();
          renderTemplateGrid();
        });
      }
      if (el.templateForm) el.templateForm.addEventListener("submit", saveTemplate);
      if (el.templateGrid) {
        el.templateGrid.addEventListener("click", (e) => {
          const ed = e.target.closest("[data-edit-template]");
          if (ed) {
            const t = state.templates.filter((x) => x.id === ed.dataset.editTemplate)[0];
            if (t) showTemplateForm(t);
            return;
          }
          const del = e.target.closest("[data-del-template]");
          if (del) deleteCustomTemplate(del.dataset.delTemplate);
        });
      }
      document.addEventListener("click", (e) => {
        if (!el.templatePop || !el.templatePop.classList.contains("open")) return;
        if (e.target.closest("#template-pop") || e.target.closest("#btn-template-composer") || e.target.closest("#quick-tools")) return;
        closeTemplatesPopover();
      });
      if (el.btnQuickTool) {
        el.btnQuickTool.addEventListener("click", (e) => {
          e.stopPropagation();
          openQuickToolsPopover();
        });
      }
      if (el.btnComposerSend) {
        el.btnComposerSend.addEventListener("click", () => {
          if (state.streaming) stopStreaming();
          else sendFromInput();
        });
      }
      document.addEventListener("click", (e) => {
        if (!el.quickTools || !el.quickTools.classList.contains("open")) return;
        if (e.target.closest("#quick-tools") || e.target.closest("#btn-quick-tools") || e.target.closest("#btn-quick-tool")) return;
        el.quickTools.classList.remove("open");
      });
      el.pluginChips.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-remove-plugin]");
        if (btn) setPluginEnabled(btn.dataset.removePlugin, false);
      });
      $$("#provider-tabs button").forEach((b) => {
        b.addEventListener("click", () => switchSettingsTab(b.dataset.tab));
      });
      if (el.dsModelCards) {
        el.dsModelCards.addEventListener("change", syncModelCardChecked);
      }
      el.setEye.addEventListener("click", () => {
        const isPwd = el.setApiKey.type === "password";
        el.setApiKey.type = isPwd ? "text" : "password";
        el.eyeUse.setAttribute("href", isPwd ? "#i-eye-off" : "#i-eye");
      });
      el.btnTestDeepseek.addEventListener("click", testDeepseek);
      el.btnRefreshOllama.addEventListener("click", refreshOllama);
      el.setTemp.addEventListener("input", updateTempFill);
      el.btnSaveSettings.addEventListener("click", saveSettings);
      el.btnNewPlugin.addEventListener("click", showPluginForm);
      el.btnPluginFormBack.addEventListener("click", showPluginList);
      el.pluginForm.addEventListener("submit", createPlugin);
      el.pluginGrid.addEventListener("change", (e) => {
        const t = e.target.closest("[data-toggle-plugin]");
        if (t) setPluginEnabled(t.dataset.togglePlugin, t.checked);
      });
      el.pluginGrid.addEventListener("click", (e) => {
        const del = e.target.closest("[data-del-plugin]");
        if (del) deleteCustomPlugin(del.dataset.delPlugin);
      });
      document.addEventListener("click", (e) => {
        const closer = e.target.closest("[data-close]");
        if (closer) {
          closeOverlay(closer.dataset.close);
          if (closer.dataset.close === "modal-settings") {
            el.setApiKey.value = "";
          }
        }
        const overlay = e.target.classList && e.target.classList.contains("overlay") ? e.target : null;
        if (overlay) {
          if (overlay.id === "modal-confirm") resolveConfirm(false);
          else closeOverlay(overlay.id);
        }
      });
      el.btnConfirmOk.addEventListener("click", () => resolveConfirm(true));
      el.btnConfirmCancel.addEventListener("click", () => resolveConfirm(false));
      document.addEventListener("keydown", (e) => {
        if (e.key !== "Escape") return;
        if (el.templatePop && el.templatePop.classList.contains("open")) {
          closeTemplatesPopover();
          return;
        }
        if (el.modelPop.classList.contains("open")) {
          closeModelPopover();
          return;
        }
        const openOverlayEl = document.querySelector(".overlay.open");
        if (openOverlayEl) {
          if (openOverlayEl.id === "modal-confirm") resolveConfirm(false);
          else closeOverlay(openOverlayEl.id);
        }
      });
    }
    function openQuickToolsPopover() {
      if (!el.quickTools) return;
      if (el.quickTools.classList.contains("open")) {
        el.quickTools.classList.remove("open");
        return;
      }
      const s = state.settings || {};
      const tools = [
        { id: "settings", icon: "i-sliders", name: "打开设置", desc: "配置 API Key、模型与生成参数" },
        { id: "plugins", icon: "i-puzzle", name: "插件中心", desc: "选择常驻插件或用 /命令 临时调用" },
        { id: "templates", icon: "i-layers", name: "提示词模板", desc: (state.templates.length ? state.templates.length + " 个模板" : "常用提示词") + "，点一下填入输入框" },
        { id: "memory", icon: "i-bookmark", name: "长期记忆", desc: (state.memories.length ? state.memories.length + " 条记忆" : "背景与偏好") + "，每次对话自动带上" },
        { id: "token", icon: "i-shield", name: "填写访问令牌", desc: s.access_protected ? "已开启访问保护，需填写令牌" : "分享后设置令牌，避免额度被盗用" }
      ];
      el.quickTools.innerHTML = '<div class="pop-section-title">快捷工具</div>' + tools.map(
        (t) => '<button class="pop-item" type="button" data-quick="' + t.id + '"><span class="quick-ico"><svg class="i i-sm"><use href="#' + t.icon + '"/></svg></span><span class="pop-main"><span class="pop-name">' + t.name + '</span><span class="pop-desc">' + t.desc + "</span></span></button>"
      ).join("");
      el.quickTools.classList.add("open");
      el.quickTools.querySelectorAll("[data-quick]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const k = btn.dataset.quick;
          el.quickTools.classList.remove("open");
          if (k === "settings") openSettings();
          else if (k === "plugins") openPluginsModal();
          else if (k === "templates") openTemplatesPopover();
          else if (k === "memory") openMemoriesModal();
          else if (k === "token") openTokenModal();
        });
      });
    }
    function closeSidebarMobile() {
      el.sidebar.classList.remove("open");
      el.sidebarOverlay.classList.remove("show");
    }
    function copyText(text) {
      if (!text) return;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).catch(() => fallbackCopy(text));
      } else {
        fallbackCopy(text);
      }
    }
    function fallbackCopy(text) {
      try {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        ta.remove();
      } catch (e) {
      }
    }
    function loadAppData() {
      return __async(this, null, function* () {
        state.loading = true;
        refreshHomeState();
        try {
          const [settings, convRes, pluginRes, tplRes, memRes] = yield Promise.all([
            api("/settings"),
            api("/conversations"),
            api("/plugins"),
            api("/templates"),
            api("/memories").catch(() => ({ memories: [] }))
          ]);
          state.settings = settings;
          state.conversations = convRes.conversations || [];
          state.plugins = pluginRes.plugins || [];
          state.templates = tplRes && tplRes.templates || [];
          state.memories = memRes && memRes.memories || [];
          if (settings.theme_accent) applyAccent(settings.theme_accent);
          const mode = settings.theme_mode || state.themeMode || "dark";
          if (mode !== state.themeMode || resolveTheme(mode) !== state.theme) {
            state.themeMode = mode;
            try {
              localStorage.setItem(THEME_MODE_KEY, mode);
            } catch (e) {
            }
            applyTheme(resolveTheme(mode));
            highlightThemeMode();
          }
        } catch (err) {
          state.loading = false;
          refreshHomeState();
          if (err && err.status === 401) return;
          if (String(location.protocol).indexOf("http") === 0 && /\/research\//.test(location.pathname)) {
            /* GitHub Pages 静态托管：无后端属预期，不显示报错卡，保留静态说明 */
          } else {
            renderBootError(err && err.message ? err.message : String(err));
          }
          return;
        }
        state.loading = false;
        state.bootError = null;
        renderAccentGrid();
        renderModelLabel();
        renderConvList();
        renderChips();
        renderMessages();
        refreshHomeState();
        updateSendState();
        autoResize();
        refreshStats();
        if (document.activeElement !== el.input) el.input.focus();
      });
    }
    function detectLegacyEnv() {
      const html = document.documentElement;
      let flexGap = false;
      try {
        flexGap = typeof CSS !== "undefined" && CSS.supports && CSS.supports("gap", "1px");
      } catch (e) {
      }
      if (!flexGap) html.classList.add("no-flexgap");
      if (typeof HTMLDetailsElement === "undefined") {
        $$("details.reasoning").forEach((d) => {
          d.classList.add("fallback");
          d.open = true;
        });
      }
      return flexGap;
    }
    function init() {
      return __async(this, null, function* () {
        detectLegacyEnv();
        cacheDom();
        initTheme();
        try {
          const savedAccent = localStorage.getItem("ds-assistant-accent");
          applyAccent(savedAccent || document.documentElement.getAttribute("data-accent") || "indigo");
        } catch (e) {
        }
        renderAccentGrid();
        bindEvents();
        let auth = null;
        try {
          auth = yield api("/auth/status", { skipAuth: true });
        } catch (e) {
        }
        if (auth && auth.protected && !auth.authorized) {
          openTokenGate("");
          return;
        }
        closeTokenGate();
        yield loadAppData();
      });
    }
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", init);
    } else {
      init();
    }
  })();
})();
