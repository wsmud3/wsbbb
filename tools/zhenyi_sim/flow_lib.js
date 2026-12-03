// 流程跑通器的实现（由 tools/run_flow.js 经 sim.js 的 SIMLIB 入口加载）。说明与流程文件格式见 tools/run_flow.js。
"use strict";
const path = require("path");

const strip = t => String(t === undefined || t === null ? "" : t).replace(/<[^>]+>/g, "");
function textOf(v) {
    if (typeof v !== "string") return strip(JSON.stringify(v));
    if (v[0] === "{") { try { const o = JSON.parse(v); return strip(o.desc || o.text || o.msg || v); } catch (e) { /* 不是 JSON */ } }
    return strip(v);
}
function match(text, pat) { return pat instanceof RegExp ? pat.test(text) : text.includes(pat); }

module.exports = function () {
    const sim = global.__sim; sim.installClock();
    const opts = JSON.parse(process.env.FLOW_OPTS);
    const flow = require(path.resolve(opts.file));
    // 固定随机种子：同一流程每次跑的随机结果（机关答案、命中等）相同，失败可复现
    { let a = (flow.seed || 1) >>> 0; Math.random = function () { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
    const errors = [];
    sim.onTimerError = e => errors.push(String(e && e.stack || e).split("\n").slice(0, 3).join(" | "));

    // 玩家：按境界构造（技能、装备、内力），流程可再改
    const me = sim.makePlayer(0);
    const log = [], buttons = [];
    let mark = 0;
    const push = t => { if (t !== undefined && t !== null && t !== "") log.push(textOf(t)); };
    me.notify = me.send = me.send_combat = push;
    me.notify_fail = t => { push(t); return false; };
    me.send_commands = function () {
        const a = Array.from(arguments);
        for (let i = 0; i + 1 < a.length; i += 2) buttons.push({ cmd: a[i], label: strip(a[i + 1]), at: log.length });
    };
    me.popup = o => { push((o && (o.title || "") + " " + (o.content || o.text || "")) || ""); if (o && o.buttons) for (const b of o.buttons) buttons.push({ cmd: b.cmd || b.command, label: strip(b.label || b.text || b.name), at: log.length }); };
    me.notify_hp = me.status_changed = () => {};
    WORLD.USERS.push(me);
    const ctx = { me, WORLD, SKILL, NPC, ROOM, sim, log, buttons, vars: {}, text: () => log.slice(mark).join("\n") };
    if (flow.player) flow.player(me, ctx);
    me.hp = me.max_hp; me.mp = me.max_mp;
    const start = ROOM.Get(flow.start);
    if (!start) { console.error("起点房间不存在：" + flow.start); process.exit(1); }
    me.moveto(start);

    // 默认保护玩家不死（流程测试验的是步骤，不是强度）；flow.protect === false 时真打
    const guard = () => { if (flow.protect !== false && me.hp > 0 && me.hp < me.max_hp * 0.5) me.hp = me.max_hp; };
    const advance = ms => { const end = sim.T + ms; sim.runUntil(() => { guard(); return sim.T >= end; }, ms); };
    const roomPath = () => (me.environment && (me.environment.path || "")) || "";
    const enemies = () => ((me.environment && me.environment.items) || []).filter(o => o !== me && !o.is_player && o.hp > 0 && (o.is_zhenyi_trial || (o.enemy && o.enemy.includes(me)) || (me.enemy && me.enemy.includes(o))));

    let failed = null;
    const steps = flow.steps || [];
    for (let i = 0; i < steps.length && !failed; i++) {
        const st = typeof steps[i] === "string" ? { cmd: steps[i] } : steps[i];
        const label = st.name || st.cmd || (st.click && "点「" + st.click + "」") || (st.defeat && "击败对手") || (st.fight && "对打") || (st.until && "等待条件") || (st.js && "自定义检查") || (st.wait && "等待") || "步骤";
        mark = log.length;
        const errBefore = errors.length;
        try {
            if (st.js) { const r = st.js(me, ctx); if (typeof r === "string") st.cmd = r; }
            if (st.click) {
                const b = buttons.slice().reverse().find(x => match(x.label, st.click));
                if (!b) throw new Error("没有「" + st.click + "」按钮（最近的按钮：" + buttons.slice(-6).map(x => x.label).join("、") + "）");
                me.command(b.cmd);
            }
            if (st.cmd) me.command(typeof st.cmd === "function" ? st.cmd(me, ctx) : st.cmd);
            if (st.defeat) {
                const list = enemies();
                if (!list.length) throw new Error("房间里没有对手");
                // 不走伤害计算（试炼化身有单次伤害上限等保护），直接把气血归零、走引擎正常的死亡流程
                for (const n of list) { n.hp = 0; if (n.die) n.die(me); }
                advance(1000);
                const left = enemies();
                if (left.length) throw new Error("击败后仍有对手站着：" + left.map(n => strip(n.name)).join("、"));
            }
            if (st.fight) {
                const sec = typeof st.fight === "number" ? st.fight : 120;
                sim.runUntil(() => { guard(); return me.hp <= 0 || !enemies().length; }, sec * 1000);
            }
            if (st.until) {
                const sec = st.timeout || 60;
                sim.runUntil(() => { guard(); return !!st.until(me, ctx); }, sec * 1000);
                if (!st.until(me, ctx)) throw new Error(sec + " 秒内没有满足条件");
            }
            advance(st.wait !== undefined ? st.wait : 500);
            const text = ctx.text();
            for (const p of [].concat(st.expect || [])) if (!match(text, p)) throw new Error("没有出现预期文字：" + p);
            for (const p of [].concat(st.notExpect || [])) if (match(text, p)) throw new Error("出现了不该出现的文字：" + p);
            if (st.room && !match(roomPath(), st.room)) throw new Error("应在房间 " + st.room + "，实际在 " + (roomPath() || "（无）"));
            if (st.check) { const r = st.check(me, ctx); if (r !== true && r !== undefined) throw new Error(typeof r === "string" ? r : "检查不通过"); }
            if (errors.length > errBefore && !st.allowErrors) throw new Error("引擎异常：" + errors.slice(errBefore).join("；"));
            console.log("✓ " + String(i + 1).padStart(2) + ". " + label + (opts.verbose && text ? "\n      " + text.split("\n").slice(0, 6).join("\n      ") : ""));
        } catch (e) {
            failed = { i, label, msg: e.message };
            console.log("✗ " + String(i + 1).padStart(2) + ". " + label + "：" + e.message);
            console.log("    所在房间：" + (roomPath() || "（无）") + "　气血：" + me.hp + "/" + me.max_hp);
            console.log("    这一步的输出：\n      " + (ctx.text() || "（无）").split("\n").slice(-12).join("\n      "));
        }
    }
    console.log("\n流程「" + (flow.name || opts.file) + "」：" + (failed ? "第 " + (failed.i + 1) + " 步失败" : "全部 " + steps.length + " 步通过") + "。");
    process.exit(failed ? 1 : 0);
};
