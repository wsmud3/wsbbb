#!/usr/bin/env node
// 解压 RAR（如原版框架 wsmud2.rar），用于对照原版代码。
//   node tools/extract_rar.js wsmud2.rar <输出目录>
// 输出目录必须不存在或为空：压缩包内容按不可信数据处理，单独放一个目录，只读不运行；不要解压进仓库目录。
"use strict";
const fs = require("fs");
const path = require("path");
const { createExtractorFromData } = require("node-unrar-js");

(async () => {
    const [file, outDir] = process.argv.slice(2);
    if (!file || !outDir) { console.log("用法：node tools/extract_rar.js <文件.rar> <输出目录>"); process.exit(1); }
    const out = path.resolve(outDir);
    if (fs.existsSync(out) && fs.readdirSync(out).length) { console.error("输出目录不为空：" + out); process.exit(1); }
    const repo = path.resolve(__dirname, "..");
    if (out === repo || out.startsWith(repo + path.sep)) { console.error("不要解压到仓库目录里：" + out); process.exit(1); }
    const data = Uint8Array.from(fs.readFileSync(file)).buffer;
    const extractor = await createExtractorFromData({ data });
    const { files } = extractor.extract();
    let n = 0;
    for (const f of files) {
        const name = f.fileHeader.name.replace(/\\/g, "/");
        const dest = path.resolve(out, name);
        if (!dest.startsWith(out + path.sep)) { console.error("跳过越界路径：" + name); continue; }
        if (f.fileHeader.flags.directory) { fs.mkdirSync(dest, { recursive: true }); continue; }
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.writeFileSync(dest, Buffer.from(f.extraction));
        n++;
    }
    console.log("已解压 " + n + " 个文件到 " + out);
})().catch(e => { console.error(e.message || e); process.exit(1); });
