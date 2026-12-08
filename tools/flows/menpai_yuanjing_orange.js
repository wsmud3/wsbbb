// 元晶与门派战橙装：后勤元晶只对长老及以上出现、每次刷新一个、10000 功绩、货单按人分开；
// 门派战掌门替身/长老橙装万分之八、全服每周一件（与襄阳、世界 BOSS 共用名额）。
"use strict";
const guanli = me => me.environment.items.find(o => o.gongji_sell);
const goods = me => guanli(me).on_sell(me) || [];
const yj = me => goods(me).find(o => o.path === "st/yuanjing");
module.exports = {
    name: "后勤元晶·门派战橙装",
    start: "huashan/lianwu",
    player(me) { me.set_temp("sm_level", 3); me.set_temp("gongji", 30000); },
    steps: [
        { name: "护法看不到元晶", check: me => !yj(me) || "护法也能买元晶" },
        { name: "长老：元晶一个、10000 功绩", check: me => {
            guanli(me)._goods_by = {}; me.set_temp("sm_level", 4);
            const y = yj(me);
            return (y && y.count === 1 && y.value === 10000) || "元晶 " + JSON.stringify(y && { count: y.count, value: y.value });
        } },
        { name: "买下后这次刷新就没有了", check: me => {
            WORLD.COMMANDS.buy.enter(me, "1", yj(me).id, guanli(me).id);
            const own = me.find_obj_bypath("st/yuanjing");
            return (own && me.query_temp("gongji", 0) === 20000 && yj(me).count === 0) || "功绩 " + me.query_temp("gongji", 0);
        } },
        { name: "货单按人分开", check: me => {
            const other = { id: "other_player", query_temp: k => (k === "sm_level" ? 4 : 0), set_temp() {}, remove_temp() {}, family: me.family };
            const list = guanli(me).on_sell(other) || [];
            const y = list.find(o => o.path === "st/yuanjing");
            return (y && y.count === 1) || "别人看到的元晶数量 " + (y && y.count);
        } },
        { name: "门派战：替身/长老只有万分之八的橙装，精英以下不出橙装", check: () => {
            const fam = FAMILIES.WUDANG, boss = NPC.CLONE("pub/menpai"), elite = NPC.CLONE("pub/menpai");
            boss.init_from(fam, 4); elite.init_from(fam, 3);
            const bd = boss.drop_list, ed = elite.drop_list;
            if (bd.length !== 1 || bd[0].odds !== 8 || !bd[0].obj.every(p => p.indexOf("eq/lv5/wudang/") === 0)) return "替身掉落 " + JSON.stringify(bd);
            if (ed.some(d => String(d.obj).indexOf("eq/lv5/") === 0)) return "精英会掉橙装";
            return true;
        } },
        { name: "少林兵器路径存在", check: () => {
            const n = NPC.CLONE("pub/menpai"); n.init_from(FAMILIES.SHAOLIN, 1);
            return n.drop_list.every(d => OBJ.CREATE(d.obj)) || JSON.stringify(n.drop_list.map(d => d.obj));
        } },
        { name: "全服每周橙装只放行一件", check: () => {
            WORLD.DATA.remove_temp("orange_week");
            const a = WORLD.DATA.limit_weekly_orange(["eq/lv5/wudang/cloth", "eq/lv4/wudang/cloth"], "测试");
            const b = WORLD.DATA.limit_weekly_orange(["eq/lv5/wudang/head"], "测试");
            WORLD.DATA.remove_temp("orange_week"); WORLD.DATA.remove_temp("orange_week_by");
            return (a.length === 2 && b.length === 0) || JSON.stringify([a, b]);
        } },
    ],
};
