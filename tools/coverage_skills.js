#!/usr/bin/env node
// 技能代码覆盖率：用 c8 跑全部测试 + 技能冒烟测试，统计 world/skill 下每个技能文件有哪些函数一次都没执行过。
// 没执行过的函数 = 现有测试和冒烟对打都碰不到的代码（特殊条件分支、少见钩子等），是最需要专门写测试或试打的地方。
//   npm run coverage:skills                 跑测试并出报告（约 1 分钟）
//   node tools/coverage_skills.js --reuse   不重跑，用上次的覆盖数据出报告
//   node tools/coverage_skills.js huashan   只看路径含关键字的技能文件
//   --html                                  另外生成 HTML 报告（逐行标红，浏览器打开 coverage/index.html）
// 覆盖数据在 coverage/（已在 .gitignore 中忽略）。
"use strict";
const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");
const ROOT = path.resolve(__dirname, "..");
const OUT = path.join(ROOT, "coverage");
const args = process.argv.slice(2);
const filters = args.filter(a => !a.startsWith("--"));

if (!args.includes("--reuse")) {
    const tmp = path.join(OUT, "tmp");
    fs.rmSync(OUT, { recursive: true, force: true });
    const c8 = path.join(ROOT, "node_modules", ".bin", "c8");
    const common = ["--temp-directory", tmp, "--clean=false", "--reporter=none", "--include=world/**", "--include=os/**"];
    for (const cmd of [["tools/run_tests.js"], ["tools/smoke_skills.js"]]) {
        process.stdout.write("运行 " + cmd.join(" ") + " … ");
        const r = spawnSync(c8, [...common, process.execPath, ...cmd], { cwd: ROOT, encoding: "utf8" });
        console.log(r.status === 0 ? "通过" : "有失败（退出码 " + r.status + "），覆盖数据照常统计");
    }
    const reporters = ["--reporter=json"].concat(args.includes("--html") ? ["--reporter=html"] : []);
    spawnSync(c8, ["report", "--temp-directory", tmp, "--reports-dir", OUT, "--include=world/**", "--include=os/**", ...reporters], { cwd: ROOT, stdio: "inherit" });
}

const file = path.join(OUT, "coverage-final.json");
if (!fs.existsSync(file)) { console.error("没有覆盖数据，先不带 --reuse 跑一次"); process.exit(1); }
const data = JSON.parse(fs.readFileSync(file, "utf8"));
const rows = [];
for (const abs in data) {
    const rel = path.relative(ROOT, abs);
    if (!rel.startsWith("world/skill/") || (filters.length && !filters.some(k => rel.includes(k)))) continue;
    const cov = data[abs], src = fs.existsSync(abs) ? fs.readFileSync(abs, "utf8").split("\n") : [];
    const fns = Object.keys(cov.fnMap);
    const missed = fns.filter(k => !cov.f[k]).map(k => {
        const line = cov.fnMap[k].loc.start.line;
        return { line, code: (src[line - 1] || "").trim().slice(0, 70) };
    });
    // 文件第一个函数是整个脚本的包装函数，不算
    const total = Math.max(0, fns.length - 1), hit = total - missed.filter(m => m.line > 1).length;
    rows.push({ rel, total, hit, missed: missed.filter(m => m.line > 1) });
}
rows.sort((a, b) => (a.hit / (a.total || 1)) - (b.hit / (b.total || 1)) || b.missed.length - a.missed.length);
const sum = rows.reduce((s, r) => ({ t: s.t + r.total, h: s.h + r.hit }), { t: 0, h: 0 });
const full = rows.filter(r => !r.missed.length).length;
if (args.includes("--json")) { console.log(JSON.stringify(rows, null, 1)); process.exit(0); }
for (const r of rows.filter(r => r.missed.length)) {
    console.log(r.rel + "  " + r.hit + "/" + r.total + " 个函数执行过");
    r.missed.forEach(m => console.log("    未执行  " + m.line + ": " + m.code));
}
console.log("\n技能文件 " + rows.length + " 个：函数全部执行过的 " + full + " 个；函数总覆盖 " + sum.h + "/" + sum.t +
    "（" + (sum.t ? (sum.h / sum.t * 100).toFixed(1) : 0) + "%）" + (args.includes("--html") ? "；HTML 报告：coverage/index.html" : ""));
