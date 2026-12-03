"use strict";
// 存档兼容检查（check_saves.js）的回归测试：用真实 getData() 生成一份正常存档，再造一份引用了已删除内容的存档和一份写坏的存档，
// 确认检查工具把该报的都报出来、正常存档不误报。
// 运行：node tools/test_check_saves.js
const assert = require("assert");
const path = require("path");
const fs = require("fs");
const os = require("os");
const { spawnSync } = require("child_process");

if (process.argv[2] === "--make") {
    // 子进程：启动引擎生成测试库
    const out = process.argv[3];
    require("./zhenyi_sim/boot.js")().then(() => {
        const u = new USER();
        u.id = "fixok"; u.name = "正常"; u.userid = 1; u.gender = 1; u.level = 5; u.exp = u.pot = 1e6;
        u.str = u.con = u.dex = u.int = 30; u.kar = u.per = 20;
        u.temp = { family: "HUASHAN", enter_room: "yz/beimen" }; u.items = []; u.stores = []; u.books = []; u.settings = {};
        u.equipment = [null, null, null, null, null, null, null, null, null, null, null];
        u.skills = { sword: { level: 100, enable_skill: "dugujiujian2" }, dugujiujian2: { level: 100 } }; u.custom_skills = []; u.status = [];
        u.family = FAMILIES.HUASHAN; u.limit_mp = 1000; u.log = []; u.eq_groups = []; u.sk_groups = [null, [], []]; u.titles = [];
        u.items.push(OBJ.CREATE("eq/lv1/wd_jian", 1));
        const good = String(u.getData().data);
        const bad = good.replace('"dugujiujian2":{"level"', '"deleted_skill_xyz":{"level":1},"dugujiujian2":{"level"')
            .replace('"enable_skill":"dugujiujian2"', '"enable_skill":"gone_sword"')
            .replace('quit_room:"yz/beimen"', 'quit_room:"nowhere/room"')
            .replace("items:[", 'items:[["eq/removed_item_xyz",1],');
        for (const k of ["deleted_skill_xyz", "gone_sword", "nowhere/room", "removed_item_xyz"]) if (!bad.includes(k)) throw new Error("测试存档没改到：" + k);
        const Database = require("better-sqlite3");
        const db = new Database(out);
        db.exec("create table players(id text, name text, userid int, sid int, level int, title text, data text)");
        const ins = db.prepare("insert into players values(?,?,?,?,?,?,?)");
        ins.run("fixok", "正常", 1, 1, 5, "", good);
        ins.run("fixbad", "坏档", 2, 1, 5, "", bad);
        ins.run("fixbroken", "烂档", 3, 1, 5, "", "{prop:[1,2,");
        db.close(); process.exit(0);
    }).catch(e => { console.error(e); process.exit(1); });
    return;
}

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "savecheck-"));
const dbFile = path.join(dir, "fixture.db");
try {
    const mk = spawnSync(process.execPath, [__filename, "--make", dbFile], { encoding: "utf8" });
    assert.strictEqual(mk.status, 0, "生成测试库失败：" + mk.stderr);
    const r = spawnSync(process.execPath, [path.join(__dirname, "check_saves.js"), dbFile, "--json"], { encoding: "utf8" });
    assert.strictEqual(r.status, 1, "有问题时退出码应为 1");
    const rep = JSON.parse(r.stdout.slice(r.stdout.indexOf("{")));
    const has = (kind, what, who) => assert.ok(rep.issues[kind] && rep.issues[kind][what] && rep.issues[kind][what].some(x => x.includes(who)), "应报出 " + kind + "：" + what);
    has("学会的技能不存在", "deleted_skill_xyz", "坏档");
    has("部位装备的技能不存在", "sword → gone_sword", "坏档");
    has("下线房间不存在", "nowhere/room", "坏档");
    has("物品脚本不存在", "eq/removed_item_xyz", "坏档");
    assert.ok(rep.issues["载入失败（登录不了）"] && Object.values(rep.issues["载入失败（登录不了）"]).flat().some(x => x.includes("烂档")), "写坏的存档应报载入失败");
    assert.ok(!JSON.stringify(rep.issues).includes("正常"), "正常存档不应被报出");
    assert.strictEqual(rep.players, 3);
    console.log("✓ 存档兼容检查：删技能、改装备技能、删物品、删房间、写坏存档都能查出，正常存档不误报");
} finally {
    fs.rmSync(dir, { recursive: true, force: true });
}
