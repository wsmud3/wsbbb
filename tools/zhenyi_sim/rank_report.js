// 技能强度排行的报告部分（由 smoke_lib.js 在 --rank 模式下调用）。说明见 tools/rank_skills.js。
"use strict";
const fs = require("fs");

const SLOT_NAME = { sword: "剑法", blade: "刀法", staff: "杖法", club: "棍法", whip: "鞭法", throwing: "暗器", unarmed: "拳脚", force: "内功", dodge: "轻功", parry: "招架", bite: "撕咬" };

function median(a) { const s = a.slice().sort((x, y) => x - y); return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : 0; }
const wan = v => (v / 1e4).toFixed(1) + "万";

module.exports = function (rows, opts, seconds) {
    const prev = opts.compare && fs.existsSync(opts.compare) ? JSON.parse(fs.readFileSync(opts.compare, "utf8")) : null;
    if (opts.save) {
        const out = { 说明: "技能强度排行快照", 时间: new Date().toISOString(), 秒数: seconds, 等级: opts.lv || "默认", 境界: process.env.REALM, skills: {} };
        for (const r of rows) out.skills[r.id] = { name: r.name, grade: r.grade, slot: r.slot, dps: r.dps, taken: r.taken };
        fs.writeFileSync(opts.save, JSON.stringify(out, null, 1));
    }
    if (opts.json) { console.log(JSON.stringify(rows.map(r => ({ id: r.id, name: r.name, grade: r.grade, slot: r.slot, dps: r.dps, taken: r.taken })), null, 1)); process.exit(0); }

    // 同部位、同品级的中位数作参照：两倍以上标「偏强」，不到一半标「偏弱」
    const groups = {};
    for (const r of rows) (groups[r.slot] = groups[r.slot] || []).push(r);
    const flagged = [], changed = [];
    for (const slot of Object.keys(groups).sort()) {
        const list = groups[slot].sort((a, b) => b.dps - a.dps);
        console.log("\n━━ " + (SLOT_NAME[slot] || slot) + "（" + list.length + " 门；每秒伤害 / 每秒承伤" + (prev ? " / 与快照相比" : "") + "）");
        list.forEach((r, i) => {
            const peers = list.filter(x => x.grade === r.grade);
            const med = median(peers.map(x => x.dps));
            let tag = "";
            if (peers.length >= 3 && med > 0) {
                if (r.dps > med * 2) tag = "  ▲偏强（同品级中位数 " + wan(med) + "）";
                else if (r.dps < med * 0.5) tag = "  ▼偏弱（同品级中位数 " + wan(med) + "）";
            }
            if (tag) flagged.push((SLOT_NAME[slot] || slot) + "·" + r.name + tag);
            let delta = "";
            const p = prev && prev.skills[r.id];
            if (p) {
                const d = p.dps ? (r.dps - p.dps) / p.dps * 100 : 0;
                const dt = p.taken ? (r.taken - p.taken) / p.taken * 100 : 0;
                if (Math.abs(d) >= 0.5 || Math.abs(dt) >= 0.5) {
                    delta = "  伤害 " + (d >= 0 ? "+" : "") + d.toFixed(0) + "%　承伤 " + (dt >= 0 ? "+" : "") + dt.toFixed(0) + "%";
                    if (Math.abs(d) >= 20 || Math.abs(dt) >= 20) changed.push((SLOT_NAME[slot] || slot) + "·" + r.name + delta);
                }
            } else if (prev) delta = "  （快照里没有）";
            console.log(String(i + 1).padStart(4) + ". " + (r.name + "（" + r.id + "）").padEnd(24, "　") + (r.grade !== undefined ? r.grade + "品" : "  ") + "  " + wan(r.dps).padStart(9) + " / " + wan(r.taken).padStart(8) + tag + delta);
        });
    }
    console.log("\n技能强度排行：" + rows.length + " 门，每门与武帝玩家自动对打 " + seconds + " 秒（随机数固定种子，同样的代码结果相同）。");
    if (flagged.length) console.log("与同部位同品级相比明显偏离的（" + flagged.length + " 门）：\n  " + flagged.join("\n  "));
    if (prev) console.log("与快照（" + (prev.时间 || "").slice(0, 10) + "）相比变化 20% 以上的：" + (changed.length ? "\n  " + changed.join("\n  ") : "无"));
    if (opts.save) console.log("已保存快照：" + opts.save);
    console.log("说明：双方底座都是按境界构造的" + (process.env.FAMILY || "HUASHAN") + "玩家（--family 可换门派），数值含其余部位底座技能的出手，只适合同部位之间比较；" +
        "改动底座门派的技能（如华山的独孤九剑、紫霞神功）会让所有技能的结果一起变。辅助、控制、生存类技能的价值不体现在伤害上。");
    process.exit(0);
};
