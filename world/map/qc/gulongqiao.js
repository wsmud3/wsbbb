this.inherits(ROOM);
this.name = "古龙桥";
this.desc = "你走在古龙桥上。望见岩壁上一个<span cmd='look cao'>大裂槽</span>。宽二十余丈深，深达六、七丈，传说是张天师降魔时以笔划山而过的仙家痕迹。";
this.exits = {
    "south": "qc/tianshidong",
    "northup": "qc/sanwan",
};
this.set_npc([]);
this.set_item("cao", "大裂槽", "岩壁上一道极长的裂槽，自山顶直划而下，槽壁光滑如削，不见半点碎石崩落的痕迹，果真像是一笔划成。站在桥上俯看，槽底云气翻涌，深不见底。");
