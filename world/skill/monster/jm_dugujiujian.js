// 剑魔独孤求败专用（剑冢第五关）：独孤九剑·剑魔版，可理解为第三阶。只装招架位。
// 绝招：必中的「破气」（打落兵刃并忙乱）、进阶版「破字诀」（8 秒招架翻倍、招架成功强力反击）。
// 怪物门派，不进随机残页池，玩家学不到。
this.inherits(SKILL);
this.name = "独孤九剑";
this.id = "jm_dugujiujian";
this.grade = 6;
this.family = FAMILIES.MONSTER;
this.desc = "剑魔独孤求败晚年所悟的独孤九剑，已不拘招式，一眼便看穿天下武学的破绽。";
this.parry_actions = [
    "$n剑尖轻点，正落在$N来招最难回护之处，$N的攻势顿时散了。",
    "$n手中长剑随意一摆，$N只觉自己这一招处处受制，竟不得不半途收回。",
    "$n看也不看，反手一剑指向$N的破绽，$N大骇之下急忙变招，攻势已消于无形。",
    "$n剑势未动，剑意先至，$N这一招递到一半便被逼了回去。",
    "$n以无招破有招，信手一剑封住$N的去路，$N的攻击尽数落空。"
];
this.can_enables = ["parry"];
this.learn_condition = { skill: { parry: 99999 } };
this.query_enable_prop = function (lv) {
    return {
        parry: {
            add_sh_per: 10,
            zj: lv * 3 + 10,
            str: parseInt(lv * 250 / 1000),
            desc: "以无招破有招，招架之中处处是后着。"
        }
    };
};

var POQI_BUSY = 10000;
this.pfm = {
    poqi: {
        // 破气：必中（不判命中、不可闪避招架），打落对方兵刃并使其忙乱；兵刃不可卸下者（如无剑）只受忙乱
        name: "破气",
        distime: 30000,
        enable_skill: "parry",
        mp: 20,
        use: function (me, target, lv) {
            if (!target || target.hp <= 0) return;
            var weap = target.query_weapon && target.query_weapon();
            me.send_room("<hib>$N剑尖一颤，独孤九剑「破气式」后发先至，不偏不倚点在$n握兵刃的腕上气门！</hib>", target);
            if (weap && weap.weapon_type !== WEAPON_TYPE.NONE && !target.weapon_locked()) {
                me.send_room("<hir>$n只觉半边身子一麻，手中$i再也把持不住，铮的一声脱手飞出！</hir>", target);
                target.unequip(weap, true, 12000);
            }
            target.add_status({
                id: "busy",
                is_busy: true,
                name: "忙乱",
                downside: true,
                desc: "气门受制，手忙脚乱，无法攻击、招架",
                duration: POQI_BUSY
            }, me);
        },
        query_desc: function (me, lv) {
            return "独孤九剑之破气式，必中，打落对方兵刃并使其忙乱" + (POQI_BUSY / 1000) + "秒。";
        }
    },
    pojian: {
        // 破字诀（同进阶版）：8 秒内招架翻倍，招架成功后立即强力反击（1.5 倍攻击；反击由状态回调发起，引擎保证不会连锁）
        name: "破字诀",
        distime: 30000,
        enable_skill: "parry",
        mp: 20,
        release_time: 0,
        use: function (me, target, lv) {
            me.send_room("<HIC>$N剑尖斜指，默运独孤九剑之「破字诀」——天下武功，无招不破！周身剑意绵密如网，静待对方出手。</HIC>", target);
            me.add_status({
                id: "dugu_pozi",
                name: "破字诀",
                desc: "招架大幅提高，招架成功后立即强力反击",
                duration: 8000,
                override: 2,
                prop: { zj_per: 100 },
                on_parry_success: function (owner, attacker) {
                    if (!attacker || attacker.hp <= 0 || owner.hp <= 0) return;
                    owner.do_attack({ target: attacker, gj: Math.floor(owner.gj * 1.5), attack_msg: "<HIC>$N看破来招，剑随意转，一剑直刺$n招式的破绽所在！</HIC>" });
                    owner.end_attack(attacker);
                }
            });
        },
        query_desc: function (me, lv) {
            return "天下武功，无招不破，8秒内大幅增加招架几率，招架成功后立即强力反击。";
        }
    }
};
