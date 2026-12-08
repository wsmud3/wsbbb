// 门派战开启：华山弟子在武当杀掉后勤管理员 → 两派开战、刷出战场 NPC、活动出现「进入战场」、能进战场；
// 30 分钟（虚拟时钟）后超时结束，按门派分判优势，出现「领取战利品」。
"use strict";
const guanli = me => me.environment.items.find(o => o.path && o.path.indexOf("pub/mpguanli") === 0 && o.hp > 0);
module.exports = {
    name: "门派战·开启与结束",
    start: "wd/shijie1",
    player(me) { me.level = 4; },
    steps: [
        { name: "武当后勤管理员在场", check: me => !!guanli(me) || "没找到后勤管理员" },
        { name: "杀掉后勤管理员，两派开战", check: me => {
            const g = guanli(me); g.die(me);
            const hs = me.family, wd = FAMILIES.WUDANG;
            return (hs.battle_family === "WUDANG" && wd.battle_family === "HUASHAN") || "未开战：" + hs.battle_family + "/" + wd.battle_family;
        } },
        { name: "双方战场刷出守卫和弟子", check: () => {
            const a = FAMILIES.WUDANG.npcs || [], b = FAMILIES.HUASHAN.npcs || [];
            return (a.length >= 7 && b.length >= 7) || "武当 " + a.length + " 华山 " + b.length;
        } },
        { name: "华山战场里有绝顶，在战场落雁峰跳上去落在战场里", check: me => {
            const jd = ROOM.Get("huashan/jueding").query_copy("HUASHAN");
            if (!jd) return "华山战场没有绝顶";
            const ly = ROOM.Get("huashan/luoyan").query_copy("HUASHAN");
            const home = me.environment;
            me.moveto(ly);
            const old = me.query_skill; me.query_skill = (id, d) => (id === "dodge" ? 1000 : old.call(me, id, d));
            try { me.command("jumpup " + ly.id); } finally { me.query_skill = old; }
            const ok = me.environment === jd;
            const where = me.environment && me.environment.path + "/" + me.environment.owner;
            me.moveto(home);
            return ok || "跳到了 " + where;
        } },
        { name: "战场 NPC 不会刷在绝顶", check: () => {
            const jd = ROOM.Get("huashan/jueding").query_copy("HUASHAN");
            return !jd.items.some(o => o.path && o.path.indexOf("pub/menpai") === 0) || "绝顶上有战场 NPC";
        } },
        "goto fam3",
        { name: "goto fam3 进入武当战场", check: me => (me.environment && me.environment.is_shadow !== undefined && FAMILIES.WUDANG.area && me.environment.parent === FAMILIES.WUDANG.area) || "所在 " + (me.environment && me.environment.path) },
        { cmd: "look", wait: 31 * 60000 },
        { name: "30 分钟后超时结束", check: () => (!FAMILIES.WUDANG.battle_family && !FAMILIES.HUASHAN.battle_family) || "还在打" },
        { name: "武帝看得到「领取战利品」活动，武帝以下看不到", check: me => {
            me.level = 5;
            const all = WORLD.USER_EVENTS || [];
            const ev = all.find(e => e && e.id === "HUASHAN_settle");
            if (!ev || ev.check(me) !== true) return "没有 HUASHAN_settle 活动（共 " + all.length + " 个）";
            me.level = 4;
            const hidden = ev.check(me) === false;
            me.level = 5;
            return hidden || "武帝以下也看得到";
        } },
    ],
};
