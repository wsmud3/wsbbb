const assert = require("assert");
const fs = require("fs");
const path = require("path");

global.WORLD = { COMMANDS: {} };
global.UTIL = { diff_time() { return 0; } };
global.OBJ = {
    CREATE(itemPath, count) {
        return { path: itemPath, count: count || 1, notify_action() {} };
    }
};
require("../world/zhenyi.js");

const room = { exits: { west: "jz/wuyitai" }, exits_changed() { this.changed = true; } };
WORLD.ZHENYI.configure_trial_room(room);
assert.strictEqual(room.zhenyi_trial_room, true, "试炼副本必须标记为真意副本");
assert.deepStrictEqual(room.exits, {}, "真意试炼副本不能保留公共房间出口");
assert.strictEqual(room.changed, true, "清空出口后必须刷新出口缓存");

const hotPlayer = {
    id: "hot-player", is_player: true, family: { id: "HUASHAN" }, level: 5,
    temp: { zy_trial_active: "jz_1", zy_trial_owner: "zhenyi_trial:jz:hot-player", zy_trial_deadline: Date.now() + 60000 },
    query_temp(key, def) { return this.temp[key] === undefined ? def : this.temp[key]; },
    set_temp(key, value) { this.temp[key] = value; },
    notify(msg) { this.message = msg; }
};
let hotNpc = null;
global.NPC = {
    CLONE() {
        hotNpc = {
            init_trial(owner, data, intent) { this.owner = owner; this.intent = intent; },
            do_kill(owner) { this.killed = owner; }
        };
        return hotNpc;
    }
};
const hotRoom = {
    items: [hotPlayer], exits: { west: "jz/wuyitai" },
    exits_changed() {}, item_changed(obj) { this.items.push(obj); obj.environment = this; }
};
assert.strictEqual(WORLD.ZHENYI.rehydrate_trial_room(hotRoom, "zhenyi_trial:jz:hot-player"), true, "热更新后应重新接管真意副本");
assert.strictEqual(hotRoom.zhenyi_trial_room, true);
assert.strictEqual(hotNpc.owner, hotPlayer, "热更新后应为原玩家重建化身");
assert.strictEqual(hotNpc.killed, hotPlayer, "重建化身应继续原试炼战斗");

// 旧版（五道真意 + 悟痕）已删除：其他门派既不能扫荡也不能开试炼。
{
    const wd = { id: "wd", family: { id: "WUDANG" }, level: 5, temp: { wd100: 1 }, messages: [],
        query_temp(k, d) { return this.temp[k] === undefined ? d : this.temp[k]; }, notify(m) { this.messages.push(m); } };
    assert.strictEqual(WORLD.ZHENYI.sweep(wd, 1, 1), false, "已删除真意的门派不能扫荡");
    assert.strictEqual(WORLD.ZHENYI.start_trial(wd, 1), false, "已删除真意的门派不能开试炼");
    assert.strictEqual(WORLD.ZHENYI.complete_trial(wd, "zw", 1), false, "已删除真意的试炼不能结算");
}

const root = path.join(__dirname, "..");
const roomSource = fs.readFileSync(path.join(root, "os", "room", "room.js"), "utf8");
const movementSource = fs.readFileSync(path.join(root, "os", "char", "chara_move.js"), "utf8");
const commandSource = fs.readFileSync(path.join(root, "world", "cmd", "skill", "zhenyi.js"), "utf8");
const npcSource = fs.readFileSync(path.join(root, "world", "npc", "pub", "zhenyi_trial.js"), "utf8");
const zhenyiSource = fs.readFileSync(path.join(root, "world", "zhenyi.js"), "utf8");
assert.ok(roomSource.includes("zhenyi_trial_room") && roomSource.includes("zhenyi trial_complete") && !roomSource.includes("zhenyi trial_exit"));
assert.ok(movementSource.includes("cur_room.zhenyi_trial_room") && movementSource.includes('"zy_trial_active"') && movementSource.includes('"zy_trial_exiting"'), "试炼中只能由受控离场流程越过移动拦截");
assert.ok(commandSource.includes('action === "trial_complete"') && commandSource.includes('action === "trial_confirm"') && commandSource.includes('action === "trial_cancel"'));
assert.ok(npcSource.includes('this.trial_mode === "endure"') && npcSource.includes("this.on_before_fight") && npcSource.includes("this.on_kill"));
assert.ok(npcSource.includes("this.hp = 1") && npcSource.includes("return false"));
assert.ok(npcSource.includes("zy_trial_npc_dead") && npcSource.includes("complete_trial(owner"));
assert.ok(zhenyiSource.includes("zy_trial_completed") && zhenyiSource.includes("confirmTrial"));
assert.ok(zhenyiSource.includes("rehydrateTrialRoom") && roomSource.includes("rehydrate_trial_room(newRm, key)"), "热更新必须重建真意副本隔离与化身");
assert.ok(zhenyiSource.includes("zy_trial_deadline") && npcSource.includes('query_temp("zy_trial_deadline"'), "热更新续接不得重置试炼总时限");
assert.ok(zhenyiSource.includes("snapshotEnergy") && zhenyiSource.includes("restoreEnergy"), "试炼建立失败必须恢复完整精力字段");
assert.ok(npcSource.indexOf('this.trial_mode === "endure"') < npcSource.indexOf("clearTimeout(this.trial_timeout_handler)"), "坚持类 NPC 被误击杀时不能清掉存活计时器");
console.log("真意试炼副本、动作栏、旧真意已移除和坚持类 NPC 保护校验通过");
