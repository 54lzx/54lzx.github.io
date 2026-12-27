/* 站点数据：集中维护，各页共享 */
const SITE = {
  project: "夏虫语冰",              // 项目 / 站点名（浏览器标题、导航、页脚）
  name: "Makihaibara",             // 你的名字（Hero 大标题）
  handle: "@Makihaibara",          // 代码卡片里的账号
  role: "夏虫语冰 · 个人主页",      // 顶部小标签
  greeting: "你好，我是",           // Hero 开头
  intro: "在这里收录我写的代码、做过的研究与日常作品：从数学物理可视化、AI 助手，到随笔写作与资料整理。页面由 AI 协助实现，托管在 GitHub Pages，随时更新。",
  about: "我是 Makihaibara，喜欢把好奇的东西做成能点开、能交互的网页。这里按「日常作品」和「研究」两条线分开归档，另有独立的大型专题目录：一边是工具、随笔、资料站与实时互动小作品，一边是数学与物理可视化实验、AI 应用探索。多数项目由 AI 协助编写与迭代，欢迎来信交流。",
  skills: ["HTML / CSS", "JavaScript", "Python", "Canvas / WebAudio", "MQTT 实时通信", "Git", "AI 辅助编程", "数值可视化", "写作与资料整理", "GitHub Pages"],
  projects: [
    { icon:"☄", title:"流星之声", desc:"选一颗星的名字，把一段文字放成流星；所有人都能看见，十分钟后自动消散。遇见喜欢的流星，点「成雨」与它交谈。", href:"meteor/", cat:"互动" },
    { icon:"◈", title:"洛辰都市档案局 · LCDS", desc:"独立目录与网址的大型专题项目，内容与主站分开维护，从门厅或导航「专题」进入。", href:"lcds/", cat:"专题" },
    { icon:"✦", title:"BA资料站", desc:"《蔚蓝档案》资料整理专题站：狂猎艺术学园剧情与角色图鉴、阿里乌斯主线与译名对照、2026 国际服新学生图鉴、云类鹫真奈美角色解析等，持续更新。", href:"projects/ba-archive/index.html", cat:"资料站" },
    { icon:"⇄", title:"文件桥", desc:"跨设备文件直达工具：上传一个文件生成取件链接，另一台设备打开即可在线查看或下载，支持图片、PDF、文档、音视频、压缩包等常用格式。", href:"projects/file-bridge/index.html", cat:"工具" },
    { icon:"☕", title:"夏虫咖啡厅", desc:"我的文章随笔集：可阅读《字说》《竹风铃记》《伊卡洛斯说》等作品并留下评价；作者凭密码进入后可上传文稿或线上创作。", href:"projects/xiachong-cafe/index.html", cat:"写作" },
    { icon:"📓", title:"速记", desc:"随手记录小说更新日记、网站维护日常与零星想法；访客只读，作者凭密码可新增、编辑、删除并导出备份。", href:"projects/xiachong-notes/index.html", cat:"写作" },
    { icon:"✦", title:"夏虫语冰", desc:"我的个人主页项目：由 AI 协助编写，托管在 GitHub Pages，零成本、自动 HTTPS，改一行代码就能更新。", href:"https://github.com/54lzx/54lzx.github.io", cat:"站点" }
  ],
  // BA资料站子专题直达：让整理好的分页更容易被找到与收录
  archiveLinks: [
    { title:"资料站总入口", href:"projects/ba-archive/index.html" },
    { title:"2026 国际服新学生图鉴", href:"projects/ba-archive/intl2026_global.html" },
    { title:"阿里乌斯 · 角色图鉴", href:"projects/ba-archive/阿里乌斯_角色图鉴.html" },
    { title:"阿里乌斯 · 主线剧情整理", href:"projects/ba-archive/阿里乌斯_主线剧情整理.html" },
    { title:"阿里乌斯 · 上线时间与译名对照", href:"projects/ba-archive/阿里乌斯_上线时间与译名对照.html" },
    { title:"狂猎艺术学园 · 角色图鉴", href:"projects/ba-archive/狂猎艺术学园_角色图鉴.html" },
    { title:"狂猎艺术学园 · 剧情与角色介绍", href:"projects/ba-archive/狂猎艺术学园_剧情与角色介绍.html" },
    { title:"狂猎艺术学园 · 活动剧情全记录", href:"projects/ba-archive/狂猎艺术学园_活动剧情全记录.html" },
    { title:"狂猎篇 · 剧情上线时间一览", href:"projects/ba-archive/狂猎篇_剧情上线时间一览.html" },
    { title:"云类鹫真奈美 · 角色介绍", href:"projects/ba-archive/云类鹫真奈美_角色介绍.html" },
    { title:"云类鹫真奈美 · 角色塑造解析", href:"projects/ba-archive/云类鹫真奈美_角色塑造解析.html" },
    { title:"引擎启动！183号活动介绍", href:"projects/ba-archive/引擎启动_183号活动介绍.html" }
  ],
  email: "93147712@qq.com",        // 联系邮箱
  github: "https://github.com/54lzx",
  domain: "54lzx.github.io"        // 免费网址（GitHub Pages）
};
