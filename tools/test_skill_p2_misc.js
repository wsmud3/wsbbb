"use strict";
// P2「与说明不符」第三~五类及追加项回归测试（真实引擎）：
//   命中判断（九阳真焰、刺目、燃木刀法）、说明时长、镇天地取消、闭口禅只禁下一招、不死印法闪避反击、
//   不老长春功年龄往复、枯木/葵花清负面、修罗刀冷却与击杀重置、慈航剑典慈航静斋掉落。
// 运行：node tools/test_skill_p2_misc.js
const assert = require("assert");

let failed = 0, passed = 0;
async function check(name, fn) {
    try { await fn(); passed++; }
    catch (e) { failed++; console.error("✗ " + name + "\n   " + ((e && e.stack) || e).split("\n").slice(0, 4).join("\n   ")); }
}
function mkUser(id) {
    const me = new USER();
    me.id = id || ("t" + Math.random().toString(36).slice(2, 8)); me.name = "测试"; me.userid = 1;
    me.gender = 1; me.age = 30; me.level = 5; me.exp = 1e10; me.pot = 1e10;
    me.str = me.con = me.dex = me.int = 30; me.kar = 20; me.per = 20;
    me.temp = {}; me.items = []; me.stores = []; me.books = []; me.settings = {};
    me.equipment = [null, null, null, null, null, null, null, null, null, null, null];
    me.skills = {}; me.custom_skills = []; me.status = [];
    me.family = FAMILIES.NONE; me.limit_mp = 100000; me.log = []; me.reg_time = Math.floor(Date.now() / 60000) - 60 * 24 * 365;
    me.notify = function (t) { this.log.push(String(t)); return false; };
    me.notify_fail = me.notify; me.send = me.send_room = me.send_combat = function (t) { this.log.push(String(t)); };
    me.send_commands = function () {}; me.notify_hp = function () {}; me.status_changed = function () {};
    return me;
}
function learn(me, map, lv) {
    for (const id of Object.keys(map)) { me.skills[id] = { level: lv, exp: 0 }; if (map[id] && !me.skills[map[id]]) me.skills[map[id]] = { level: lv, exp: 0 }; }
    for (const id in me.skills) { const s = SKILL.get(id); if (s) s.attach_prop(me, lv); }
    for (const id of Object.keys(map)) if (map[id]) me.enable_skill(map[id], id);
    me.max_mp = me.limit_mp + me.query_prop("limit_mp"); me.mp = me.max_mp;
    me.init_skill(); me.recount(); me.hp = me.max_hp;
}
function fight(a, b) { a.fight_type = b.fight_type = 2; a.enemy = [b]; b.enemy = [a]; }
const statusOf = (ch, id) => (ch.status || []).find(s => s.id === id);

async function main() {
    await check("九阳真焰 / 刺目：未命中不挂减益，命中才挂", () => {
        for (const [sk, pid, sid] of [["jiuyangshengong", "zhenyan", "force"], ["bixiejianfa", "cimu", "pixie_shiming"]]) {
            const a = mkUser(), b = mkUser(); learn(a, {}, 100); learn(b, {}, 100); fight(a, b);
            a.end_attack = () => {};
            a.do_attack = () => 0;
            SKILL.get(sk).pfm[pid].use(a, b, 1000);
            assert.ok(!statusOf(b, sid), sk + " 未命中不应挂状态");
            a.do_attack = () => 100;
            SKILL.get(sk).pfm[pid].use(a, b, 1000);
            assert.ok(statusOf(b, sid), sk + " 命中挂状态");
        }
    });
    await check("燃木刀法：被招架不再翻倍，只在命中时反伤", () => {
        const sk = SKILL.get("ranmudao");
        const a = mkUser(), b = mkUser(); learn(a, {}, 100); learn(b, {}, 100); fight(a, b);
        a.end_attack = () => {};
        sk.pfm.hu.use(a, b, 250);                  // 护体真焰：add_fy = 250×2+500 = 1000
        const st = a.status.find(x => x.id === "weapon" && x.name === "真焰");
        assert.ok(st && !st.on_parry_success, "反伤挂在「被命中」回调上，招架时不触发");
        let hp0 = b.hp; st.on_be_hit(a, b);
        assert.strictEqual(hp0 - b.hp, 1000, "命中时反伤 1000（不翻倍）");
    });
    await check("不死印法：闪避成功才幻影反击，没闪开不反击", () => {
        const sk = SKILL.get("busiyinfa");
        assert.ok(!sk.on_dodge && typeof sk.on_dodge_success === "function");
        const a = mkUser(), b = mkUser(); learn(a, { busiyinfa: "dodge" }, 1000); learn(b, {}, 100); fight(a, b);
        a.ds = 1e12;
        let hp0 = b.hp; b.do_attack({ target: a, gj: 100, mz: 1 });
        assert.ok(b.hp < hp0, "闪开后反击");
        a.ds = 0; a.zj = 0; hp0 = b.hp;
        b.do_attack({ target: a, gj: 100, mz: 1e9, no_dodge: true, no_parry: true });
        assert.strictEqual(b.hp, hp0, "被打中不反击");
    });
    await check("阴阳九转·镇天地：1 秒后再次使用可取消（不受冷却限制）", () => {
        const p = SKILL.get("yinyangjiuzhuan").pfm.zhentiandi;
        const a = mkUser(), b = mkUser(); learn(a, {}, 100); learn(b, {}, 100); fight(a, b);
        assert.strictEqual(p.try_cancel(a), false, "没有镇守状态时照常出招");
        p.use(a, b, 1000);
        const st = statusOf(a, "yinyang_zhentiandi_buff"); assert.ok(st);
        assert.strictEqual(p.try_cancel(a), true); assert.ok(statusOf(a, "yinyang_zhentiandi_buff"), "1 秒内不能取消");
        st.start_time -= 1500;
        assert.strictEqual(p.try_cancel(a), true); assert.ok(!statusOf(a, "yinyang_zhentiandi_buff"), "已取消");
        assert.ok(/^10秒内/.test(p.query_desc(a, 1000)) && /每秒/.test(p.query_desc(a, 1000)) && /^5秒内/.test(p.query_desc(a, 0)), p.query_desc(a, 1000));
    });
    await check("无念禅功·闭口禅：只禁下一个绝招", () => {
        const a = mkUser(), b = mkUser(); learn(a, { wunianchangong: "force" }, 1000); learn(b, {}, 100); fight(a, b);
        b.max_hp = b.hp = 1e12;
        SKILL.get("wunianchangong").pfm.pfm3.use(a, b, 1000);
        assert.ok(statusOf(b, "bikou"));
        const t = { name: "x", n: 0, query_mp: () => 0, use() { this.n++; return true; } };
        b.use_pfm(a, t, 1, "unarmed"); assert.strictEqual(t.n, 0, "第一招被禁");
        b.use_pfm(a, t, 1, "unarmed"); assert.strictEqual(t.n, 1, "第二招正常");
    });
    await check("不老长春功：年龄加成 -9~+9 往复，正值显得更年长；附加伤害对玩家生效", () => {
        const sk = SKILL.get("bulaochangchungong");
        const exp = { 0: -9, 900: 0, 1799: 8, 1800: 9, 1900: 8, 2700: 0, 3500: -8, 3600: -9, 5400: 9 };
        for (const lv in exp) assert.strictEqual(sk.age_bonus(+lv), exp[lv], "lv" + lv);
        const a = mkUser(); learn(a, {}, 100); const age0 = a.query_age();
        const b = mkUser(); learn(b, { bulaochangchungong: "force" }, 1800);
        assert.ok(Math.abs(b.query_age() - age0 - 9) < 0.01, "1800 级年长 9 岁 " + (b.query_age() - age0));
        const c = mkUser(); learn(c, { bulaochangchungong: "force" }, 3600);
        assert.ok(Math.abs(c.query_age() - age0 + 9) < 0.01, "3600 级年轻 9 岁");
        const par = {}; sk.on_before_attack(b, a, par);
        assert.ok(par.gj > b.gj, "附加伤害生效");
        assert.ok(/年龄：\+9岁/.test(sk.query_enable_prop(1800).force.desc));
    });
    await check("不老长春功·唯我独尊：迟钝延长出招与冷却 1000+lv/2 毫秒、攻速 -(5+lv/200)%", () => {
        const a = mkUser(), b = mkUser(); learn(a, {}, 100); learn(b, {}, 100); fight(a, b);
        a.do_attack = () => 0; a.end_attack = () => {};
        const fake = { distime: 30000, release_time: 3000, __proto__: PERFORM.prototype };
        const r0 = fake.query_releasetime(b, 1), d0 = fake.query_distime(b, 1);
        SKILL.get("bulaochangchungong").pfm.wo.use(a, b, 1000);
        assert.strictEqual(fake.query_releasetime(b, 1) - r0, 1500);
        assert.strictEqual(fake.query_distime(b, 1) - d0, 1500);
        assert.strictEqual(b.status.find(x => x.id === "bulao_chidun").prop.gjsd_per, -10, "1000 级攻速 -10%");
    });
    await check("枯木神功 / 葵花神功：清负面一次清掉全部层数且不额外跳伤害", () => {
        for (const sk of ["kumushengong", "kuihuashengong"]) {
            const a = mkUser(); learn(a, {}, 100);
            let ticks = 0;
            for (let i = 0; i < 3; i++) a.add_status({ id: "dot", name: "毒", downside: true, override: 1, duration: 60000, duration_count: 5, prop: { fy: -1 }, on_interval() { ticks++; } });
            assert.strictEqual(a.query_status("dot"), 3);
            SKILL.get(sk).pfm.pfm1.use(a, null, 1000);
            assert.ok(!statusOf(a, "dot"), sk + " 全部清除");
            assert.strictEqual(ticks, 0, sk + " 不触发额外一跳");
        }
    });
    await check("修罗刀：冷却 20 秒、出招 4 秒；修罗炼狱击杀后冷却被重置", async () => {
        const sk = SKILL.get("xiuluodao");
        for (const k of ["lianyu", "liudao"]) {
            assert.strictEqual(sk.pfm[k].distime, 20000); assert.strictEqual(sk.pfm[k].release_time, 4000);
            assert.ok(/冷却20秒，出招4秒/.test(sk.pfm[k].query_desc(mkUser(), 1000)), sk.pfm[k].query_desc(mkUser(), 1000));
        }
        const a = mkUser(), b = mkUser(); learn(a, {}, 100); learn(b, {}, 100); fight(a, b);
        a.end_attack = () => {}; a.do_attack = p => { p.target.hp = 0; return 100; };
        sk.pfm.lianyu.use(a, b, 1000);
        a.set_temp("pfm/blade/lianyu", 1, 24000);   // pfm.js 在 use 返回后写入冷却
        assert.ok(a.query_temp("pfm/blade/lianyu"));
        await new Promise(r => setTimeout(r, 5));
        assert.ok(!a.query_temp("pfm/blade/lianyu"), "击杀后冷却已清");
    });
    await check("慈航剑典：慈航静斋（梵清惠）掉落，扫荡同样生效", () => {
        const npc = NPC.CLONE("cihang/fanqinghui");
        assert.ok(JSON.stringify(npc.drop_list).indexOf("bc#cihangjiandian") >= 0);
        const area = WORLD.AREAS.find(a => a.id === "cihang");
        assert.ok(area && area.drop_npcs0.indexOf("cihang/fanqinghui") >= 0 && area.drop_npcs1.indexOf("cihang/fanqinghui") >= 0);
        assert.ok(area.drops.indexOf("book/bc#cihangjiandian") >= 0);
        assert.ok(OBJ.CREATE("book/bc#cihangjiandian"));
    });
    await check("说明里的时长随等级显示", () => {
        const d = (id, p, lv) => SKILL.get(id).pfm[p].query_desc(mkUser(), lv);
        assert.ok(/在30秒内/.test(d("yunlongxinfa", "pfm1", 2000)));
        assert.ok(/在5秒内/.test(d("jinsheyoushenzhang", "pfm1", 2000)));
        assert.ok(/忙乱6秒/.test(d("jinsheyoushenbu", Object.keys(SKILL.get("jinsheyoushenbu").pfm)[0], 5000)));
        assert.ok(/^逆转经脉，20秒内/.test(d("busiyinfa", "nisheng", 2000)));
        assert.ok(/持续10秒/.test(d("liumaishenjian", Object.keys(SKILL.get("liumaishenjian").pfm)[1], 2000)));
    });
    await check("阴阳九转：九烛 / 九幽战斗结束不消失，切换阴阳替换，换内功或死亡清除", () => {
        const a = mkUser(), b = mkUser(); learn(a, { yinyangjiuzhuan: "force" }, 1000); learn(b, {}, 100); fight(a, b);
        const zy = SKILL.get("yinyangjiuzhuan").pfm.zhuanyinyang;
        zy.use(a, b, 1000);
        assert.strictEqual(statusOf(a, "force").name, "九烛");
        a.clear_combat_status();
        assert.ok(statusOf(a, "force") && statusOf(a, "force").name === "九烛", "战斗结束九烛仍在");
        zy.use(a, b, 1000);
        assert.strictEqual(statusOf(a, "force").name, "九幽", "切换为九幽");
        a.clear_combat_status();
        assert.ok(statusOf(a, "force") && statusOf(a, "force").name === "九幽", "战斗结束九幽仍在");
        a.fight_type = 0; a.enemy = [];
        WORLD.COMMANDS["enable"].enter(a, "force", "none");
        assert.ok(!statusOf(a, "force"), "取消内功后九幽清除");
        const c = mkUser(); learn(c, { yinyangjiuzhuan: "force" }, 1000); zy.use(c, null, 1000);
        c.clear_status();
        assert.ok(!statusOf(c, "force"), "死亡清空状态");
    });

    await check("移形混元·混元之气：战斗结束不消失，按持续时间结束", () => {
        const a = mkUser(), b = mkUser(); learn(a, { yixinghunyuan: "parry" }, 1000); learn(b, {}, 100); fight(a, b);
        SKILL.get("yixinghunyuan").pfm.hunyuan.use(a, b, 1000);
        a.clear_combat_status();
        const s = statusOf(a, "yixinghunyuan");
        assert.ok(s && s.duration === 12000, "脱战后混元之气仍在，持续 12 秒");
    });

    await check("血刀·血祭：以本场进战时气血为基准，战斗结束清零，下一场重新计", () => {
        const a = mkUser(), b = mkUser(); learn(a, { xuedao: "blade" }, 1000); learn(b, {}, 100);
        const xd = SKILL.get("xuedao");
        a.hp = a.max_hp; a.begin_attack(b, 2);
        assert.strictEqual(a._combat_start_hp, a.max_hp);
        a.hp = Math.floor(a.max_hp / 2);
        assert.strictEqual(xd.on_attack(a, b, { gj: 1000 }), 1000 * 50 * 2 / 100, "掉 50% 气血、1000 级每 1% +2%");
        a.end_fight();
        assert.strictEqual(a._combat_start_hp, 0, "战斗结束清零");
        assert.strictEqual(xd.on_attack(a, b, { gj: 1000 }), 0);
        a.begin_attack(b, 2);   // 半血进入下一场：基准是半血，不继承上一场
        assert.strictEqual(xd.on_attack(a, b, { gj: 1000 }), 0);
        a.end_fight();
        // 敌人离开等原因走 is_fighting 结束战斗：同样清零，并且下一场照常触发 on_beginfight
        a.begin_attack(b, 2); a.enemy.length = 0; a.is_fighting();
        assert.ok(!a._combat_start_hp && !a._prev_fight_type);
    });

    await check("群攻 do_attacks：逐个目标、每人多段、落空即停、回调、每个目标各自结算", () => {
        const a = mkUser(), b = mkUser(), c = mkUser(), far = mkUser();
        for (const x of [a, b, c]) { learn(x, {}, 100); }
        learn(far, {}, 100);
        const room = { items: [a, b, c] }; a.environment = b.environment = c.environment = room; far.environment = {};
        a.fight_type = 2; a.enemy = [b, c, far]; b.enemy = [a]; c.enemy = [a]; b.fight_type = c.fight_type = 2;
        assert.deepStrictEqual(a.query_attack_targets(), [b, c], "只取同房间、活着的敌人");
        const hits = []; let ended = [];
        a.do_attack = p => { hits.push([p.target, p.gj, p.attack_msg]); return p.target === c && hits.filter(h => h[0] === c).length >= 2 ? 0 : 100; };
        a.end_attack = t => { ended.push(t); return true; };
        const onHit = [], after = [];
        const total = a.do_attacks({ times: 3, until_miss: true, gj: 777, attack_msg: (t, n) => "第" + (n + 1) + "击",
            on_hit: (t, sh, n) => onHit.push([t, n]), after_target: (t, d) => after.push([t, d]) });
        assert.strictEqual(hits.filter(h => h[0] === b).length, 3, "b 打满 3 下");
        assert.strictEqual(hits.filter(h => h[0] === c).length, 2, "c 第 2 下落空后停止");
        assert.ok(hits.every(h => h[1] === 777) && hits[1][2] === "第2击", "参数与每段描述传给每一次攻击");
        assert.strictEqual(total, 400);
        assert.deepStrictEqual(after.map(x => x[1]), [300, 100], "打完每个目标回调一次，带对它的总伤害");
        assert.deepStrictEqual(ended, [b, c], "每个目标各自结算");
        assert.strictEqual(onHit.length, 4);
    });

    await check("忙乱：绿柳剑法对 NPC 也生效且不会被状态重算清掉；挂忙乱时带上施法者，忙乱时间加成生效", () => {
        const a = mkUser(), b = mkUser(); learn(a, {}, 1000); learn(b, {}, 100); fight(a, b);
        b.is_player = false;   // 玩家用绿柳剑法打 NPC
        const room = { items: [a, b], is_fb: () => false }; a.environment = b.environment = room;
        a.do_attack = () => 1; a.end_attack = () => true;
        SKILL.get("lvliu_sword").pfm[Object.keys(SKILL.get("lvliu_sword").pfm)[0]].use(a, b, 1000);
        assert.ok(b.is_busy > 0 && statusOf(b, "lvliu_sword_busy").is_busy, "NPC 被忙乱");
        b.add_status({ id: "tmp_any", name: "", duration: 1000, prop: {} }); b.remove_status("tmp_any", true);
        assert.ok(b.is_busy > 0, "别的状态增删后忙乱仍在");
        // 施法者的忙乱时间加成（busy_per）通过 add_status 的第二个参数生效
        const c = mkUser(), d = mkUser(); learn(c, {}, 1000); learn(d, {}, 100); fight(c, d);
        c.add_status({ id: "bp", name: "", duration: 0, prop: { busy_per: 50 } });
        c.do_attack = () => 1; c.end_attack = () => true;
        SKILL.get("shenlongjian").pfm[Object.keys(SKILL.get("shenlongjian").pfm)[0]].use(c, d, 1000);
        const st = d.status.find(s => s.is_busy);
        assert.ok(st && st.duration === 7500, "神龙剑 1000 级忙乱 5 秒，施法者 +50% 为 7.5 秒：" + (st && st.duration));
    });

    await check("独孤九剑：一阶破字诀卸兵刃、破气诀扣内力忙乱；进阶破字诀招架翻倍强力反击、破气诀扣内力并忙乱", () => {
        const one = SKILL.get("dugujiujian"), two = SKILL.get("dugujiujian2");
        // 一阶：保持原样
        assert.ok(one.pfm.pojian.enable_skill === "parry" && /卸下对方兵刃/.test(one.pfm.pojian.query_desc({}, 1000)), "一阶破字诀卸兵刃");
        assert.ok(one.pfm.poqi.enable_skill === "sword" && /内力/.test(one.pfm.poqi.query_desc({}, 1000)), "一阶破气诀扣内力");
        // 进阶：面板
        const p = two.query_enable_prop(1000);
        assert.ok(p.sword.gj === 2010 && p.sword.mz === 2010 && p.sword.mz_per === 8 && p.sword.bj_per === 4 && !p.sword.gjsd, "进阶剑法面板");
        assert.ok(p.parry.zj === 2010 && p.parry.str === 334 && p.parry.dex === 334 && /反击/.test(p.parry.desc), "进阶招架面板");
        assert.strictEqual(typeof two.on_parry_over, "function", "进阶招架后立刻反击");
        assert.ok(two.pfm.wu.distime === 30000 && two.pfm.pojian.distime === 30000 && two.pfm.poqi.distime === 20000, "进阶冷却 30/30/20");
        const a = mkUser(), b = mkUser(); learn(a, {}, 1000); learn(b, {}, 100); fight(a, b);
        two.pfm.wu.use(a, b, 1000); a.reauto_attack && 0;
        const wu = statusOf(a, "weapon"); assert.ok(wu.prop.gj_per === 40 && wu.prop.mz_per === 20 && wu.duration === 15000, "进阶无招 40%/20%/15秒");
        two.pfm.pojian.use(a, b, 1000);
        const pz = statusOf(a, "dugu_pozi"); assert.ok(pz.prop.zj_per === 100 && pz.duration === 8000, "进阶破字诀 8 秒招架翻倍");
        let seen; a.do_attack = q => { seen = q; return 1; }; a.end_attack = () => true;
        CHARACTER.fire_status_hook(a, "on_parry_success", b, {});
        assert.strictEqual(seen.gj, Math.floor(a.gj * 1.5), "招架成功强力反击");
        b.max_mp = b.mp = 1000000; const mp0 = b.mp; a.do_attack = () => 100; two.pfm.poqi.use(a, b, 1000);
        assert.ok(mp0 - b.mp === 19747 && b.is_busy > 0, "进阶破气诀 1000 级扣 19747 内力、忙乱");
        const c = mkUser(), d = mkUser(); learn(c, {}, 1000); learn(d, {}, 100); fight(c, d); d.max_mp = d.mp = 1000000;
        d.query_weapon = () => null; SKILL.get("jm_dugujiujian").pfm.poqi.use(c, d, 3000);
        assert.strictEqual(d.mp, 1000000, "剑魔特供破气不扣内力");
    });
    await check("剑魔专用技能：必中破气打落兵刃并忙乱、破字诀、无剑、劈石、破玉、绝影（无反击）；怪物门派不外流", () => {
        for (const id of ["jm_dugujiujian", "jm_zixiashengong", "jm_poyuquan", "jm_gufengjueying"]) assert.strictEqual(SKILL.get(id).family, FAMILIES.MONSTER, id);
        const a = mkUser(), b = mkUser(); learn(a, {}, 1000); learn(b, {}, 100); fight(a, b);
        let dropped = 0; b.query_weapon = () => ({ weapon_type: "sword" }); b.weapon_locked = () => false; b.unequip = () => { dropped++; };
        b.ds = 1e12; SKILL.get("jm_dugujiujian").pfm.poqi.use(a, b, 3000);
        assert.ok(dropped === 1 && b.is_busy > 0, "破气必中：对方躲闪再高也打落兵刃并忙乱");
        assert.ok(SKILL.get("jm_dugujiujian").pfm.pojian, "剑魔也有进阶破字诀");
        SKILL.get("jm_zixiashengong").pfm.wujian.use(a, b, 3000);
        const wj = statusOf(a, "jm_wujian");
        assert.ok(wj.prop.add_sh_per === 70 && wj.prop.gj_per === 50 && wj.prop.ig_control, "无剑：终伤 +70%、攻击 +50%、免控");
        let seen; a.do_attack = p => { seen = p; return 1; }; a.end_attack = () => true;
        SKILL.get("jm_poyuquan").pfm.pishi.use(a, b, 3000);
        assert.strictEqual(statusOf(b, "jm_pishi").prop.fy_per, -50, "劈石：防御 -50%");
        SKILL.get("jm_poyuquan").pfm.poyu.use(a, b, 3000);
        assert.strictEqual(seen.gj, Math.floor(a.gj * 1.5), "破玉：150% 伤害");
        SKILL.get("jm_gufengjueying").pfm.jueying.use(a, b, 3000);
        const jy = statusOf(a, "jm_jueying");
        assert.ok(jy.prop.ds_per === 100 && !jy.on_dodge_success, "绝影：躲闪翻倍，不带反击");
    });

    console.log((failed ? "P2 杂项测试失败 " : "P2 杂项测试通过 ") + passed + "/" + (passed + failed));
    process.exit(failed ? 1 : 0);
}
require("./zhenyi_sim/boot.js")().then(main).catch(e => { console.error(e); process.exit(1); });
