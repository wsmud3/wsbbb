// 技能冒烟测试的实现（由 tools/smoke_skills.js 经 sim.js 的 SIMLIB 入口加载）。说明见 tools/smoke_skills.js。
"use strict";

const WEAPONS = {
    sword: "eq/lv1/wd_jian", blade: "eq/lv1/dandao", staff: "eq/lv0/tiezhang",
    club: "eq/lv0/tiegun", whip: "eq/lv0/whip", throwing: "eq/lv2/hs_qin",
};
const NUM_FIELDS = ["hp", "mp", "max_hp", "max_mp", "gj", "fy", "mz", "ds", "zj", "gjsd", "bj"];
const BAD_TEXT = /undefined|NaN|\[object |function \(|Infinity/;
// 玩家可见说明只写当前数值，不写公式（如「等级×2」「lv/10」）
const FORMULA = /\blv\b|等级\s*[×x*\/÷]|[×*\/÷]\s*等级|每\s*\d*\s*级/;

module.exports = function () {
    const sim = global.__sim; sim.installClock();
    const opts = JSON.parse(process.env.SMOKE_OPTS);
    const seconds = opts.seconds || 60;
    // --patch：与 probe_skill.js 相同的临时改动接口（导出函数或 { before(ctx) }），在测试前执行
    for (const p of opts.patch || []) {
        const mod = require(require("path").resolve(p));
        const before = typeof mod === "function" ? mod : mod.before;
        if (before) before({ WORLD, SKILL, NPC, opts, sim });
    }

    // 候选技能：非基础、非自创、id 与注册名一致；可按关键字过滤
    const ids = Object.keys(WORLD.SKILLS).filter(id => {
        const sk = WORLD.SKILLS[id];
        if (!sk || sk.is_custom || sk.id !== id || sk.type === SKILL_TYPES.BASE) return false;
        return !opts.filter.length || opts.filter.some(k => id.includes(k) || (sk.name || "").includes(k));
    }).sort();

    function capture(ch, sink) {
        const push = t => { if (t !== undefined && t !== null) sink.push(String(t)); };
        ch.send = ch.notify = ch.send_combat = ch.send_room = ch.send_message = push;
        ch.notify_fail = t => { push(t); return false; };
        ch.send_commands = ch.popup = () => {};
    }
    // 错误出处：调用栈里第一个 world/ 下的文件
    function origin(e) {
        const line = String(e && e.stack || "").split("\n").find(l => /\/world\//.test(l));
        return line ? line.replace(/^.*\/(world\/[^:)]+:\d+).*$/, "$1") : "（引擎内部）";
    }
    function badNumbers(ch, who) {
        const out = [];
        for (const k of NUM_FIELDS) if (typeof ch[k] === "number" && !Number.isFinite(ch[k])) out.push(who + "." + k + "=" + ch[k]);
        for (const st of ch.status || []) {
            if (st.duration !== undefined && st.duration !== null && !Number.isFinite(Number(st.duration))) out.push(who + " 状态「" + (st.name || st.id) + "」持续时间=" + st.duration);
            for (const k in st.prop || {}) if (typeof st.prop[k] === "number" && !Number.isFinite(st.prop[k])) out.push(who + " 状态「" + (st.name || st.id) + "」" + k + "=" + st.prop[k]);
        }
        return out;
    }

    // 真实房间实例（全场技能要用 query_all_enemy 等房间方法），每门技能一个新的，互不影响
    function freshRoom() {
        const room = BASE.CREATE(__PATH.MAP, "yz/beimen");
        room.items = []; room.send_room = () => {}; room.no_fight = false;
        return room;
    }
    // 固定随机种子（排行用）：每门技能从同一个种子开始，同样的代码结果相同
    function seedRandom(seed) {
        let a = seed >>> 0;
        Math.random = function () { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    }
    const T0 = sim.T;
    const report = [];
    // 进程里第一场对打会触发一些一次性的初始化，结果和之后的场次不同：排行时先空打一场华山剑法热身，不计入
    const WARM = opts.rank ? ["\u0000warm"] : [];
    for (const rawId of [...WARM, ...ids]) {
        const warm = rawId === "\u0000warm", id = warm ? "huashanjianfa" : rawId;
        const sk = SKILL.get(id);
        sim.clearTimers();
        // 每门从同一时刻开始，种子由技能 id 决定：结果与跑了哪些技能无关；不同技能的角色 id 也不会撞上（按 id 存的状态不会串）
        if (opts.seed !== undefined) { let h = opts.seed >>> 0; for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; seedRandom(h); sim.setTime(T0); }
        const errors = {}, text = [], r = { id, name: sk.name, errors: [], numbers: [], text: [], desc: [], pfms: {}, unused: [] };
        sim.onTimerError = e => { const k = origin(e) + "  " + (e && e.message || e); errors[k] = (errors[k] || 0) + 1; };
        try {
            const room = freshRoom();
            const me = sim.makePlayer(0), foe = sim.makePlayer(1);
            for (const ch of [me, foe]) { ch.environment = room; room.items.push(ch); }
            capture(me, text); capture(foe, text);
            const lv = opts.lv || me.query_skill("sword", 0) || 1000;
            me.skills[id] = { level: lv, exp: 0 };
            // 技能说明（技能面板 + 每个绝招的消耗、冷却、说明），低级与当前等级各看一次
            for (const L of [1, lv]) {
                let d = "";
                try { d = String(sk.query_desc(me, L)).replace(/<[^>]+>/g, ""); }
                catch (e) { sim.onTimerError(e); continue; }
                d.split("\n").forEach(line => {
                    if (BAD_TEXT.test(line)) r.desc.push(L + " 级：" + line.trim());
                    else if (FORMULA.test(line)) r.desc.push(L + " 级（疑似公式）：" + line.trim());
                });
            }
            r.desc = [...new Set(r.desc)].slice(0, 6);
            if (!sk.can_enables || !sk.can_enables.length) throw { skipFight: true };
            sk.attach_prop && sk.attach_prop(me, lv);
            // 兵器：技能能装的第一个兵器部位，换上对应兵器
            const wbase = sk.can_enables.find(b => WEAPONS[b] && b !== "throwing");
            if (wbase) {
                const w = OBJ.CREATE(WEAPONS[wbase], 1);
                const old = me.query_weapon && me.query_weapon();
                if (old && me.unequip) me.unequip(old);
                if (w) { me.items.push(w); me.equip(w); }
            }
            if (sk.can_enables.includes("throwing")) { const t = OBJ.CREATE(WEAPONS.throwing, 1); if (t) { me.items.push(t); me.equip(t); } }
            for (const b of sk.can_enables) me.enable_skill(b, id);
            me.recount && me.recount();
            me.hp = me.max_hp; me.mp = me.max_mp;
            me.auto_skills = null;

            // 统计本技能绝招的施放次数
            const mine = new Set(Object.values(sk.pfm || {}));
            for (const p of mine) r.pfms[p.name || p.id] = 0;
            const up = me.use_pfm;
            me.use_pfm = function (target, pfm) {
                if (mine.has(pfm)) r.pfms[pfm.name || pfm.id]++;
                return up.apply(this, arguments);
            };
            // 同步异常（直接调用链里抛出的）也记录
            const guard = fn => function () { try { return fn.apply(this, arguments); } catch (e) { sim.onTimerError(e); } };
            me.auto_attack = guard(me.auto_attack); foe.auto_attack = guard(foe.auto_attack);

            // 强度统计：所有伤害最终都走 add_hp(负数)，数额不受剩余气血截断
            let dealt = 0, taken = 0;
            const ahF = foe.add_hp, ahM = me.add_hp;
            foe.add_hp = function (v) { if (v < 0 && Number.isFinite(v)) dealt -= v; return ahF.apply(this, arguments); };
            me.add_hp = function (v) { if (v < 0 && Number.isFinite(v)) taken -= v; return ahM.apply(this, arguments); };
            me.fight_type = foe.fight_type = 2;
            me.begin_attack(foe, 2); foe.begin_attack(me, 2);
            const end = sim.T + seconds * 1000;
            sim.runUntil(() => {
                // 双方不死：掉到三成就回满，保证打满时长
                for (const ch of [me, foe]) {
                    if (Number.isFinite(ch.hp) && ch.hp < ch.max_hp * 0.3) ch.hp = ch.max_hp;
                    if (Number.isFinite(ch.mp) && ch.mp < ch.max_mp * 0.3) ch.mp = ch.max_mp;
                }
                return sim.T >= end;
            }, seconds * 1000);
            r.dps = Math.round(dealt / seconds); r.taken = Math.round(taken / seconds);   // 只算自动对打这段，不含后面的手动补放
            r.grade = sk.grade; r.slot = sk.can_enables[0];
            if (opts.rank) throw { skipFight: true };   // 排行只要数据，不必补放绝招
            // 自动出招没放的（只能手动放的 no_auto、指定部位的等）：像 perform 命令一样手动放一次，再打 10 秒让后续计时器跑完
            const keep = () => { for (const ch of [me, foe]) { if (ch.hp < ch.max_hp * 0.3) ch.hp = ch.max_hp; if (ch.mp < ch.max_mp * 0.3) ch.mp = ch.max_mp; } };
            r.why = {};
            for (const p of mine) {
                if (r.pfms[p.name || p.id]) continue;
                const base = p.enable_skill || sk.can_enables[0];
                if (me.is_busy) me.is_busy = 0;
                keep();
                let ok = false;
                try { ok = me.use_pfm(foe, p, lv, base); } catch (e) { sim.onTimerError(e); }
                if (ok) r.manual = (r.manual || []).concat(p.name || p.id);
                const end2 = sim.T + 10000;
                sim.runUntil(() => { keep(); return sim.T >= end2; }, 10000);
            }
            for (const p of mine) {
                if (r.pfms[p.name || p.id]) continue;
                let why = "";
                try { const c = p.check ? p.check(me, lv) : true; why = c === true ? (p.query_mp(me, lv) > me.max_mp ? "内力上限不够" : "条件满足却没放") : String(c || p.use_condition || "条件不满足").replace(/<[^>]+>/g, ""); }
                catch (e) { why = "检查条件时异常：" + e.message; }
                r.why[p.name || p.id] = why;
            }
            r.numbers = [...new Set([...badNumbers(me, "施法者"), ...badNumbers(foe, "对手")])];
        } catch (e) {
            if (!(e && e.skipFight)) sim.onTimerError(e);
        }
        r.errors = Object.entries(errors).map(([k, n]) => k + (n > 1 ? "（" + n + " 次）" : ""));
        r.text = [...new Set(text.map(t => t.replace(/<[^>]+>/g, "")).filter(t => BAD_TEXT.test(t)))].slice(0, 5);
        r.unused = Object.keys(r.pfms).filter(k => !r.pfms[k]);
        if (!warm) report.push(r);
        if (opts.progress) process.stderr.write(".");
    }
    if (opts.progress) process.stderr.write("\n");

    if (opts.rank) { require("./rank_report.js")(report.filter(r => r.dps !== undefined), opts, seconds); return; }
    // 同一个错误在多个技能里出现（多半出自底座的华山技能或引擎），归到一起
    const bad = report.filter(r => r.errors.length || r.numbers.length || r.text.length || r.desc.length);
    if (opts.json) {
        console.log(JSON.stringify(report, null, 1));
    } else {
        for (const r of bad) {
            console.log("✗ " + r.name + "（" + r.id + "）");
            r.errors.forEach(e => console.log("    异常：" + e));
            r.numbers.forEach(e => console.log("    数值异常：" + e));
            r.text.forEach(e => console.log("    描写异常：" + e.slice(0, 120)));
            r.desc.forEach(e => console.log("    说明异常：" + e.slice(0, 120)));
        }
        const unused = report.filter(r => r.unused.length);
        const manual = report.filter(r => r.manual && r.manual.length);
        if (opts.unused && manual.length) console.log("\n自动出招不会放、已手动放过一次的绝招：\n  " + manual.map(r => r.name + "：" + r.manual.join("、")).join("\n  "));
        if (opts.unused && unused.length) {
            console.log("\n对打 " + seconds + " 秒没放出来的绝招（可能是条件限制，如需特定状态、需要目标特定条件，不一定是 bug）：");
            unused.forEach(r => console.log("  " + r.name + "（" + r.id + "）：" + r.unused.map(k => k + "〔" + ((r.why || {})[k] || "未对打") + "〕").join("、")));
        }
        console.log("\n技能冒烟测试：" + report.length + " 门，有问题 " + bad.length + " 门；有绝招没放出来的 " + unused.length + " 门" + (opts.unused ? "" : "（--unused 查看）"));
    }
    process.exit(bad.length ? 1 : 0);
};
