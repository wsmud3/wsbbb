// 剑魔独孤求败专用（剑冢第五关）：紫霞神功·剑魔版，只装内功位。绝招「无剑」：终伤 +70%、攻击 +50%、免疫控制。
// 怪物门派，不进随机残页池，玩家学不到。
this.inherits(SKILL);
this.name = "紫霞神功";
this.id = "jm_zixiashengong";
this.grade = 6;
this.family = FAMILIES.MONSTER;
this.force_rad = 0.7;
this.desc = "剑魔独孤求败的内功根基，紫气流转之间，手中有剑无剑已无分别。";
this.can_enables = ["force"];
this.learn_condition = { skill: { force: 99999 } };
this.query_enable_prop = function (lv) {
    return {
        force: {
            gj: parseInt(lv * 1.6) + 10,
            mz: parseInt(lv * 1.5) + 10,
            add_sh_per: 4,
            limit_mp: lv * 160,
            desc: "唯一：将你内力的70%转化为气血"
        }
    };
};

var WUJIAN_TIME = 20000;
this.pfm = {
    wujian: {
        name: "无剑",
        distime: 40000,
        enable_skill: "force",
        mp: 20,
        release_time: 0,
        use: function (me, target, lv) {
            me.send_room("<him>$N长吸一口气，周身紫气氤氲而起。手中长剑犹在，剑意却已不在剑上——草木竹石，一指一掌，无一不是剑！</him>", target);
            me.add_status({
                id: "jm_wujian",
                name: "无剑",
                desc: "心中无剑，处处皆剑：最终伤害提高70%，攻击提高50%，免疫控制",
                duration: WUJIAN_TIME,
                override: 2,
                prop: { add_sh_per: 70, gj_per: 50, ig_control: 1 },
                finish_msg: "$N身周紫气渐渐敛去。"
            });
        },
        query_desc: function (me, lv) {
            return "心中无剑，处处皆剑。" + (WUJIAN_TIME / 1000) + "秒内最终伤害提高70%，攻击提高50%，免疫控制。";
        }
    }
};
