#!/usr/bin/env node
// 统一测试入口：自动发现 tools/ 下的回归测试与校验脚本，并行跑完后汇总。
//   npm run test:all                 全部（跳过需要外部服务的）
//   node tools/run_tests.js lianyao  只跑文件名包含 lianyao 的
//   node tools/run_tests.js -j 8     并行数（默认 CPU 核数，最多 8）
//   node tools/run_tests.js --list   只列出会跑哪些
// 失败时打印该脚本输出的最后 40 行；有失败则退出码为 1。
"use strict";
const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");
const os = require("os");

const ROOT = path.resolve(__dirname, "..");
// 需要外部服务、必须带参数或本身不是测试的脚本，不自动跑
const SKIP = {
    "test_sws_e2e.js": "需要本地起服务和隔离数据库（WS_E2E_ALLOW=1）",
    "test_chat_text.html": "页面，不是脚本",
};
const PATTERN = /^(test_.*\.(c?js)|validate_.*\.js|check_source_encoding\.js|sim_sws_store\.js|smoke_skills\.js|run_flow\.js)$/;
// 需要带参数跑的脚本（与 npm test 一致）
const ARGS = { "test_acceptance.cjs": ["--strict"], "run_flow.js": ["--all"] };

const args = process.argv.slice(2);
let jobs = Math.min(8, os.cpus().length || 2), filters = [], listOnly = false;
for (let i = 0; i < args.length; i++) {
    if (args[i] === "-j") jobs = Math.max(1, parseInt(args[++i]) || 1);
    else if (args[i] === "--list") listOnly = true;
    else filters.push(args[i]);
}

const all = fs.readdirSync(__dirname).filter(f => PATTERN.test(f)).sort();
const files = all.filter(f => !SKIP[f] && (!filters.length || filters.some(k => f.includes(k))));
if (listOnly) {
    files.forEach(f => console.log(f));
    Object.keys(SKIP).filter(f => all.includes(f)).forEach(f => console.log("（跳过）" + f + "：" + SKIP[f]));
    process.exit(0);
}

function run(file) {
    return new Promise(resolve => {
        const start = Date.now(), out = [];
        const child = spawn(process.execPath, [path.join(__dirname, file)].concat(ARGS[file] || []), { cwd: ROOT, env: process.env });
        child.stdout.on("data", d => out.push(d));
        child.stderr.on("data", d => out.push(d));
        const timer = setTimeout(() => { child.kill("SIGKILL"); out.push(Buffer.from("\n[超时 300 秒，已终止]")); }, 300000);
        child.on("close", code => {
            clearTimeout(timer);
            resolve({ file, code, ms: Date.now() - start, output: Buffer.concat(out).toString() });
        });
    });
}

(async () => {
    const queue = files.slice(), results = [];
    const t0 = Date.now();
    await Promise.all(Array.from({ length: Math.min(jobs, queue.length) }, async () => {
        while (queue.length) {
            const r = await run(queue.shift());
            results.push(r);
            process.stdout.write((r.code === 0 ? "✓ " : "✗ ") + r.file + "（" + (r.ms / 1000).toFixed(1) + " 秒）\n");
        }
    }));
    const failed = results.filter(r => r.code !== 0);
    for (const r of failed) {
        console.log("\n━━━ " + r.file + " 失败（退出码 " + r.code + "）━━━");
        console.log(r.output.split("\n").filter(l => !/数据库文件不存在|数据库初始化完成/.test(l)).slice(-40).join("\n"));
    }
    console.log("\n共 " + results.length + " 个，通过 " + (results.length - failed.length) + "，失败 " + failed.length +
        "，用时 " + ((Date.now() - t0) / 1000).toFixed(1) + " 秒" + (Object.keys(SKIP).length ? "；跳过 " + Object.keys(SKIP).filter(f => all.includes(f)).join("、") : ""));
    process.exit(failed.length ? 1 : 0);
})();
