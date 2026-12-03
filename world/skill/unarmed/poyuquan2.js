this.inherits(SKILL);
this.name = "劈石破玉拳";
this.id = "poyuquan2";
this.source_skill = "poyuquan";
this.grade = 4;
this.family = FAMILIES.HUASHAN;
this.desc = "华山派拳脚功夫，原为劈石及破玉两路拳法绝学";
this.attack_actions = [
"$N右脚立定、左脚虚点，一式「起手式」，左右手一高一低，击向$n的$l",
"$N左脚虚踏，全身右转，一招「石破天惊」，右拳猛地击向$n的$l",
"$N双手大开大阖，宽打高举，使一招「铁闩横门」，双拳向$n的$l打去",
"$N左掌圈花扬起，屈肘当胸，右手虎口朝上，一招「千斤坠地」打向$n的$l",
"$N使一招「傍花拂柳」，上身前探，双拳划了个半圈，击向$n的$l",
"$N双拳划弧，一记「金刚挚尾」，掌出如电，一下子切到$n的手上",
"$N施出「封闭手」，双拳拳出如风，同时打向$n头，胸，腹三处要害",
"$N左脚内扣，右腿曲坐，一式「粉石碎玉」，双拳齐齐捶向$n的胸口"
];
this.parry_actions = [
"$n右脚后撤，劈石破玉拳「起手式」守势沉稳，双手一高一低封住$N的来路",
"$n双拳交错格挡，一招「铁闩横门」展开，如铁门横锁般将$N的攻击拒之门外",
"$n身形微侧，一式「傍花拂柳」守招轻盈施出，$N的猛攻被巧妙拨转方向",
"$n运气沉肘，劈石破玉拳「千斤坠地」守势展开，双臂如千斤重闸封住$N的攻势",
"$n不退反进，一招「粉石碎玉」以硬碰硬，$N的攻击被刚猛拳劲反撞而回"
];
this.can_enables = ["unarmed", "parry"];
this.learn_condition = {
max_mp: 4000,
skill: { unarmed: 400 }
};
this.query_enable_prop = function (lv) {
return {
	unarmed: {
			gj: parseInt(lv * 1.5) + 20,
			mz: parseInt(lv * 1.5) + 10,
			str: parseInt(lv * 250.0 / 1000),
			dex: parseInt(lv * 250.0 / 1000),
	},
	parry: {
			zj: parseInt(lv * 1.5) + 20,
			fy: parseInt(lv * 1.5) + 10,
			con: parseInt(lv * 250.0 / 1000),
	},
}
};

// 破玉的紫霞神功加成：学会就吃（不要求装备在内功上），一阶、进阶取较高等级 ×2；没学紫霞神功照样能放，只是没有加成
function zixia_bonus(me) {
	if (!me || !me.query_skill) return 0;
	return Math.max(me.query_skill("zixiashengong", 0), me.query_skill("zixiashengong2", 0)) * 2;
}

this.pfm = {
po:
{
	name: "破玉",
	distime: 16000,
	enable_skill: "unarmed",
	weapon_type: WEAPON_TYPE.UNARMED,
	mp: 20,
	use: function (me, target, lv) {
			me.do_attack({
			target: target,
			gj: me.gj * 2 + zixia_bonus(me),   // 进阶面板：200% 攻击力 + 紫霞神功加成
			mz: me.mz + lv,         // 等级越高命中越高
			no_weapon: true,
			attack_msg: "<HIY>$N大喝一声，握紧的拳头蒙上一层淡淡的紫色雾气，闪电般重重的击向$n</HIY>",
			damage_msg: "<hir>只见$P的紫拳如同硬玉般砸得$p飞了出去，重重的摔在地上，吐血不止！</hir>",
			miss_msg: "<hic>可是$p奋力闪避，硬生生的躲开了$P这一招。</hic>",
			parry_msg: "<hic>可是$p奋力招架，硬生生的挡开了$P这一招。</hic>"
		});
			me.end_attack(target);
	},
	query_desc: function (me, lv) {
			var bonus = zixia_bonus(me);
			return "凝聚真气奋力一击，造成200%攻击力" + (bonus > 0 ? "<mag>(+" + bonus + "，紫霞神功)</mag>" : "") + "的伤害，等级越高命中越高。";
	}
},
pi: {
	name: "劈石",
	distime: 38000,
	enable_skill: "unarmed",
	weapon_type: WEAPON_TYPE.UNARMED,
	mp: 25,
	use: function (me, target, lv) {
			let par = {
			gj: me.gj,
			mz: me.mz,
			attack_msg: "<HIR>$N沉腰立马，双拳凝聚千斤之力，一声怒喝使出「劈石」绝招，带着裂石之势砸向$n！</HIR>\n",

			miss_msg: "<hic>$n见势不妙，纵身急退，险险避开了$P势大力沉的劈石一击。</hic>",
			parry_msg: "<hic>$n拼尽全力格挡，虽挡住了这一击，却被震得双臂发麻，气血翻涌。</hic>",
			no_weapon: true
		};
			me.do_attack(par);
			if (!par.is_dodge && !par.is_parry) { // 命中（未被闪避/招架）才挂劈石
			let time = 5000 + lv * 2; // 5 秒 + 等级/500 秒（1000 级 7 秒），最多 15 秒
			if (time > 15000) time = 15000;
			// 进阶面板：降低目标 15% 防御和命中
			target.add_status({
				id: "pishi",
				name: "劈石",
				desc: "防御、命中各降低15%",
				downside: true,
				prop: { fy_per: -15, mz_per: -15 },
				duration: time
			}, me);

		}
			me.end_attack(target);

	},
	query_desc: function (me, lv) {
			let time = Math.min(15000, 5000 + lv * 2) / 1000;
			return `劈石一击，命中后可降低目标15%防御和命中，持续${time}秒。`;
	}
}
}
