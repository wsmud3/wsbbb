this.inherits(ROOM);
this.name = "绝壁裂缝";
this.desc = "华山后山一处人迹罕至的绝壁。云雾终年不散，崖壁上隐约可见一道被山崩撕开的裂缝，内里透出幽幽青光。裂缝旁的石壁上刻着两行大字：「纵横江湖三十余载，杀尽仇寇，败尽英雄，欲求一败而不可得。」落款处是一道深达三寸的指痕——剑魔独孤求败。";
this.exits = { "south": "jz/houshan", "north": "jz/waidao1" };
this.no_fight = true;

this.set_item("jz_shibi", "独孤留字石壁", "石壁上刻着独孤求败的绝笔，那深达三寸的指痕令人不寒而栗。", ["参悟留字"]);

this.add_action("read_inscription", "参悟留字", function (me) {
    me.notify("\n<hig>你凝神细读石壁上的刻字，一股苍凉的剑意扑面而来。</hig>\n\n指痕之下另有几行小字，已被风雨蚀得斑驳：\n\n<hic>「吾平生所用之剑，尽葬于此山腹之中。后来者若能一一识得，方知吾道。」</hic>\n\n字迹到此戛然而止，最后一道刻痕深入石骨，仿佛写字之人忽然搁笔，再无话说。");
});
