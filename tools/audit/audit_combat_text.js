#!/usr/bin/env node
// 检查战斗描写里是否写了数值（秒数、恢复量、层数、次数、内力等）。规范：战斗提示不写属性数值，
// 「造成 X 点伤害」与普通攻击一致可以保留；技能说明（query_desc）和状态说明（desc）不在检查范围。
//   node tools/audit/audit_combat_text.js [--strict]
"use strict";
const fs = require("fs");
const path = require("path");
const ROOT = path.resolve(__dirname, "../..");
function walk(d) { return fs.readdirSync(d, { withFileTypes: true }).flatMap(e => { const p = path.join(d, e.name); return e.isDirectory() ? walk(p) : p.endsWith(".js") ? [p] : []; }); }
const CALL = /(send_room|send_combat|attack_msg|damage_msg|start_msg|finish_msg|attack_before|parry_msg|miss_msg|notify)\s*[:(]\s*/;
const hits = [];
// 只查技能与装备：丹药、道具使用后的「你恢复了 X 气血」属于使用反馈，不算战斗描写
for (const f of ["skill", "obj/eq"].flatMap(d => walk(path.join(ROOT, "world", d)))) {
    fs.readFileSync(f, "utf8").split("\n").forEach((line, i) => {
        const t = line.trim();
        if (!CALL.test(t) || /query_desc|\bdesc\s*:|notify_fail|\{type/.test(t) || /^\/\//.test(t)) return;
        const code = t.replace(/"\s*\+\s*[\w.]*(name|color_name|call\(\)|unit)\s*\+\s*"/g, "");   // 拼接名字不算数值
        const dyn = /"\s*\+\s*[\w.()\[\] *\/+-]+\s*\+\s*"/.test(code) && /(秒|点|气血|内力|层|次|%|连击|回合)/.test(t);
        const lit = /\d+\s*(秒|点|层|次|连击|%)/.test(t);
        if (!(dyn || lit)) return;
        if (/点(伤害|反震伤害|内功伤害|溅射伤害|暴击伤害)|伤害反弹给|损失" \+ \w+ \+ "点气血/.test(t)) return;   // 伤害数字按规范保留
        hits.push(path.relative(ROOT, f) + ":" + (i + 1) + "  " + t.slice(0, 120));
    });
}
if (!hits.length) { console.log("战斗描写检查通过：没有写出秒数、恢复量、计数等数值。"); process.exit(0); }
console.log("战斗描写里写了数值（" + hits.length + " 处）：\n  " + hits.join("\n  "));
process.exit(process.argv.includes("--strict") ? 1 : 0);
