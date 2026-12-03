this.inherits(ROOM);
this.name = "大厅";
this.desc = "这里是桃花山庄的正厅。整个大厅十分宽阔。厅中挂满了各种名家的书法真迹。但最显眼的则是正中挂的一幅<cmd cmd='look duilian'>对联(duilian)</cmd> ";
this.exits = {
    "west": "th/qianyuan",
    "east": "th/shufang",
    "north": "th/woshi",
};
this.set_npc([]);
this.set_item("duilian", "对联", "一副以碧玉镶嵌的对联，字迹飘逸洒脱，笔势中隐含剑意：「桃花影落飞神剑，碧海潮生按玉箫。」");
