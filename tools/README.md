# tools —— 脚本与工具

按用途分四类。**只读检查/测试类**接入 `npm test`（CI 会跑）；**一次性脚本**已移入
[`archive/`](archive/)，保留作历史记录但不要直接运行。

## 1. 回归测试（接入 `npm test`，CI 会执行）

| 脚本 | 覆盖 |
|---|---|
| `test_acceptance.cjs` | 端到端验收（`--strict`） |
| `test_server_isolation.js` | 测试服/正式服数据隔离：越界角色必须被剔除、本服角色不得误伤、冷启动路径 |
| `test_system_integrity.js` | 系统完整性 |
| `test_release_safety.cjs` | 发布安全（`.git` 状态、产物一致性等） |
| `test_external_fixes.cjs` | 外部报告的修复项 |
| `test_equipment_recast.js` | 自制装备重铸 |
| `test_zc_command.js` | 自创武学命令：**资源可加载性（零反斜杠转义）+ 按钮 HTML 质量 + 命令注册契约 + 报文渲染** |
| `test_zhenyi_logic.js` / `test_zhenyi_trial.js` | 真意系统逻辑与试炼 |
| `test_admin_panel.js` / `test_admin_api.js` / `test_admin_stats.cjs` | 后台面板与接口 |
| `sim_sws_store.js` | 山外山商店模拟 |

## 2. 校验脚本（接入 `npm test`）

| 脚本 | 覆盖 |
|---|---|
| `check_source_encoding.js` | 源码编码（UTF-8 / BOM / 行尾） |
| `validate_zhenyi.js` / `validate_zhenyi_ui.js` | 真意数据与 UI 一致性 |
| `validate_rooms.js` | 房间定义 |
| `validate_sws.js` | 山外山 |
| `check_release_assets.js` | 发布产物的 `www` 引用是否存在（CI + 部署用） |

## 3. 部署与运维（由 `deploy/` 调用）

| 脚本 | 用途 |
|---|---|
| `build_frontend.js` | 构建前端产物（`npm run build` 调用）；产物 `www/` 随提交入库，`deploy/pull.sh` 不再构建，只用 `check_release_assets.js` 校验 |
| `check_deploy_health.js <sha>` | 校验三个服务上报的 release 是否等于给定 sha |
| `backup_database.js` | 数据库备份 |

## 3b. 部署前自检

| 脚本 | 用途 |
|---|---|
| \`check_repo_ownership.js [--fix] [--quiet]\` | 找出会**静默阻塞自动部署**的仓库状态问题：非 \`mud\` 属主的已跟踪文件/目录（git 无法覆盖它们，merge 会在"恰好要改到它们"时失败）、当前分支不是 main、工作区脏、\`.git\` 不可写、残留锁文件。\`--fix\` 在 root 身份下自动修属主。已接入 \`deploy/pull.sh\` 作为前置诊断。 |

预防性自愈由 \`/home/mud/bin/repair-repo-ownership.sh\`（root，每日 cron）负责。

## 4. 审计工具（手工执行，只读）

见 [`audit/README.md`](audit/README.md)。共 4 个：按钮质量与安全、报文/转义/fallback、
自创武学重构保真度对比、`send_commands` 调用点扫描。

## 5. 手工测试与修复工具（不接入 CI）

| 脚本 | 用途 |
|---|---|
| `test_sws_e2e.js` | 山外山端到端冒烟（需本地起 web.js + main.js，分 stage1/stage2） |
| `test_chat_text.html` | 浏览器打开即跑的 `chatText()` XSS 单测 |
| `repair_sws_data.js` | 修复旧版山外山存档（对象被写成 `[object Object]` 导致存档无法解析） |
| `isolation_fixture.js` | `test_server_isolation.js` 的子进程夹具（非独立工具） |
| `mush_ws_capture.user.js` | 浏览器用户脚本：副本地图探索采集 |
| `audit_external_report.cjs` | `BUG_REPORT.md` 的只读探针（非回归） |

## archive/ —— 已归档的一次性脚本

这些脚本对**当时的**副本/技能/NPC/房间内容做过一次性批量修改，输入或目标与现行数据不一致，
**再运行可能覆盖现行内容**，因此移入归档。需要查历史做法时再读。

- `apply_backup_npcs.js`
- `assign_missing_npcs.js`
- `fix_critical_rooms.js`
- `gen_fb_rooms.js`
- `balance_npc.js`
- `fix_maxhp.js`
- `fix_npc_paths.js`
- `fix_npc_refs.js`
- `enhance_attacks.js`
- `fix_skill_descs.js`
- `check_skills.js`
- `audit_skills.js`
- `clean_vite_assets.js`
- `restart.sh`
- `production_upgrade.py`

## 6. 开发辅助工具

| 命令 | 用途 |
|---|---|
| `npm run test:all` | 统一测试入口：自动发现 `tools/` 下的 `test_*`、`validate_*` 等脚本并行跑完汇总（约 15 秒）。`node tools/run_tests.js lianyao` 只跑文件名含关键字的；`--list` 只列出；需要外部服务的 `test_sws_e2e.js` 自动跳过 |
| `npm run lint` | ESLint，只开能直接抓 bug 的规则（未定义变量、重复键、自赋值、不可达代码等）。引擎全局自动从 `os/`、`world/extends/` 扫描；源码需要引擎清洗才能运行的老文件，会先按引擎的 `sanitizeScript` 清洗再检查。配置见根目录 `eslint.config.js` |
| `npm run audit:skills` | 技能与装备写法审计：`audit/audit_constants.js` 引用了不存在的常量（如 `WEAPON_TYPE.UNARMED`）；`audit/audit_busy.js` 忙乱写法（手写标记、漏 `is_busy`、没传施法者）；`audit/audit_combat_text.js` 战斗描写里写了数值。各脚本加 `--strict` 时有发现即失败 |
| `npm run probe -- …` | 技能试打（`probe_skill.js`）：在真实引擎里让施法者对目标放绝招、平 A 或对打一段时间，统计伤害与击杀。角色可以是按境界构造的玩家、真意试炼化身、任意 NPC；可改面板（`--target.set max_hp=750万`）、加属性（`--target.buff diff_sh_per2=99`）、目标不死只量伤害（`--target.nodie`）。`--patch 文件.js` 在试打前执行临时改动（改技能、关卡配置、公式），不必改仓库文件，示例见 `probes/example_patch.js`。完整参数见脚本开头 |
| `npm run smoke` | 技能冒烟测试（`smoke_skills.js`，几秒，已接入 `npm test`）：每门技能装到所有可装部位、配上兵器，与武帝玩家对打 60 秒（虚拟时间），自动出招不放的绝招再手动放一次；检查异常、NaN/Infinity、战斗描写与技能说明里的 undefined/NaN、说明里写了公式。`--unused` 看哪些绝招靠手动才放出来，`--patch` 接口同试打，可先验证改动不会坏 |
| `npm run coverage:skills` | 技能代码覆盖率（c8，约 1 分钟）：跑全部测试 + 冒烟测试，列出每个技能文件里一次都没执行过的函数——测试碰不到的代码。`--reuse` 用上次数据，`--html` 出逐行报告到 `coverage/` |
| `npm run panel -- 技能id` | 技能面板导出（`skill_panel.js`）：部位属性、每个绝招的内力 / 出招 / 冷却 / 说明。`--lv 1,500,1000` 多个等级并排看成长；`--expect sword.gj=2010 --expect 破气诀.cd=20`（或一个 JSON 文件）和官方面板逐项对照；`--full` 打印玩家看到的整页。默认用无装备的白板角色，冷却不含装备减免 |
| `npm run rank` | 技能强度排行（`rank_skills.js`，几秒）：每门技能与武帝玩家对打 120 秒，按部位排每秒伤害 / 承伤，标出同部位同品级里偏强、偏弱的。随机数固定，`--save 快照.json` 存下、改完 `--compare 快照.json` 看变化；`--patch` 先试改动再比 |
| `npm run flow -- 流程.js` | 流程跑通器（`run_flow.js`）：在真实引擎里让玩家按流程文件走路、点可点文字、点按钮、解机关、开试炼、打化身，每步检查输出与所在房间，失败时打印现场。流程放在 `flows/`，`npm run flows` 全部跑（已接入 `npm test`）。写法见脚本开头，示例 `flows/huashan_jz.js` |
| `npm run check:saves -- 数据库文件` | 存档兼容检查（`check_saves.js`）：用当前代码只读载入数据库里每个角色，列出载入失败、引用已删除的技能 / 物品 / 房间 / 门派 / 随从的角色。删改技能、物品、房间后，上线前对正式库副本跑一遍 |
| `node tools/validate_room_links.js` | 房间可点文字检查（已接入 `npm test`）：每处可点文字点了都要有反应（`look` 的物件存在、命令存在），物件按钮都有处理函数 |
| `npm run play -- "命令" …` | 远程试玩（`remote_play.js`）：用测试账号登录运行中的服务器（和网页客户端同一套 WebSocket 协议，不需要浏览器），依次发命令并把返回整理成文字；`-i` 交互模式，`--raw` 看原始消息。账号放在仓库外的 `~/.config/wsmud_test/account.json` |
| `npm run read:xlsx -- 文件.xlsx` | 读取 Excel / CSV 设计表（SheetJS），可输出 JSON；脚本里可 `require("./tools/read_xlsx.js").readTable(file)` |
| `npm run extract:rar -- 文件.rar 目录` | 解压 RAR（如原版框架 `wsmud2.rar`）到仓库外的空目录，用于对照原版代码；压缩包内容按不可信数据处理，只读不运行 |

试打示例：

```bash
# 剑冢重剑化身对 750 万血、防御 2 万、免伤 20% 的武帝玩家放海潮汹涌，试 10 次，只量伤害
npm run probe -- --caster trial:jz:3 --target player --skill xuantiejianfa --pfm haichao --times 10 \
  --target.set max_hp=750万 --target.set fy=20000 --target.set diff_sh_per=20 --target.nodie --segments
# 临时把化身内力改成 1000 万再试（只在这次进程里生效）
npm run probe -- --caster trial:jz:3 --target player --skill xuantiejianfa --pfm haichao --patch tools/probes/example_patch.js
# 剑魔与武帝玩家对打 60 秒
npm run probe -- --caster trial:jz:5 --target player --fight 60 --target.nodie
```
