#!/usr/bin/env node
// 存档兼容检查：用当前代码载入数据库里的每个角色存档，找出引用了已删除或已改名内容的地方。
// 删技能、改技能 id、删物品、删房间之后，上线前对一份正式服数据库副本跑一遍。
//   node tools/check_saves.js <数据库文件>            例：先用 deploy/sync-test-from-prod.sh 同步，或拷一份正式库
//   node tools/check_saves.js <数据库文件> --sid 1     只查某个服
//   node tools/check_saves.js <数据库文件> --json      JSON 输出（含每个角色的明细）
// 只读打开数据库（readonly），不会写入。检查项：
//   载入失败（loadData 抛异常，玩家会登录不了）、物品/装备脚本不存在（引擎会原样保留存档条目，玩家看不到这件东西）、
//   学会的技能不存在、部位装备的技能不存在、技能方案里的技能不存在、下线房间不存在、门派不存在、随从模板不存在。
// 有问题时退出码为 1。
"use strict";
const path = require("path");
const fs = require("fs");
const args = process.argv.slice(2);
const dbFile = args.find(a => !a.startsWith("--") && args[args.indexOf(a) - 1] !== "--sid");
const sid = args.includes("--sid") ? args[args.indexOf("--sid") + 1] : null;
if (!dbFile || !fs.existsSync(dbFile)) { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).map(l => l.slice(3)).join("\n")); process.exit(1); }
const dbPath = path.resolve(dbFile);

require("./zhenyi_sim/boot.js")().then(() => {
    const Database = require("better-sqlite3");
    const db = new Database(dbPath, { readonly: true, fileMustExist: true });
    const rows = db.prepare("select id, name, userid, sid, level, title, data from players" + (sid ? " where sid = ?" : "")).all(...(sid ? [sid] : []));
    db.close();

    const issues = {};   // 类别 → { 内容 → [角色名] }
    const add = (kind, what, who) => { ((issues[kind] = issues[kind] || {})[what] = issues[kind][what] || []).push(who); };
    const origError = console.error;
    for (const row of rows) {
        const who = row.name + "（" + row.id + "）";
        const errs = [];
        console.error = (...a) => errs.push(a.map(String).join(" "));
        const origLog = console.log, origWarn = console.warn; console.log = console.warn = () => {};   // 引擎载入时的提示（如「没有物品…的定义」）不打到报告里
        const u = new USER();
        u.send = u.notify = u.send_room = u.send_commands = () => {};
        try { u.loadData(row); }
        catch (e) { console.error = origError; console.log = origLog; console.warn = origWarn; add("载入失败（登录不了）", String(e && e.message || e).slice(0, 80), who); continue; }
        finally { console.error = origError; console.log = origLog; console.warn = origWarn; }
        for (const raw of [...(u._unloaded_items || []), ...(u._unloaded_stores || [])]) add("物品脚本不存在", String(raw && raw[0]), who);
        for (const id in u.skills || {}) {
            if (!SKILL.get(id)) add("学会的技能不存在", id, who);
            const en = u.skills[id] && u.skills[id].enable_skill;
            if (en && !SKILL.get(en)) add("部位装备的技能不存在", id + " → " + en, who);
        }
        for (const g of u.sk_groups || []) {
            if (!g || typeof g !== "object") continue;
            for (const v of Object.values(g)) if (typeof v === "string" && v && !SKILL.get(v)) add("技能方案里的技能不存在", v, who);
        }
        if (u.quit_room && !WORLD.ROOMS[u.quit_room] && !fs.existsSync(path.join(__PATH.MAP, u.quit_room + ".js"))) add("下线房间不存在", u.quit_room, who);
        const fam = u.query_temp && u.query_temp("family");
        if (fam && !FAMILIES[fam]) add("门派不存在", fam, who);
        let data = null; try { data = JSON.toObject(row.data); } catch (e) { /* 上面已载入成功，这里只取随从 */ }
        for (const f of (data && data.follower) || []) if (f && f.path && !fs.existsSync(path.join(__PATH.NPC, f.path + ".js"))) add("随从模板不存在", f.path, who);
        // 其余载入期间的引擎报错（不含已归类的物品保护提示）
        for (const e of errs) if (!/存档保护|ENOENT/.test(e)) add("载入时引擎报错", e.slice(0, 100), who);
    }

    const kinds = Object.keys(issues);
    if (args.includes("--json")) { console.log(JSON.stringify({ players: rows.length, issues }, null, 1)); process.exit(kinds.length ? 1 : 0); }
    for (const k of kinds) {
        const entries = Object.entries(issues[k]).sort((a, b) => b[1].length - a[1].length);
        console.log("== " + k + "（" + entries.length + " 种，涉及 " + new Set(entries.flatMap(e => e[1])).size + " 个角色）");
        for (const [what, who] of entries) console.log("  " + what + "：" + who.length + " 个角色" + (who.length <= 3 ? "（" + who.join("、") + "）" : "（" + who.slice(0, 3).join("、") + " 等）"));
    }
    console.log((kinds.length ? "\n" : "") + "存档兼容检查：" + rows.length + " 个角色，" + (kinds.length ? "发现 " + kinds.length + " 类问题" : "全部能正常载入，没有引用已删除的内容") + "。");
    process.exit(kinds.length ? 1 : 0);
}).catch(e => { console.error(e); process.exit(1); });
