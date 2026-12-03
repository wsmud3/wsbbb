#!/usr/bin/env node
// 检查引用了常量表里不存在的项，例如 WEAPON_TYPE.UNARMED（常量表里没有，值是 undefined，判断形同虚设）。
// ESLint 只查「变量未定义」，查不出对象上不存在的属性，这里补上。常量表取自 os/const.js 的实际定义。
//   node tools/audit/audit_constants.js           列出全部
//   node tools/audit/audit_constants.js --strict  有发现时退出码为 1（可接入 CI）
"use strict";
const fs = require("fs");
const path = require("path");
const ROOT = path.resolve(__dirname, "../..");
require(path.join(ROOT, "os/const.js"));
const TABLES = { WEAPON_TYPE, EQUIP_TYPE, SKILL_TYPES, BASE_SKILLS };

function walk(d) { return fs.readdirSync(d, { withFileTypes: true }).flatMap(e => { const p = path.join(d, e.name); return e.isDirectory() ? walk(p) : p.endsWith(".js") ? [p] : []; }); }
const re = new RegExp("\\b(" + Object.keys(TABLES).join("|") + ")\\.([A-Za-z_][A-Za-z0-9_]*)", "g");
const found = {};
for (const f of [...walk(path.join(ROOT, "os")), ...walk(path.join(ROOT, "world"))]) {
    const lines = fs.readFileSync(f, "utf8").split("\n");
    lines.forEach((line, i) => {
        if (/^\s*\/\//.test(line)) return;
        const code = line.replace(/\s\/\/.*$/, "");   // 去掉行尾注释（注释里常写着修复前的旧写法）
        for (const m of code.matchAll(re)) {
            if (m[2] in TABLES[m[1]]) continue;
            const key = m[1] + "." + m[2];
            (found[key] = found[key] || []).push(path.relative(ROOT, f) + ":" + (i + 1));
        }
    });
}
const keys = Object.keys(found);
if (!keys.length) { console.log("常量引用检查通过：没有引用不存在的常量。"); process.exit(0); }
for (const k of keys) console.log(k + "（不存在，值为 undefined）共 " + found[k].length + " 处：\n  " + found[k].join("\n  "));
process.exit(process.argv.includes("--strict") ? 1 : 0);
