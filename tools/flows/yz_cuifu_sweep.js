// 财主家扫荡：小箱子只在困难扫荡出，每天前 5 次各一个；普通扫荡不出。
// 每次单扫一条命令（连扫走 call_interval 定时器，这里只验次数上限）。
"use strict";
const boxes = me => (me.items || []).filter(o => o.path && o.path.startsWith("sp/yz/box1")).reduce((n, o) => n + (o.count || 1), 0);
const sweep = (diff, n) => Array.from({ length: n }, () => "cr cuifu " + diff + " 1");
module.exports = {
    name: "财主家扫荡·小箱子",
    start: "yz/guangchang",
    player(me) {
        me.set_temp("fb", 5); me.set_temp("fb_sao0", 5); me.set_temp("fb_sao1", 5);
        me.add_obj("cash/saodang", 20);
    },
    steps: [
        ...sweep(0, 3),
        { name: "普通扫荡 3 次不出小箱子", check: me => boxes(me) === 0 || "得了 " + boxes(me) },
        ...sweep(1, 7),
        { name: "困难扫荡 7 次只出 5 个", check: me => boxes(me) === 5 || "得了 " + boxes(me) },
        { name: "扫荡符和精力确实消耗了 10 次", check: me => {
            const fu = me.find_obj_bypath("cash/saodang");
            return (fu && fu.count === 10) || "扫荡符剩 " + (fu && fu.count);
        } },
    ],
};
