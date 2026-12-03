this.inherits(ROOM);
this.name = "重剑殿";
this.desc = "第三座剑冢。一柄通体漆黑的玄铁重剑直直插入巨石之中，剑身粗厚无刃，与其说是剑不如说是一块巨大的铁尺。重剑散发出沉重的压迫感，空气都为之凝滞。重剑之后，一道巨大的石门封住去路，门上有一个暗红色的<span cmd='look jz_xueyin'>掌印</span>凹槽，凹槽边缘凝着早已干涸的血迹。";
this.exits = { "south": "jz/zhongjianqian", "north": "jz/xuantie" };
this.no_fight = true;

// 机关【重剑负山】：以掌按住血印、以鲜血为引（耗去三成气血）即开石门。不影响化身强弱；
// 进入试炼后双方都「沉重」，出招时间固定 4 秒（见 zhenyi.js 第三关配置与 zhenyi_trial.js）。
var PZ_KEY = "jz", PZ_ID = 3, COST = 30;

function press(me) {
    if (WORLD.ZHENYI.puzzle_solved(me, WORLD.ZHENYI.find_by_key(PZ_KEY), PZ_ID)) return me.notify("石门早已为你敞开。");
    if (me.hp <= Math.floor(me.max_hp * COST / 100)) return me.notify("你气血虚浮，按上去只怕要被石门吸干，还是先调息一番吧。");
    me.damage2(Math.floor(me.max_hp * COST / 100));
    me.notify("<hig>你将手掌按入血印，掌心一痛，鲜血顺着凹槽缓缓流入石门。只听轰隆一声，石门向两侧缓缓移开，门后重剑剑意扑面而来，压得你脚下一沉。</hig>");
    return WORLD.ZHENYI.solve_puzzle(me, PZ_KEY, PZ_ID);
}
this.set_item("jz_xueyin", "掌印", "石门上一个暗红色的掌印凹槽，大小与常人手掌相仿。凹槽中刻着细密的血槽，一路通向门缝深处。", [
    ["jz_press", "以掌按印", press]
]);

// 物件命令包一层：处理完返回 true（press 的提前返回是 undefined，引擎会再回一句「什么？」）；不设名字，不出现在动作栏
this.add_action("jz_press", null, function (me) { press(me); return true; });

this.on_leave = function (me, dir) {
    return WORLD.ZHENYI ? WORLD.ZHENYI.puzzle_gate(me, PZ_KEY, PZ_ID, dir) : true;
};
