this.inherits(ROOM);
this.name = "利剑阁";
this.desc = "第一座剑冢。一柄青光闪闪的<span cmd='look jz_lijian'>利剑</span>斜插于石台之上，剑身薄如蝉翼，刃口隐现寒芒。四面石壁剑痕纵横，其中最深的四道分别刻在<span cmd='look jz_wall_east'>东壁</span>、<span cmd='look jz_wall_south'>南壁</span>、<span cmd='look jz_wall_west'>西壁</span>、<span cmd='look jz_wall_north'>北壁</span>之上。利剑的锋锐之气充盈整个石室，北面的通道被一层剑气封住，令人汗毛倒竖。";
this.exits = { "south": "jz/changlang", "north": "jz/lijiantai" };
this.no_fight = true;

// 机关【利剑问锋】（古墓式解谜）：点描述里的「利剑」看剑格上的玉雕——四象灵兽之一，
// 灵兽所镇的方位就是要以剑意叩击的那面墙（青龙东、白虎西、朱雀南、玄武北）。正确方位按玩家随机。
// 叩错：为剑气所伤，玉雕随之变换（重新随机），避免逐一试错。
var PZ_KEY = "jz", PZ_ID = 1;
var WALLS = { east: "东", south: "南", west: "西", north: "北" };
var JADE = {
    east: "剑格上嵌着一枚青玉，雕作一条回首的苍龙，鳞爪飞扬，龙目炯炯，似在守望日出之处。",
    west: "剑格上嵌着一枚白玉，雕作一头伏地的猛虎，作势欲扑，虎目森然，似在镇守日落之所。",
    south: "剑格上嵌着一枚赤玉，雕作一只振翅的朱雀，尾羽如焰，昂首向着暑气最盛的一方。",
    north: "剑格上嵌着一枚墨玉，雕作龟蛇相缠的玄武，静若磐石，背负着最寒最深的那一方。"
};

function solved(me) { return WORLD.ZHENYI.puzzle_solved(me, WORLD.ZHENYI.find_by_key(PZ_KEY), PZ_ID); }
function answerOf(me) {
    var dir = me.query_temp("zy_pzs_jz_1", "");
    if (!WALLS[dir]) {
        var keys = Object.keys(WALLS);
        dir = keys[Math.floor(Math.random() * keys.length)];
        me.set_temp("zy_pzs_jz_1", dir, 3600000);
    }
    return dir;
}

// 利剑：剑格玉雕按玩家显示
var sword = this.set_item("jz_lijian", "利剑", "", null);
sword.query_desc = function (player) {
    var desc = solved(player)
        ? "利剑静静插在石台上，剑格上的玉雕光华内敛。北面的剑气已为你分开。"
        : "剑身薄如蝉翼，寒光逼人。" + JADE[answerOf(player)] + "剑意凛冽，似乎只认一面石壁。";
    return JSON.stringify({ type: "item", desc: desc });
};

// 四面墙：同样的剑痕，只有一个操作「以剑意叩之」
// 返回 true：命令已处理（返回 false 引擎会当成没处理，再回一句「什么？」）
function knock(me, itemId) {
    var dir = String(itemId || "").replace("jz_wall_", "");
    this.zy_puzzle(me, dir);
    return true;
}
for (var d in WALLS) {
    this.set_item("jz_wall_" + d, WALLS[d] + "壁", WALLS[d] + "壁上一道剑痕深入石骨，笔直如线，剑意未散，似在等人以剑意相合。", [
        ["jz_knock", "以剑意叩之", knock]
    ]);
}

// 通关后在第一关处重游剑冢：从第一关重走，或直达无剑虚空再会独孤求败（见 WORLD.ZHENYI.offer_replay）。
// 只给打过剑冢的玩家显示（房间动作的 visible，见 ROOM.prototype.action_visible）。
this.add_action("jz_replay", "剑冢重游", function (me) { return WORLD.ZHENYI.offer_replay(me); }).visible = function (me) {
    return !!(WORLD.ZHENYI && WORLD.ZHENYI.stage_cleared(me, PZ_KEY, 5));
};

this.zy_puzzle = function (me, arg) {
    if (solved(me)) return me.notify("机关早已为你开启。"), true;
    if (!WALLS[arg]) return me.notify("你要以剑意叩击哪一面石壁？"), false;
    if (arg === answerOf(me)) {
        me.remove_temp("zy_pzs_jz_1");
        me.notify("<hig>你并指如剑，循着" + WALLS[arg] + "壁剑痕一划——剑痕尽头光芒大盛，北面的剑气向两侧分开了。</hig>");
        return WORLD.ZHENYI.solve_puzzle(me, PZ_KEY, PZ_ID);
    }
    me.remove_temp("zy_pzs_jz_1");
    me.damage2(Math.floor(me.max_hp * 0.15));
    me.notify("<hir>你以剑意叩向" + WALLS[arg] + "壁，剑痕骤然迸出一道寒芒，将你逼退！</hir>剑格上的玉雕光华流转，似乎换了模样。");
    return false;
};

this.on_leave = function (me, dir) {
    return WORLD.ZHENYI ? WORLD.ZHENYI.puzzle_gate(me, PZ_KEY, PZ_ID, dir) : true;
};
