// 剑魔独孤求败专用（剑冢第五关）：孤峰绝影，只装轻功位。
// 取「孤立绝顶、四顾无人」之意：身法看似不闪不避，敌招到时人已不在原处。
// 绝招「绝影」：一段时间内躲闪翻倍（不带反击：剑魔有独孤剑诀，出手频率已够高）。
// 怪物门派，不进随机残页池，玩家学不到。
this.inherits(SKILL);
this.name = "孤峰绝影";
this.id = "jm_gufengjueying";
this.grade = 6;
this.family = FAMILIES.MONSTER;
this.desc = "剑魔独孤求败纵横天下数十载，独上孤峰而四顾无人。身法亦如其人——孤影一道，来去无踪，天下竟无一人能沾其衣角。";
this.dodge_actions = [
    "$n负手而立，似乎全然不避，$N这一招却不知怎地落在了空处。",
    "$n只一侧身，衣袂飘飘，$N的攻势便从身前一寸处堪堪掠过。",
    "$n身形一晃，人已在三尺之外，仿佛从来便站在那里。",
    "$N眼前一花，只见$n孤影一闪，竟已立在自己身后。",
    "$n足下未动，上身微微一仰，$N这一招擦着鼻尖落了空。",
    "$n如孤鸿掠水，轻轻一点，便飘出了$N的攻击之外。"
];
this.can_enables = ["dodge"];
this.learn_condition = { skill: { dodge: 99999 } };
this.query_enable_prop = function (lv) {
    return {
        dodge: {
            ds: lv * 2 + 10,
            dex: parseInt(lv * 250 / 1000),
            desc: "孤影一道，来去无踪。"
        }
    };
};
this.query_dodge_action = function () {
    return this.dodge_actions[Math.floor(Math.random() * this.dodge_actions.length)];
};

var JUEYING_TIME = 10000;
this.pfm = {
    jueying: {
        name: "绝影",
        distime: 30000,
        enable_skill: "dodge",
        mp: 20,
        release_time: 0,
        use: function (me, target, lv) {
            me.send_room("<hiw>$N仰天一声长啸，啸声中满是寂寥。身形随即一淡，化作一道孤影，在场中倏忽来去，再也看不清真身所在！</hiw>", target);
            me.add_status({
                id: "jm_jueying",
                name: "绝影",
                desc: "孤影来去无踪，躲闪翻倍",
                duration: JUEYING_TIME,
                override: 2,
                prop: { ds_per: 100 },
                finish_msg: "$N的身形渐渐清晰起来。"
            });
        },
        query_desc: function (me, lv) {
            return "孤影来去无踪，" + (JUEYING_TIME / 1000) + "秒内躲闪翻倍。";
        }
    }
};
