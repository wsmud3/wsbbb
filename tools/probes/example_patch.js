// 技能试打的临时改动示例：把剑冢重剑化身的内力改成 1000 万再试打（只在这次试打的进程里生效，不改仓库文件）。
//   node tools/probe_skill.js --caster trial:jz:3 --target player --skill xuantiejianfa --pfm haichao --patch tools/probes/example_patch.js
// 可导出一个函数（等同 before），或对象 { before(ctx), afterBuild(ctx, caster, target), afterRun(ctx, result) }。
// ctx：{ WORLD, SKILL, NPC, opts, sim }
module.exports = {
    before(ctx) {
        const st = ctx.WORLD.ZHENYI.find_trial(ctx.WORLD.ZHENYI.DATA.HUASHAN, 3);
        st.avatar_stats = Object.assign({}, st.avatar_stats, { max_mp: 10000000 });
    },
    afterBuild(ctx, caster, target) {
        // 也可以在这里直接改双方：caster.gj *= 1.2; target.add_status({...}) 等
    },
};
