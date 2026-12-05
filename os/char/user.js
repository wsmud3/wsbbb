require("./character.js");
DEFAULT_ROOM = "home/liangong";
USER = function () {
    this.socket = null;
    this.family = FAMILIES.NONE;
    this.max_item_count = 20;
    this.max_store_count = 20;
    this.money = 0;
    this.request_count = 0;
    this.cash_money = 0;
    this.score = 0;
    this.follower = null;
    this.password = "";
    this.loginTime = 0;
    this.id_address = null;
    this.user_level = 0;
    this.eq_group = 0;
};
USER.inherits(CHARACTER);
USER.prototype.is_player = true;

USER.prototype.notify = function (text) {
    //玩家不能接收消息的状态 不发送
    if (this.socket && !this.is_faint && text) {
        if (text.length >= 500000) {
            console.warn("NOTIFY DROPPED for " + this.name + ": length=" + text.length + " preview=" + text.substring(0, 200));
            return;
        }
        this.socket.send(text);
    }
}
USER.prototype.send = function (text) {
    //直接发送消息 不管玩家状态
    if (this.socket && text) {
        if (text.length >= 500000) {
            console.warn("SEND DROPPED for " + this.name + ": length=" + text.length + " preview=" + text.substring(0, 200));
            return;
        }
        this.socket.send(text);
    }
}
USER.prototype.notify_fail = function (text) {
    if (this.socket && !this.is_faint)
        this.socket.send(text);
    return false;
}
USER.prototype.send_warn = function (content, cmds, time, opts) {
    var str = ["{type:\"warn\",content:\""];
    str.push(content);
    str.push("\"");
    if (time) {
        str.push(",time:");
        str.push(time);
    }
    // 可选：把整块富内容(HTML)与尺寸交给浮窗显示；不传时行为不变
    if (opts && opts.html)
        str.push(",html:" + JSON.stringify(opts.html));
    if (opts && opts.size)
        str.push(",size:" + JSON.stringify(opts.size));
    str.push(",cmds:[");
    for (var i = 0; i < cmds.length; i += 2) {
        if (i > 0) str.push(",");
        str.push("{cmd:\"");
        str.push(cmds[i]);
        str.push("\",name:\"");
        str.push(cmds[i + 1]);
        str.push("\"}");
    }
    str.push("]}");
    this.send(str.join(""));
}
// 生成严格 JSON 安全的字符串字面量（JSON.stringify 会输出字面换行，
// 在严格 JSON 下非法；这里把控制字符转义掉，客户端 JSON.parse 也能用）
function jsonStr(s) {
    return JSON.stringify(String(s))
        .replace(/\u0008/g, '\\b')
        .replace(/\u000c/g, '\\f')
        .replace(/\n/g, '\\n')
        .replace(/\r/g, '\\r')
        .replace(/\t/g, '\\t');
}
USER.prototype.send_commands = function () {
    // 最后一个参数可选：若为对象，则其 text 作为浮窗说明文字、size 指定浮窗尺寸档位。
    // 不传对象时行为与改造前完全一致（现有调用点不受影响）。
    var args = Array.prototype.slice.call(arguments);
    var opts = null;
    if (args.length && args[args.length - 1] && typeof args[args.length - 1] === 'object')
        opts = args.pop();
    // 只有成对出现 (cmd, name) 才是按钮。
    // 单独一个字符串（例如历史上误写的 send_commands("")）不是按钮——
    // 若当成按钮会产出 {cmd:""}，客户端渲染出一个空命令按钮，点它服务器会回「什么？」。
    var pairCount = Math.floor(args.length / 2);
    var str = ["{type:\"cmds\",items:["];
    for (var i = 0; i < pairCount * 2; i += 2) {
        if (i > 0) str.push(",");
        str.push("{cmd:\"");
        str.push(args[i]);
        str.push("\",name:\"");
        str.push(args[i + 1]);
        str.push("\"}");
    }
    // 先闭合 items，再追加 text / size / html（顺序错了会生成非法 JSON）
    str.push("]");
    // html：整块富内容（自创武学菜单等），客户端原样内嵌到浮窗
    if (opts && opts.html)
        str.push(",html:" + jsonStr(opts.html));
    if (opts && opts.text)
        str.push(",text:" + jsonStr(opts.text));
    if (opts && opts.size)
        str.push(",size:" + JSON.stringify(opts.size));
    // feedback：浮窗内的提示行（失败原因、消耗说明等），不再往主消息栏推
    if (opts && opts.feedback)
        str.push(",feedback:" + jsonStr(opts.feedback));
    // persistent：需要频繁改动的面板（自制装备重铸、自创武学菜单）不自动关闭
    if (opts && opts.persistent)
        str.push(",persistent:true");
    str.push("}");
    this.send(str.join(""));
}
// 浮窗统一接口（新功能一律用它；说明见 docs/浮窗.md）。opts：
//   text        说明文字（支持颜色标签）
//   buttons     底部按钮：[[命令, 名字], ...] 或 [{cmd, name}, ...]
//   rows        富内容行：每行是字符串（纯说明）或 {text, buttons:[[命令, 名字], ...]}（说明 + 行内按钮）
//   html        直接给一段 HTML（排在 rows 前面）；行内按钮用 UTIL.popup_btn 生成
//   back        返回按钮：命令字符串，或 [命令, 名字]（默认名字「返回」），放在最后一行
//   size        尺寸档位（如 "lg"）；persistent 点按钮后不自动关闭；feedback 窗内提示行
// 所有文字都做 JSON 转义，命令和名字里有引号也不会出错。
USER.prototype.popup = function (opts) {
    opts = opts || {};
    var items = [];
    (opts.buttons || []).forEach(function (b) {
        if (!b) return;
        var cmd = Array.isArray(b) ? b[0] : b.cmd, name = Array.isArray(b) ? b[1] : b.name;
        if (cmd) items.push({ cmd: String(cmd), name: String(name == null ? cmd : name) });
    });
    var html = opts.html || "";
    (opts.rows || []).forEach(function (r) {
        if (r == null) return;
        if (typeof r === "string") { html += UTIL.popup_row(r); return; }
        var btns = (r.buttons || []).map(function (b) {
            return Array.isArray(b) ? UTIL.popup_btn(b[0], b[1]) : UTIL.popup_btn(b.cmd, b.name);
        });
        html += UTIL.popup_row(r.text || "", btns);
    });
    if (opts.back) {
        var back = Array.isArray(opts.back) ? opts.back : [opts.back, "返回"];
        html += UTIL.popup_row("", [UTIL.popup_btn(back[0], back[1] || "返回")]);
    }
    var str = ["{type:\"cmds\",items:[", items.map(function (it) {
        return "{cmd:" + jsonStr(it.cmd) + ",name:" + jsonStr(it.name) + "}";
    }).join(","), "]"];
    if (html) str.push(",html:" + jsonStr(html));
    if (opts.text) str.push(",text:" + jsonStr(opts.text));
    if (opts.size) str.push(",size:" + JSON.stringify(opts.size));
    if (opts.feedback) str.push(",feedback:" + jsonStr(opts.feedback));
    if (opts.persistent) str.push(",persistent:true");
    str.push("}");
    this.send(str.join(""));
}
USER.prototype.is_connect = function () {
    return this.socket !== null;
}
USER.prototype.send_loginmessage = function () {
    if (!this.login_message) {
        var str = ['{type:"login"'];
        if (this.settings) {
            str.push(",setting:")
            str.push(JSON.stringify(this.settings));
            this.no_message = this.settings['no_message'] == 1;
        }
        str.push(",id:\"");
        str.push(this.id, '",level:', this.level);
	str.push("}");
this.login_message = str.join("");
}
this.send(this.login_message)
}
USER.prototype.relogin = function (newUser) {
if (!newUser.socket) return;
try { this.clear_pfm_memory(); } catch (e) {}

newUser.socket.user = null;
this.socket = newUser.socket;
newUser.socket = null;
this.socket.user = this;

try { this.send_loginmessage(); } catch (e) {}

if (!this.environment) {
var rm = ROOM.Get(this.quit_room);
if (!rm) {
return this.send("出现错误，请联系管理员报告BUG，谢谢！");
}
this.environment = rm;
}

try { this.send(this.environment.to_json(this)); } catch (e) {}
try { this.environment.send_exits(this); } catch (e) {}
try { this.send(this.environment.items_to_json()); } catch (e) {}
try { this.send_room(this.name + "重新连线。"); } catch (e) {}

if (this.environment.on_relogin) {
try { this.environment.on_relogin(this); } catch (e) {}
}

this.disconnect_time = 0;
	try { this.check_unlock_sect_jds(); } catch (e) {}
try { this.check_state(); } catch (e) {}
try { this.on_skillchanged(); } catch (e) {}

// Trigger full pack refresh on reconnect
var packCmd = WORLD.COMMANDS["pack"];
if (packCmd) {
    try { packCmd.enter(this, ""); } catch (e) {}
}
}

USER.prototype.ip = function () {
return this.socket.remoteAddress;
}

USER.prototype.port = function () {
return this.socket.remotePort;
}

USER.prototype.quit = function () {
var rm = this.environment;
if (this.environment) {
this.team_out("离开了游戏，自动退出队伍");
this.environment.item_changed(this, false, this.name + "离开了游戏。");
this.environment = rm;
this.clear_follow();
this.environment.clear_copy(this);
this.environment.parent.on_leaved(this);
}
this.environment = null;
this.clear_status();
this.environment = rm;
WORLD.login_out(this);
this.environment = null;
this.clear_home();
if (this.socket) {
this.socket.user = null;
this.socket = null;
}
}

USER.prototype.in_world = function () {
//判断是否连线进入过游戏,
return !!this.environment && !!this.socket;
}

USER.prototype.disconnect = function (isreplace) {
if (this.environment && this.socket) {
// this.send_message(this.name + "断线了。");
if (isreplace)
this.send("<RED>有人使用你的角色从别的地址登录游戏，请重新登录</RED>");
}
this.disconnect_time = Date.now();
if (this.socket) {
let socket = this.socket;
this.socket = null;
socket.user = null;
socket.end();
//if (!socket.destroyed)\n//    socket.destroy();
}
}

function repairLegacySwsTemp(raw) {
    return require('../util/legacy-sws')(raw);
}

USER.prototype.loadData = function (role) {
this.id = role.id;
this.name = role.name;
this.level = role.level;
//this.title = role.title;de\n//role.data = role.data.toString();
var rawRoleData = role.data;
var swsSaveRepair = false;
var data;
try {
    data = JSON.toObject(rawRoleData);
} catch (parseError) {
    // Only repair the known legacy shape: an unquoted [object Object] used as
    // the value of an sws_* temp field.  A global replacement would corrupt a
    // perfectly valid player note/script containing that literal text.
    if (typeof rawRoleData === "string" && rawRoleData.indexOf("[object Object]") >= 0 &&
        rawRoleData.indexOf("sws_") >= 0) {
        var repairedRaw = repairLegacySwsTemp(rawRoleData);
        if (repairedRaw && repairedRaw !== rawRoleData) {
            try {
                data = JSON.toObject(repairedRaw);
                swsSaveRepair = true;
                rawRoleData = repairedRaw;
            } catch (repairError) {
                console.error("角色存档无法解析，拒绝自动修复", this.id, repairError);
                throw parseError;
            }
        }
    }
    if (!data) throw parseError;
}
if (!data || typeof data !== "object") throw new Error("角色存档格式无效");
// data.prop 缺失或类型不符时（写档中断、手工改档、旧版本）不能直接索引：
// 原写法会抛 TypeError，被 loginIn 捕获后只回"数据加载失败"，
// 玩家**每次登录都失败且无自愈路径**。这里退化为全 0 并告警。
if (!Array.isArray(data.prop)) {
console.error("[存档修复] %s 的存档缺少合法的 prop 数组（实际类型 %s），已按 0 处理",
this.name || this.id, data.prop === null ? "null" : typeof data.prop);
data.prop = [];
}
for (var i = 0; i < SAVE_NUMPROP.length; i++) {
this[SAVE_NUMPROP[i]] = data.prop[i] || 0;
}
this.quit_room = data.quit_room;
// 载入失败（脚本缺失/编译失败）的物品保留原始存档条目，存档时原样写回，
// 避免一次有问题的部署让物品在下次存档后永久丢失。装备槽里载入失败的件
// 写回背包列表（脚本恢复后会出现在背包里，而不是凭空消失）。
this._unloaded_items = [];
this._unloaded_stores = [];
this.items = this.read_items(data.items, this._unloaded_items).filter(function (o) { return o != null; });
this.stores = this.read_items(data.stores, this._unloaded_stores).filter(function (o) { return o != null; });
this.books = data.books ?? [];
this.equipment = this.read_equipment(data.eq, this._unloaded_items);
	// ZC backpack diagnostic
	var zcCount = 0;
	if (this.items) for (var zi = 0; zi < this.items.length; zi++) {
	    var zit = this.items[zi];
	    if (zit && zit.path && zit.path.indexOf("zc/blank_book") >= 0) {
	        zcCount++;
	        console.log("[ZC loadData] item[" + zi + "]: name=" + zit.name + ", color_name=" + zit.color_name + ", id=" + zit.id + ", count=" + zit.count + ", zc_state=" + zit.zc_state + ", grade=" + zit.grade + ", has_on_study=" + !!(zit.on_study));
	    }
	}
	if (zcCount > 0) console.log("[ZC loadData] Total ZC books loaded for " + this.name + ": " + zcCount + " out of " + this.items.length + " items");
this.settings = data.settings;
this.skills = data.skills ?? {};
this.custom_skills = data.custom_skills ?? [];
this.eq_groups = Array.isArray(data.eq_groups) ? data.eq_groups.map(group => Array.isArray(group) ? group : []) : [];
this.sk_groups = data.sk_groups ?? [null, [], []];
this.temp = data.temp;
    // 山外山的临时状态不能污染玩家存档：清理旧版本快照，并清除无进行中挑战的残留状态。
    if (this.temp && typeof this.temp === "object") {
        this.temp.sws_base = null;
        if (swsSaveRepair || !this.query_temp("sws_active", 0)) {
            var swsTransient = ["sws_active", "sws_layer", "sws_cleared", "sws_picked", "sws_picks", "sws_buffs", "sws_applied"];
            for (var si = 0; si < swsTransient.length; si++) {
                this.temp[swsTransient[si]] = null;
            }
        }
    }
this.read_titles(data.titles);
if (data.follower) {
this.follower = [];
FOLLOWER.INIT_FROM_USER(this, data.follower);
for (var i = 0; i < data.follower.length; i++) {
this.follower.push({
id: data.follower[i].id,
path: data.follower[i].path
});
}
}
var fam = this.query_temp("family");
if (fam) {
this.family = FAMILIES[fam] || FAMILIES.NONE;
}
this.user_level = role.user_level;

    // 确保所有自创技能已在 WORLD.SKILLS 注册
    if (this.items) {
        for (var i = 0; i < this.items.length; i++) {
            var it = this.items[i];
            if (it && it.path && it.path.indexOf("zc/blank_book") >= 0
                && it.zc_state === "completed" && it.zc_skill_id) {
                it.update_grade && it.update_grade();
                if (!WORLD.SKILLS[it.zc_skill_id]) {
                    var zcCmd = WORLD.COMMANDS["zc"];
                    if (zcCmd && zcCmd.create_or_update_skill) {
                        zcCmd.create_or_update_skill(it, this);
                        console.log("[ZC loadData] Post-load re-registered skill " + it.zc_skill_id + " for " + this.name);
                    }
                }
            }
        }
    }
}

USER.prototype.read_titles = function (titles) {
this.titles = [];
if (!titles) return;
for (let item of titles) {
this.titles.push({
title: item[0], type: item[1],
use: item[2] === 1
});
if (item[2]) {
this.title = item[0];
}
}
}

// raw_bucket：可选，载入失败的原始条目放进去，由存档时原样写回（见 save_unloaded）。
USER.prototype.read_items = function (items, raw_bucket) {
var objs = [];
if (!items) return objs;
for (var i = 0; i < items.length; i++) {
var item = items[i];
if (!item) {
objs.push(null);
continue;
}
var obj = null;
try {
obj = OBJ.CREATE(item[0]);
if (obj) {
obj.load_db(item);
obj.on_load(this);
}
} catch (e) {
console.error("[存档保护] %s 的物品 %s 载入异常：%s", this.name || this.id, item[0], e && e.message);
obj = null;
}
if (obj) {
objs.push(obj);
} else {
if (raw_bucket) {
raw_bucket.push(item);
console.error("[存档保护] %s 的物品 %s 无法载入，已保留原始存档数据，存档时原样写回", this.name || this.id, item[0]);
}
objs.push(null);
}
}
return objs;
}

// 把载入失败时保留的原始条目追加写回存档数组（str 已写到 "[" 之后，first 表示数组目前是否为空）
USER.save_unloaded = function (str, raws, first) {
if (!raws || !raws.length) return;
for (var i = 0; i < raws.length; i++) {
if (!first || i > 0) str.push(",");
str.push(JSON.stringify(raws[i]));
}
}

USER.prototype.read_equipment = function (items, raw_bucket) {
var objs = this.read_items(items, raw_bucket);
var fixed = [];
for (var i = 0; i < objs.length; i++) {
var obj = objs[i];
if (obj && obj.eq_type !== undefined) {
// 同一槽位出现第二条时，原实现直接 `fixed[eq_type] = obj` 覆盖 ——
// 被覆盖的那件既不在 equipment、也不回 items/stores，会**永久丢失**。
// 触发场景：旧版本存档格式、写档中断、手工改档等。
// 现在保留先到的那件在槽位，把多余件退回背包，并打印告警。
if (fixed[obj.eq_type]) {
console.error("[装备修复] %s 的槽位 %s 存在重复装备，已将 %s 退回背包",
this.name || this.id, obj.eq_type, obj.name);
if (!this.items) this.items = [];
this.items.push(obj);
} else {
fixed[obj.eq_type] = obj;
}
}
}
for (var j = 0; j < 11; j++) {
if (!fixed[j]) fixed[j] = null;
}
return fixed;
}

// 物品给的长时间状态（状态本身不存档、死亡会清掉）：物品另记一个带过期时间的 temp，
// 登录（以及复活后）按剩余时间补回。key = temp 名，value = 物品路径（物品须提供 apply_buff(me, 剩余毫秒, silent)）。
USER.ITEM_BUFFS = {
    wushen_weizhang_buff: { path: "eq/lv6/wushen/weizhang_jewels", status: "wushen_weizhang" },
};
USER.prototype.restore_item_buffs = function () {
    if (!this.temp || !(this.hp > 0)) return;
    for (var key in USER.ITEM_BUFFS) {
        var t = this.temp[key];
        if (!t || typeof t !== "object" || !(t.e > Date.now())) continue;
        var def = USER.ITEM_BUFFS[key];
        if (this.query_status(def.status)) continue;
        var base = OBJ.CREATE(def.path);
        if (base && base.apply_buff) base.apply_buff(this, t.e - Date.now(), true);
    }
}

USER.prototype.do_login = function () {
try { this.clear_pfm_memory(); } catch (e) {}
try { this.init(); } catch (e) {}
try { this.recount(); } catch (e) {}
try { this.restore_item_buffs(); } catch (e) { console.error("restore_item_buffs 失败(" + this.id + ")：", e && e.message); }
this.auto_pfm = false;
this.long_name();
try { WORLD.STATS.checkStats(this); } catch (e) { console.error("checkStats 失败(" + this.id + ")：", e && e.message); }
try { this.send_loginmessage(); } catch (e) {}
if (this.family) try { this.family.on_login(this); } catch (e) {}
// 兼容更新前已经达到武帝并通过百层、但尚未写入禁地解锁位的角色。
try { this.check_unlock_sect_jds(); } catch (e) {}
try { if (WORLD.ZHENYI) WORLD.ZHENYI.migrate(this); } catch (e) {}
if (this.query_temp("pt")) WORLD.COMMANDS["party"].on_user_login(this, true);
var new_lv = this.query_temp("new");
var rm;
if (new_lv) {
// 有教程进度：根据进度恢复到对应教程房间，避免每次都从 new1 开始
if (new_lv >= 5) {
rm = ROOM.Get("new/new2");
} else {
rm = ROOM.Get("new/new1");
}
} else {
rm = ROOM.Get(this.quit_room);
// 已完成教程但 quit_room 指向教程副本房间时（保存时机问题），重定向到安全房间
// 否则玩家会被困在教程区域的封闭房间循环中无路可出
if (!rm || rm.is_fb() || rm.is_copy()) rm = ROOM.Get(DEFAULT_ROOM);
}
if (!rm || rm.is_fb()) rm = ROOM.Get(DEFAULT_ROOM);

try {
if (rm.is_copy()) {
var copy_room = rm.query_copy2(this);
if (copy_room) {
this.moveto(copy_room, null, this.name + "连线进入这个世界。");
} else {
copy_room = rm.create_copy2(this);
this.moveto(copy_room);
}
} else {
this.moveto(rm, null, this.name + "连线进入这个世界。");
}
} catch (e) {
// moveto 失败时兜底：确保进入默认房间
var safeRm = ROOM.Get(DEFAULT_ROOM);
if (safeRm) try { this.moveto(safeRm); } catch (e2) {}
}
try { this.check_state(); } catch (e) {}
// Trigger full pack refresh on initial login
var packCmd2 = WORLD.COMMANDS["pack"];
if (packCmd2) {
    try { packCmd2.enter(this, ""); } catch (e) {}
}
}

var SAVE_NUMPROP = ["str", "con", "dex", "int", "gender", "max_mp", "limit_mp", "exp", "pot", "kar", "per"
, "hp", "mp", "max_item_count", "money", "reg_time",
"max_store_count", "cash_money", 'eq_group'];

USER.prototype.getData = function () {
var str = ["{prop:["];
for (var i = 0; i < SAVE_NUMPROP.length; i++) {
var v = this[SAVE_NUMPROP[i]];
// 内存里的 max_mp 含装备/状态/技能经 add_prop 叠上去的 prop.max_mp（逍遥套、自制装备词条等），
// 读档后 init() 会把装备再加一遍。原样存档会让每次登录永久多一份装备内力，所以只存基础值。
if (SAVE_NUMPROP[i] === "max_mp") v -= this.query_prop("max_mp");
if (isNaN(v)) v = 0; str.push(v);
	str.push(",");
}
str.push(0);
	str.push("],quit_room:\"");
    if (this.environment) {
        if (this.environment.is_fb() || this.environment.no_save
            || (this.environment.parent && this.environment.parent.no_save)) {
            str.push(this.query_temp("enter_room"));
        } else {
            str.push(this.environment.path);
        }
    } else {
        str.push(this.query_temp("enter_room", DEFAULT_ROOM));
    }
    str.push("\"");
    var items = this.items;
    if (items) {
        str.push(",items:[");
        for (let i = 0; i < items.length; i++) {
            if (i > 0) str.push(",");
            items[i].save_db(str);
        }
        USER.save_unloaded(str, this._unloaded_items, items.length === 0);
        str.push("]");
    }
    items = this.stores;
    if (items) {
        str.push(",stores:[");
        for (let i = 0; i < items.length; i++) {
            if (i > 0) str.push(",");
            items[i].save_db(str);
        }
        USER.save_unloaded(str, this._unloaded_stores, items.length === 0);
        str.push("]");
    }
    items = this.books;
    if (items && items.length > 0) {
        str.push(',books:["', items.join('", "'), '"]');
    }
    if (this.skills) {
        str.push(",skills:");
        str.push(JSON.stringify(this.skills));
    }
    if (this.custom_skills && this.custom_skills.length > 0) {
        str.push(",custom_skills:");
        str.push(JSON.stringify(this.custom_skills));
    }
    str.push(",temp:", this.format_temp(this.temp));
    if (this.settings) {
        str.push(",settings:");
        str.push(JSON.stringify(this.settings));
    }
    if (this.equipment) {
        str.push(",eq:[");
        for (var i = 0; i < this.equipment.length; i++) {
            if (i > 0) str.push(",");
            if (this.equipment[i]) this.equipment[i].save_db(str);
            else str.push("null");
        }
        str.push("]");
    }
    if (this.titles) {
        str.push(",titles:[");
        for (var i = 0; i < this.titles.length; i++) {
            if (i > 0) str.push(",");
            var item = this.titles[i];
            str.push('["', item.title, '","', item.type, '"');
            if (item.use) str.push(',1');
            str.push(']');
        }
        str.push("]");
    }
    if (this.follower) {
        str.push(",follower:");
        str.push(FOLLOWER.SAVE(this));
    }
    str.push(',eq_groups:[');
    for (let i = 0; i < this.eq_groups.length; i++) {
        if (i > 0) str.push(',');
        if (i === this.eq_group || !this.eq_groups[i]) str.push('[]');
        else str.push('["', this.eq_groups[i].join('","'), '"]');
    }
    str.push('],sk_groups:[');
    for (let i = 0; i < this.sk_groups.length; i++) {
        if (i > 0) str.push(',');
        if (!this.sk_groups[i]) str.push('0');
        else str.push('["', this.sk_groups[i].join('","'), '"]');
    }

    str.push("]}");

    var role = {};
    role.id = this.id;
    role.userid = this.userid;
    role.name = this.name;
    role.level = this.level;
    role.title = this.title || this.get_level_desc();
    role.data = str.join("");
    return role;
}

USER.prototype.saveSync = function () {
    const result = WORLD.DB.saveRoleSync(this.getData());
    if (!result || result.changes !== 1) throw new Error('角色存档未写入');
    return true;
};
USER.prototype.save = function () {
    // Callers (logout, shutdown and autosave) must be able to await the
    // durable write and observe a failure instead of assuming fire-and-forget
    // persistence succeeded.
    return WORLD.DB.saveRole(this.getData());
}
USER.prototype.die = function (killer) {
    // 防重入：同一次死亡可能被多个敌人各自的 query_enemy 再结算一次（A 击杀后
    // 只清了死者自己的敌人列表，B 的列表里还有它）。已结算的死亡（hp<=0 且已
    // 离开房间物品列表，复活会重新进入房间）直接返回 true，让调用方把它移出敌人列表。
    if (this._death_settled && this.hp <= 0
        && (!this.environment || !this.environment.items || this.environment.items.indexOf(this) < 0)) {
        return true;
    }
    this._death_settled = false;
    // 真意不死关卡（如剑冢剑魔）：被击倒原地站起，不死亡、不出场
    if (WORLD.ZHENYI && WORLD.ZHENYI.prevent_death && WORLD.ZHENYI.prevent_death(this, killer)) return false;
    if (this.on_die && this.on_die(killer) === false) {
        this.hp = 1;
        return false;
    }
    this.clear_status();

    this.hp = 0;
    this.mp = 0;

    this.send_room(DIE_MSG.random());
    var env = this.environment;
    if (env.items.length < 10) {
        var corpse = new CORPSE();
        corpse.init(this);
        env.item_changed(corpse, true);
    }
    env.item_changed(this, false);
    this.environment = env;
    this._death_settled = true;
    this.check_state();
    WORLD.on_user_die(this, killer);
    this.on_died(killer);
}
USER.prototype.on_died = function () {

}
USER.prototype.check_state = function () {
    if (this.hp <= 0) {
        if (this.state) this.set_state(null);
        this.send('{type:"die",commands:[{cmd:"relive",name:"去武庙复活"},{cmd:"relive locale",name:"原地复活"}]}');
    } else {
        if (this.state) this.set_state(this.state);
    }


}
USER.prototype.query_commands = function (player) {
    if (this.commands_json) return this.commands_json;
    var json = {};
    json.type = "item";
    json.desc = this.long_name();
    json.id = this.id;
    json.commands = [];
    json.commands.push({
        cmd: "look " + this.id,
        name: "查看"
    });
    if (player != this) {
        if (!this.no_fight)
            json.commands.push({
                cmd: "fight " + this.id,
                name: "比试"
            });
        json.commands.push({
            cmd: "kill " + this.id,
            name: "击杀"
        });

        json.commands.push({
            cmd: "team add " + this.id,
            name: "邀请组队"
        });
        if (this.level > 1 && !this.query_setting("ban_master") && !this.query_temp("tudi") && !this.query_temp("shifu")) {
            json.commands.push({
                cmd: "baishi " + this.id,
                name: "拜师"
            });
        }
    }
    this.commands_json = JSON.stringify(json)
    return this.commands_json;
}
USER.prototype.query_title = function (type) {
    if (!this.titles) return null;
    for (var i = 0; i < this.titles.length; i++) {
        if (this.titles[i].type == type) {
            return this.titles[i].title;
        }
    }
}
USER.prototype.add_title = function (title, type) {
    if (!this.titles) this.titles = [];
    var obj = { title: title, type: type };
    for (var i = 0; i < this.titles.length; i++) {
        if (this.titles[i].type == type) {
            obj.use = this.titles[i].use;
            this.titles.splice(i, 1);
            break;
        }
    }
    if (obj.title) {
        if (!this.titles.length) obj.use = true;
        this.titles.push(obj);
    }
    if (obj.use) {
        if (!title) {
            if (this.titles.length) {
                this.titles[0].use = true;
                title = this.titles[0].title;
            }
        }
        this.title = title;
        this.color_name = null;
        // 广播名称变更到房间，但避免 item_changed 的副作用（触发背包等面板）
        if (this.environment) {
            var _msg = this.environment.item_json(this, true);
            var _items = this.environment.items;
            for (var _i = 0; _i < _items.length; _i++) {
                if (_items[_i].is_player) _items[_i].send(_msg);
            }
        }
    }

}
USER.prototype.query_setting = function (name) {
    if (!this.settings) return 0;
    return this.settings[name] || 0;
}
USER.prototype.set_setting = function (name, value) {
    if (!this.settings) this.settings = {};

    if (!value || value == "0") {
        delete this.settings[name];
    } else {
        if (value == "1") value = 1;
        this.settings[name] = value;
    }

    this.login_message = null;
}
USER.prototype.heart_beat = function (dt) {
    this.request_count = 0;
    if (this.state && (!this.fight_type || this.state.allow_fight)) {
        this.state.heat_count += 1;
        if (this.state.heat_count >= this.state.rate) {
            this.state.heat_count = 0;
            if (this.state.on_enter(this, dt) === false) {
                this.set_state(null, true);
            }
        }
    }
    this.on_heart_beat && this.on_heart_beat(dt);
    if (this.disconnect_time) {
        //如果断线 在挂机就一天，没有就5分钟下线
        if (dt - this.disconnect_time > (this.state ? 86400000 : 3600000)) {
            return this.quit();
        }
    }
}
USER.prototype.set_state = function (state, isauto) {
    if (this.state && !state) {
        if (this.state.on_stop) {
            if (this.state.on_stop(this, isauto) == false) {
                return;
            }
        }
        this.send("{type:\"state\"}");
    }
    this.state = state;
    if (state) {
        state.rate = state.rate || 1;
        state.heat_count = 0;
        state.start_time = Date.now();
        var msg = "{type:\"state\",state:\"你正在" + state.title + "\"";
        if (state.desc) {
            msg += ",desc:" + state.desc;
        }
        if (state.no_stop) {
            msg += ",no_stop:true";
        }
        if (state.commands) {
            msg += ",commands:" + state.commands;
        }
        this.send(msg + "}");
    }
    this.color_name = null;
    if (this.environment)
        this.environment.item_changed(this, true);
}
USER.prototype.get_state = function () {
    var str = "";
    if (!this.socket) str += "<red>&lt;断线中&gt;</red>";
    if (this.state) str += ("<hig>&lt;" + this.state.title + "&gt;</hig>");
    return str;
}
const LEVELS_TITLES = ["普通百姓", "武士", "武师", "宗师", "武圣", "武帝", "武神"];
USER.prototype.long_name = function () {
    if (!this.color_name) {
        var cc = this.get_level_color();
        var str = [];
        if (cc) {
            str.push("<");
            str.push(cc);
            str.push(">");
        }
        if (this.title) {
            str.push(this.title);
            str.push(" ");
        }
        if (!this.title || this.level > 0) {
            str.push(LEVELS_TITLES[this.level]);
            str.push(" ");
        }
        str.push(this.name);
        if (cc) {
            str.push("</");
            str.push(cc);
            str.push(">");
        }
        this.color_name = str.join("");
        this.commands_json = null;
    }
    return this.color_name + this.get_state();
}

USER.prototype.init_tasks = function () {
    for (var i = 0; i < WORLD.TASKS.length; i++) {
        var task = WORLD.TASKS[i];
        task.on_start && task.on_start(this);
    }
}
USER.prototype.query_jingli = function () {
    var expend = this.query_temp("ex_jl") || 0;
    return 200 - expend + (this.query_temp("ad_jl") || 0);
}
const jclimits = [1000, 2000, 3000, 5000, 7000, 10000, 15000];
USER.prototype.query_jclimit = function () {
    return jclimits[this.level] || 1000;
}

USER.prototype.add_obj = function (obj, count) {
    if (!obj) return;
    if (typeof obj == "string") {
        obj = OBJ.clone_to(obj, this, count);
        if (!obj) return;
    } else {
        obj = this.push_item(obj);
    }

    this.items_changed(obj);

    obj.notify_action(this, true);
    return obj;
}
USER.prototype.remove_obj = function (obj, count) {
    if (typeof obj == "string") {
        obj = this.find_obj(obj);
    }
    if (!obj) return;
    count = count || obj.count || 1;
    var newobj = this.remove_item(obj, count);
    if (!newobj) {
        // 移除失败（物件不在背包、或 count 超过持有数导致 uncombine 返回 undefined）。
        // 原实现无论成功与否都调用 items_changed → 客户端收到 remove:count，
        // 背包显示与实际服务端状态不一致（玩家会以为物件已被消耗）。
        return null;
    }
    if (newobj == obj) {
        obj.notify_action(this, false);
    }
    this.items_changed(obj, count);
    return newobj;
}
USER.prototype.items_changed = function (item, drop_count) {

    if (drop_count) {
        this.send('{type:"dialog",dialog:"pack",id:"' + item.id + '",remove:' + drop_count + ',money:' + this.money + '}');
    } else {
        if (item.is_money) {
            return this.send('{type:"dialog",dialog:"pack",money:' + this.money + '}');
        }
        var str = ['{type:"dialog",dialog:"pack",'];


        str.push('name:"');
	str.push(item.color_name);
	str.push('",id:"');
	str.push(item.id);
	str.push('",count:');
        str.push(item.count);
        str.push(',grade:');
        str.push(item.grade);
        str.push(',unit:"');
	str.push(item.unit);
	str.push('"');
        if (item.is_equipment) {
            str.push(',can_eq:1');
        }
        if (item.on_use) {
            str.push(',can_use:1');
        }
        if (item.on_study) {
            str.push(',can_study:1');
        }
        if (item.on_open) {
            str.push(',can_open:1');
        }
        if (item.combine_count) {
            str.push(',can_combine:' + item.combine_count);
        }
        // Send is_custom so recast button shows immediately after forging
        var _ic = item.is_custom || (item.words && item.words.length > 0) || (item.path === 'eq/cp');
        if (_ic) {
            str.push(',is_custom:1');
        }
        str.push(',value:');
        str.push(item.transable ? item.value : 0);
        str.push(",money:");
        str.push(this.money);
        str.push('}');
        this.send(str.join(""));
    }
}
//初始化人物使用的技能
USER.prototype.on_skillchanged = function () {
    var str = ["{type:\"perform\",skills:["];
    if (this.skills) {
        var bases = ["", "force", "unarmed", "dodge", "parry", "bite", "throwing"];
        var weapon = this.query_weapon_type(), base_type = null;
        if (weapon != WEAPON_TYPE.NONE) bases[0] = weapon;
        // 华山真意「无剑·无招」：不拘兵器施展剑法绝招，绝招栏也列出剑法位
        if (bases[0] !== "sword" && WORLD.ZHENYI && WORLD.ZHENYI.weapon_free && WORLD.ZHENYI.weapon_free(this, "sword")) bases.push("sword");
        for (var i = 0; i < bases.length; i++) {
            base_type = bases[i];
            if (!base_type) continue;
            var base_skill = this.skills[base_type];
            if (base_skill) {
                var sp_skill = SKILL.get(base_skill.enable_skill || base_type), pfmitem = null;
                var added_pfms = {};
                if (sp_skill && sp_skill.pfm) {
                    let sk_level = this.query_skill(base_skill.enable_skill || base_type, 0);
                    for (var p in sp_skill.pfm) {
                        pfmitem = sp_skill.pfm[p];
                        if (pfmitem.check && !pfmitem.check(this,
                            sk_level, base_type)) continue;
                        if (pfmitem.enable_skill && pfmitem.enable_skill != base_type) continue;
                        if (str.length > 1) str.push(",");
                        str.push("{id:\"");
                        str.push(base_type + "." + p);
                        str.push("\",name:\"");
                        str.push(pfmitem.query_name(this, base_type) || pfmitem.name || p);
                        str.push("\"");
                        if (pfmitem.distime) {
                            str.push(",distime:");
                            str.push(pfmitem.query_distime(this));
                        }
                        str.push("}");
                        added_pfms[p] = true;
                    }
                }
                pfmitem = this.query_ref_skill(this.skills[base_skill.enable_skill]);
                if (pfmitem && pfmitem.enable_skill && pfmitem.enable_skill == bases[i]) {
                    if (str.length > 1) str.push(",");
                    str.push("{id:\"");
                    str.push(bases[i] + ".ref");
                    str.push("\",name:\"");
                    str.push(pfmitem.query_name(this, base_type) || pfmitem.name || "ref");
                    str.push("\"");
                    if (pfmitem.distime) {
                        str.push(",distime:");
                        str.push(pfmitem.query_distime(this, this.query_skill(base_skill.enable_skill), true));
                    }
                    str.push("}");
                }
            }
        }
    }
    str.push("]");
    str.push("}");
    this.send(str.join(""));
}
USER.prototype.go_home = function () {
    let my_room = this.query_home();
    this.moveto(my_room, this.name + "向里面走去。");
}
USER.prototype.query_home = function (rm_name) {
    let home = this.query_temp("home");
    if (!home) return null;
    if (!rm_name) rm_name = home == 1 ? "home/danjian" : "home/yuanzi";
    let rm = ROOM.Get(rm_name);
    let my_room = rm.query_copy2(this);
    if (!my_room) {
        my_room = rm.create_copy2(this);
    }
    return my_room;
}
USER.prototype.add_score = function (val) {
    if (!val) return;
    this.score += val;
    WORLD.STATS.updateScore(this);
}
USER.prototype.add_money = function (val) {
    let money = parseInt(this.money + val);
    if (!(money >= 0)) return false;
    this.money = money;
    //this.send(`{"type":"dialog","dialog":"pack","money":${money}}`);
    return true;
}
USER.prototype.add_cash = function (count, desc) {
    if (!(count > 0 || count < 0)) return;
    this.cash_money += count;
    WORLD.log(this, count, desc);
    if (count >= 0) {
        this.notify("<hio>你获得了" + count + "元宝。</hio>");
    }
    this.send(`{"type":"dialog","dialog":"shop","money":[${this.money},${this.cash_money}]}`);

}
USER.prototype.query_cash = function (is_cash) {
    return this.cash_money;
}
USER.prototype.can_follow = function (npc) {
    if (!this.follower) this.follower = [];
    var max = this.query_temp("max_follower") || 3;
    if (this.follower.length >= max) return false;
    for (var i = 0; i < this.follower.length; i++) {
        if (this.follower[i].path == npc.path) {
            return false;
        }
    }
    return true;
}
USER.prototype.add_follower = function (npc) {
    if (!this.can_follow(npc)) return false;
    var item = {
        path: npc.path,
        id: npc.id
    };
    this.follower.push(item);
    FOLLOWER.INIT(this, item);
    return true;
}
USER.prototype.clear_home = function (clear_follower = true) {
    var home = ROOM.Get("home/yuanzi");
    if (home) {
        home = home.query_copy(this.id)
        if (home)
            home.clear_copy(this);
    }
    if (clear_follower)
        FOLLOWER.CLEAR(this);
    else
        FOLLOWER.RESET(this);
}
USER.prototype.clear_distime = function (pfmid) {
    if (!this.temp) return;
    if (pfmid) {
        this.temp["pfm/" + pfmid] = null;
        this.send('{type:"clearDistime",id:"' + pfmid + '"}');
    } else {
        for (var key in this.temp) {
            if (key.startsWith("pfm/")) {
                this.temp[key] = null;
            }
        }
        this.send('{type:"clearDistime"}');
    }
}
var DIE_MSG = ["\n$N扑在地上挣扎了几下，腿一伸，口中喷出几口<HIR>鲜血</HIR>，死了！\n",
    "\n$N大叫一声倒在地上，挣扎了几下，<HIR>死了</HIR>！\n",
    "\n$N口中喷出几口<HIR>鲜血</HIR>，倒在地上,死了！\n"];

USER.prototype.add_combat_prop = function (name, val) {
    this.add_prop(name, val);
    if (!this.combat_props) this.combat_props = [];
    this.combat_props.push([name, val]);

}

USER.prototype.clear_combat_prop = function (name, val) {
    if (this.combat_props) {
        for (let i = 0; i < this.combat_props.length; i++) {
            this.add_prop(this.combat_props[i][0], -this.combat_props[i][1]);
        }
        this.combat_props = null;
        this._clear_zc_stacks();
        this.recount();
        this.notify_hp();
    }
    this._clear_zc_stacks();
}
// 断线保护：15分钟超时
USER.prototype.DISCONNECT_TIMEOUT = 900000;
USER.prototype.on_disconnect = function () {
    var self = this;
    this.disconnect_timer = setTimeout(function () {
        if (!self.socket || self.socket.readyState !== 1) {
            console.log('[断线] ' + self.name + ' 超时15分钟，强制下线');
            self.end_fight();
            self.moveto(self.query_home());
            WORLD.save();
        }
    }, this.DISCONNECT_TIMEOUT);
};
USER.prototype.on_reconnect = function () {
    if (this.disconnect_timer) {
        clearTimeout(this.disconnect_timer);
        this.disconnect_timer = null;
    }
};
