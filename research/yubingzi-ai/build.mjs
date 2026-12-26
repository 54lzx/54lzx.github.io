// 把 src 里可读的源码降级为 ES2015，输出到 static/js/*.js
// 旧版 WebView 不认 async/await（ES2017）、箭头函数之外的现代语法
import esbuildPkg from "./build/node_modules/esbuild/lib/main.js";
import fs from "node:fs";

const build = esbuildPkg.build;
const ROOT = "/workspace/deepseek-assistant";
const jobs = [
  ["static/js/src/app.src.js", "static/js/app.js"],
  ["static/js/src/markdown.src.js", "static/js/markdown.js"],
];
for (const [src, out] of jobs) {
  await build({
    entryPoints: [`${ROOT}/${src}`],
    outfile: `${ROOT}/${out}`,
    target: "es2015",
    format: "iife",
    minify: false,
    legalComments: "none",
    charset: "utf8",
  });
  console.log("built", out, fs.statSync(`${ROOT}/${out}`).size);
}
