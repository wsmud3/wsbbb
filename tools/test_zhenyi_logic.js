const assert = require("assert");
global.WORLD = { COMMANDS: {} };
require("../world/zhenyi.js");

function player() {
    // 现存真意只有华山「无剑·无招」（剑冢五关见 test_zhenyi_huashan_v2.js）；其他七派旧版真意已删除。
    const temp = { wd100: 1 };
    const bits = {};
    return {
        id: "tester", family: { id: "HUASHAN" }, level: 5, temp, bits, items: [], commands: [], messages: [],
        query_temp(key, def) { return this.temp[key] === undefined ? def : this.temp[key]; },
        set_temp(key, value) { this.temp[key] = value; return value; },
        add_temp(key, value) { this.temp[key] = (this.temp[key] || 0) + value; return this.temp[key]; },
        remove_temp(key) { delete this.temp[key]; },
        query_bool(key, bit) { return !!((this.bits[key] || 0) & (1 << bit)); },
        set_bool(key, bit, value) { this.bits[key] = value ? ((this.bits[key] || 0) | (1 << bit)) : ((this.bits[key] || 0) & ~(1 << bit)); },
        is_fighting() { return false; },
        notify(msg) { this.messages.push(msg); }, send() {},
        send_commands(...args) { this.commands.push(args); },
        find_obj_bypath(path) { return this.items.find(item => item.path === path); },
        add_obj(path, count = 1) {
            let item = this.find_obj_bypath(path);
            if (item) item.count += count;
            else { item = { path, count }; this.items.push(item); }
            return item;
        },
        remove_obj(item, count) {
            if (!item || item.count < count) return null;
            const removed = { path: item.path, count };
            item.count -= count;
            if (!item.count) this.items.splice(this.items.indexOf(item), 1);
            return removed;
        }
    };
}

global.FAMILIES = Object.assign(global.FAMILIES || {}, { HUASHAN: { name: "华山派" }, WUDANG: { name: "武当派" } });
const Z = WORLD.ZHENYI;
assert.deepStrictEqual(Object.keys(Z.DATA), ["HUASHAN"], "只剩华山独孤剑冢的真意，其他七派旧版真意已删除");

const me = player();
me.set_bool("fb2", 3, true);   // 旧版各派独立禁地位
me.set_bool("fb2", 10, true);  // 旧版山外山位（已前移到第 3 位，由宗师自动解锁按新位重新开启）
assert.strictEqual(Z.check_unlock(me, true), true, "华山弟子达到条件应解锁云湺山");
assert.strictEqual(me.query_bool("fb2", Z.HUB_JD), true, "应解锁云湺山");
assert.strictEqual(me.query_bool("fb2", 3), false, "旧版各派独立禁地位应清除");
assert.strictEqual(me.query_bool("fb2", 10), false, "旧版山外山位应清除");
assert.strictEqual(me.query_temp("jd_layout", 0), 2, "禁地位布局只迁移一次");
assert.strictEqual(Z.can_enter_hub(me, false), true, "华山弟子达到条件可进云湺山");
{ const loner = player(); loner.family = { id: "NONE" };
  assert.strictEqual(Z.can_enter_hub(loner), false, "无门派不能进云湺山");
  assert.ok(loner.messages.pop().includes("无门无派")); }
assert.strictEqual(Z.enter_from_hub(me, "zw"), false, "已删除真意的门派禁地进不去");

// 删除七派旧版真意后的存档迁移：领悟、重数、次数、启用状态、悟痕道具全部清掉，云湺山对他们关闭。
const wd = player();
wd.family = { id: "WUDANG" };
Object.assign(wd.temp, { zy_zw_1: 1, zy_level_zw_1: 3, zy_clear_zw_1: 1, zy_daily_zw_2: 4, zy_active: "zw_1", zy_active_zw: 1, zy_pz_zw_2: 1,
    zy_migrate_version: "20261119a:WUDANG" });
wd.add_obj("st/zhenyi_hen#zw_1", 12);
wd.set_bool("fb2", Z.HUB_JD, true);
Z.migrate(wd);
for (const key of ["zy_zw_1", "zy_level_zw_1", "zy_clear_zw_1", "zy_daily_zw_2", "zy_active", "zy_active_zw", "zy_pz_zw_2"])
    assert.strictEqual(wd.query_temp(key, undefined), undefined, "旧真意记录应清除：" + key);
assert.strictEqual(wd.find_obj_bypath("st/zhenyi_hen#zw_1"), undefined, "旧真意悟痕道具应清除");
assert.strictEqual(wd.query_bool("fb2", Z.HUB_JD), false, "没有真意的门派不再开放云湺山");
assert.strictEqual(Z.get_active(wd), null, "旧真意不再生效");
assert.strictEqual(Z.serialize(wd), null, "没有真意的门派不显示真意面板");
assert.strictEqual(Z.can_enter_hub(wd), false);
assert.ok(wd.messages.pop().includes("暂无本门禁地"), "有门派但暂无禁地时提示不应说无门无派");

// 旧版真意的战斗效果已删除：攻击、受伤钩子对普通角色原样放行。
assert.strictEqual(Z.modify_attack(me, { hp: 100, max_hp: 100 }, {}, 100, { grade: 5, family: me.family }), 100);
assert.strictEqual(Z.modify_damage(me, null, 100), 100);
assert.strictEqual(Z.begin_pfm(me, null, { id: "huashanjianfa/jianjue" }, { grade: 5, family: me.family }), null);

const firstTrial = Z.trial_stats(Z.DATA.HUASHAN.stages[0]);
assert.deepStrictEqual([firstTrial.max_hp, firstTrial.gj, firstTrial.skill], [12000000, 140000, 2500], "第一关化身沿用旧 NPC 起步数值");
assert.strictEqual(Z.allow_public_npc("jz/houshan", "jz/jianyi_yeling"), false, "禁地旧 NPC 不应继续生成");
assert.strictEqual(Z.allow_public_npc("jz/houshan", "pub/zhenyi_shiyantai#jz_1"), true, "正式试炼引导 NPC 必须保留");

const stale = player();
stale.temp.zy_trial_active = "jz_1";
stale.temp.zy_trial_owner = "zhenyi_trial:jz:tester";
stale.temp.zy_trial_return = "jz/houshan";
stale.environment = { path: "jz/houshan", owner: "zhenyi_public:jz", parent: { id: "jz" }, items: [] };
assert.strictEqual(WORLD.ZHENYI.ensure_trial_state(stale, true), false, "NPC 已消失的旧试炼状态必须判为失效");
assert.strictEqual(stale.query_temp("zy_trial_active", ""), "", "旧试炼残留必须自动清理");
assert.ok(stale.messages.some(message => message.includes("残留状态已经自动清理")), "应告知玩家可以重新挑战");

const reconnected = player();
reconnected.temp.zy_trial_active = "jz_1";
reconnected.temp.zy_trial_owner = "zhenyi_trial:jz:tester";
reconnected.environment = {
    owner: "zhenyi_trial:jz:tester", parent: { id: "jz" },
    items: [{ is_zhenyi_trial: true, trial_owner: { id: "tester" } }]
};
assert.strictEqual(WORLD.ZHENYI.ensure_trial_state(reconnected, true), true, "重连后应按角色 ID 重新识别仍存活的试炼化身");

me.level = 4;
assert.strictEqual(Z.get_active(me), null, "未到武帝时真意不得生效");
assert.strictEqual(Z.is_allowed_skill({ grade: 6, family: me.family }, me), false, "grade 6 必须被运行时拦截");
assert.strictEqual(Z.is_allowed_skill({ grade: 5, family: { id: "WUDANG" } }, me), false, "非同一门派对象不得被强化");
assert.strictEqual(Z.is_allowed_skill({ grade: 5, family: me.family }, me), true, "本门非红技能可受强化");

console.log("真意逻辑通过：只剩独孤剑冢、旧真意存档清理、云湺山入口、残留试炼自愈、固定 NPC 档位与技能边界均正常。");
