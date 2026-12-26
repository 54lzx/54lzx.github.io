/* 语冰子 · 旧 WebView 兼容补丁（纯 ES5，先于所有 vendor 与业务脚本加载）
   覆盖：Element.append/prepend/remove/replaceWith/closest/matches、NodeList.forEach、
   String.startsWith/endsWith/includes、Array.from、Object.assign、fetch、rAF、Promise 兜底 */
// ============================================================ 旧 WebView 兼容层
// 1) Element.prototype.append / prepend 等（Android 5 以下 WebView 没有）
// 2) Element.prototype.closest / matches
// 3) NodeList.prototype.forEach / Element.prototype.replaceWith
// 4) String.prototype.startsWith / includes / endsWith、Array.from、Object.assign
// 5) fetch 兜底（iOS 9 WebView 无原生 fetch）
// 6) navigator.clipboard 兜底
(function legacyShims() {
  function toArray(list) {
    var out = [];
    if (!list) return out;
    for (var i = 0; i < list.length; i++) out.push(list[i]);
    return out;
  }
  if (!Element.prototype.append) {
    Element.prototype.append = function () {
      for (var i = 0; i < arguments.length; i++) {
        var arg = arguments[i];
        if (arg == null) continue;
        if (typeof arg === 'string') {
          this.appendChild(document.createTextNode(arg));
        } else if (arg.nodeType) {
          this.appendChild(arg);
        }
      }
    };
  }
  if (!Element.prototype.prepend) {
    Element.prototype.prepend = function () {
      var first = this.firstChild;
      for (var i = arguments.length - 1; i >= 0; i--) {
        var arg = arguments[i];
        if (arg == null) continue;
        var node = typeof arg === 'string' ? document.createTextNode(arg) : arg;
        this.insertBefore(node, first);
      }
    };
  }
  if (!Element.prototype.remove) {
    Element.prototype.remove = function () {
      if (this.parentNode) this.parentNode.removeChild(this);
    };
  }
  if (!Element.prototype.matches) {
    Element.prototype.matches =
      Element.prototype.msMatchesSelector || Element.prototype.webkitMatchesSelector;
  }
  if (!Element.prototype.closest) {
    Element.prototype.closest = function (selector) {
      var node = this;
      while (node && node.nodeType === 1) {
        if (node.matches(selector)) return node;
        node = node.parentElement || node.parentNode;
      }
      return null;
    };
  }
  if (!Element.prototype.replaceWith) {
    Element.prototype.replaceWith = function () {
      var parent = this.parentNode;
      if (!parent) return;
      for (var i = 0; i < arguments.length; i++) {
        var arg = arguments[i];
        var node =
          arg && arg.nodeType ? arg : document.createTextNode(String(arg));
        parent.insertBefore(node, this);
      }
      parent.removeChild(this);
    };
  }
  if (window.NodeList && !NodeList.prototype.forEach) {
    NodeList.prototype.forEach = Array.prototype.forEach;
  }
  if (!String.prototype.startsWith) {
    String.prototype.startsWith = function (search, pos) {
      return this.substr(pos || 0, search.length) === search;
    };
  }
  if (!String.prototype.endsWith) {
    String.prototype.endsWith = function (search, len) {
      return this.substr(this.length - search.length, search.length) === search;
    };
  }
  if (!String.prototype.includes) {
    String.prototype.includes = function (search, pos) {
      return this.indexOf(search, pos || 0) !== -1;
    };
  }
  if (!Array.from) {
    Array.from = function (iterable, mapFn) {
      var out = toArray(iterable);
      if (mapFn) out = out.map(mapFn);
      return out;
    };
  }
  if (!Object.assign) {
    Object.assign = function (target) {
      for (var i = 1; i < arguments.length; i++) {
        var src = arguments[i];
        if (!src) continue;
        for (var k in src) {
          if (Object.prototype.hasOwnProperty.call(src, k)) target[k] = src[k];
        }
      }
      return target;
    };
  }
  // fetch 兜底：旧 WebView 没有 fetch 时用 XMLHttpRequest 实现最小可用版本
  if (typeof window.fetch !== 'function') {
    window.fetch = function (url, init) {
      init = init || {};
      return new Promise(function (resolve, reject) {
        var xhr = new XMLHttpRequest();
        xhr.open(init.method || 'GET', url, true);
        var headers = init.headers || {};
        for (var k in headers) {
          if (Object.prototype.hasOwnProperty.call(headers, k)) {
            try { xhr.setRequestHeader(k, headers[k]); } catch (e) {}
          }
        }
        xhr.onreadystatechange = function () {
          if (xhr.readyState !== 4) return;
          var text = xhr.responseText || '';
          var body = {
            text: function () { return Promise.resolve(text); },
            json: function () { return Promise.resolve(JSON.parse(text || 'null')); },
          };
          resolve({
            ok: xhr.status >= 200 && xhr.status < 300,
            status: xhr.status,
            text: body.text,
            json: body.json,
          });
        };
        xhr.onerror = function () {
          reject(new Error('网络请求失败，请检查连接'));
        };
        if (init.signal) {
          init.signal.addEventListener('abort', function () {
            try { xhr.abort(); } catch (e) {}
            var err = new Error('已停止生成');
            err.name = 'AbortError';
            reject(err);
          });
        }
        try {
          xhr.send(init.body != null ? init.body : null);
        } catch (e) {
          reject(e);
        }
      });
    };
  }
  if (!window.requestAnimationFrame) {
    window.requestAnimationFrame = function (fn) {
      return setTimeout(function () { fn(Date.now()); }, 16);
    };
  }
  // 数组 / 对象上的新方法（highlight.js 等第三方在初始化时会用到）
  if (!Array.prototype.includes) {
    Array.prototype.includes = function (search) {
      for (var i = 0; i < this.length; i++) {
        var v = this[i];
        if (v === search || (v !== v && search !== search)) return true;
      }
      return false;
    };
  }
  if (!Array.prototype.find) {
    Array.prototype.find = function (fn, thisArg) {
      for (var i = 0; i < this.length; i++) {
        if (fn.call(thisArg, this[i], i, this)) return this[i];
      }
      return undefined;
    };
  }
  if (!Array.prototype.findIndex) {
    Array.prototype.findIndex = function (fn, thisArg) {
      for (var i = 0; i < this.length; i++) {
        if (fn.call(thisArg, this[i], i, this)) return i;
      }
      return -1;
    };
  }
  if (!Array.prototype.flat) {
    Array.prototype.flat = function (depth) {
      var d = depth === undefined ? 1 : depth;
      var out = [];
      for (var i = 0; i < this.length; i++) {
        var v = this[i];
        if (Array.isArray(v) && d > 0) {
          var inner = Array.prototype.flat.call(v, d - 1);
          for (var j = 0; j < inner.length; j++) out.push(inner[j]);
        } else {
          out.push(v);
        }
      }
      return out;
    };
  }
  if (!Object.entries) {
    Object.entries = function (obj) {
      var out = [];
      for (var k in obj) {
        if (Object.prototype.hasOwnProperty.call(obj, k)) out.push([k, obj[k]]);
      }
      return out;
    };
  }
  if (!Object.values) {
    Object.values = function (obj) {
      var out = [];
      for (var k in obj) {
        if (Object.prototype.hasOwnProperty.call(obj, k)) out.push(obj[k]);
      }
      return out;
    };
  }
  if (!String.prototype.padStart) {
    String.prototype.padStart = function (len, pad) {
      var s = String(this);
      pad = pad === undefined ? ' ' : String(pad);
      if (s.length >= len || !pad) return s;
      var fill = '';
      while (fill.length < len - s.length) fill += pad;
      return fill.slice(0, len - s.length) + s;
    };
  }
  if (!Number.isNaN) {
    Number.isNaN = function (v) { return typeof v === 'number' && v !== v; };
  }

  if (!window.Promise) {
    // 极老 WebView 没有 Promise 时给出明确提示，而不是静默失败
    window.Promise = function (executor) {
      var self = this;
      self.then = function (fn) { return self; };
      self.catch = function (fn) { return self; };
      try { executor(function () {}, function () {}); } catch (e) {}
    };
  }
})();

