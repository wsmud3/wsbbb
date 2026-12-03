#!/usr/bin/env node
// 技能试打：在真实引擎里（隔离数据、虚拟时钟、不开端口）让施法者对目标放绝招 / 平 A / 对打一段时间，统计伤害与击杀。
// 角色「player」按境界构造正常玩家（与 tools/zhenyi_sim/sim.js 的 REALM 模式同一套：技能、装备、武道进阶、内力）。
//
// 用法（项目根目录）：
//   node tools/probe_skill.js --caster trial:jz:3 --target player --skill xuantiejianfa --pfm haichao --times 10
//   node tools/probe_skill.js --caster player --target npc:hs/dugu --skill dugujiujian2 --pfm poqi
//   node tools/probe_skill.js --caster trial:jz:5 --target player --fight 60        双方开自动出招打 60 秒
//   node tools/probe_skill.js --config tools/probes/xxx.json                        参数写在文件里（命令行可再覆盖）
//
// 参数：
//   --caster / --target  角色：
//        player                 按境界构造的玩家（--realm 境界 0~6，默认 5；--family 门派 ID，默认 HUASHAN；其余见 sim.js 的环境变量，可直接设）
//        trial:<门派key>:<关卡>   真意试炼化身，如 trial:jz:3（剑冢重剑关），与对面（若为 player）结成试炼
//        npc:<路径>              任意 NPC 模板，如 npc:pub/wudao_men
//   --skill <技能id> --pfm <绝招key或名字>   放绝招；--pfm attack 为一次平 A；不给 --pfm 时需要 --fight
//   --lv <等级>          绝招按这个等级放（默认施法者该技能的等级，没有就 1000）
//   --learn             施法者没学这门技能时临时学会（等级 --lv）
//   --times <N>         重复试打次数（每次都是全新的角色，默认 1）
//   --fight <秒>         不放单招，双方开自动出招对打这么久（或一方倒下为止）
//   --caster.set k=v    把施法者的面板项设成某个值（gj fy mz ds zj max_hp max_mp diff_sh_per add_sh_per diff_fy_per bj_per gjsd ……）
//   --target.set k=v    同上，作用于目标；可重复多次
//   --caster.buff k=v   额外加一层属性（原样加，如 diff_sh_per2=99 模拟九阳护体）；--target.buff 同理
//   --target.nodie      目标不会死（只统计伤害）
//   --patch <文件.js>    试打前执行的临时改动：module.exports = function (ctx) { … }，
//                       或导出 { before(ctx), afterBuild(ctx, caster, target), afterRun(ctx, result) }。
//                       ctx 里有 WORLD、SKILL、NPC、opts、sim；改技能、改关卡配置、改公式都在这里做，不必改仓库文件
//   --log               打印第一次试打的战斗描写
//   --segments          打印第一次试打每一段的伤害
//   --json              以 JSON 输出结果
"use strict";
const path = require("path");
const fs = require("fs");

function parseArgs(argv) {
    const opts = { caster: {}, target: {}, patch: [] };
    const multi = (obj, key, val) => { (obj[key] = obj[key] || []).push(val); };
    for (let i = 0; i < argv.length; i++) {
        const a = argv[i];
        if (!a.startsWith("--")) continue;
        const key = a.slice(2), next = argv[i + 1];
        const takes = next !== undefined && !next.startsWith("--");
        const m = key.match(/^(caster|target)\.(set|buff)$/);
        if (m) { multi(opts[m[1]], m[2], argv[++i]); continue; }
        if (key === "target.nodie" || key === "caster.nodie") { opts[key.split(".")[0]].nodie = true; continue; }
        if (key === "patch") { opts.patch.push(argv[++i]); continue; }
        if (key === "config") { Object.assign(opts, loadConfig(argv[++i])); continue; }
        if (key === "caster" || key === "target") { opts[key].spec = argv[++i]; continue; }
        opts[key] = takes ? argv[++i] : true;
    }
    return opts;
}
function loadConfig(file) {
    const p = path.resolve(file);
    const cfg = p.endsWith(".json") ? JSON.parse(fs.readFileSync(p, "utf8")) : require(p);
    const out = Object.assign({}, cfg);
    for (const side of ["caster", "target"]) if (typeof cfg[side] === "string") out[side] = { spec: cfg[side] };
    return out;
}

const opts = parseArgs(process.argv.slice(2));
if (!opts.caster.spec || !opts.target.spec || (!opts.pfm && !opts.fight) || opts.help) {
    console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).map(l => l.slice(3)).join("\n"));
    process.exit(opts.help ? 0 : 1);
}
// player 的构造方式由 sim.js 的环境变量决定，须在加载 sim.js 前设好
process.env.REALM = String(opts.realm !== undefined ? opts.realm : (process.env.REALM || 5));
if (opts.family) process.env.FAMILY = String(opts.family);
process.env.PROBE_OPTS = JSON.stringify(opts);
process.env.SIMLIB = path.join(__dirname, "zhenyi_sim", "probe_lib.js");
require("./zhenyi_sim/sim.js");
