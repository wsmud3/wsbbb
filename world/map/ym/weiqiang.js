this.inherits(ROOM);
this.name = "围墙";
this.desc = "只见眼前是一堵高高的<cmd cmd='look wei'>围墙</cmd>，周围并没一扇门户。围墙里有两栋茅屋，一圆一方。";
this.exits = {
    "south": "ym/zhaoze3",
    "east": "ym/maowu",
};
this.set_npc(["ym/eyu", 2]);
this.set_item("wei", "围墙", "围墙以泥石混着烂泥砌成，墙头长满青苔，高约丈余，四面不见门户。墙外是一片黑沉沉的泥沼，泥水中不时冒出几个气泡。");
