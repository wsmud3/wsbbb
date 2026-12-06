	this.inherits(AREA);
	this.set({
	    id: "cuifu",
	    name: "财主家",
	    desc: "扬州城的一个土财主家，养了几个看家护院，在本地是横行霸道。",
	    score: 100,
	    is_show: true,
	    first: "yz/cuifu/caizhu",
	    is_copy: true,
    record_0: true,    // 记录单人通关/扫荡次数（副本次数兑换、橙装次数门槛要用）
    record_1: true,
	    expend: 10,
	    exp: 700,
	    pot: 700,
	    is_multi: false,
	    is_diffi:true,
	    room_path: "yz/cuifu/",
	    ss_title: "护花使者"
	});
	this.map = [ { n: "大门", id: "yz/cuifu/caizhu", p: [0, 2], exits: ["n"] },
	                    { n: "大院", id: "yz/cuifu/dayuan", p: [0, 1], exits: ["n"] },
	                    { n: "后院", id: "yz/cuifu/houyuan", p: [0, 0], exits: ["w", "e1d"] },
	                    { n: "东厢", id: "yz/cuifu/dongxiang", p: [1, 0] },
	                    { n: "西厢", id: "yz/cuifu/xixiang", p: [-1, 0] }
	];
	this.drops = ["eq/lv0/jd_cloth", "eq/lv0/jd_shoes", "sp/yz/yaoshi", "eq/lv1/cui_sz", "eq/lv1/gold_ring", "sp/yz/box1", "book/book#unarmed", "book/book#parry", "book/book#dodge"];

		this.quick_drops = [
	    { obj: "money/silver", min: 1, max: 10 },
	    { obj: ["eq/lv0/jd_cloth", "eq/lv0/jd_shoes", "sp/yz/yaoshi", "eq/lv1/cui_sz", "eq/lv1/gold_ring", "book/book#unarmed", "book/book#parry", "book/book#dodge"], odds: 10000 },
	];

// 小箱子（开出约 1 两黄金）不进普通扫荡池：只在困难扫荡时，每天前 5 次各给一个
this.on_quick_over = function (me, isdiff) {
    if (!isdiff) return;
    if (me.query_temp("cuifu_box_sd", 0) >= 5) return;
    me.add_temp("cuifu_box_sd", 1, UTIL.diff_time());
    var obj = me.add_obj("sp/yz/box1", 1);
    if (obj) me.send("你获得了一" + obj.unit + obj.color_name + "。");
};
