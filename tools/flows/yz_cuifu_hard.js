// 财主家（困难）满完成度流程：击杀看门狗、家丁、管家、崔员外 → 用钥匙开东厢、救丫鬟带到大门
// → 趁崔莺莺还活着问她「东厢」→ 再击败她 → 回东厢搜柜子得小箱子 → cr over 应为 100%。
// 只验流程（defeat 直接击败），不验强度。管家的钥匙是 50% 掉落，没掉时补一把，只为走完后面的步骤。
"use strict";
const strip = s => String(s || "").replace(/<[^>]+>/g, "");
const npc = (me, name) => (me.environment.items || []).find(o => !o.is_player && o.hp > 0 && strip(o.name).includes(name));
// 击败房间里所有名字含 name 的 NPC（主动攻击的可能已被自动反击打死，就跳过）；直接走引擎死亡流程，不验强度
const kill = name => ({ name: "击败" + name, wait: 1000, js: me => {
    for (const o of (me.environment.items || []).slice()) if (!o.is_player && o.hp > 0 && strip(o.name).includes(name)) { o.hp = 0; o.die && o.die(me); }
} });

module.exports = {
    name: "财主家（困难）100%",
    start: "yz/guangchang",
    player(me) { me.set_temp("fb", 5); },
    steps: [
        "setting auto_get 1",
        { cmd: "cr cuifu 1 0", room: "yz/cuifu/caizhu", name: "进入财主家（困难）" },
        kill("狼狗"),
        { cmd: "go north", room: "yz/cuifu/dayuan" },
        kill("家丁"),
        kill("管家"),
        { js: me => { if (!me.find_obj_bypath("sp/yz/yaoshi")) me.add_obj("sp/yz/yaoshi"); }, name: "确认有东厢钥匙" },
        { cmd: "go north", room: "yz/cuifu/houyuan" },
        kill("崔员外"),
        { cmd: "open men", expect: "打开了秘门", name: "用钥匙开东厢" },
        { cmd: "go east", room: "yz/cuifu/dongxiang" },
        { js: me => "ok " + npc(me, "丫鬟").id, expect: "我带你出去", name: "救出丫鬟" },
        { cmd: "search gui", expect: "什么都没发现", name: "这时搜柜子什么也没有" },
        "go west", "go south",
        { cmd: "go south", room: "yz/cuifu/caizhu", name: "把丫鬟带到大门",
          check: me => me.query_temp("fb/cuifu/yahuan") === 2 || "丫鬟剧情没到第 2 步" },
        "go north", "go north",
        { cmd: "go west", room: "yz/cuifu/xixiang" },
        { js: me => "ask " + npc(me, "崔莺莺").id + " about 东厢", expect: "小箱子", name: "问崔莺莺东厢" },
        kill("崔莺莺"),
        "go east",
        { cmd: "go east", room: "yz/cuifu/dongxiang" },
        { cmd: "search gui", expect: "找到一个小箱子", name: "搜柜子得小箱子" },
        { cmd: "cr", expect: ["100%", "将获得经验：1100"], name: "完成度 100%，预览与实得一致" },
        { cmd: "cr over", expect: ["扫荡解锁", "1100点经验"], name: "领奖离开、解锁扫荡，实得 1100" },
    ],
};
