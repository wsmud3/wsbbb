#!/usr/bin/env node
// 读取 Excel / CSV 表格（设计表、数值表等），输出成文本或 JSON，供看表或写转换脚本用。
//   node tools/read_xlsx.js 丹方.xlsx                 每个工作表打印成「列名=值」的行
//   node tools/read_xlsx.js 丹方.xlsx --json          输出 JSON：{ 工作表名: [ {列名: 值, ...}, ... ] }
//   node tools/read_xlsx.js 丹方.xlsx --sheet 丹方 --csv
// 在脚本里用：const { readTable } = require("./tools/read_xlsx.js"); readTable("x.xlsx") → { 工作表名: 行数组 }
"use strict";
const XLSX = require("xlsx");

function readTable(file, opts = {}) {
    const wb = XLSX.readFile(file, { cellDates: true });
    const out = {};
    for (const name of wb.SheetNames) {
        if (opts.sheet && name !== opts.sheet) continue;
        out[name] = XLSX.utils.sheet_to_json(wb.Sheets[name], { defval: "", raw: false });
    }
    return out;
}
module.exports = { readTable, XLSX };

if (require.main === module) {
    const args = process.argv.slice(2), file = args.find(a => !a.startsWith("--") && args[args.indexOf(a) - 1] !== "--sheet");
    if (!file) { console.log("用法：node tools/read_xlsx.js <文件> [--json|--csv] [--sheet 名称]"); process.exit(1); }
    const sheet = args.includes("--sheet") ? args[args.indexOf("--sheet") + 1] : null;
    if (args.includes("--csv")) {
        const wb = XLSX.readFile(file);
        for (const name of wb.SheetNames) if (!sheet || name === sheet) console.log("##### " + name + "\n" + XLSX.utils.sheet_to_csv(wb.Sheets[name]));
        process.exit(0);
    }
    const data = readTable(file, { sheet });
    if (args.includes("--json")) { console.log(JSON.stringify(data, null, 1)); process.exit(0); }
    for (const name in data) {
        console.log("##### " + name + "（" + data[name].length + " 行）");
        data[name].forEach((row, i) => console.log((i + 1) + ": " + Object.entries(row).filter(([, v]) => v !== "").map(([k, v]) => k + "=" + v).join(" | ")));
    }
}
