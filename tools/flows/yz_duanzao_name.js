// 铁匠锻造起名：等名字时发别的命令不会被当成名字吞掉（取消起名并照常执行），cancel 能取消，say 才算名字。
"use strict";
const yuanjing = me => { const o = me.find_obj_bypath("st/yuanjing"); return o ? o.count : 0; };
const named = (me, name) => (me.items || []).some(o => o.query_temp && o.query_temp("name") === name);
module.exports = {
    name: "铁匠锻造·起名",
    start: "yz/datiepu",
    player(me) { me.add_obj("st/yuanjing", 20); },
    steps: [
        "duanzao sword",
        { name: "进入等名字状态", check: me => !!me.wait_input || "没有等待输入" },
        "score",
        { name: "发别的命令会取消起名", check: me => !me.wait_input || "仍在等名字" },
        { name: "取消时不扣元晶", check: me => yuanjing(me) === 20 || "元晶 " + yuanjing(me) },
        "duanzao sword",
        "cancel",
        { name: "cancel 取消起名", check: me => !me.wait_input || "仍在等名字" },
        "duanzao sword",
        "say 剑",
        { name: "名字不合格时继续等", check: me => !!me.wait_input || "等待被取消了" },
        "say 试云剑",
        { name: "say 说出的名字锻造成功", check: me => (named(me, "试云剑") && !me.wait_input && yuanjing(me) === 10) || "元晶 " + yuanjing(me) },
    ],
};
