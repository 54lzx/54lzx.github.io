/* 夏虫语冰 · 全站通用交互（主题 / 落雪 / 进度 / 复制邮箱 / 快捷键） */
(function(){
  "use strict";
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const dark = () => document.documentElement.dataset.theme === "dark" ||
    (document.documentElement.dataset.theme !== "light" && matchMedia("(prefers-color-scheme: dark)").matches);

  /* 主题：跨页同步 */
  const savedTheme = localStorage.getItem("theme");
  if (savedTheme) document.documentElement.dataset.theme = savedTheme;
  function toggleTheme(){
    const next = dark() ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    localStorage.setItem("theme", next);
  }
  const themeBtn = $("themeBtn");
  if (themeBtn) themeBtn.addEventListener("click", toggleTheme);

  /* 落雪：三层景深 · 冰蓝雪花 · 三档强度 */
  const canvas = $("snow"), snowBtn = $("snowBtn");
  const levels = ["off", "light", "heavy"];
  const labels = { off:"雪关", light:"小雪", heavy:"大雪" };
  let level = localStorage.getItem("snowLevel") || (reduce ? "off" : "heavy");
  if (!levels.includes(level)) level = "heavy";
  let flakes = [], raf = 0, w = 0, h = 0, last = 0;
  let ctx = canvas ? canvas.getContext("2d") : null;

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
    w = canvas.width = Math.floor(innerWidth * devicePixelRatio);
    h = canvas.height = Math.floor(innerHeight * devicePixelRatio);
    canvas.style.width = innerWidth + "px";
    canvas.style.height = innerHeight + "px";
    ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
    w = innerWidth; h = innerHeight;
    const base = level === "heavy" ? 155 : 62;
    const count = Math.min(level === "heavy" ? 190 : 80, Math.max(level === "heavy" ? 95 : 36, Math.floor(base * w / 1400)));
    flakes = Array.from({length:count}, (_,i) => makeFlake(i % 6 === 0 ? 2 : (i % 2 ? 1 : 0), true));
  }
  function draw(now){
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
    if (!canvas || !snowBtn) return;
    snowBtn.classList.toggle("off", level === "off");
    snowBtn.title = "落雪：" + labels[level] + "（点击切换，或按 S）";
    const lab = snowBtn.querySelector(".snow-label");
    if (lab) lab.textContent = labels[level];
    cancelAnimationFrame(raf);
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    if (level !== "off"){
      resize();
      last = performance.now();
      raf = requestAnimationFrame(draw);
    }
  }
  function cycleSnow(){
    level = levels[(levels.indexOf(level) + 1) % levels.length];
    localStorage.setItem("snowLevel", level);
    applySnow();
  }
  if (snowBtn) snowBtn.addEventListener("click", cycleSnow);
  addEventListener("resize", () => { if (level !== "off") resize(); });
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

  /* 邮箱一键复制 */
  function bindCopy(){
    const cp = $("copyMail");
    if (!cp) return;
    cp.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(cp.dataset.mail);
        cp.textContent = "已复制"; cp.classList.add("done");
        setTimeout(() => { cp.textContent = "复制"; cp.classList.remove("done"); }, 1800);
      } catch (e) { cp.textContent = "请手动复制"; }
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
