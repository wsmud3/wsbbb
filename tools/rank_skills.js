#!/usr/bin/env node
// 技能强度排行：每门技能装到它能装的全部部位（配上兵器），与武帝玩家自动对打，统计每秒伤害和每秒承伤，
// 按部位分组排名，并标出比同部位同品级中位数高两倍以上（偏强）或不到一半（偏弱）的技能。
// 随机数用固定种子、每门技能重置，同样的代码结果相同，可以存快照、改完再比：
//   npm run rank                                        全部技能排行（几秒）
//   npm run rank -- --save tools/probes/rank_base.json  存快照
//   npm run rank -- --compare tools/probes/rank_base.json   和快照比，列出变化 20% 以上的
//   node tools/rank_skills.js 剑 dugu                    只看名字或 id 含关键字的
//   --seconds 120  每门对打时长（默认 120）   --lv 2300  技能等级   --realm 5  双方境界   --seed 1  随机种子
//   --family WUDANG  双方底座门派（默认 HUASHAN）。底座门派的技能被改动时，所有技能的结果都会跟着变
//   --patch 文件.js  先做临时改动再排（接口同 probe_skill.js），配合 --compare 看改动的影响
//   --json
"use strict";
const path = require("path");
const args = process.argv.slice(2), opts = { filter: [], rank: true, seed: 1, seconds: 120 };
for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === "--seconds") opts.seconds = parseFloat(args[++i]);
    else if (a === "--lv") opts.lv = parseInt(args[++i]);
    else if (a === "--realm") process.env.REALM = args[++i];
    else if (a === "--family") process.env.FAMILY = args[++i];
    else if (a === "--seed") opts.seed = parseInt(args[++i]);
    else if (a === "--save") opts.save = path.resolve(args[++i]);
    else if (a === "--compare") opts.compare = path.resolve(args[++i]);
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
