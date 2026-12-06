this.inherits(ROOM);
this.name = "东厢"
this.desc = "这是一个昏暗的房间，窗户都被钉死。地上放着皮鞭、木棍等刑具，显然这是财主私立公堂，折磨仆人、丫鬟的所在。一个丫鬟被绳子绑着，浑身赤裸跪在地上哭哭啼啼，身上是一道道的伤口。墙角有个<cmd cmd='look gui'>柜子</cmd>，好像放了不少东西。";
this.exits = {  "west": "yz/cuifu/houyuan" };
this.set_npc("yz/cuifu/yahuan");
// 丫鬟被救走后，这间（副本里每人一份）房间的描述不再写她被绑着
this.on_maid_rescued = function () {
    this.desc = this.desc.replace("一个丫鬟被绳子绑着，浑身赤裸跪在地上哭哭啼啼，身上是一道道的伤口。",
        "地上散落着几截割断的绳子，还沾着斑斑血迹，原先绑在这里的丫鬟已经被人救走了。");
    this.json = null;   // 丢掉缓存的房间数据，下次 look 用新描述
};
this.set_item("gui", "柜子", "一个黑乎乎的柜子，里面不知道放了什么。", [[
    "search", "搜索", function (me, par) {
        if (par != "gui") {
            return;
        }
        if (me.query_temp("fb/cuifu/yahuan") == 3) {
            me.send_room("$N仔细翻了翻柜子，从柜子下面找到一个小箱子。");
            me.set_temp("fb/cuifu/yahuan",4);

            // 开小箱子属于非击杀事件，+10 分，补足 90 -> area.score(100) 的差额。
            // 每次副本只能搜到一次：上面要求剧情状态为 3、这里改成 4，进副本时状态会重置。
            // （原先另用玩家身上不过期的 cuifu_box 去重，导致每人只有第一次能加分，之后最多 90%）
            me.add_fbscore(10);
            me.notify("<hiy>你从小箱子里摸出几件值钱的物事，悄悄揣进怀里。</hiy>");
            var obj = me.add_obj("sp/yz/box1", 1);
            if (obj) {
                me.send_room("$N得到了一个" + obj.color_name + "。");
            }
        
        } else {
            me.notify("你胡乱在柜子里上面翻了几下，什么都没发现。");
        }
        return true;
    }
]]);