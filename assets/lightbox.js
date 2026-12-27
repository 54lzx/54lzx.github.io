/* 夏虫语冰 · 高清原图灯箱（不改动、不压缩任何图片文件） */
(function(){
  if (window.__xcLightbox) return;
  window.__xcLightbox = true;
  const imgs = () => [...document.images].filter(i => i.getAttribute("src") && !i.src.includes("${") && !i.closest(".hero, .cover"));
  let list = [], idx = 0, zoom = 1, box = null;

  function build(){
    box = document.createElement("div");
    box.id = "xcLightbox";
    box.setAttribute("role","dialog");
    box.setAttribute("aria-modal","true");
    box.setAttribute("aria-label","高清原图查看");
    box.innerHTML = `
      <div class="xl-bg"></div>
      <div class="xl-bar">
        <span class="xl-count"></span>
        <span class="xl-title"></span>
        <span class="xl-spacer"></span>
        <button type="button" data-act="out" title="缩小">−</button>
        <button type="button" data-act="in" title="放大">＋</button>
        <button type="button" data-act="dl" title="下载原图">下载原图</button>
        <button type="button" data-act="close" title="关闭">×</button>
      </div>
      <div class="xl-stage"><img alt=""><div class="xl-nav"><button type="button" data-act="prev" aria-label="上一张">‹</button><button type="button" data-act="next" aria-label="下一张">›</button></div></div>
      <div class="xl-hint">← → 切换 · ＋ − 缩放 · Esc 关闭</div>`;
    document.body.appendChild(box);
    const style = document.createElement("style");
    style.textContent = `
      #xcLightbox{position:fixed;inset:0;z-index:100000;display:none;color:#eaf4ff;font:14px/1.4 system-ui,-apple-system,"PingFang SC",sans-serif}
      #xcLightbox.on{display:flex;flex-direction:column}
      #xcLightbox .xl-bg{position:absolute;inset:0;background:rgba(4,10,20,.94);backdrop-filter:blur(8px)}
      #xcLightbox .xl-bar,#xcLightbox .xl-stage,#xcLightbox .xl-hint{position:relative;z-index:1}
      #xcLightbox .xl-bar{display:flex;align-items:center;gap:12px;padding:10px 16px;background:rgba(10,20,36,.85);border-bottom:1px solid rgba(155,210,245,.18)}
      #xcLightbox .xl-count{font-family:ui-monospace,monospace;font-size:12px;color:#9bd2f5}
      #xcLightbox .xl-title{font-size:13px;color:#d6e9f8;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      #xcLightbox .xl-spacer{flex:1}
      #xcLightbox button{background:rgba(155,210,245,.12);border:1px solid rgba(155,210,245,.28);color:#eaf4ff;border-radius:8px;padding:6px 11px;cursor:pointer;font:inherit;font-size:13px;transition:.15s}
      #xcLightbox button:hover{background:rgba(155,210,245,.28);border-color:#9bd2f5}
      #xcLightbox .xl-stage{flex:1;min-height:0;display:grid;place-items:center;overflow:auto;padding:18px 64px}
      #xcLightbox .xl-stage img{max-width:none;max-height:none;display:block;transition:transform .18s;transform-origin:center;box-shadow:0 20px 60px rgba(0,0,0,.6)}
      #xcLightbox .xl-nav{position:absolute;inset:0;display:flex;align-items:center;justify-content:space-between;padding:0 12px;pointer-events:none}
      #xcLightbox .xl-nav button{pointer-events:auto;width:40px;height:56px;font-size:28px;border-radius:12px}
      #xcLightbox .xl-hint{text-align:center;padding:8px;font-size:11px;color:#8ba9c4;border-top:1px solid rgba(155,210,245,.12)}
      @media(max-width:640px){#xcLightbox .xl-stage{padding:10px 8px}#xcLightbox .xl-nav button{width:32px;height:46px;font-size:22px}#xcLightbox .xl-hint{display:none}}
    `;
    document.head.appendChild(style);
    box.addEventListener("click", e => {
      const b = e.target.closest("button[data-act]");
      if (b){ act(b.dataset.act); return; }
      if (e.target.classList.contains("xl-bg") || e.target.classList.contains("xl-stage")) close();
    });
  }
  function show(){
    const img = box.querySelector(".xl-stage img");
    const item = list[idx];
    img.src = item.src;
    img.alt = item.alt;
    zoom = 1;
    img.style.transform = "scale(1)";
    const fit = Math.min((innerWidth - 140) / item.w, (innerHeight - 130) / item.h, 1);
    img.style.width = Math.max(1, Math.round(item.w * fit)) + "px";
    img.style.height = "auto";
    img.dataset.fit = fit;
    box.querySelector(".xl-count").textContent = (idx + 1) + " / " + list.length;
    box.querySelector(".xl-title").textContent = item.alt || "原图";
    box.classList.add("on");
    document.body.style.overflow = "hidden";
  }
  function act(a){
    const img = box.querySelector(".xl-stage img");
    if (a === "close") return close();
    if (a === "prev") idx = (idx - 1 + list.length) % list.length;
    else if (a === "next") idx = (idx + 1) % list.length;
    else if (a === "in"){ zoom = Math.min(3, zoom + .35); img.style.transform = "scale(" + zoom + ")"; return; }
    else if (a === "out"){ zoom = Math.max(.5, zoom - .35); img.style.transform = "scale(" + zoom + ")"; return; }
    else if (a === "dl"){
      const a2 = document.createElement("a");
      a2.href = list[idx].src;
      a2.download = list[idx].src.split("/").pop();
      a2.rel = "noopener";
      document.body.appendChild(a2); a2.click(); a2.remove();
      return;
    }
    show();
  }
  function close(){
    box.classList.remove("on");
    document.body.style.overflow = "";
    box.querySelector(".xl-stage img").src = "";
  }
  function open(src){
    const all = imgs();
    list = all.map(i => ({ src: i.currentSrc || i.src, alt: i.alt || "", w: i.naturalWidth || 1200, h: i.naturalHeight || 800 }));
    idx = Math.max(0, all.findIndex(i => (i.currentSrc || i.src) === src));
    if (!box) build();
    show();
  }
  document.addEventListener("click", e => {
    const i = e.target.closest("img");
    if (!i || !i.getAttribute("src") || i.src.includes("${") || (box && box.contains(i))) return;
    if (i.closest("#xcLightbox")) return;
    e.preventDefault();
    open(i.currentSrc || i.src);
  });
  document.addEventListener("keydown", e => {
    if (!box || !box.classList.contains("on")) return;
    if (e.key === "Escape"){ e.preventDefault(); close(); }
    else if (e.key === "ArrowLeft"){ e.preventDefault(); act("prev"); }
    else if (e.key === "ArrowRight"){ e.preventDefault(); act("next"); }
    else if (e.key === "+" || e.key === "="){ e.preventDefault(); act("in"); }
    else if (e.key === "-"){ e.preventDefault(); act("out"); }
  });
})();
