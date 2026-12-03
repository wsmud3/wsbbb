#!/usr/bin/env node
// 流程跑通器：在真实引擎里（隔离数据、虚拟时钟、不连服务器）让一名玩家按流程文件逐步操作——
// 走路、点可点文字、点按钮、解机关、开试炼、打化身——每一步检查输出文字、所在房间，任何一步不对就停下并打印现场。
// 用来验收禁地、副本、任务这类多步流程；新门派禁地做好后写一份流程，以后改代码随时回归。
//   npm run flow -- tools/flows/huashan_jz.js        跑一个流程
//   npm run flow -- tools/flows/huashan_jz.js -v     同时打印每一步的输出
//   npm run flows                                     跑 tools/flows/ 下全部流程（已接入 npm test）
//
// 流程文件（CommonJS）：
//   module.exports = {
//     name: "华山剑冢第一关",
//     family: "HUASHAN", realm: 5,          // 玩家门派与境界（按境界构造技能、装备、内力），默认华山武帝
//     start: "jz/changlang",                // 起点房间
//     player(me, ctx) { … },                // 可选：开始前改玩家
//     steps: [
//       "go north",                                         // 字符串 = 输入一条命令（和玩家在输入框里打的一样）
//       { cmd: "look jz_lijian", expect: "剑格上嵌着" },      // expect：这一步的输出里要出现的文字（字符串或正则，可给数组）
//       { cmd: "go north", room: "jz/lijiange", expect: "须先参透" },   // room：这一步之后所在房间（字符串包含或正则）
//       { click: "开启试炼" },                               // 点最近出现过的、文字匹配的按钮
//       { defeat: true },                                   // 直接击败房间里的对手（只验流程，不验强度）
//       { fight: 120 },                                     // 真打：开打直到对手倒下或自己倒下，最多 120 秒
//       { until: me => !me.query_temp("zy_trial_active"), timeout: 30 },   // 等到条件成立
//       { js: (me, ctx) => "jz_knock jz_wall_" + 方位 },      // 自定义：可读 ctx.log / ctx.text() / ctx.vars，返回字符串则当命令执行
//       { check: me => me.hp > 0 || "玩家死了" },              // 自定义检查：返回 true/undefined 通过，返回字符串为失败原因
//     ],
//   };
// 每步默认之后推进 0.5 秒虚拟时间（wait 可改）；这一步里引擎抛异常也算失败（allowErrors: true 可放行）。
// 默认保护玩家不死（气血低于一半就回满），只验步骤；要连强度一起验时写 protect: false。随机数固定种子（seed 可改），失败可复现。
"use strict";
const path = require("path");
const fs = require("fs");
const args = process.argv.slice(2);
const files = args.filter(a => !a.startsWith("-"));
const verbose = args.includes("-v") || args.includes("--verbose");

if (args.includes("--all")) {
    // 每个流程单独一个进程（互不影响），依次跑
    const dir = path.join(__dirname, "flows");
    const list = fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => f.endsWith(".js")).sort() : [];
    let bad = 0;
    for (const f of list) {
        const r = require("child_process").spawnSync(process.execPath, [__filename, path.join(dir, f)].concat(verbose ? ["-v"] : []), { encoding: "utf8" });
        const out = (r.stdout || "").split("\n").filter(l => !/数据库/.test(l));
        if (r.status !== 0) { bad++; console.log(out.join("\n")); } else console.log(out.filter(l => /^流程/.test(l)).join("\n"));
    }
    console.log("流程跑通：共 " + list.length + " 个，失败 " + bad + " 个。");
    process.exit(bad ? 1 : 0);
}
if (files.length !== 1) { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).map(l => l.slice(3)).join("\n")); process.exit(1); }
const flow = require(path.resolve(files[0]));
process.env.REALM = String(flow.realm !== undefined ? flow.realm : 5);
if (flow.family) process.env.FAMILY = flow.family;
process.env.FLOW_OPTS = JSON.stringify({ file: path.resolve(files[0]), verbose });
process.env.SIMLIB = path.join(__dirname, "zhenyi_sim", "flow_lib.js");
require("./zhenyi_sim/sim.js");
