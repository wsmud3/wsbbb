// 剑魔独孤求败专用（剑冢第五关）：劈石破玉拳·剑魔版，只装拳脚位。
// 劈石：击中后对方防御降低 50%；破玉：150% 伤害。手中持剑也能施展（按拳脚结算，no_weapon）。
// 怪物门派，不进随机残页池，玩家学不到。
this.inherits(SKILL);
this.name = "劈石破玉拳";
this.id = "jm_poyuquan";
this.grade = 6;
this.family = FAMILIES.MONSTER;
this.desc = "剑魔独孤求败随手化用的华山拳法，左手持剑，右拳劈石破玉，剑拳之间毫无窒碍。";
this.attack_actions = [
    "$N左手长剑虚引，右拳却已无声无息地递到$n的$l",
    "$N剑势一收，变剑为拳，一记「石破天惊」直捣$n的$l",
    "$N身形微侧，拳风沉雄，似劈山开石一般砸向$n的$l",
    "$N拳出如电，指节上隐隐泛着紫气，正中$n剑招的空隙"
];
this.can_enables = ["unarmed"];
this.learn_condition = { skill: { unarmed: 99999 } };
this.query_enable_prop = function (lv) {
    return {
        unarmed: {
            gj: parseInt(lv * 1.5) + 20,
            mz: parseInt(lv * 1.5) + 10,
            str: parseInt(lv * 250 / 1000),
            dex: parseInt(lv * 250 / 1000)
        }
    };
};

var PISHI_TIME = 10000;
this.pfm = {
    pishi: {
        name: "劈石",
        distime: 38000,
        enable_skill: "unarmed",
        mp: 20,
        use: function (me, target, lv) {
            var sh = me.do_attack({
                target: target,
                no_weapon: true,
                attack_msg: "<HIY>$N右拳高举，拳上紫气缭绕，一式「劈石」如开山巨斧般向$n当胸劈落！</HIY>",
                miss_msg: "<hic>$n急忙闪身，拳风擦着衣襟掠过。</hic>",
                parry_msg: "<hic>$n奋力架开，双臂却被震得隐隐发麻。</hic>"
            });
            if (sh > 0 && target.hp > 0) {
                target.add_status({
                    id: "jm_pishi",
                    name: "劈石",
                    desc: "护体真气被一拳劈散，防御降低50%",
                    duration: PISHI_TIME,
                    downside: true,
                    override: 2,
                    prop: { fy_per: -50 },
                    start_msg: "<hir>$N只觉护体真气被这一拳劈得七零八落，周身空门大露！</hir>",
                    finish_msg: "$N的护体真气渐渐重新凝聚。"
                }, me);
            }
            me.end_attack(target);
        },
        query_desc: function (me, lv) {
            return "开山劈石的一拳，击中后对方" + (PISHI_TIME / 1000) + "秒内防御降低50%。";
        }
    },
    poyu: {
        name: "破玉",
        distime: 16000,
        enable_skill: "unarmed",
        mp: 20,
        use: function (me, target, lv) {
            me.do_attack({
                target: target,
                no_weapon: true,
                gj: Math.floor(me.gj * 1.5),
                attack_msg: "<HIY>$N大喝一声，握紧的拳头蒙上一层淡淡的紫色雾气，一式「破玉」闪电般重重击向$n！</HIY>",
                damage_msg: "<hir>这一拳如重锤碎玉，$n被砸得倒退数步，口角溢出血来！</hir>",
                miss_msg: "<hic>可是$n奋力闪避，硬生生躲开了这一拳。</hic>",
                parry_msg: "<hic>可是$n奋力招架，硬生生挡开了这一拳。</hic>"
            });
            me.end_attack(target);
        },
        query_desc: function (me, lv) {
            return "凝聚紫霞真气奋力一拳，造成150%攻击力的伤害。";
        }
    }
};
