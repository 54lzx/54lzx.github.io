(() => {
  (function() {
    "use strict";
    if (typeof marked !== "undefined") {
      marked.setOptions({ gfm: true, breaks: true });
    }
    function escapeHtml(s) {
      return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    }
    function fallbackHtml(text) {
      return "<p>" + escapeHtml(text).replace(/\n/g, "<br>") + "</p>";
    }
    function render(text) {
      if (!text) return "";
      var html;
      try {
        html = typeof marked !== "undefined" ? marked.parse(text) : fallbackHtml(text);
      } catch (e) {
        html = fallbackHtml(text);
      }
      if (typeof DOMPurify !== "undefined") {
        html = DOMPurify.sanitize(html, { ADD_ATTR: ["target"] });
      }
      return html;
    }
    function enhance(container, opts) {
      opts = opts || {};
      var streaming = !!opts.streaming;
      container.querySelectorAll("pre").forEach(function(pre) {
        if (pre.parentElement && pre.parentElement.classList.contains("code-block")) return;
        var code = pre.querySelector("code");
        var langMatch = code ? (code.className || "").match(/language-([\w+#.-]+)/) : null;
        var lang = langMatch ? langMatch[1] : "code";
        var wrap = document.createElement("div");
        wrap.className = "code-block";
        var head = document.createElement("div");
        head.className = "code-head";
        var langEl = document.createElement("span");
        langEl.className = "code-lang";
        langEl.textContent = lang;
        var copyBtn = document.createElement("button");
        copyBtn.type = "button";
        copyBtn.className = "code-copy";
        copyBtn.textContent = "复制代码";
        head.appendChild(langEl);
        head.appendChild(copyBtn);
        pre.parentNode.insertBefore(wrap, pre);
        wrap.appendChild(head);
        wrap.appendChild(pre);
        if (!streaming && code && typeof hljs !== "undefined") {
          try {
            var m = (code.className || "").match(/language-([\w+#.-]+)/);
            if (m && !hljs.getLanguage(m[1])) {
              code.className = code.className.replace(/language-[\w+#.-]+/, "").trim();
            }
            hljs.highlightElement(code);
          } catch (e) {
          }
        }
      });
    }
    window.MD = { render, enhance, escapeHtml };
  })();
})();
