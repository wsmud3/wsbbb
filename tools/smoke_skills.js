#!/usr/bin/env node
// 技能冒烟测试：逐门技能装到它能装的全部部位（配上对应兵器），与一名武帝玩家开自动出招对打，
// 让绝招、被动钩子、状态回调都走真实引擎跑一遍，检查：
//   异常（含计时器里抛出的）、气血/面板/状态出现 NaN 或 Infinity、战斗描写里出现 undefined / NaN / [object …]。
// 双方掉到三成气血/内力就回满，保证打满时长。只能发现「会坏」的问题，数值是否合理请用 probe_skill.js。
//   npm run smoke                          全部技能（约 230 门，几秒跑完）
//   node tools/smoke_skills.js dugu 九阴     只测 id 或名字含关键字的
//   --seconds 60   每门对打时长（虚拟时间，默认 60）    --lv 2300  技能等级（默认与武帝玩家一致）
//   --unused       列出对打期间没放出来的绝招            --json     JSON 输出
//   --realm 5      对打双方的境界（默认 5 武帝）
//   --patch 文件.js 测试前执行的临时改动（接口同 probe_skill.js），可用来先验证改动不会坏再改仓库
// 有问题时退出码为 1。
"use strict";
const path = require("path");
const args = process.argv.slice(2), opts = { filter: [] };
for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === "--seconds") opts.seconds = parseFloat(args[++i]);
    else if (a === "--lv") opts.lv = parseInt(args[++i]);
    else if (a === "--realm") process.env.REALM = args[++i];
    else if (a === "--unused") opts.unused = true;
    else if (a === "--patch") (opts.patch = opts.patch || []).push(args[++i]);
    else if (a === "--json") opts.json = true;
    else if (a === "--help") { console.log(require("fs").readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).map(l => l.slice(3)).join("\n")); process.exit(0); }
    else opts.filter.push(a);
}
if (process.env.REALM === undefined || process.env.REALM === "") process.env.REALM = "5";
opts.progress = process.stderr.isTTY;
process.env.SMOKE_OPTS = JSON.stringify(opts);
process.env.SIMLIB = path.join(__dirname, "zhenyi_sim", "smoke_lib.js");
require("./zhenyi_sim/sim.js");
