#!/usr/bin/env node
// 远程试玩：用测试账号登录运行中的游戏服务器（走和网页客户端一样的 WebSocket 协议，不需要浏览器），
// 选角色、发命令、把服务器返回整理成可读文字。用来在真实服务器上验证改动是否生效。
//   node tools/remote_play.js "look" "go north" "score"      依次执行，每条命令后等 1.5 秒收输出
//   node tools/remote_play.js -i                              交互模式：从标准输入逐行读命令
//   node tools/remote_play.js --raw "look"                    原样打印服务器消息（不整理）
//   node tools/remote_play.js --wait 3000 "kill xxx"          每条命令后等待的毫秒数
//   node tools/remote_play.js --create 云中试剑 "look"         账号下没有角色时先建角色（2~5 个汉字）
//   node tools/remote_play.js --role 角色id "look"             账号下有多个角色时指定一个
// 账号文件（不在仓库里）：~/.config/wsmud_test/account.json：{ "url": "http://地址:端口", "name": "账号", "pwd": "密码", "server": 200 }
// 也可用环境变量 WSMUD_ACCOUNT 指定账号文件路径。登录凭证缓存在同目录的 session.json，过期会自动重新登录。
// 命令里以 # 开头的是工具指令：#wait 毫秒（多等一会儿）。
"use strict";
const fs = require("fs");
const path = require("path");
const os = require("os");
const JSON5 = require("json5");

const args = process.argv.slice(2);
const opt = { cmds: [], wait: 1500 };
for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === "-i") opt.interactive = true;
    else if (a === "--raw") opt.raw = true;
    else if (a === "--wait") opt.wait = parseInt(args[++i]);
    else if (a === "--create") opt.create = args[++i];
    else if (a === "--role") opt.role = args[++i];
    else if (a === "--server") opt.server = args[++i];
    else if (a === "--help" || a === "-h") { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).map(l => l.slice(3)).join("\n")); process.exit(0); }
    else opt.cmds.push(a);
}
const ACCOUNT = process.env.WSMUD_ACCOUNT || path.join(os.homedir(), ".config", "wsmud_test", "account.json");
if (!fs.existsSync(ACCOUNT)) { console.error("没有账号文件：" + ACCOUNT); process.exit(1); }
const acc = JSON.parse(fs.readFileSync(ACCOUNT, "utf8"));
const SESSION = path.join(path.dirname(ACCOUNT), "session.json");
const server = opt.server || acc.server || 200;
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function webLogin() {
    const r = await fetch(acc.url.replace(/\/$/, "") + "/api/user/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: acc.name, pwd: acc.pwd }) });
    const body = await r.json();
    if (body.code !== 1) throw new Error("网页登录失败：" + (body.result || JSON.stringify(body)));
    const cookies = {};
    for (const c of r.headers.getSetCookie()) { const m = c.match(/^([^=]+)=([^;]*)/); if (m) cookies[m[1]] = decodeURIComponent(m[2]); }
    const s = { u: cookies.u || body.u, p: cookies.p || body.p };
    fs.writeFileSync(SESSION, JSON.stringify(s), { mode: 0o600 });
    return s;
}

// 服务器消息：纯文字，或 {type:...} 形式的对象字面量
function render(msg) {
    if (opt.raw) return msg;
    const s = String(msg).trim();
    if (!s) return "";
    if (s[0] !== "{") return clean(s);
    let o; try { o = JSON5.parse(s); } catch (e) { return clean(s); }
    switch (o.type) {
        case "room": return "【" + clean(o.name) + "】" + (o.path ? "（" + o.path + "）" : "") + "\n" + clean(o.desc || "") + (o.commands && o.commands.length ? "\n  可做：" + o.commands.map(c => clean(c.name) + "〔" + c.cmd + "〕").join("、") : "");
        case "exits": return "  出口：" + Object.entries(o.items || {}).map(([d, n]) => d + "→" + clean(n)).join("、");
        case "items": return "  这里有：" + (o.items || []).filter(Boolean).map(it => clean(it.name) + (it.id ? "〔" + it.id + "〕" : "")).join("、");
        case "itemadd": return "  来了：" + clean(o.name) + (o.id ? "〔" + o.id + "〕" : "");
        case "itemremove": return "";
        case "item": return clean(o.desc || "") + (o.commands && o.commands.length ? "\n  可做：" + o.commands.map(c => clean(c.name) + "〔" + c.cmd + "〕").join("、") : "");
        case "cmds": return "  按钮：" + (o.items || []).map(c => clean(c.name) + "〔" + c.cmd + "〕").join("、");
        case "roles": return "角色：" + ((o.roles || []).map(r => clean(r.name) + "〔" + r.id + "〕").join("、") || "（没有）");
        case "loginerror": case "regist": return "【" + o.type + "】" + clean(o.msg || o.result || "");
        case "dialog": return "  〔界面：" + (o.dialog || "") + "〕";
        case "status": case "sc": case "state": case "perform": case "addpfm": case "msg_count": return "";
        default: return o.msg || o.text || o.desc ? clean(o.msg || o.text || o.desc) : (opt.verbose ? s : "");
    }
}
function clean(t) {
    return String(t === undefined ? "" : t).replace(/<(?:cmd|span)[^>]*cmd=['"]([^'"]+)['"][^>]*>([^<]*)<\/(?:cmd|span)>/gi, "$2〔$1〕").replace(/<[^>]+>/g, "").replace(/\n{3,}/g, "\n\n").trim();
}

async function connect(sess) {
    const base = acc.url.replace(/\/$/, "").replace(/^http/, "ws");
    const ws = new WebSocket(base + "/ws/" + server, { headers: { Origin: acc.url.replace(/\/$/, "") } });
    const inbox = [];
    let waiter = null;
    ws.onmessage = e => { inbox.push(String(e.data)); if (waiter) waiter(); };
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error("连不上服务器 " + base)); });
    const next = async (ms) => { const end = Date.now() + ms; while (Date.now() < end) { if (inbox.length) return inbox.shift(); await new Promise(r => { waiter = r; setTimeout(r, Math.max(0, end - Date.now())); }); waiter = null; } return inbox.length ? inbox.shift() : null; };
    const drain = async (ms) => { const out = []; const end = Date.now() + ms; for (;;) { const m = await next(Math.max(0, end - Date.now())); if (m === null) break; out.push(m); } return out; };
    ws.send(sess.u + " " + sess.p);
    const first = await drain(2500);
    return { ws, drain, first };
}

(async () => {
    let sess = fs.existsSync(SESSION) ? JSON.parse(fs.readFileSync(SESSION, "utf8")) : await webLogin();
    let c = await connect(sess);
    if (c.first.some(m => /loginerror/.test(m))) { try { c.ws.close(); } catch (e) { /* 忽略 */ } sess = await webLogin(); c = await connect(sess); }
    const print = list => { for (const m of list) { const t = render(m); if (t) console.log(t); } };
    let rolesMsg = c.first.find(m => /type\s*:\s*['"]roles['"]/.test(m));
    if (!rolesMsg) { print(c.first); throw new Error("没有收到角色列表"); }
    let roles = JSON5.parse(rolesMsg).roles || [];
    if (!roles.length) {
        if (!opt.create) { console.log("账号下还没有角色，用 --create 名字 建一个"); process.exit(1); }
        c.ws.send("createrole " + opt.create + " 1 20 20 20 20");
        const out = await c.drain(4000);
        print(out);
        const r2 = out.find(m => /type\s*:\s*['"]roles['"]/.test(m));
        if (r2) roles = JSON5.parse(r2).roles || [];
        if (!roles.length && out.some(m => /type\s*:\s*['"]?(room|login)/.test(m))) roles = [{ id: "(已进入)" }];
    }
    const role = opt.role ? roles.find(r => r.id === opt.role || r.name === opt.role) : roles[0];
    if (!role) throw new Error("找不到角色 " + opt.role);
    if (role.id !== "(已进入)") { c.ws.send("login " + role.id); print(await c.drain(3000)); }

    const run = async cmd => {
        const m = cmd.match(/^#wait\s+(\d+)/);
        if (m) { print(await c.drain(parseInt(m[1]))); return; }
        console.log("\n> " + cmd);
        c.ws.send(cmd);
        print(await c.drain(opt.wait));
    };
    for (const cmd of opt.cmds) await run(cmd);
    if (opt.interactive) {
        const rl = require("readline").createInterface({ input: process.stdin });
        for await (const line of rl) { if (line.trim()) await run(line.trim()); }
    }
    c.ws.close();
    process.exit(0);
})().catch(e => { console.error(e.message || e); process.exit(1); });
