#!/usr/bin/env node
// 房间可点文字检查：加载真实引擎，逐个房间解析描述里的可点文字（<span cmd='…'>、<cmd cmd='…'>），确认点了有反应：
//   look X      → 房间里有物件 X（set_item 设的隐藏物件、或房间里的 NPC / 物品）
//   其他命令     → 是房间动作（add_action / set_item 的命令）或全局命令
// 另查：set_item 物件上的命令按钮没有处理函数（点了没反应）。
// 引擎启动时没加载的房间（副本模板等）单独实例化再查。
//   node tools/validate_room_links.js            有问题退出码为 1
//   node tools/validate_room_links.js jz gm2     只查路径含关键字的房间
"use strict";
const fs = require("fs");
const path = require("path");
const filters = process.argv.slice(2).filter(a => !a.startsWith("--"));

require("./zhenyi_sim/boot.js")().then(() => {
    const ROOT = path.resolve(__dirname, "..");
    const mapDir = path.join(ROOT, "world", "map");
    const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => { const p = path.join(d, e.name); return e.isDirectory() ? walk(p) : p.endsWith(".js") ? [p] : []; });
    const paths = walk(mapDir).map(f => path.relative(mapDir, f).replace(/\\/g, "/").replace(/\.js$/, ""))
        .filter(p => !filters.length || filters.some(k => p.includes(k)));

    const problems = [];
    let links = 0, rooms = 0;
    for (const p of paths) {
        let room = WORLD.ROOMS[p];
        if (!room) {
            const src = fs.readFileSync(path.join(mapDir, p + ".js"), "utf8");
            if (!/cmd=|set_item/.test(src)) continue;      // 没有可点内容的不必实例化
            try { room = BASE.CREATE(__PATH.MAP, p); } catch (e) { problems.push(p + "  房间加载失败：" + e.message); continue; }
            if (!room) continue;
        }
        rooms++;
        const desc = typeof room.desc === "string" ? room.desc : "";
        const actions = room.actions || {};
        for (const m of desc.matchAll(/cmd\s*=\s*(["'])([^"']*)\1/g)) {
            links++;
            const cmd = m[2].trim(), words = cmd.split(/\s+/), verb = words[0];
            const text = (desc.slice(m.index).match(/>([^<]*)</) || [])[1] || "";
            if (verb === "look" || verb === "l") {
                if (!words[1]) { problems.push(p + "  「" + text + "」look 没写看什么"); continue; }
                if (!room.find_obj(words[1])) problems.push(p + "  「" + text + "」→ look " + words[1] + "：房间里没有这个物件");
            } else if (!actions[verb] && !WORLD.COMMANDS[verb]) {
                problems.push(p + "  「" + text + "」→ " + cmd + "：既不是房间动作也不是命令");
            }
        }
        for (const it of room.hidden_items || []) {
            for (const c of it.commands || []) {
                if (!c || !c[0] || !c[1]) continue;      // 没有按钮名的不会显示成按钮
                const act = actions[c[0]];
                const fn = act && (typeof act === "function" ? act : act.action);
                if (typeof c[2] !== "function" && !fn) problems.push(p + "  物件「" + it.name + "」的按钮「" + (c[1] || c[0]) + "」没有处理函数");
            }
        }
    }
    if (problems.length) {
        console.log("房间可点文字检查：" + problems.length + " 处问题\n  " + problems.join("\n  "));
        process.exit(1);
    }
    console.log("房间可点文字检查通过：" + rooms + " 个房间、" + links + " 处可点文字都有反应。");
    process.exit(0);
}).catch(e => { console.error(e); process.exit(1); });
