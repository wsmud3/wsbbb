// 门派战门派分与首席：击杀敌派 NPC 按品级给门派分（绿1 蓝2 黄5 紫10 橙50 红100）；
// 师门物资的功绩计入门派功绩榜，排行任务按榜选出首席。
"use strict";
const npcOf = (fam, level) => { const n = NPC.CLONE("pub/menpai"); n.init_from(fam, level); return n; };
module.exports = {
    name: "门派战·门派分与首席",
    start: "huashan/lianwu",
    steps: [
        { name: "交战中击杀敌派各品级 NPC 按表加门派分", check: me => {
            const hs = me.family, wd = FAMILIES.WUDANG;
            hs.battle_family = wd.id; wd.battle_family = hs.id; hs.battle_score = 0; wd.battle_score = 0;
            try {
                for (const lv of [0, 1, 2, 3, 4]) { const n = npcOf(wd, lv); if (lv === 4) n.grade = 5; n.on_died(me); }
                const want = 1 + 2 + 5 + 10 + 50;
                if (hs.battle_score !== want) return "华山门派分 " + hs.battle_score + "，应为 " + want;
                if (wd.battle_score !== 0) return "被杀的一方不该加分";
                return me.query_temp("fam_battle_pts", 0) === want || "个人分 " + me.query_temp("fam_battle_pts", 0);
            } finally { hs.battle_family = null; wd.battle_family = null; }
        } },
        { name: "NPC 称号颜色与品级一致（替身/长老为橙）", check: () => {
            const n = npcOf(FAMILIES.WUDANG, 4);
            return n.title.indexOf("<hio>") === 0 || n.title;
        } },
        { name: "门派功绩计入功绩榜，排行任务选出首席", check: me => {
            const hs = me.family; hs.tops = {};
            hs.add_gongji(me, 480);
            if (!hs.tops[me.id] || hs.tops[me.id].score < 480) return "功绩榜没有记录";
            TASK.GET("top").sort_family(hs);
            return WORLD.DATA.query_temp(hs.id + "_top") === me.id || "首席是 " + WORLD.DATA.query_temp(hs.id + "_top");
        } },
    ],
};
