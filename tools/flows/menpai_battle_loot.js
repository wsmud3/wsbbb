// 门派战掉落与战利品：紫色每天前 10 次参与击杀才有掉落、首次必得圣元碎片；橙色每天首次得帝珀碎片；
// 武帝及以上每天领一次战利品（补齐当天没用完的次数，在后勤也能领）；圣元碎片 ×10 合成四品兑换券；两种兑换券都能兑换。
"use strict";
const count = (me, path) => { const o = me.find_obj_bypath(path); return o ? (o.count || 1) : 0; };
const kill = (me, fam, level) => {
    const n = NPC.CLONE("pub/menpai"); n.init_from(fam, level);
    if (level === 4) n.grade = 5;
    n.damages = { [me.id]: 100 }; n.sum_damages = 100;
    n._drop_killer = me;
    const drops = n.query_drop();
    n.on_died(me);
    return drops;
};
let hs, wd;
const war = on => { hs.battle_family = on ? wd.id : null; wd.battle_family = on ? hs.id : null; };
module.exports = {
    name: "门派战·掉落与战利品",
    start: "huashan/lianwu",
    player(me) { me.level = 5; },
    steps: [
        { name: "紫色：首次参与击杀得一枚圣元碎片", check: me => {
            hs = me.family; wd = FAMILIES.WUDANG; war(true);
            kill(me, wd, 3);
            return (count(me, "st/sy") === 1 && me.query_temp("mpz_zi", 0) === 1) || "圣元碎片 " + count(me, "st/sy");
        } },
        { name: "紫色：第 2～10 次不再给碎片，满 10 次后尸体不掉东西", check: me => {
            for (let i = 0; i < 9; i++) kill(me, wd, 3);
            if (count(me, "st/sy") !== 1) return "圣元碎片 " + count(me, "st/sy");
            if (me.query_temp("mpz_zi", 0) !== 10) return "次数 " + me.query_temp("mpz_zi", 0);
            const d = kill(me, wd, 3);
            return (d.length === 0 && me.query_temp("mpz_zi", 0) === 10) || "第 11 次掉了 " + d.length + " 件";
        } },
        { name: "橙色：每天只有第一次参与击杀得帝珀碎片", check: me => {
            kill(me, wd, 4); kill(me, wd, 4);
            war(false);
            return (count(me, "st/dp") === 1 && me.query_temp("mpz_cheng", 0) === 2) || "帝珀 " + count(me, "st/dp");
        } },
        { name: "领取战利品：今天次数已基本用完，只补剩下的 1 次橙色，不重复发碎片", check: me => {
            const sy = count(me, "st/sy"), dp = count(me, "st/dp");
            me.family.battle_settle(me);
            if (!me.query_temp("mpz_claim", 0)) return "没有领成";
            if (me.query_temp("mpz_cheng", 0) !== 3) return "橙色次数 " + me.query_temp("mpz_cheng", 0);
            return (count(me, "st/sy") === sy && count(me, "st/dp") === dp) || "又多发了碎片";
        } },
        { name: "一天只能领一次", check: me => {
            const before = me.query_temp("mpz_cheng", 0);
            me.family.battle_settle(me);
            return me.query_temp("mpz_cheng", 0) === before || "领了第二次";
        } },
        { name: "新的一天在后勤领：等于 10 紫 2 长老 1 掌门（圣元、帝珀各一枚）", check: me => {
            for (const k of ["mpz_zi", "mpz_cheng", "mpz_claim", "dipper_daily"]) me.remove_temp(k);
            const sy = count(me, "st/sy"), dp = count(me, "st/dp");
            const gl = me.environment.items.find(o => o.gongji_sell);
            me.command("mpz_loot " + gl.id);
            return (count(me, "st/sy") === sy + 1 && count(me, "st/dp") === dp + 1 && me.query_temp("mpz_zi", 0) === 10 && me.query_temp("mpz_cheng", 0) === 3)
                || JSON.stringify({ sy: count(me, "st/sy") - sy, dp: count(me, "st/dp") - dp, zi: me.query_temp("mpz_zi", 0), cheng: me.query_temp("mpz_cheng", 0) });
        } },
        { name: "武帝以下不能领", check: me => {
            me.remove_temp("mpz_claim"); me.level = 4;
            me.family.battle_settle(me);
            const ok = !me.query_temp("mpz_claim", 0);
            me.level = 5;
            return ok || "武帝以下领到了";
        } },
        { name: "圣元碎片 ×10 合成四品兑换券，兑换华山紫色剑", check: me => {
            me.add_obj("st/sy", 10 - count(me, "st/sy") + 10);
            const sy = me.find_obj_bypath("st/sy");
            WORLD.COMMANDS.combine.enter(me, sy.id);
            const t = me.find_obj_bypath("st/dp_ticket#4");
            if (!t || t.grade !== 4) return "没有合成出四品兑换券";
            t.on_use(me, "!huashan_weapon");
            return !!me.find_obj_bypath("eq/lv4/huashan/sword") || "没有换到 eq/lv4/huashan/sword";
        } },
        { name: "五品兑换券确认兑换能用（原来点确认会回「无效的选择」）", check: me => {
            const t = me.add_obj("st/dp_ticket", 1);
            t.on_use(me, "!wudang_cloth");
            return !!me.find_obj_bypath("eq/lv5/wudang/cloth") || "没有换到 eq/lv5/wudang/cloth";
        } },
    ],
};
