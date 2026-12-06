// 财主家（困难）满完成度流程：击杀看门狗、家丁、管家、崔员外 → 用钥匙开东厢、救丫鬟带到大门
// → 趁崔莺莺还活着问她「东厢」→ 再击败她 → 回东厢搜柜子得小箱子 → cr over 应为 100%。
// 连打两次：第二次验证小箱子仍加分（原先每人只第一次加），并模拟「进门没杀狗、带丫鬟回大门时狗被丫鬟打死」，这只狗的分要记给玩家。
// 只验流程（defeat 直接击败），不验强度。管家的钥匙是 50% 掉落，没掉时补一把，只为走完后面的步骤。
"use strict";
const strip = s => String(s || "").replace(/<[^>]+>/g, "");
const npc = (me, name) => (me.environment.items || []).find(o => !o.is_player && o.hp > 0 && strip(o.name).includes(name));
// 击败房间里所有名字含 name 的 NPC（主动攻击的可能已被自动反击打死，就跳过）；直接走引擎死亡流程，不验强度
const kill = name => ({ name: "击败" + name, wait: 1000, js: me => {
    for (const o of (me.environment.items || []).slice()) if (!o.is_player && o.hp > 0 && strip(o.name).includes(name)) { o.hp = 0; o.die && o.die(me); }
} });

// 一次完整的副本。second：第二次进门留一只狗不杀，到大门时让丫鬟把它打死
const run = second => [
    { cmd: "cr cuifu 1 0", room: "yz/cuifu/caizhu", name: (second ? "第二次" : "") + "进入财主家（困难）" },
    second
        ? { name: "杀一只狼狗，另一只先放着", wait: 0, js: (me, ctx) => {
            const dogs = me.environment.items.filter(o => !o.is_player && o.hp > 0 && strip(o.name).includes("狼狗"));
            if (dogs.length < 2) throw new Error("大门应有两只狼狗，现在 " + dogs.length + " 只");
            dogs[0].hp = 0; dogs[0].die(me);
            const d = ctx.vars.dog = dogs[1];
            d.end_fight && d.end_fight(); me.end_fight && me.end_fight();
        } }
        : kill("狼狗"),
    { cmd: "go north", room: "yz/cuifu/dayuan" },
    kill("家丁"),
    kill("管家"),
    { js: me => { if (!me.find_obj_bypath("sp/yz/yaoshi")) me.add_obj("sp/yz/yaoshi"); }, name: "确认有东厢钥匙" },
    { cmd: "go north", room: "yz/cuifu/houyuan" },
    kill("崔员外"),
    { cmd: "open men", expect: "打开了秘门", name: "用钥匙开东厢" },
    { cmd: "go east", room: "yz/cuifu/dongxiang", expect: "一个丫鬟被绳子绑着", name: "东厢：丫鬟被绑着" },
    { js: me => "ok " + npc(me, "丫鬟").id, expect: "我带你出去", name: "救出丫鬟" },
    "go west",
    { cmd: "go east", room: "yz/cuifu/dongxiang", expect: "已经被人救走", name: "走回东厢，描述已改成丫鬟被救走" },
    { cmd: "search gui", expect: "什么都没发现", name: "这时搜柜子什么也没有" },
    "go west", "go south",
    second
        ? { name: "带丫鬟到大门，留着的狼狗被丫鬟打死", wait: 0, js: (me, ctx) => {
            ctx.vars.before = me.query_fbscore();
            me.command("go south");
            const maid = npc(me, "丫鬟"), dog = ctx.vars.dog;
            if (!maid) throw new Error("大门没有丫鬟");
            if (!(dog.hp > 0)) throw new Error("留着的狼狗已经死了");
            dog.hp = 0; dog.die(maid);
          },
          check: (me, ctx) => (me.query_temp("fb/cuifu/yahuan") === 2 && me.query_fbscore() - ctx.vars.before === 25)
            || "带到大门 20 + 丫鬟打死狼狗 5 应加 25 分，实际加 " + (me.query_fbscore() - ctx.vars.before) }
        : { cmd: "go south", room: "yz/cuifu/caizhu", name: "把丫鬟带到大门",
            check: me => me.query_temp("fb/cuifu/yahuan") === 2 || "丫鬟剧情没到第 2 步" },
    "go north", "go north",
    { cmd: "go west", room: "yz/cuifu/xixiang" },
    { js: me => "ask " + npc(me, "崔莺莺").id + " about 东厢", expect: "小箱子", name: "问崔莺莺东厢" },
    kill("崔莺莺"),
    "go east",
    { cmd: "go east", room: "yz/cuifu/dongxiang" },
    { cmd: "search gui", expect: ["找到一个小箱子", "得到了一个"], name: "搜柜子得小箱子" },
    { cmd: "cr", expect: ["100%", "将获得经验：1100"], name: "完成度 100%，预览与实得一致" },
    { cmd: "cr over", expect: "1100点经验", name: "领奖离开，实得 1100" },
];

module.exports = {
    name: "财主家（困难）100%",
    start: "yz/guangchang",
    player(me) { me.set_temp("fb", 5); },
    steps: [
        "setting auto_get 1",
        ...run(false),
        ...run(true),
    ],
};
