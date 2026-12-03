#!/usr/bin/env node
// 技能面板导出与对照：打印技能在指定等级下的部位属性、每个绝招的内力消耗 / 出招时间 / 冷却 / 说明，
// 可同时列几个等级看成长，也可给出官方面板的数值逐项对照。
//   npm run panel -- dugujiujian2                     1000 级面板
//   npm run panel -- dugujiujian2 --lv 1,500,1000      三个等级并排
//   npm run panel -- dugujiujian2 --full               另外打印玩家看到的完整技能页（引擎生成，含颜色标签去掉后的文字）
//   npm run panel -- dugujiujian2 --expect sword.gj=2010 --expect 破气诀.cd=20 --expect 破气诀.mp=19747
//   npm run panel -- dugujiujian2 --expect tools/probes/dugu_1000.json   对照文件：{ "sword.gj": 2010, "无招.cd": 30, ... }
// 对照项写法：部位.属性（属性 id 或中文名，如 sword.攻击）；绝招名.mp / .cd / .cast（出招时间，秒）。
// 对照用列出的最后一个等级。默认按「白板」角色（无装备、无增益）计算，冷却与出招时间不含装备减免，与官方技能面板一致；
// --realm 5 改为按境界构造的玩家计算（含装备减免，与内力、臂力有关的数值也随之变化）。
// 有对不上的项时退出码为 1。
"use strict";
const path = require("path");
const fs = require("fs");
const args = process.argv.slice(2), opts = { expect: [] };
for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === "--lv") opts.lv = args[++i];
    else if (a === "--full") opts.full = true;
    else if (a === "--json") opts.json = true;
    else if (a === "--realm") { process.env.REALM = args[++i]; opts.realm = true; }
    else if (a === "--expect") {
        const v = args[++i];
        if (/\.json$/.test(v)) Object.entries(JSON.parse(fs.readFileSync(v, "utf8"))).forEach(([k, x]) => opts.expect.push(k + "=" + x));
        else opts.expect.push(v);
    } else if (!opts.skill) opts.skill = a;
}
if (!opts.skill) { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).map(l => l.slice(3)).join("\n")); process.exit(1); }
if (process.env.REALM === undefined || process.env.REALM === "") process.env.REALM = "5";
process.env.PANEL_OPTS = JSON.stringify(opts);
process.env.SIMLIB = path.join(__dirname, "zhenyi_sim", "panel_lib.js");
require("./zhenyi_sim/sim.js");
