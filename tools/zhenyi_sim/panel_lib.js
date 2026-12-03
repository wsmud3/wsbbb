// 技能面板导出的实现（由 tools/skill_panel.js 经 sim.js 的 SIMLIB 入口加载）。说明见 tools/skill_panel.js。
"use strict";

module.exports = function () {
    const sim = global.__sim; sim.installClock();
    const opts = JSON.parse(process.env.PANEL_OPTS);
    const sk = SKILL.get(opts.skill);
    if (!sk) {
        const like = Object.keys(WORLD.SKILLS).filter(id => id.includes(opts.skill) || (WORLD.SKILLS[id].name || "").includes(opts.skill)).slice(0, 10);
        console.error("没有技能 " + opts.skill + (like.length ? "；相近的：" + like.map(id => id + "（" + WORLD.SKILLS[id].name + "）").join("、") : ""));
        process.exit(1);
    }
    const lvs = String(opts.lv || 1000).split(",").map(x => parseInt(x)).filter(x => x > 0);
    const label = k => (typeof PROPERTIES !== "undefined" && PROPERTIES[k]) || k;
    const strip = t => String(t === undefined ? "" : t).replace(/<[^>]+>/g, "");
    // 默认用「白板」角色（无装备、无增益、属性 30）：冷却、出招时间不受装备减免，和官方技能面板一致；--realm 时用按境界构造的玩家
    const me = opts.realm ? sim.makePlayer(0) : bare();
    me.notify = me.send = me.send_room = me.send_combat = () => {};
    function bare() {
        const u = new USER();
        u.id = "panel"; u.name = "白板"; u.userid = 1; u.gender = 1; u.level = 5; u.exp = u.pot = 1e10;
        u.str = u.con = u.dex = u.int = 30; u.kar = u.per = 20;
        u.temp = {}; u.items = []; u.stores = []; u.books = []; u.settings = {};
        u.equipment = [null, null, null, null, null, null, null, null, null, null, null];
        u.skills = {}; u.custom_skills = []; u.status = [];
        u.family = FAMILIES.NONE; u.limit_mp = 100000; u.log = [];
        u.send_commands = u.notify_hp = u.status_changed = () => {}; u.save = () => Promise.resolve();
        if (u.recount) u.recount();
        return u;
    }

    // 每个等级的面板
    const panels = lvs.map(lv => {
        me.skills[sk.id] = { level: lv, exp: 0 };
        const out = { lv, slots: {}, pfms: {} };
        const ep = sk.query_enable_prop ? sk.query_enable_prop(lv, me) || {} : {};
        for (const slot in ep) {
            out.slots[slot] = {};
            for (const k in ep[slot]) out.slots[slot][k] = ep[slot][k];
        }
        const seen = new Set();
        for (const key in sk.pfm || {}) {
            const p = sk.pfm[key]; if (seen.has(p)) continue; seen.add(p);
            const row = {};
            try { row.mp = p.query_mp(me, lv); } catch (e) { row.mp = "出错：" + e.message; }
            try { row.cast = p.query_releasetime(me, lv) / 1000; } catch (e) { row.cast = "出错：" + e.message; }
            try { row.cd = p.query_distime(me, lv) / 1000; } catch (e) { row.cd = "出错：" + e.message; }
            try { row.desc = strip(p.query_desc ? p.query_desc(me, lv) : ""); } catch (e) { row.desc = "出错：" + e.message; }
            if (p.no_auto) row.no_auto = true;
            out.pfms[p.name || key] = row;
        }
        if (opts.full) { try { out.page = strip(sk.query_desc(me, lv)); } catch (e) { out.page = "出错：" + e.message; } }
        return out;
    });

    // 对照
    const mismatches = [], checked = [];
    if (opts.expect.length) {
        const P = panels[panels.length - 1];
        // 中文名只在该部位内唯一时才认（「命中」可能同时指 mz 与 mz_per）
        const resolve = (slot, name) => {
            const keys = Object.keys(P.slots[slot] || {});
            if (keys.includes(name)) return name;
            const hit = keys.filter(k => label(k) === name);
            return hit.length === 1 ? hit[0] : hit.length > 1 ? { ambiguous: hit } : name;
        };
        for (const e of opts.expect) {
            const m = e.match(/^(.+?)\.([^.=]+)=(.+)$/);
            if (!m) { mismatches.push(e + "：写法不对（应为 部位.属性=值 或 绝招名.mp/cd/cast=值）"); continue; }
            const [, a, bRaw, want] = m;
            let got;
            if (P.slots[a]) {
                const b = resolve(a, bRaw);
                if (b && b.ambiguous) { mismatches.push(e + "：「" + bRaw + "」在 " + a + " 部位对应多项（" + b.ambiguous.join("、") + "），请写属性 id"); continue; }
                got = P.slots[a][b];
            }
            else if (P.pfms[a]) got = P.pfms[a][{ 内力: "mp", 冷却: "cd", 出招: "cast" }[bRaw] || bRaw];
            else { mismatches.push(e + "：没有部位或绝招「" + a + "」（部位：" + Object.keys(P.slots).join("、") + "；绝招：" + Object.keys(P.pfms).join("、") + "）"); continue; }
            const ok = got !== undefined && Math.abs(Number(got) - Number(want)) < 1e-6;
            (ok ? checked : mismatches).push(a + "." + bRaw + "：面板 " + want + "，现在 " + (got === undefined ? "没有这一项" : got));
        }
    }

    if (opts.json) { console.log(JSON.stringify({ id: sk.id, name: sk.name, grade: sk.grade, can_enables: sk.can_enables, panels, mismatches, checked }, null, 1)); process.exit(mismatches.length ? 1 : 0); }

    console.log(strip(sk.name) + "（" + sk.id + "）" + (sk.grade !== undefined ? sk.grade + " 品" : "") + "　可装：" + (sk.can_enables || []).join("、") + "　等级：" + lvs.join(" / "));
    const slots = [...new Set(panels.flatMap(p => Object.keys(p.slots)))];
    for (const slot of slots) {
        console.log("\n[" + slot + "]");
        const keys = [...new Set(panels.flatMap(p => Object.keys(p.slots[slot] || {})))];
        for (const k of keys) {
            const vals = panels.map(p => (p.slots[slot] || {})[k]);
            if (vals.every(v => typeof v === "string")) { console.log("  " + label(k) + "：" + vals[0]); continue; }
            console.log("  " + (label(k) + "（" + k + "）").padEnd(18, "　") + vals.map(v => String(v === undefined ? "-" : v).padStart(10)).join(""));
        }
    }
    const pnames = Object.keys(panels[0].pfms);
    if (pnames.length) console.log("\n绝招" + (lvs.length > 1 ? "（内力 / 出招秒 / 冷却秒，按等级依次）" : ""));
    for (const n of pnames) {
        const rows = panels.map(p => p.pfms[n]);
        console.log("  【" + n + "】" + (rows[0].no_auto ? "（只能手动）" : "") + "　" + rows.map(r => "内力 " + r.mp + "　出招 " + r.cast + " 秒　冷却 " + r.cd + " 秒").join("　｜　"));
        rows.forEach((r, i) => console.log("      " + (lvs.length > 1 ? lvs[i] + " 级：" : "") + r.desc.replace(/\n/g, " ")));
    }
    if (opts.full) panels.forEach(p => console.log("\n━━ 玩家看到的技能页（" + p.lv + " 级）━━\n" + p.page));
    if (opts.expect.length) {
        console.log("\n对照官方面板（" + lvs[lvs.length - 1] + " 级）：一致 " + checked.length + " 项，不一致 " + mismatches.length + " 项");
        mismatches.forEach(m => console.log("  ✗ " + m));
    }
    process.exit(mismatches.length ? 1 : 0);
};
