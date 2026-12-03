#!/usr/bin/env node
// 检查忙乱（控制）效果的写法，标准写法：目标.add_status({ id, is_busy: true, duration, downside: true, ... }, 施法者)
//   1. 手写控制标记：直接给对象设 is_busy / is_faint（引擎重算控制状态时会被清掉，且绕过免控与抵抗）
//   2. 看起来是忙乱的状态却没有 is_busy 标记（只有名字/描述，实际不生效）
//   3. 挂忙乱时没传施法者（施法方的忙乱时间加成 busy / busy_per 不生效）
//   4. 给自己挂忙乱（多数是有意的代价，列出来人工确认）
//   node tools/audit/audit_busy.js [--strict]
"use strict";
const fs = require("fs");
const path = require("path");
const ROOT = path.resolve(__dirname, "../..");
function walk(d) { return fs.readdirSync(d, { withFileTypes: true }).flatMap(e => { const p = path.join(d, e.name); return e.isDirectory() ? walk(p) : p.endsWith(".js") ? [p] : []; }); }
function block(s, i) { let d = 0, q = null; for (let j = i; j < s.length; j++) { const c = s[j]; if (q) { if (c === "\\") { j++; continue; } if (c === q) q = null; continue; } if (c === '"' || c === "'" || c === "`") { q = c; continue; } if (c === "{") d++; else if (c === "}") { d--; if (!d) return s.slice(i, j + 1); } } }
const out = { 手写控制标记: [], 缺少is_busy: [], 未传施法者: [], 给自己挂忙乱: [] };
for (const f of ["skill", "obj", "npc", "map"].flatMap(d => walk(path.join(ROOT, "world", d)))) {
    const s = fs.readFileSync(f, "utf8"), rel = path.relative(ROOT, f), ln = i => s.slice(0, i).split("\n").length;
    for (const m of s.matchAll(/(\w+)\.(is_busy|is_faint)\s*=\s*(?!0\b|null|false)[^=;\n]+/g)) {
        if (["this", "item", "buff"].includes(m[1])) continue;
        out.手写控制标记.push(rel + ":" + ln(m.index) + "  " + m[0].slice(0, 80));
    }
    for (const m of s.matchAll(/(\w+)\.add_status\(\s*\{/g)) {
        const b = block(s, m.index + m[0].length - 1); if (!b) continue;
        const after = s.slice(m.index + m[0].length - 1 + b.length, m.index + m[0].length - 1 + b.length + 20);
        const name = ((b.match(/name:\s*"([^"]*)"/) || [])[1]) || "";
        const looksBusy = /忙乱|手忙脚乱|无法行动|定身/.test(name + (((b.match(/desc:\s*"([^"]*)"/) || [])[1]) || "")) || /\bid:\s*["'](busy|\w*_busy\w*)["']/.test(b);
        const hasFlag = /\bis_busy\s*:\s*(true|1)/.test(b) && !/prop\s*:\s*\{[^}]*is_busy/.test(b);
        const passFrom = /^\s*,\s*\w+\s*\)/.test(after);
        const where = rel + ":" + ln(m.index) + "  " + m[1] + (name ? "「" + name + "」" : "");
        if (looksBusy && !hasFlag) out.缺少is_busy.push(where);
        else if (hasFlag && m[1] === "me") out.给自己挂忙乱.push(where);
        else if (hasFlag && m[1] !== "this" && !passFrom) out.未传施法者.push(where);
    }
}
let n = 0;
for (const k in out) { if (!out[k].length) continue; n += k === "给自己挂忙乱" ? 0 : out[k].length; console.log("== " + k + "（" + out[k].length + "）\n  " + out[k].join("\n  ")); }
if (!n) console.log("忙乱写法检查：除「给自己挂忙乱」需人工确认外，未发现问题。");
process.exit(process.argv.includes("--strict") && n ? 1 : 0);
