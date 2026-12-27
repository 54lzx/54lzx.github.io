/* 夏虫语冰 · 全站通用交互（主题 / 落雪 / 进度 / 复制邮箱 / 快捷键） */
(function(){
  "use strict";
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const safeGet = k => { try { return localStorage.getItem(k); } catch(e){ return null; } };
  const safeSet = (k,v) => { try { localStorage.setItem(k,v); } catch(e){} };
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const dark = () => document.documentElement.dataset.theme === "dark" ||
    (document.documentElement.dataset.theme !== "light" && matchMedia("(prefers-color-scheme: dark)").matches);

  /* 主题：跨页同步，按钮图标随当前明暗切换（暗色显示太阳，浅色显示月亮） */
  const savedTheme = safeGet("theme");
  if (savedTheme === "dark" || savedTheme === "light") document.documentElement.dataset.theme = savedTheme;
  const MOON = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>';
  const SUN  = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
  const themeBtn = $("themeBtn");
  function syncThemeBtn(){
    if (!themeBtn) return;
    const isDark = dark();
    themeBtn.innerHTML = isDark ? SUN : MOON;
    themeBtn.title = isDark ? "切换到浅色主题（按 T）" : "切换到深色主题（按 T）";
    themeBtn.setAttribute("aria-label", themeBtn.title);
    themeBtn.setAttribute("aria-pressed", isDark ? "true" : "false");
  }
  function toggleTheme(){
    const next = dark() ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    safeSet("theme", next);
    syncThemeBtn();
  }
  if (themeBtn) themeBtn.addEventListener("click", toggleTheme);
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", syncThemeBtn);
  syncThemeBtn();

  /* 落雪：三层景深 · 冰蓝雪花 · 三档强度 · 后台暂停省电 */
  const canvas = $("snow"), snowBtn = $("snowBtn");
  const levels = ["off", "light", "heavy"];
  const labels = { off:"雪关", light:"小雪", heavy:"大雪" };
  let level = safeGet("snowLevel") || (reduce ? "off" : "heavy");
  if (!levels.includes(level)) level = "heavy";
  let flakes = [], raf = 0, w = 0, h = 0, last = 0, paused = false;
  let ctx = canvas ? canvas.getContext("2d") : null;
  const dpr = () => Math.min(2, devicePixelRatio || 1);

  function makeFlake(layer, randY){
    const cfg = [
      { r:[1.0,2.0], vy:[26,46], alpha:[.30,.55] },   // 远景
      { r:[2.0,3.4], vy:[46,78], alpha:[.45,.78] },   // 中景
      { r:[3.2,5.2], vy:[72,120], alpha:[.58,.92] }   // 近景
    ][layer];
    const pick = ([a,b]) => a + Math.random()*(b-a);
    return {
      layer,
      x: Math.random()*w,
      y: randY ? Math.random()*h : -12 - Math.random()*60,
      r: pick(cfg.r),
      vy: pick(cfg.vy),
      vx: -12 + Math.random()*24,
      sway: Math.random()*Math.PI*2,
      swaySpeed: .5 + Math.random()*1.1,
      alpha: pick(cfg.alpha)
    };
  }
  function resize(){
    if (!canvas || !ctx) return;
    const d = dpr();
    w = innerWidth; h = innerHeight;
    canvas.width = Math.floor(w * d);
    canvas.height = Math.floor(h * d);
    canvas.style.width = w + "px";
    canvas.style.height = h + "px";
    ctx.setTransform(d, 0, 0, d, 0, 0);
    const base = level === "heavy" ? 155 : 62;
    const count = Math.min(level === "heavy" ? 190 : 80, Math.max(level === "heavy" ? 95 : 36, Math.floor(base * w / 1400)));
    if (flakes.length !== count){
      flakes = Array.from({length:count}, (_,i) => makeFlake(i % 6 === 0 ? 2 : (i % 2 ? 1 : 0), true));
    } else {
      for (const f of flakes){ if (f.x > w) f.x = Math.random()*w; if (f.y > h) f.y = Math.random()*h; }
    }
  }
  function draw(now){
    if (paused || level === "off" || !ctx){ raf = 0; return; }
    const dt = Math.min(.05, (now - last) / 1000 || .016);
    last = now;
    ctx.clearRect(0, 0, w, h);
    const isDark = dark();
    for (const f of flakes){
      f.sway += f.swaySpeed * dt;
      f.y += f.vy * dt;
      f.x += (f.vx + Math.sin(f.sway)*22) * dt;
      if (f.y > h + 12){ Object.assign(f, makeFlake(f.layer, false)); continue; }
      if (f.x > w + 12) f.x = -12;
      if (f.x < -12) f.x = w + 12;

      if (f.layer === 2){
        // 近景：六角雪花，缓慢旋转
        ctx.save();
        ctx.translate(f.x, f.y);
        ctx.rotate(f.sway * .35);
        const r = f.r * 1.7;
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.9, 0, Math.PI*2);
        ctx.fillStyle = isDark ? `rgba(150,215,255,${f.alpha*.13})` : `rgba(72,145,210,${f.alpha*.08})`;
        ctx.fill();
        ctx.lineCap = "round";
        for (let pass = 0; pass < 2; pass++){
          ctx.strokeStyle = pass === 0
            ? (isDark ? `rgba(170,220,255,${f.alpha*.5})` : `rgba(48,120,188,${f.alpha*.62})`)
            : (isDark ? `rgba(255,255,255,${f.alpha})` : `rgba(255,255,255,${f.alpha*.96})`);
          ctx.lineWidth = pass === 0 ? 2.4 : 1.15;
          for (let k = 0; k < 3; k++){
            ctx.rotate(Math.PI/3);
            ctx.beginPath(); ctx.moveTo(-r, 0); ctx.lineTo(r, 0); ctx.stroke();
          }
        }
        ctx.restore();
      } else {
        // 中远景：柔边雪点（白色主体 + 淡蓝细描边，浅底上也清晰）
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI*2);
        ctx.fillStyle = isDark ? `rgba(242,250,255,${f.alpha})` : `rgba(255,255,255,${f.alpha*.95})`;
        ctx.fill();
        ctx.lineWidth = .9;
        ctx.strokeStyle = isDark ? `rgba(165,220,255,${f.alpha*.45})` : `rgba(56,130,198,${f.alpha*.55})`;
        ctx.stroke();
      }
    }
    raf = requestAnimationFrame(draw);
  }
  function applySnow(){
    if (!canvas || !snowBtn || !ctx) return;
    snowBtn.classList.toggle("off", level === "off");
    snowBtn.title = "落雪：" + labels[level] + "（点击切换，或按 S）";
    snowBtn.setAttribute("aria-label", snowBtn.title);
    snowBtn.setAttribute("aria-pressed", level === "off" ? "false" : "true");
    const lab = snowBtn.querySelector(".snow-label");
    if (lab) lab.textContent = labels[level];
    cancelAnimationFrame(raf); raf = 0;
    ctx.clearRect(0, 0, w || innerWidth, h || innerHeight);
    if (level !== "off" && !paused){
      resize();
      last = performance.now();
      raf = requestAnimationFrame(draw);
    }
  }
  function cycleSnow(){
    level = levels[(levels.indexOf(level) + 1) % levels.length];
    safeSet("snowLevel", level);
    applySnow();
  }
  if (snowBtn) snowBtn.addEventListener("click", cycleSnow);
  let resizeTimer = null;
  addEventListener("resize", () => {
    if (level === "off") return;
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(resize, 120);
  });
  document.addEventListener("visibilitychange", () => {
    paused = document.hidden;
    if (paused){ cancelAnimationFrame(raf); raf = 0; }
    else if (level !== "off" && !raf){ last = performance.now(); raf = requestAnimationFrame(draw); }
  });
  applySnow();

  /* 阅读进度与返回顶部 */
  const progress = $("progress"), toTop = $("toTop");
  function onScroll(){
    const max = document.documentElement.scrollHeight - innerHeight;
    if (progress) progress.style.width = (max > 0 ? scrollY / max * 100 : 0) + "%";
    if (toTop) toTop.classList.toggle("show", scrollY > 420);
  }
  addEventListener("scroll", onScroll, {passive:true});
  onScroll();
  if (toTop) toTop.addEventListener("click", () => scrollTo({top:0,behavior:"smooth"}));
  /* 键盘跳转主内容后，确保焦点落在 main 上 */
  const skip = document.querySelector(".skip-link");
  if (skip) skip.addEventListener("click", () => {
    const main = $("top");
    if (main){ main.setAttribute("tabindex","-1"); main.focus({preventScroll:true}); }
  });

  /* 邮箱一键复制（带 execCommand 兜底） */
  function bindCopy(){
    const cp = $("copyMail");
    if (!cp) return;
    cp.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(cp.dataset.mail);
        cp.textContent = "已复制"; cp.classList.add("done");
      } catch (e) {
        const ta = document.createElement("textarea");
        ta.value = cp.dataset.mail; ta.style.position = "fixed"; ta.style.opacity = "0";
        document.body.appendChild(ta); ta.select();
        try { document.execCommand("copy"); cp.textContent = "已复制"; cp.classList.add("done"); }
        catch(_) { cp.textContent = "请手动复制"; }
        ta.remove();
      }
      setTimeout(() => { cp.textContent = "复制"; cp.classList.remove("done"); }, 1800);
    });
  }
  bindCopy();

  /* 键盘快捷键：T 主题、S 落雪档位、/ 搜索（输入框内不触发） */
  addEventListener("keydown", e => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const tag = (e.target.tagName || "").toLowerCase();
    const typing = tag === "input" || tag === "textarea" || e.target.isContentEditable;
    if (typing){
      if (e.key === "Escape") e.target.blur();
      return;
    }
    const k = e.key.toLowerCase();
    if (k === "t") toggleTheme();
    else if (k === "s") cycleSnow();
    else if (e.key === "/"){
      const search = $("searchInput");
      if (search){ e.preventDefault(); search.focus(); }
    }
  });

  /* 供各页调用的工具 */
  window.Winter = { esc, $, dark, bindCopy, labels };
})();

/* 全局命令面板：Ctrl / ⌘ + K 快速跳转到全站任意页面 */
(function(){
  if (window.__xcCmd) return;
  window.__xcCmd = true;
  let data = [], idx = 0, open = false, panel = null;
  const QUICK = [
    { t:"首页 · 夏虫语冰", u:"/", c:"快捷", d:"回到门厅" },
    { t:"日常作品", u:"/works.html", c:"快捷", d:"工具、随笔与资料站" },
    { t:"研究栏目", u:"/research/", c:"快捷", d:"学术探索与可视化实验" },
    { t:"流星之声", u:"/meteor/", c:"快捷", d:"选一颗星，放一段话" },
    { t:"LCDS 专题", u:"/lcds/", c:"快捷", d:"洛辰都市档案局" },
    { t:"全站搜索", u:"/search.html", c:"快捷", d:"独立搜索页" },
    { t:"星历 · 更新日志", u:"/journal.html", c:"快捷", d:"站点成长记录" }
  ];
  function build(){
    panel = document.createElement("div");
    panel.id = "xcCmd";
    panel.setAttribute("role","dialog");
    panel.setAttribute("aria-modal","true");
    panel.setAttribute("aria-label","全站快速跳转");
    panel.innerHTML = `<div class="xc-bg"></div><div class="xc-box">
      <div class="xc-in"><span>⌕</span><input type="search" placeholder="跳转页面或搜索全站内容…" aria-label="快速跳转"><kbd>Esc</kbd></div>
      <div class="xc-list" role="listbox"></div>
      <div class="xc-foot">↑ ↓ 选择 · Enter 打开 · Ctrl / ⌘ + K 随时唤起</div>
    </div>`;
    document.body.appendChild(panel);
    const st = document.createElement("style");
    st.textContent = `
      #xcCmd{position:fixed;inset:0;z-index:99999;display:none;align-items:flex-start;justify-content:center;padding:10vh 16px 16px;font:14px/1.5 system-ui,-apple-system,"PingFang SC",sans-serif}
      #xcCmd.on{display:flex}
      #xcCmd .xc-bg{position:absolute;inset:0;background:rgba(5,14,28,.62);backdrop-filter:blur(5px)}
      #xcCmd .xc-box{position:relative;z-index:1;width:min(640px,100%);max-height:70vh;display:flex;flex-direction:column;border-radius:16px;overflow:hidden;background:var(--surface,#fff);border:1px solid var(--border,#d2e2f0);box-shadow:0 24px 70px rgba(0,0,0,.32);color:var(--text,#13283d)}
      #xcCmd .xc-in{display:flex;align-items:center;gap:10px;padding:13px 16px;border-bottom:1px solid var(--border,#d2e2f0)}
      #xcCmd .xc-in input{flex:1;border:0;background:transparent;color:inherit;font:inherit;font-size:15px;outline:none}
      #xcCmd kbd{font:11px/1 ui-monospace,monospace;padding:4px 6px;border-radius:5px;border:1px solid var(--border,#d2e2f0);color:var(--muted,#5b738b)}
      #xcCmd .xc-list{overflow:auto;padding:8px}
      #xcCmd .xc-item{display:flex;align-items:center;gap:10px;padding:9px 12px;border-radius:10px;cursor:pointer}
      #xcCmd .xc-item.sel,#xcCmd .xc-item:hover{background:var(--surface-2,#e7f0f9)}
      #xcCmd .xc-cat{font-size:10px;font-weight:700;padding:2px 7px;border-radius:5px;background:var(--surface-2,#e7f0f9);color:var(--accent,#1f5fa3);white-space:nowrap}
      #xcCmd .xc-t{font-weight:650;font-size:13.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      #xcCmd .xc-d{font-size:11.5px;color:var(--muted,#5b738b);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;margin-left:auto}
      #xcCmd .xc-foot{font-size:11px;color:var(--muted,#5b738b);text-align:center;padding:8px;border-top:1px solid var(--border,#d2e2f0)}
      @media(max-width:640px){#xcCmd{padding:6vh 10px 10px}#xcCmd .xc-d{display:none}}
    `;
    document.head.appendChild(st);
    const inp = panel.querySelector("input");
    inp.addEventListener("input", () => { idx = 0; render(inp.value.trim()); });
    inp.addEventListener("keydown", e => {
      const items = panel.querySelectorAll(".xc-item");
      if (e.key === "ArrowDown"){ e.preventDefault(); idx = (idx + 1) % Math.max(1, items.length); render(inp.value.trim()); }
      else if (e.key === "ArrowUp"){ e.preventDefault(); idx = (idx - 1 + Math.max(1, items.length)) % Math.max(1, items.length); render(inp.value.trim()); }
      else if (e.key === "Enter" && items[idx]){ e.preventDefault(); location.href = items[idx].dataset.u; }
      else if (e.key === "Escape"){ e.preventDefault(); hide(); }
    });
    panel.addEventListener("click", e => {
      if (e.target.classList.contains("xc-bg")) return hide();
      const it = e.target.closest(".xc-item");
      if (it) location.href = it.dataset.u;
    });
  }
  function render(q){
    const src = q ? data : QUICK.concat(data.slice(0, 8));
    const kw = q.toLowerCase();
    const list = (q ? src.filter(x => (x.t + " " + x.c + " " + x.d + " " + (x.x || "")).toLowerCase().includes(kw)) : src).slice(0, 14);
    idx = Math.min(idx, Math.max(0, list.length - 1));
    panel.querySelector(".xc-list").innerHTML = list.length ? list.map((x, i) =>
      `<div class="xc-item${i === idx ? " sel" : ""}" role="option" data-u="${x.u}"><span class="xc-cat">${x.c}</span><span class="xc-t">${x.t}</span><span class="xc-d">${x.d}</span></div>`
    ).join("") : `<div class="xc-foot">没有匹配结果，试试别的关键词</div>`;
  }
  function show(){
    if (!panel) build();
    panel.classList.add("on"); open = true;
    const inp = panel.querySelector("input");
    inp.value = ""; idx = 0; render("");
    setTimeout(() => inp.focus(), 20);
  }
  function hide(){ if (panel) panel.classList.remove("on"); open = false; }
  addEventListener("keydown", e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k"){ e.preventDefault(); open ? hide() : show(); }
    else if (open && e.key === "Escape"){ e.preventDefault(); hide(); }
  });
  fetch(new URL("search.json", location.origin + "/")).then(r => r.json()).then(d => { data = d; }).catch(() => {});
})();
