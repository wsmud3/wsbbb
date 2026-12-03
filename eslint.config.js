// ESLint 配置：只开「能直接抓 bug」的规则，不管代码风格。
//   npm run lint        检查 os/ 与 world/
//   npx eslint <文件>   检查单个文件
// 重点是 no-undef：world/** 由 vm.compileFunction 加载，没有 require、没有参数，
// 用到未定义的变量（如漏写 var lv）运行时就是 ReferenceError，一旦在定时器里抛出会让进程退出。
// 引擎全局变量（WORLD、SKILL、OBJ……）在配置加载时自动从 os/ 与 world/extends/ 扫描，引擎新增全局不用手动登记。
"use strict";
const fs = require("fs");
const path = require("path");
const globals = require("globals");

function walk(dir) {
    if (!fs.existsSync(dir)) return [];
    return fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => {
        const p = path.join(dir, e.name);
        return e.isDirectory() ? walk(p) : p.endsWith(".js") ? [p] : [];
    });
}
// 引擎全局：形如「NAME = ...」的隐式全局赋值（行首或缩进后），以及 global.NAME / globalThis.NAME 赋值
function engineGlobals() {
    const names = new Set(["__PATH", "__CONFIG"]);
    const files = [...walk("os"), ...walk("world/extends"), "world/zhenyi.js", "world/lianyao.js", "main.js", "web.js", "config.js"];
    for (const f of files) {
        if (!fs.existsSync(f)) continue;
        const s = fs.readFileSync(f, "utf8");
        for (const m of s.matchAll(/^\uFEFF?[ \t]*([A-Z_$][A-Z0-9_$]*|[A-Z][A-Za-z0-9_$]*)\s*=(?!=)/gm)) names.add(m[1]);
        for (const m of s.matchAll(/\b(?:global|globalThis)\.([A-Za-z_$][\w$]*)\s*=(?!=)/g)) names.add(m[1]);
    }
    const out = {};
    for (const n of names) out[n] = "writable";
    return out;
}
const ENGINE = engineGlobals();

// 预处理：部分老脚本（源码里有字面 \n、跨行字符串）要经引擎的 sanitizeScript 清洗后才能运行。
// 原文能解析就原样检查（行号准确）；解析失败才按引擎的清洗结果检查——和游戏实际加载一致，但行号可能有偏差。
const espree = require("espree");
const { sanitizeScript } = require("./os/base.js");
const PARSE_OPTS = { ecmaVersion: "latest", sourceType: "script", ecmaFeatures: { globalReturn: true } };
const sandboxProcessor = {
    meta: { name: "mud-sandbox" },
    preprocess(text, filename) {
        try { espree.parse(text, PARSE_OPTS); return [text]; } catch (e) { /* 走引擎清洗 */ }
        sanitizedFiles.add(filename);
        return [sanitizeScript(text)];
    },
    postprocess(messages, filename) {
        const list = messages[0] || [];
        if (!sanitizedFiles.has(filename)) return list;
        return list.map(m => Object.assign({}, m, { message: m.message + "（此文件经引擎清洗后检查，行号可能偏差）" }));
    },
    supportsAutofix: false,
};
const sanitizedFiles = new Set();

// 只抓 bug 的规则集
const BUG_RULES = {
    "no-undef": "error",              // 未定义变量（ReferenceError）
    "no-dupe-keys": "error",          // 对象里重复的键（后者覆盖前者，常是复制粘贴错误）
    "no-dupe-args": "error",
    "no-duplicate-case": "error",
    "no-dupe-else-if": "error",
    "no-self-assign": "error",
    "no-self-compare": "error",
    "use-isnan": "error",
    "valid-typeof": "error",
    "no-unreachable": "warn",
    "no-cond-assign": ["warn", "except-parens"],
    "no-constant-condition": ["warn", { checkLoops: false }],
    "no-unsafe-finally": "error",
    "no-func-assign": "error",
    "no-import-assign": "error",
    "no-sparse-arrays": "warn",
};

module.exports = [
    { ignores: ["node_modules/**", "www/**", "android/**", "data/**", "log/**", "tools/archive/**", ".vite-stage-*/**"] },
    {
        // 游戏脚本：沙箱里以函数体运行（可顶层 return），只有引擎全局与 JS 内置可用
        files: ["world/**/*.js"],
        processor: sandboxProcessor,
        languageOptions: {
            ecmaVersion: "latest",
            sourceType: "script",
            parserOptions: { ecmaFeatures: { globalReturn: true } },
            globals: {
                ...globals.builtin,
                ...ENGINE,
                console: "readonly", setTimeout: "readonly", clearTimeout: "readonly",
                setInterval: "readonly", clearInterval: "readonly", setImmediate: "readonly",
            },
        },
        rules: BUG_RULES,
    },
    {
        // 引擎与工具：Node CommonJS
        files: ["os/**/*.js", "main.js", "web.js", "config.js", "api/**/*.js", "tools/**/*.js", "tools/**/*.cjs", "eslint.config.js"],
        languageOptions: {
            ecmaVersion: "latest",
            sourceType: "commonjs",
            globals: { ...globals.node, ...ENGINE },
        },
        rules: BUG_RULES,
    },
    {
        // 浏览器用户脚本（油猴）：浏览器全局 + 油猴 API
        files: ["tools/**/*.user.js"],
        languageOptions: { sourceType: "script", globals: { ...globals.browser, ...globals.greasemonkey } },
        rules: BUG_RULES,
    },
];
