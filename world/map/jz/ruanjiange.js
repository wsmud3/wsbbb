this.inherits(ROOM);
this.name = "软剑阁";
this.desc = "第二座剑冢。一柄<span cmd='look jz_ruanjian'>紫薇软剑</span>横放石台之上，剑身柔软如绸，在没有风的洞中却自行颤动不休，发出嗡嗡剑鸣。石台前的地面铺着九块青石砖，合成一座九宫，砖上各刻独孤九剑的一式：北首一排是<span cmd='look jz_brick_0'>总诀式</span>、<span cmd='look jz_brick_1'>破剑式</span>、<span cmd='look jz_brick_2'>破刀式</span>，当中一排是<span cmd='look jz_brick_3'>破枪式</span>、<span cmd='look jz_brick_4'>破鞭式</span>、<span cmd='look jz_brick_5'>破索式</span>，南首一排是<span cmd='look jz_brick_6'>破掌式</span>、<span cmd='look jz_brick_7'>破箭式</span>、<span cmd='look jz_brick_8'>破气式</span>。";
this.exits = { "south": "jz/jianhen", "north": "jz/ruanjiantai" };
this.no_fight = true;

// 机关【软剑回环】（古墓式解谜）：点描述里的「紫薇软剑」，剑身颤动幻出五段来袭的幻影，
// 须按先后踏上破解该路功夫的那一式。幻影只写兵刃与来势（鬼头刀、红缨枪、绳镖……），不直接点出式名，须读懂。
// 序列与进度按玩家保存；踏错为剑意反噬、重新出题。
var PZ_KEY = "jz", PZ_ID = 2, STEPS = 5;
var BRICKS = ["总诀式", "破剑式", "破刀式", "破枪式", "破鞭式", "破索式", "破掌式", "破箭式", "破气式"];
// 每一式对应的来袭幻影（随机取一句），与 BRICKS 下标一一对应
var PHANTOMS = [
    ["一道幻影手中空无一物，招式却变幻无端、无迹可寻", "一道幻影周身破绽百出，却又处处是后着，叫人无从下手"],
    ["一道幻影挺着长剑，剑尖颤出点点寒星直刺而来", "一道幻影青锋出鞘，一剑横削，剑光如匹练"],
    ["一道幻影抡起鬼头大刀，当头劈落，刀风呼啸", "一道幻影单刀斜斩，刀光如雪，卷向腰胁"],
    ["一道幻影抖开红缨长枪，枪花朵朵，直扎心窝", "一道幻影挺枪疾刺，枪杆嗡鸣，势如毒蟒出洞"],
    ["一道幻影甩开一条钢鞭，鞭梢啪的一声卷向咽喉", "一道幻影软鞭盘旋，忽长忽短，缠向手腕"],
    ["一道幻影掷出一枚绳镖，长绳一抖，镖头倏然转向", "一道幻影抛出一条飞爪长索，索头如灵蛇回旋"],
    ["一道幻影欺身而上，一记肉掌拍向胸口，掌风扑面", "一道幻影双掌翻飞，掌影重重，封住上下三路"],
    ["一道幻影远远张弓，羽箭破空而至，嗖嗖有声", "一道幻影扣动机括，三枚弩矢呈品字形激射而来"],
    ["一道幻影并不近身，隔空一股无形内劲汹涌推来", "一道幻影吐纳之间，真气鼓荡，劲风未至已压得人喘不过气"]
];
var ORDER = ["先是", "继而", "紧接着", "又见", "最后"];

function solved(me) { return WORLD.ZHENYI.puzzle_solved(me, WORLD.ZHENYI.find_by_key(PZ_KEY), PZ_ID); }
function newSeq(me) {
    var pool = [0, 1, 2, 3, 4, 5, 6, 7, 8], seq = [], pick = [];
    for (var i = 0; i < STEPS; i++) {
        seq.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
        pick.push(Math.floor(Math.random() * 2));
    }
    me.set_temp("zy_pzs_jz_2", seq.join(","), 3600000);
    me.set_temp("zy_pzp_jz_2", pick.join(","), 3600000);
    me.set_temp("zy_pzstep_jz_2", 0, 3600000);
    return seq;
}
function seqOf(me) {
    var raw = me.query_temp("zy_pzs_jz_2", "");
    return raw ? raw.split(",").map(function (x) { return parseInt(x); }) : null;
}

// 紫薇软剑：五段幻影按玩家显示
var sword = this.set_item("jz_ruanjian", "紫薇软剑", "", null);
sword.query_desc = function (player) {
    if (solved(player)) return JSON.stringify({ type: "item", desc: "紫薇软剑静静横卧，不再颤动。" });
    var seq = seqOf(player) || newSeq(player);
    var pick = String(player.query_temp("zy_pzp_jz_2", "")).split(",").map(function (x) { return parseInt(x) || 0; });
    var lines = seq.map(function (b, i) { return ORDER[i] + PHANTOMS[b][pick[i] % PHANTOMS[b].length] + "。"; });
    player.set_temp("zy_pzstep_jz_2", 0, 3600000);   // 重看一遍幻影，从头踏起
    return JSON.stringify({ type: "item", desc: "剑身无风自颤，你眼前恍惚闪过一连串幻影：\n" + lines.join("\n") +
        "\n剑鸣渐歇，幻影散去。脚下九块青砖静静铺陈，剑意却似仍在等你一一破解。" });
};

// 九块砖：只有一个操作「踏上此砖」
// 返回 true：命令已处理（返回 false 引擎会当成没处理，再回一句「什么？」）
function step(me, itemId) {
    var n = parseInt(String(itemId || "").replace("jz_brick_", ""));
    this.zy_puzzle(me, n);
    return true;
}
for (var b = 0; b < BRICKS.length; b++) {
    this.set_item("jz_brick_" + b, BRICKS[b], "一块青石砖，上面以古篆刻着「" + BRICKS[b] + "」三字，笔意凌厉。", [
        ["jz_step", "踏上此砖", step]
    ]);
}

this.zy_puzzle = function (me, arg) {
    if (solved(me)) return me.notify("机关早已为你开启。"), true;
    var seq = seqOf(me), n = parseInt(arg);
    if (!seq) return me.notify("你还未看清软剑的变化。"), false;
    if (!(n >= 0 && n < BRICKS.length)) return false;
    var cur = parseInt(me.query_temp("zy_pzstep_jz_2", 0)) || 0;
    if (seq[cur] === n) {
        cur++;
        if (cur >= STEPS) {
            me.remove_temp("zy_pzs_jz_2"); me.remove_temp("zy_pzp_jz_2"); me.remove_temp("zy_pzstep_jz_2");
            me.notify("<hig>你踏上「" + BRICKS[n] + "」，软剑发出一声清越的剑鸣，停止了颤动——你已领会变化无常之意。</hig>");
            return WORLD.ZHENYI.solve_puzzle(me, PZ_KEY, PZ_ID);
        }
        me.set_temp("zy_pzstep_jz_2", cur, 3600000);
        me.notify("你踏上「" + BRICKS[n] + "」，砖面应足泛起微光，剑鸣稍缓。");
        return true;
    }
    newSeq(me);
    me.damage2(Math.floor(me.max_hp * 0.1));
    me.notify("<hir>你踏上「" + BRICKS[n] + "」，软剑嗡鸣大作，一股剑意反噬而来！</hir>剑势已变，幻影也随之不同了。");
    return false;
};

this.on_leave = function (me, dir) {
    return WORLD.ZHENYI ? WORLD.ZHENYI.puzzle_gate(me, PZ_KEY, PZ_ID, dir) : true;
};
