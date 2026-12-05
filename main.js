"use strict";
// 游戏里的每日/每周刷新（5 点）、活动时间都按北京时间设计；服务器系统时区是 UTC，不固定会晚 8 小时（北京时间 13 点才刷新）
process.env.TZ = "Asia/Shanghai";

globalThis['__PATH'] = {
    BASE: "./os/",
    WORLD: "./world/",
    COMMAND: "./world/cmd/",
    SKILL: "./world/skill/",
    MAP: "./world/map/",
    NPC: "./world/npc/",
    OBJ: "./world/obj/",
    TASK: "./world/task/",
    AREA: "./world/area/",
    FAMILY: "./world/family/",
    EXTENDS: "./world/extends/",
    DATA: "./data/",
    DEF_DATA: "./data/def/"
};


require('dotenv').config();
const testScope = require('./os/test-scope');
if (testScope) __PATH.DATA = testScope.data;


const fs = require("fs");
function readdir(path) {
    var files = fs.readdirSync(path);
    for (var i = 0; i < files.length; i++) {
        var sub_path = path + files[i];
        var stat = fs.statSync(sub_path);
        if (stat.isDirectory()) {
            readdir(sub_path + "/");
        } else {
            require(sub_path);
        }
    }
}

globalThis['__CONFIG'] = require('./config');
async function require_os() {

    const path = require('path');
    for (var item in __PATH) {
        __PATH[item] = path.isAbsolute(__PATH[item]) ? __PATH[item] : path.join(__dirname, __PATH[item]);
    }
    readdir(__PATH.BASE);
    await __CONFIG.init();
}
require_os().then(async () => {
    await WORLD.startup(process.argv[2]);
    // Admin IPC server for web.js <-> game process communication
    try {
        require("./os/admin-server").start();
    } catch (e) {
        console.error('[Admin IPC] Failed to start:', e.message);
    }
});


// 优雅关闭：保存所有玩家数据后再退出
let shutdownPromise = null;
// exitCode：保存成功时的退出码（崩溃路径传 1，让 pm2 能看出是异常退出）
async function gracefulShutdown(signal, exitCode) {
    if (shutdownPromise) return shutdownPromise;
    shutdownPromise = (async function () {
        console.log('收到%s信号，正在保存数据...', signal);
        if (typeof WORLD !== 'undefined') {
            WORLD.status = -1;
            if (WORLD.heart_beat_service) clearInterval(WORLD.heart_beat_service);
        }
        let ok = false;
        try {
            ok = !!(typeof WORLD !== 'undefined' && await WORLD.save());
            if (typeof WORLD !== 'undefined' && WORLD.DB && WORLD.DB.drainRoleSaves && !await WORLD.DB.drainRoleSaves()) ok = false;
            if (ok) console.log('数据保存完成，服务器关闭');
            else console.error('数据保存失败，服务器以错误状态退出');
        } catch (e) {
            console.error('保存数据失败:', e.message);
        }
        process.exit(ok ? (exitCode || 0) : 1);
    })();
    return shutdownPromise;
}
// 供 os/logger.js（崩溃）与 os/admin-server.js（后台关服）复用同一条关服流程
globalThis.__gracefulShutdown = gracefulShutdown;
process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));

// uncaughtException / unhandledRejection 统一由 os/logger.js 处理（记录 + 走 gracefulShutdown 退出），
// 这里不再重复注册：以前两处处理器同时生效，一个"记录后继续"、一个"存档后退出"，行为互相矛盾。

// === 运维定时任务 ===
setInterval(function () {
    try {
        if (WORLD && WORLD.DATA && WORLD.DATA.backup) WORLD.DATA.backup();
    } catch(e) { console.error('[备份] 失败:', e.message); }
    var mem = process.memoryUsage();
    if (mem.heapUsed > 524288000) {
        console.warn('[监控] 内存过高: ' + Math.round(mem.heapUsed/1048576) + 'MB, 执行GC');
        if (global.gc) global.gc();
    }
    var players = (WORLD && WORLD.USERS) ? WORLD.USERS.length : 0;
    if (players > 0) console.log('[监控] 在线: ' + players + ' | 内存: ' + Math.round(mem.heapUsed/1048576) + 'MB | 运行: ' + Math.floor(process.uptime()/3600) + 'h');
}, 3600000);
