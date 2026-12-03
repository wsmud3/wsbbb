// 技能试打的实现（由 tools/probe_skill.js 经 sim.js 的 SIMLIB 入口加载，此时真实引擎已启动、虚拟时钟可用）。
// 说明与参数见 tools/probe_skill.js。
"use strict";
const path = require("path");

const STAT_FIELDS = { gj: 1, fy: 1, mz: 1, ds: 1, zj: 1, max_hp: 1, max_mp: 1, diff_sh_per: 1, diff_fy_per: 1, bj: 1, gjsd: 1 };

// 「750万」「1.2亿」「20%」都按数字理解
function num(v) {
    const s = String(v).trim().replace(/%$/, "");
    const m = s.match(/^(-?[\d.]+)\s*(万|亿)?$/);
    if (!m) return Number(s);
    return parseFloat(m[1]) * (m[2] === "万" ? 1e4 : m[2] === "亿" ? 1e8 : 1);
}
function pairs(list) {
    return (list || []).map(kv => { const i = String(kv).indexOf("="); return [kv.slice(0, i).trim(), num(kv.slice(i + 1))]; });
}
function current(ch, k) {
    if (STAT_FIELDS[k] && typeof ch[k] === "number") return ch[k];
    return ch.query_prop ? ch.query_prop(k) || 0 : 0;
}
// 面板改动挂成状态：set 补到目标值，buff 原样加；最后把气血、内力补满
function applyPanel(ch, side) {
    const setProp = {}, buffProp = {};
    for (const [k, v] of pairs(side.set)) setProp[k] = v - current(ch, k);
    for (const [k, v] of pairs(side.buff)) buffProp[k] = (buffProp[k] || 0) + v;
    if (Object.keys(setProp).length) {
        // 百分比加成（hp_per、fy_per……）会把增量放大：先按差值挂一次，量出实际放大倍数，再按倍数重挂（属性对增量是线性的，一次就准）
        const base = {}; for (const k in setProp) base[k] = current(ch, k);
        ch.add_status({ id: "probe_set", name: "", duration: 0, no_clear: true, prop: setProp });
        if (ch.recount) ch.recount();
        const fixed = {};
        for (const [k, v] of pairs(side.set)) {
            const moved = current(ch, k) - base[k];
            fixed[k] = setProp[k] && moved ? Math.round((v - base[k]) * setProp[k] / moved) : setProp[k];
        }
        ch.remove_status("probe_set");
        ch.add_status({ id: "probe_set", name: "", duration: 0, no_clear: true, prop: fixed });
        if (ch.recount) ch.recount();
    }
    if (Object.keys(buffProp).length) ch.add_status({ id: "probe_buff", name: "", duration: 0, no_clear: true, prop: buffProp });
    if (!ch.is_player) {   // NPC 面板不一定随状态重算，直接写回
        for (const [k, v] of pairs(side.set)) if (STAT_FIELDS[k]) ch[k] = v;
    }
    ch._probe_hp = ch.max_hp;   // 信息栏显示的是设定后的气血，不是「不死」的保护值
    if (side.nodie) {
        if (ch.is_player) ch.add_status({ id: "probe_nodie", name: "", duration: 0, no_clear: true, prop: { max_hp: 1e15 } });
        ch.max_hp = Math.max(ch.max_hp, 1e15);
    }
    ch.hp = ch.max_hp; ch.mp = ch.max_mp;
}

module.exports = function () {
    const sim = global.__sim; sim.installClock();
    const opts = JSON.parse(process.env.PROBE_OPTS);
    const ctx = { WORLD, SKILL, NPC, opts, sim };
    const patches = (opts.patch || []).map(p => {
        const mod = require(path.resolve(p));
        return typeof mod === "function" ? { before: mod } : mod;
    });
    patches.forEach(p => p.before && p.before(ctx));

    function quiet(ch, log) {
        const push = t => { if (log) log.push(String(t)); };
        ch.send = ch.notify = ch.send_combat = ch.send_room = ch.send_message = push;
        ch.notify_fail = t => { push(t); return false; };
        ch.send_commands = ch.popup = () => {};
    }
    function makeTrial(spec, owner, room) {
        const [, key, id] = spec.split(":");
        const data = WORLD.ZHENYI.find_by_key(key);
        const st = data && WORLD.ZHENYI.find_trial(data, parseInt(id));
        if (!st) throw new Error("没有这个试炼：" + spec);
        const n = NPC.CLONE("pub/zhenyi_trial");
        n.environment = room; room.items.push(n);
        n.init_trial(owner, data, st);
        return n;
    }
    function makeNpc(spec, room) {
        const n = NPC.CLONE(spec.slice(4));
        if (!n) throw new Error("没有这个 NPC：" + spec);
        n.environment = room; room.items.push(n);
        return n;
    }
    function build(log) {
        // 真实房间实例（全场技能要用 query_all_enemy 等房间方法）
        const room = BASE.CREATE(__PATH.MAP, "yz/beimen");
        room.items = []; room.send_room = () => {}; room.no_fight = false;
        const specs = { caster: opts.caster.spec, target: opts.target.spec }, made = {};
        // 先造玩家，试炼化身要以对面的玩家为挑战者
        for (const side of ["caster", "target"]) if (specs[side] === "player") {
            const p = sim.makePlayer(0); p.environment = room; room.items.push(p); quiet(p, side === "target" || side === "caster" ? log : null); made[side] = p;
        }
        for (const side of ["caster", "target"]) {
            if (made[side]) continue;
            const other = made[side === "caster" ? "target" : "caster"];
            let owner = other && other.is_player ? other : null;
            if (!owner && specs[side].startsWith("trial:")) { owner = sim.makePlayer(0); owner.environment = room; quiet(owner); }
            made[side] = specs[side].startsWith("trial:") ? makeTrial(specs[side], owner, room) : makeNpc(specs[side], room);
            quiet(made[side], log);
        }
        const { caster, target } = made;
        if (opts.learn && opts.skill && !(caster.skills && caster.skills[opts.skill])) caster.set_skill(opts.skill, num(opts.lv || 1000));
        applyPanel(caster, opts.caster); applyPanel(target, opts.target);
        caster.fight_type = target.fight_type = 2; caster.enemy = [target]; target.enemy = [caster];
        patches.forEach(p => p.afterBuild && p.afterBuild(ctx, caster, target));
        return { caster, target };
    }
    function findPfm(skill, key) {
        if (!skill || !skill.pfm) return null;
        if (skill.pfm[key]) return skill.pfm[key];
        for (const k in skill.pfm) if (skill.pfm[k].name === key) return skill.pfm[k];
        return null;
    }

    const times = Math.max(1, parseInt(opts.times || 1));
    const runs = [];
    let firstLog = null, firstSeg = null, info = null;
    for (let r = 0; r < times; r++) {
        const log = r === 0 ? [] : null;
        const { caster, target } = build(log);
        if (r === 0) info = {
            施法者: (caster.name || "").replace(/<[^>]+>/g, "") + "（气血 " + caster._probe_hp + "，攻击 " + caster.gj + "，命中 " + caster.mz + "，无视防御 " + (caster.diff_fy_per || 0) + "%）",
            目标: (target.name || "").replace(/<[^>]+>/g, "") + "（气血 " + target._probe_hp + "（" + (opts.target.nodie ? "不死" : "可被击倒") + "），防御 " + target.fy + "，躲闪 " + target.ds + "，招架 " + target.zj + "，免伤 " + (target.diff_sh_per || 0) + "%）"
        };
        const seg = [];
        for (const fn of ["damage", "damage2", "damage3"]) {
            const orig = target[fn];
            target[fn] = function (sh) { const v = orig.apply(this, arguments); seg.push({ type: fn, before: Math.round(sh), dealt: Math.round(v || 0) }); return v; };
        }
        let hits = 0, swings = 0; const origAtk = caster.do_attack;
        caster.do_attack = function (p) { const v = origAtk.call(this, p); swings++; if (v > 0) hits++; return v; };
        let tSwings = 0, tHits = 0; const origT = target.do_attack;
        target.do_attack = function (p) { const v = origT.call(this, p); tSwings++; if (v > 0) tHits++; return v; };
        const t0 = target.hp, c0 = caster.hp;
        if (opts.fight) {
            caster.begin_attack(target, 2); target.begin_attack(caster, 2);
            sim.runUntil(() => caster.hp <= 0 || target.hp <= 0, num(opts.fight) * 1000);
        } else if (opts.pfm === "attack") {
            caster.do_attack({ target }); caster.end_attack(target);
        } else {
            const skill = SKILL.get(opts.skill);
            const pfm = findPfm(skill, opts.pfm);
            if (!pfm) throw new Error("技能 " + opts.skill + " 没有绝招 " + opts.pfm + "（可选：" + (skill && skill.pfm ? Object.keys(skill.pfm).map(k => k + "/" + skill.pfm[k].name).join("、") : "无") + "）");
            const lv = num(opts.lv || caster.query_skill(opts.skill, 0) || 1000);
            pfm.use.call(pfm, caster, target, lv);
        }
        const res = { 目标掉血: t0 - Math.max(0, target.hp), 目标倒下: target.hp <= 0, 出手: swings, 命中: hits, 施法者掉血: c0 - Math.max(0, caster.hp), 目标出手: tSwings, 目标命中: tHits };
        patches.forEach(p => p.afterRun && p.afterRun(ctx, res));
        runs.push(res);
        if (r === 0) { firstLog = log; firstSeg = seg; }
    }

    const avg = k => Math.round(runs.reduce((s, x) => s + x[k], 0) / runs.length);
    const summary = {
        试打: (opts.fight ? "对打 " + opts.fight + " 秒" : (opts.pfm === "attack" ? "平 A" : opts.skill + " / " + opts.pfm)) + " × " + runs.length + " 次",
        ...info,
        目标平均掉血: avg("目标掉血"), 目标最多掉血: Math.max(...runs.map(x => x.目标掉血)), 目标最少掉血: Math.min(...runs.map(x => x.目标掉血)),
        目标倒下次数: runs.filter(x => x.目标倒下).length, 平均出手: avg("出手"), 平均命中: avg("命中"),
    };
    if (opts.fight) { summary.施法者平均掉血 = avg("施法者掉血"); summary.目标平均出手 = avg("目标出手"); summary.目标平均命中 = avg("目标命中"); }
    if (opts.json) console.log(JSON.stringify({ summary, runs, segments: opts.segments ? firstSeg : undefined }, null, 1));
    else {
        for (const k in summary) console.log(k + "：" + (typeof summary[k] === "number" && summary[k] >= 1e4 ? (summary[k] / 1e4).toFixed(1) + " 万" : summary[k]));
        if (opts.segments) console.log("第一次的每段（减免前 → 实际）：\n  " + firstSeg.map(s => (s.type === "damage" ? "" : s.type + " ") + (s.before / 1e4).toFixed(1) + "万→" + (s.dealt / 1e4).toFixed(1) + "万").join("、"));
        if (opts.log) console.log("第一次的战斗描写：\n  " + (firstLog || []).map(t => t.replace(/<[^>]+>/g, "")).filter(t => t && !/^\{/.test(t)).slice(0, 80).join("\n  "));
    }
    process.exit(0);
};
