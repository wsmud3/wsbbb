// 华山剑冢流程：从长廊走进利剑阁，按剑格玉雕叩对石壁，开启并击败利剑化身，往深处走。
// 只验流程（化身用 defeat 直接击败），强度由 tools/zhenyi_sim/sim.js 模拟。
"use strict";
const JADE = { 苍龙: "east", 猛虎: "west", 朱雀: "south", 玄武: "north" };
const WRONG = { east: "west", west: "east", south: "north", north: "south" };
function jadeDir(ctx) {
    const m = ctx.text().match(/雕作[^，]*?(苍龙|猛虎|朱雀|玄武)/);
    if (!m) throw new Error("看不出剑格上雕的是什么");
    return JADE[m[1]];
}

module.exports = {
    name: "华山剑冢·利剑阁",
    family: "HUASHAN", realm: 5,
    start: "jz/changlang",
    steps: [
        { cmd: "go north", room: "jz/lijiange", name: "进入利剑阁" },
        { cmd: "go north", room: "jz/lijiange", expect: "须先参透此处的机关", name: "机关未解，北面过不去" },
        { cmd: "look jz_lijian", expect: "剑格上嵌着", name: "点「利剑」看玉雕",
          check: (me, ctx) => { ctx.vars.dir = jadeDir(ctx); } },
        { js: (me, ctx) => "jz_knock jz_wall_" + WRONG[ctx.vars.dir], expect: "将你逼退", name: "叩错石壁被逼退" },
        { cmd: "look jz_lijian", expect: "剑格上嵌着", name: "玉雕换了，再看一次",
          check: (me, ctx) => { ctx.vars.dir = jadeDir(ctx); } },
        { js: (me, ctx) => "jz_knock jz_wall_" + ctx.vars.dir, expect: "剑气向两侧分开", name: "叩对石壁，机关解开" },
        { cmd: "go north", expect: "不击败它便过不去", name: "化身拦路，出现开启试炼按钮" },
        { click: "开启试炼", wait: 3000, name: "开启利剑试炼",
          check: me => !!me.query_temp("zy_trial_active", "") || "试炼没有开启" },
        { defeat: true, name: "击败利剑化身" },
        { until: me => !me.query_temp("zy_trial_active", ""), timeout: 60, name: "试炼结束、离场",
          check: (me, ctx) => ctx.WORLD.ZHENYI.stage_cleared(me, "jz", 1) || "第一关没有记为通过" },
        { cmd: "go north", room: "jz/lijiantai", name: "北面放行，走到利剑台" },
    ],
};
