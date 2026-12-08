FAMILY.prototype.init = function () {
    if (!this.def_npcs) return;
    for (let item of this.def_npcs) {
        let rm = ROOM.Get(item[1]);
        if (!rm) throw new Error('房间' + item[1] + "不存在");
        let npc = NPC.CLONE(item[0]);
        if (!npc) throw new Error('npc ' + item[0] + "不存在");
        rm.items.push(npc);
        rm.max_item_count = 100;
        npc.environment = rm;
        if (npc.is(this.boss_path) && !this.boss) {
            this.boss = npc;
        }
        npc.on_died = this.on_npc_die;
        npc.relive = this.on_famnpc_relive;
    }
}
FAMILY.UPDATE_NPC = function (path) {
    for (let key in FAMILIES) {
        let fam = FAMILIES[key];
        if (!fam.def_npcs) continue;
        fam.update_npc(path);
    }
}
FAMILY.prototype.update_npc = function (path) {
    for (let item of this.def_npcs) {
        let spath = item[0];
        if (spath.startsWith(path)) {
            let rm = ROOM.Get(item[1]);
            if (!rm) continue;
            let npc = rm.find_obj_bypath(spath);
            npc.destroy();
            npc = NPC.CREATE(spath, rm);
            if (npc.is(this.boss_path)) {
                this.boss = npc;
            }
            npc.on_died = this.on_npc_die;
            npc.relive = this.on_famnpc_relive;
        }
    }
}
FAMILY.prototype.on_famnpc_relive = function () {
    if (!this.die_room) return;
    this.die_room.item_changed(this, true);
    this.die_room = null;

    if (this.equipment && this.items[0] && !this.equipment[0]) {
        this.equip(this.items[0]);
    }
}
// ── 门派战掉落规则（2026-12-08 用户定）──
// 紫色（精英）：每人每天前 10 次「参与击杀」（打够 3% 伤害）才有掉落，第一次必得一枚圣元碎片（直接进背包）；
//   尸体上的紫装只有击杀者当天还在前 10 次内才会掉（见 pub/menpai 的 query_drop）。
// 橙色（长老、掌门替身）：每天第一次参与击杀得一枚帝珀碎片（直接进背包）；橙装万分之八，受全服每周一件名额限制。
// 领取战利品（武帝及以上，每天一次）：等于补齐当天还没用完的 10 次紫色、3 次橙色（2 长老 1 掌门）的掉落。
FAMILY.PURPLE_DAILY = 10;
FAMILY.ORANGE_DAILY = 3;
FAMILY.battle_participants = function (npc, npc_fam) {
    var out = [];
    if (!npc || !npc.damages || !(npc.sum_damages > 0)) return out;
    for (var id in npc.damages) {
        if (!(npc.damages[id] / npc.sum_damages >= 0.03)) continue;
        var u = WORLD.getUser(id);
        if (!u || !u.family || u.family === npc_fam || u.family.battle_family !== npc_fam.id) continue;
        out.push(u);
    }
    return out;
}
FAMILY.purple_left = function (me) { return Math.max(0, FAMILY.PURPLE_DAILY - me.query_temp("mpz_zi", 0)); }
// 记一次紫色参与击杀；当天第一次发圣元碎片。返回这次是否还在前 10 次内
FAMILY.count_purple = function (me, npc_name) {
    if (FAMILY.purple_left(me) <= 0) return false;
    var n = me.add_temp("mpz_zi", 1, UTIL.diff_time());
    if (n === 1) {
        var sy = me.add_obj("st/sy", 1);
        if (sy) me.notify("<hiz>你参与击杀" + (npc_name || "精英弟子") + "，获得了一枚" + sy.color_name + "！</hiz>");
    }
    return true;
}
FAMILY.give_daily_dipper = function (me, npc_name) {
    var today = new Date().getDate();
    if (me.query_temp("dipper_daily", 0) === today) return false;
    var dp = me.add_obj("st/dp", 1);
    if (!dp) return false;
    me.set_temp("dipper_daily", today);
    me.notify("<hio>你参与击杀" + (npc_name || "门派长老") + "，获得了一枚" + dp.color_name + "！</hio>");
    return true;
}
// 领取战利品：武帝及以上每天一次（门派战结束的活动里，或后勤处补领）
FAMILY.prototype.battle_settle = function (me) {
    if (!me || !me.is_player) return;
    if (!me.family || me.family === FAMILIES.NONE) return me.notify("你没有门派，没有战利品可领。");
    if (me.level < 5) return me.notify("只有武帝及以上的弟子能领取战利品，你可以亲自参加门派战。");
    if (me.query_temp("mpz_claim", 0)) return me.notify("你今天已经领过战利品了。");
    var foes = [];
    for (var k in FAMILIES) { var fm = FAMILIES[k]; if (fm && fm !== me.family && fm.can_battle && fm.npc_skills) foes.push(fm); }
    if (!foes.length) return me.notify("现在没有可领的战利品。");
    var foe = foes.random();
    var purple = FAMILY.purple_left(me), orange = Math.max(0, FAMILY.ORANGE_DAILY - me.query_temp("mpz_cheng", 0));
    var items = [];
    var roll = function (level, times) {
        if (times <= 0) return;
        var npc = NPC.CLONE("pub/menpai");
        if (!npc) return;
        npc.init_from(foe, level);
        for (var i = 0; i < times; i++) items = items.concat(OBJ.create_by_odds(npc.drop_list).filter(function (o) { return !!o; }));
        if (npc.destroy) npc.destroy();
    };
    roll(3, purple);
    roll(4, orange);
    items = WORLD.DATA.limit_weekly_orange(items, "门派战战利品", me);
    if (items.length && me.is_full(items.length)) return me.notify("你的背包空间不够，先腾出" + items.length + "格再来领取。");
    me.set_temp("mpz_claim", 1, UTIL.diff_time());
    me.notify("<hiy>你领取了门派战的战利品。</hiy>");
    for (var pi = 0; pi < purple; pi++) FAMILY.count_purple(me);
    if (orange > 0) me.add_temp("mpz_cheng", orange, UTIL.diff_time());
    FAMILY.give_daily_dipper(me);
    for (var j = 0; j < items.length; j++) {
        var got = me.add_obj(items[j]);
        if (got) me.notify("你获得了" + got.unit_name() + "。");
    }
    if (!purple && !orange) me.notify("你今天已经亲自打满了门派战的掉落次数。");
}

// 门派战门派分（不对玩家显示）：按被杀 NPC 的品级，绿 1、蓝 2、黄 5、紫 10、橙 50、红 100
const BATTLE_SCORES = [0, 1, 2, 5, 10, 50, 100];
FAMILY.BATTLE_SCORES = BATTLE_SCORES;
FAMILY.prototype.on_npc_die = function (me) {
    //这里的this是被击杀的NPC
    var fam = FAMILIES[this.family.id];
    if (!me) return;
    var fam2 = FAMILIES[me.family.id];
    if (!fam || !fam2 || fam == FAMILIES.NONE || fam2 == FAMILIES.NONE) return;

    // During battle between NPC's family and killer's family
    if (fam.battle_family === fam2.id && fam2.battle_family === fam.id) {
        if (fam == fam2) {
            var penalty = this.grade || 1;
            me.notify("<cyn>你残害同门，门派功绩减少" + penalty + "。</cyn>");
            me.add_temp("gongji", -penalty);
        } else {
            var reward = this.grade || 1;
            me.notify("<hiy>你击杀了" + fam.name + "的弟子，门派功绩增加" + reward + "。</hiy>");
            fam2.add_gongji(me, reward);
            // 门派分记到击杀者的门派；个人分另记一份（一小时），供战后结算用
            var pts = BATTLE_SCORES[Math.min(6, Math.max(1, this.grade || 1))];
            fam2.add_score(me, pts);
            me.add_temp("fam_battle_pts", pts, 3600000);
            // 紫色（精英）、橙色（长老、掌门替身）：所有打够 3% 伤害的敌派玩家都算「参与击杀」，碎片直接进背包
            var parts = FAMILY.battle_participants(this, fam);
            for (var pi = 0; pi < parts.length; pi++) {
                var pu = parts[pi];
                if (this.grade === 4) FAMILY.count_purple(pu, this.name);
                else if (this.grade >= 5) {
                    pu.add_temp("mpz_cheng", 1, UTIL.diff_time());
                    FAMILY.give_daily_dipper(pu, this.name);
                }
            }
        }
        return;
    }

    if (fam == fam2) {
        me.notify("<cyn>你残害同门，门派功绩减少。</cyn>");
        me.add_temp("gongji", -1);
        return;
    }

    me.add_temp("killer_" + fam.id, 1, 600000);//十分钟门派仇恨
    me.notify("<red>你击杀了" + fam.name + "的弟子，对方门派在10分钟内可以对你发出追杀令。</red>");

    // 帝珀碎片: daily first 武帝 NPC (grade 5) kill with >3% damage
    if (this.record_damage && this.sum_damages > 0 && this.grade >= 5) {
        var myDmg = (this.damages && this.damages[me.id]) || 0;
        if (myDmg / this.sum_damages > 0.03) {
            var today = new Date().getDate();
            var lastDate = me.query_temp("dipper_daily", 0);
            if (lastDate !== today) {
                me.set_temp("dipper_daily", today);
                var dp = OBJ.CREATE("st/dp");
                if (dp) {
                    me.add_item(dp);
                    me.notify("<HIZ>你对" + this.name + "造成了" + Math.floor(myDmg / this.sum_damages * 100) + "%的伤害，获得了一枚<HIZ>帝珀碎片</HIZ>！</HIZ>");
                }
            }
        }
    }

    if (fam.battle_family || fam2.battle_family) {
        return;
    }
    fam.check_battle(this, me);
}


FAMILY.prototype.check_battle = function (npc, killer, target) {
    // if (!killer) return;
    var to_fam = killer ? killer.family : target;
    if (!to_fam || !to_fam.can_battle || !this.can_battle) return;

    if (this.battle_family || to_fam.battle_family) return;
    if (this.query_temp("battle") ||
        to_fam.query_temp("battle")
        || !this.boss || !to_fam.boss) return;
    this.battle_family = to_fam.id;
    to_fam.battle_family = this.id;
    if (killer) {
        if (npc !== this.boss) {
            this.on_kill(npc, killer);
        } else if (this.first_npc) {
            this.first_npc
                .do_command("chat",
                    killer.family.name + "欺人太甚，门下弟子" + killer.name + "击杀我派" +
                    npc.name + "，" + this.name + "众弟子听令，对" + killer.family.name + "弟子格杀勿论！");
        } else {

        }

        to_fam.on_battle(this);
    }


    this.begin_attack(to_fam);
    to_fam.begin_attack(this);
    npc.send_fam("<hiy>\n你的门派和" + to_fam.name + "的战斗开始了，请回门派防守或者进攻对方门派。\n战斗时间30分钟，时间到时击杀对方弟子更多的一方占得优势。</hiy>");

    to_fam.send("<hiy>\n你的门派和" + this.name + "的战斗开始了，请回门派防守或者进攻对方门派。\n战斗时间30分钟，时间到时击杀对方弟子更多的一方占得优势。</hiy>");


}

FAMILY.prototype.notify_battle_ui = function () {
    this.area.notify_update();
    var jh_cmd = WORLD.COMMANDS["jh"];
    if (!jh_cmd) return;
    if (!jh_cmd.map_json) jh_cmd.getAllMaps();
    var index = -1;
    for (var i = 0; i < jh_cmd.families.length; i++) {
        if (jh_cmd.families[i] === this.area) {
            index = i;
            break;
        }
    }
    if (index < 0) return;
    for (var i = 0; i < WORLD.USERS.length; i++) {
        var user = WORLD.USERS[i];
        if (user.family === this || (this.battle_family && user.family === FAMILIES[this.battle_family])) {
            jh_cmd.return_famdesc(user, index);
        }
    }
};

FAMILY.prototype.begin_attack = function (fam) {

    this.battle_score = 0;
    this.set_temp("battle", 1, 3600000);
    this.call_out(this.battle_over, 30 * 60000, "timeout");

    this.area.rooms[0].create_copy(this.id, 0);

    this.create_guards();
    this.create_npcs();

    this.notify_battle_ui();

    EVENTS.add(this.create_event());
}
FAMILY.prototype.create_event = function (rm) {
    let target_fam = FAMILIES[this.battle_family];
    return {
        id: this.id + "_bat",
        name: "门派战争",
        desc: "你的门派正在和" + target_fam.name + "发生战争，击杀对方弟子会获得丰厚奖励。",
        time: Date.now() + 30 * 60000,
        grade: 2,
        command: "进入战场",
        check: (me) => me.family === this,
        on_command: function (me) {
            me.do_command('goto', 'fam3');
        }
    }
}
FAMILY.prototype.get_room = function (rm) {
    return rm.query_copy(this.id);
}
// 战场里随机一个房间放 NPC：只挑门派地图上的房间（华山绝顶这类隐藏房间也在战场里，但要轻功才上得去，不放 NPC）
FAMILY.prototype.random_battle_room = function () {
    var list = [], map = this.area.map || [];
    for (var i = 0; i < map.length; i++) {
        var base = ROOM.Get(map[i].id), copy = base && this.get_room(base);
        if (copy) list.push(copy);
    }
    return list.random();
}
FAMILY.prototype.create_guards = function () {
    if (!this.boss_guard) return;

    this.non_respawn_npcs = [];

    // Boss (武帝) - in the boss room
    var boss_room = this.get_room(ROOM.Get(this.boss_guard[0]));
    var npc = NPC.CLONE("pub/menpai");
    npc.init_from(this, 4);
    npc.name = this.boss.name;
    npc.desc = this.boss.desc;
    npc.title = "<hio>" + (NPC.GET("pub/menpai")._stripColor(this.boss.title)) + "</hio>";   // 橙色，与品级 5 一致
    npc.age = this.boss.age;
    npc.gender = this.boss.gender;
    if (this.boss_skills2) {
        npc.skills = null;
        npc.skill_map.apply(npc, this.boss_skills2);
        npc.init_skill();
        npc.recount();
    }
    npc.max_hp = npc.hp = npc.max_hp * 1.5;
    npc.max_mp = npc.mp = npc.max_mp * 2;
    npc.record_damage = true;
    npc.sum_damages = 0;
    npc.damages = {};
    npc.grade = 5;
    npc._is_battle_boss = true;
    this.npcs.push(npc);
    this.non_respawn_npcs.push(npc);
    boss_room.item_changed(npc, true);
    this.battle_boss = npc;

    // 2 Elder NPCs (武帝)
    for (var i = 0; i < 2; i++) {
        npc = NPC.CLONE("pub/menpai");
        npc.init_from(this, 4);
        npc.grade = 5;
        npc._is_battle_elder = true;
        var rm = this.get_room(ROOM.Get(this.boss_guard[Math.min(i + 1, this.boss_guard.length - 1)]));
        this.npcs.push(npc);
        this.non_respawn_npcs.push(npc);
        rm.item_changed(npc, true);
    }

    // 4 NPCs (武圣) - non-respawning, random rooms
    for (var i = 0; i < 4; i++) {
        npc = NPC.CLONE("pub/menpai");
        npc.init_from(this, 3);
        npc.grade = 4;
        npc._is_battle_elite = true;
        var rm = this.random_battle_room();
        this.npcs.push(npc);
        this.non_respawn_npcs.push(npc);
        rm.item_changed(npc, true);
    }
}
FAMILY.prototype.remove_npcs = function (npc) {
    this.npcs.remove(npc);
    if (this.battle_boss) {
        this.battle_boss.remove_status("boss");
    }
}
FAMILY.prototype.create_npc = function (level) {
    var npc = NPC.CLONE("pub/menpai");
    npc.init_from(this, level);
    return npc;
}
// let rm = null;
// if (lv === 2 && this.guard_rooms) {
//     rm = ROOM.Get(this.guard_rooms.random());
// }
// if (!rm) rm = this.area.rooms.random();
FAMILY.prototype.create_npcs = function () {
    // Count NPCs by grade (only respawning ones: grade 1-3)
    var grade1 = 0, grade2 = 0, grade3 = 0;
    for (var i = 0; i < this.npcs.length; i++) {
        if (this.npcs[i].grade === 1) grade1++;
        if (this.npcs[i].grade === 2) grade2++;
        if (this.npcs[i].grade === 3) grade3++;
    }

    var maxGrade1 = 12;  // 武士
    var maxGrade2 = 8;   // 武师
    var maxGrade3 = 6;   // 宗师

    for (var i = grade1; i < maxGrade1; i++) {
        var npc = this.create_npc(0);
        npc.grade = 1;
        var rm = this.random_battle_room();
        this.npcs.push(npc);
        rm.item_changed(npc, true);
    }

    for (var i = grade2; i < maxGrade2; i++) {
        var npc = this.create_npc(1);
        npc.grade = 2;
        var rm = this.random_battle_room();
        this.npcs.push(npc);
        rm.item_changed(npc, true);
    }

    for (var i = grade3; i < maxGrade3; i++) {
        var npc = this.create_npc(2);
        npc.grade = 3;
        var rm = this.random_battle_room();
        this.npcs.push(npc);
        rm.item_changed(npc, true);
    }

    // Remove dead NPCs, keep non-respawn ones
    this.npcs = this.npcs.filter(function (n) { return n.hp > 0 || n._is_battle_boss || n._is_battle_elder || n._is_battle_elite; });

    this.respawn_handler = this.call_out(this.create_npcs, 600000);
}
FAMILY.prototype.battle_over = function (suc_type) {
    if (!this.battle_family) return;
    var fam = FAMILIES[this.battle_family];
    if (!fam) return;
    this.battle_family = null;
    if (this.create_handler) clearTimeout(this.create_handler);
    if (this.respawn_handler) clearTimeout(this.respawn_handler);
    for (var i = 0; i < this.npcs.length; i++) {
        if (this.npcs[i].hp > 0) {
            this.npcs[i].send_room("$N急匆匆的走掉了。");
            this.npcs[i].destroy();
        }
    }
    this.npcs.length = 0;
    this.non_respawn_npcs = null;
    if (suc_type == "suc") {
        COMMAND.DO("sys", "" + this.name + "和" + fam.name + "的战斗结束了，" + this.name + "获得了最终胜利，接下来的一小时" + this.name + "所有弟子练功效率提高50%。");

        this.add_battle_status(50);
        EVENTS.add(this.finish_event(50, fam));
    } else if (suc_type == "die") {
        this.send("<hir>由于你的门派掌门被击杀，和" + fam.name + "的战斗失败了。</hir>");
    } else if (suc_type == "fail") {
        this.send("<hir>由于你的门派掌门被击杀，和" + fam.name + "的战斗失败了。</hir>");
    } else {
        if (this.battle_score > fam.battle_score) {
            this.send("<hiy>和" + fam.name + "的战斗结束了，你的门派占得优势，接下来的一小时" + this.name + "所有弟子练功效率提高20%。</hiy>");
            this.add_battle_status(20);
            EVENTS.add(this.finish_event(20, fam));

        } else {
            this.send("<hiy>和" + fam.name + "的战斗结束了，你的门派没有取得优势。</hiy>");
            EVENTS.add(this.finish_event(0, fam));

        }

    }
    if (FAMILIES.SHASHOU.query_temp('ss_target') === this.id) {
        let sc = 0;
        if (suc_type === 'suc') sc = 0;
        else if (suc_type === 'fail') sc = 50;
        else sc = this.battle_score > fam.battle_score ? 0 : 20;
        EVENTS.remove(FAMILIES.SHASHOU.id + "_bat");
        EVENTS.add(FAMILIES.SHASHOU.finish_event(sc, this));
        FAMILIES.SHASHOU.remove_temp('ss_target');
        if (sc > 0) {
            FAMILIES.SHASHOU.add_battle_status(sc);
            FAMILIES.SHASHOU.send("<hiy>和"
                + this.name + "的战斗结束了，你的门派占得优势，接下来的一小时所有弟子练功效率提高" + sc + "%。</hiy>");
        } else {
            FAMILIES.SHASHOU.send("<hiy>和"
                + this.name + "的战斗结束了，你的门派没有取得优势。</hiy>");
        }


    }
    if (this.battle_boss)
        this.battle_boss.destroy();
    this.battle_boss = null;
    this.notify_battle_ui();
    this.call_out(this.clear_room, 300000);
    EVENTS.remove(this.id + "_bat");
}

FAMILY.prototype.clear_room = function () {
    const rm = this.area.rooms[0];
    rm.clear_by_area(rm.parent, this.id);
}

FAMILY.prototype.finish_event = function (suc, target_fam) {
    let msg = suc > 0 ? "你的门派占得优势，所有弟子获得鼓舞，练功效率+" +
        suc + "%。" : "你的门派没有取得优势。";
    return {
        id: this.id + "_settle",
        name: "门派战争",
        desc: "你的门派和" + target_fam.name + "战斗结束了，" + msg,
        time: this.temp["battle"].e,
        grade: 2,
        command: "领取战利品",
        check: (me) => me.family === this && me.level >= 5,   // 战利品只给武帝及以上；武帝以下要拿战利品只能亲自参战
        on_command: (me) => {
            // if (!suc) return me.send('你所在的门派没有在战争中取得优势，请再接再厉。');
            this.battle_settle(me)
        }
    }
}




FAMILY.prototype.add_battle_status = function (t) {
    this.battle_gift = t;
    this.add_temp("lianxi_per", t, 3600000);
    this.add_temp("study_per", t, 3600000);
    this.add_temp("dazuo_per", t, 3600000);

}
FAMILY.prototype.on_login = function (me) {
    if (this.first_npc && me.id == this.first_npc.userid) {
        if (!this.is_init_first)
            this.init_dadizi(this.first_npc, me);
        this.send('{type:"msg",ch:"fam",content:"' + this.first_npc.title + me.name + '上线了。",uid:0,name:"",fam:"' + this.name + '"}');
    }
}
FAMILY.prototype.set_dadizi = function (id, name) {
    this.tops = {};

    if (this.boss)
        this.boss.do_command("fam", '本门弟子' + name + '表现突出，提升为' + this.top_name + '。');

    this.is_init_first = false;
    WORLD.DATA.set_temp(this.id + "_top", id);
    WORLD.DATA.set_temp(this.id + "_top_name", name);
    if (this.first_npc) {
        // 首席 NPC 在副本影子房间里，或者还没放进房间（刚克隆出来）时，到门派配置的房间里找正身
        var env = this.first_npc.environment;
        if (!env || env.is_shadow) {
            var dpath = 'pub/dadizi#' + this.id, rpath = env && env.path;
            if (!rpath && this.def_npcs) for (var di = 0; di < this.def_npcs.length; di++) if (this.def_npcs[di][0] === dpath) rpath = this.def_npcs[di][1];
            var rm = rpath && ROOM.Get(rpath);
            var npc = rm && rm.find_obj_bypath(dpath);
            if (npc) {
                this.first_npc = npc;
            } else {
                this.first_npc = null;
                return;
            }
        }
        this.init_dadizi(this.first_npc, WORLD.getUser(id));
        this.area.notify_update();
    }
}
FAMILY.prototype.init_dadizi = function (npc, me) {
    this.first_npc = npc;
    npc.name = WORLD.DATA.query_temp(this.id + "_top_name") || this.top_name;
    npc.title = this.top_name;
    npc.userid = WORLD.DATA.query_temp(this.id + "_top");
    if (!me) return;
    npc.level = me.level;
    var copy_prop = ["str", "con", "dex", "int", "gender", "max_mp", "exp", "pot", "kar", "per"
        , "name", "skills", "hp", "max_hp", "mp"];
    for (var i = 0; i < copy_prop.length; i++) {
        npc[copy_prop[i]] = me[copy_prop[i]];
    }
    // max_mp 里含装备/状态叠加的 prop.max_mp，镜像随后 init() 会把装备再加一遍，所以只复制基础值
    npc.max_mp = (me.max_mp || 0) - (me.query_prop ? me.query_prop("max_mp") : 0);
    npc.equipment = [];
    if (me.equipment) {
        var eqs = me.equipment;
        for (var i = 0; i < eqs.length; i++) {
            if (!eqs[i]) continue;
            var obj = eqs[i].clone(me);
            npc.equipment[obj.eq_type] = obj;
        }
    }
    var dadizi_hp = (me.max_hp || 0) * 2;
    npc.max_hp = npc.hp = dadizi_hp;
    npc.age = me.query_age();
    npc.soft_cap_props = true; // 镜像按玩家规则折算软上限
    npc.clear_prop();
    npc.init();
    npc.recount();
    // init() 会把装备 max_hp 再加一遍，按「本人 max_hp × 2」还原
    if (dadizi_hp > 0) npc.max_hp = npc.hp = dadizi_hp;
    npc.auto_skills = null;
    npc.environment && npc.environment.item_changed(npc, true);
    this.is_init_first = true;
    this.first_npc_exp = npc.exp;
}
FAMILY.prototype.send_channel = function (me, msg) {

    var msg = '{type:"msg",ch:"fam",content:"' + msg + '",fam:"' + this.name + '", name:"' + (me ? me.name : "门派管理") + '" }';
    this.send(msg);
}
FAMILY.SAVE = function () {
    var obj = {};
    for (var key in FAMILIES) {
        var fam = FAMILIES[key];
        if (fam.tops) {
            obj[key + "_tops"] = fam.tops;
        }
        obj.temp = fam.temp;
    }
    return JSON.stringify(obj);
}
FAMILY.LOAD = function (str) {
    var obj = JSON.toObject(str);
    if (!obj) return;
    for (var key in FAMILIES) {
        var fam = FAMILIES[key];
        if (obj[key + "_tops"]) {
            fam.tops = obj[key + "_tops"];
        }
        fam.temp = obj.temp;

    }
}

const TITLES = ['入门弟子', '弟子', '执事', '护法', '长老', '供奉'];

FAMILY.prototype.query_task_title = function (me) {
    let level = me.query_temp('sm_level', 0);
    return me.family.name + TITLES[level];
}

FAMILY.prototype.query_job_title = function (level) {
    return TITLES[level];
}

