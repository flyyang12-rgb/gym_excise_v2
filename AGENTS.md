# AGENTS.md

本文件是 `gym_excise_v2` 的开发入口。用户说明、环境变量和部署步骤见 [README.md](README.md)。修改登录、饮食、记账或同步前，先读[需求与验收清单](docs/requirements.md)，再读[任务拆分](docs/tasks.md)和[参考项目对照](docs/references.md)。

## 项目边界与产品红线

「健身小助手 v2」是面向晚间训练新手的中文 Next.js 单页应用（App Router + React 19 + TypeScript），正式站登录后直接显示训练，按同一账号同步训练、饮食和记账。所有记录均可跳过。

- **与旧站完全隔离**：同级目录的 `../gym_excise_plus` 是仍在运行的旧版静态站。**严禁修改 `../gym_excise_plus` 中的任何文件，也不得影响其 GitHub Pages 或旧接口部署。**
- **核心路径不被打断**：会话通过验证后，训练首屏直接展示当前训练日与首个待练动作，不插入额外引导、评分卡或表单。整套训练完成后的练后拉伸弹窗是唯一允许的自动弹窗。
- **记录自愿**。身高体重、训练重量、饮食、收支和打卡均可跳过。生产环境必须先验证会话。仅开发模式在无 Supabase 配置时可单机预览。
- **不制造焦虑**：新增用户文案使用中文，表达直接、温和、支持新手。禁止使用「失败、落后、超标、已错过、欺骗餐、罪恶」等词。不做热量红字警告、断签惩罚、排名或体重倒计时。
- **目标与范围克制**：仅保留「增肌（`muscleGain`）/ 减脂（`fatLoss`）」两个目标与每周 3 / 4 / 5 练三种频率（默认增肌、每周 4 练），不新增第三个目标。所有共享功能必须同时核对两套目标与三种频率。不把产品做成热量追踪器、自定义排课器或复杂后台。
- **无 AI 问答**：已彻底移除 AI 问答界面、弹窗与 `/api/ai-coach` 接口，不再维护 AI 密钥或 AI 上下文。
- **以代码为准**：阅读代码确认现状，修改功能、数据结构、数据库脚本或配置后同步更新 `AGENTS.md` 与 `README.md`。

## 视觉与样式规范（浅米·赤陶 简洁扁平）

- 延续 `src/app/globals.css` 底部的浅米·赤陶扁平视觉层：页面底色 `#faf8f4`，顶部主卡 `--hero-bg: #ebe4d8`，深咖 `--ink: #2b2622`（仅用于选中态与主操作卡），赤陶 `--accent / --accent-solid: #c4552d`（`--accent-deep: #a8441f`、`--accent-soft: #f8e9e1`），卡片细边 `--card-line: #e6e5e0`。
- **纯色、扁平、细边框**：不使用渐变、发光效果或厚重阴影。
- **少滚动、单屏优先**：通过去掉重复区块与页内分段切换减少上下滑动，不在操作前堆放重复说明段。
- 新增或局部迭代样式使用 **CSS Modules**（如 `TrainingCompact.module.css`、`SubView.module.css`、`Records.module.css`、`CheckinCalendar.module.css`、`Journal.module.css`、`NutritionModule.module.css`、`LedgerModule.module.css`），优先复用全局 CSS 变量，不写死孤立色值，不随意向 `globals.css` 堆积业务样式。
- 按钮保留明确主次：主提交使用 `.primary`（赤陶实心），次要操作白底细边，取消使用 `.ghost`，删除使用中性 `.danger`。

## 命令与运行环境

要求 Node.js `24.x`（`package.json` 已声明 `engines.node: "24.x"`），命令在 `gym_excise_v2` 根目录执行。

```bash
# 安装依赖（国内网络建议使用镜像）
npm ci --registry=https://registry.npmmirror.com --no-audit --no-fund

# 开发与验证
npm run dev
npm run typecheck
npm test
npm run build
npm start

# 格式化
npx prettier --write src
```

- `npm test` 使用 `tsx --test test/*.test.ts`，包含纯逻辑、API 路由、JSDOM 组件交互和内存 PostgreSQL（PGlite）的 RLS / RPC 回归测试，无需云端 Supabase 账号。
- `.env.example` 为可提交空模板；真实 `.env.local` 已被 `.gitignore` 忽略。**禁止覆盖用户已有 `.env.local`，禁止在代码、日志、文档或提交中输出真实密钥。**
- Supabase 仅配置公开 URL 与 `anon` / `publishable` key，**严禁配置 `service_role` 或 `secret` key**。

## 源码架构与模块职责

| 路径 | 职责 |
| --- | --- |
| `src/app/page.tsx`、`layout.tsx`、`globals.css` | 单页入口、全局元信息与浅米·赤陶基础样式 |
| `src/app/api/sync/route.ts`、`src/components/AccountGate.tsx` | 账号登录、会话、改密与同步。请求上限 4 MiB，数据走 `fitness_sync` RPC |
| `src/components/FitnessApp.tsx`、`TabBar.tsx` | 全局状态、本地持久化、4 底栏导航、5 业务模块持续挂载与弹窗调度 |
| `src/components/TrainingModule.tsx`、`TrainingCompact.module.css`、`ExerciseRecord.tsx` | 紧凑单屏训练流程（顶栏集目标/频率/周历）、组间休息、减脂有氧分段计时、当日换动作与重量记录 |
| `src/components/nutrition/NutritionModule.tsx` | 按日期记录食物、原位编辑与删除 |
| `src/components/ledger/*`、`src/components/journal/*` | 人民币收支、按月汇总、原位编辑、共用日期及编辑控件（移动端分段切换、桌面 ≥960px 左右并排） |
| `src/components/EquipmentModule.tsx`、`SubView.module.css`、`CheckinCalendar.tsx`、`DataTools.tsx` | 页内切换「器械指南 / 概览与账号」：器械快选条与轮播、本周概览、近 28 天打卡格、训练小记、BMI、账号管理、统一备份与自动同步 |
| `src/components/StretchModule.tsx`、`StretchCardCarousel.tsx` | 页内切换「练前热身 / 练后拉伸」与训练日直选（恢复日隐藏分段） |
| `src/components/modals/*` | 教学抽屉、练后拉伸弹窗、BMI 弹窗 |
| `src/data/*` | 纯业务配置：计划模板、动作替换表与稳定 ID、动作教学与热身拉伸 |
| `src/lib/*` | 本地存储与逐条容错、训练与打卡计算、重量回显、HTTP 请求限体与限流、Supabase 封装与三方合并 |
| `supabase/schema.sql` | 9 张业务表、RLS 策略与事务级 `fitness_sync` RPC（幂等可重复执行） |
| `test/*.test.ts` | `core.test.ts`（纯逻辑/存储/合并/限流）、`database.test.ts`（PGlite 建表/RLS/冲突）、`ui.test.ts`（JSDOM 交互与子视图回归）、`auth.test.ts`（会话与写入）、`ledger.test.ts`（金额、迁移与隔离） |

- **4 个底栏入口 + 5 个持续挂载的业务模块**。底栏为 `训练 / 器械 / 拉伸 / 记录`；`FitnessApp.tsx` 中 `training / equipment / stretch / nutrition / ledger` 五个模块及器械页内的 `DataTools` 均通过 `hidden` 控制可见性而非卸载，确保切换 Tab 或子视图时休息倒计时、有氧计时、未提交草稿与后台同步均持续运行。
- **配置与界面分离**：计划、动作教学、替换候选、热身拉伸优先修改 `src/data/*`，不在组件中硬编码复制业务内容。

## 核心业务不变量（修改前必核）

### 1. 顺序训练与周进度
- `getNearestPlanId()` 基于本地周一到周日的 `weekProgress()`，默认指向当前计划中**首个未完成的训练日**；全部练完后指向恢复日。不按星期几跳过漏练的训练日。
- 首页进度与器械页「本周概览」统一使用 `completedThisWeek()` 显示「本周已练 N 次」，不显示带分母的 KPI，切换目标或频率后仍保留本周已完成的训练计数。
- 增肌完成非最后一项后默认启动 60 秒组间休息（按绝对时间戳 `endAt` 计时，支持 ±15 秒、15–180 秒范围和跳过）；减脂前两项完成后直接推进，最后有氧卡使用分段倒计时并默认关闭声音。
- 顶栏周历仅支持点击切换训练日，不绑定横向滑动自动选日，避免误触重置计时器。

### 2. 换动作与重量记录
- **动作名是打卡存储键**：`progress` 始终以 `exercise.originalName` 写入完成状态；`getExerciseProgressMap()` 保留对旧动作名称（如「夹胸 / 飞鸟」→「哑铃飞鸟」、「俯身飞鸟」→「单臂扶凳反向飞鸟」、「坐姿器械卷腹 / 核心收尾 / 卷腹 / 平板支撑」→「器械支撑举膝」等）的只读兼容。
- `src/data/exercise-swaps.ts` 中的 `ids` 为稳定动作标识，修改展示文案时必须沿用原 ID，避免历史重量记录断链。
- 换动作（`overrides`）仅对当天该 `slotId` 生效，可一键恢复默认；切换动作会重置当前动作相关计时。
- 重量记录（`sessions`）键格式为 `${date}/${slotId}/${exerciseId}`，跟随实际执行的动作，回显最近一次记录。**减脂模式与自重动作（`TrainingModule.tsx` 中的 `BODYWEIGHT_EXERCISES`，含 `器械支撑举膝`）隐藏重量输入框**；按组记录「记一组」只保存数据，不自动勾选动作完成。

### 3. 记录页（饮食 + 记账）与近 28 天打卡格
- 底栏「记录」合并饮食和记账：移动端通过顶部 `饮食 | 记账` 分段切换并记住上次停留子页；桌面 ≥960px 左右并排展示。训练页与拉伸末页的「记录吃了什么 →」始终直接打开饮食子页。
- 饮食只记录吃了什么。新条目仅含 `id`、`date` 和 `food`，1 至 120 字。兼容旧餐次，编辑时保留所有原字段。首条食物自动点亮当天，删完移除自动标记。通过 `nutritionFromFood` 区别历史手动打卡，不能误删训练标记。
- 账本只记日期、方向、金额和选填备注。按自然月汇总，金额以整数分读写。不得将收支带入训练进度或饮食打卡。
- 饮食与账本均采用列表原位编辑，不跳回页面顶部，编辑期间顶部新增草稿保留不变。
- 「近 28 天」打卡格按本地日期从左到右排列，最后一格为今天。四档状态配色：浅米（休息）、柔赤陶（仅饮食）、赤陶（仅训练）、深咖（训练 + 饮食）。
- 整套训练全部完成时自动写入当天 `checkins[day].training = true`；取消动作导致当天无已完成训练时同步置为 `false`。旧记录缺少 `training` 标记时，当天勾选过任一动作也会回退点亮格子。

### 4. 热身、拉伸与器械子视图
- 保持公共健身房可执行的站姿 / 扶椅 / 坐椅动作，不引入跪地、躺卧或需要瑜伽垫的动作；恢复日隐藏热身/拉伸分段，只展示原休息文案。
- 示范图由 `NEXT_PUBLIC_EXERCISE_MEDIA_ENABLED` 控制（默认开启，设为 `false` 降级纯文字），减少动态效果下展示同源静态 JPG；保留素材署名与近似示范标记。
- 器械页分「器械指南」与「概览与账号」两视图：训练页动作卡跳器械强制切到「器械指南」并按递增 `nonce` 仅消费一次；训练页右上角「账号」强制切到「概览与账号」并展开「账号与备份」。

## 本地持久化、备份与 Supabase 云同步

### 本地存储键

以下是键名前缀。登录缓存、损坏原文与同步基线追加 `:<用户 UUID>`。未带账号的旧键仅用于迁移或无云配置的本地开发。

| 键名 | 用途 |
| --- | --- |
| `fitness_helper_progress_v2` | 兼容旧站：按日期、计划 ID、原动作名保存勾选进度 |
| `fitness_helper_training_notes_v1` | 兼容旧站：训练小记数组（单条 ≤120 字） |
| `fitness_helper_profile_v1` | 目标、周频率、可选身高体重、上下班时间 |
| `fitness_helper_nutrition_v1` | 新食物记录与旧餐次数组 |
| `fitness_helper_ledger_v1` | 收支明细，金额使用 `amountFen` |
| `fitness_helper_plan_overrides_v1` | 按日期和槽位保存的当日换动作映射 |
| `fitness_helper_workout_sessions_v1` | 按 `date/slotId/exerciseId` 保存的重量与按组记录 |
| `fitness_helper_checkins_v1` | 按日期保存训练/饮食打卡布尔值与 `updatedAt` |
| `fitness_helper_corrupt_backup_v1` | 本地读取发现损坏数据时自动留存的原文备份 |
| `fitness_helper_baseline_v1` | 三方合并基线 |
| `fitness_helper_active_account_v2` / `fitness_helper_migrated_v2` | 登录变化通知和一次性迁移标记，均不作身份凭证 |
| `fitness_helper_owner_v1` / `fitness_helper_last_owner_v1` | 仅用于确认旧缓存的所属账号 |

- **存储层解耦与逐条容错（红线）**：`src/lib/storage.ts` 只校验数据结构与数值边界，**严禁在存储读取时校验当前动作名或替换表**，避免日后调整动作文案时静默清空旧记录。读取异常时必须逐条保留合法记录，并将损坏原文存入 `fitness_helper_corrupt_backup_v1`。
- 导入导出 JSON 上限 10 MB，完整备份为 `version: 2`，包含账本，兼容缺少 `checkins`、`ledger` 的旧 v2 备份与旧站两键或两字段格式。恢复无 `ledger` 的文件时保留当前账本。

### Supabase 数据底座与同步约束
- `supabase/schema.sql` 定义 9 张表。其中 8 张按 `user_id` 主键存储的快照表（`profiles`、`workout_logs`、`training_notes`、`nutrition_logs`、`ledger_logs`、`plan_overrides`、`workout_sessions`、`daily_checkins`）和 1 张按 `(user_id, checkin_date)` 存储的打卡明细表（`checkin_records`）。
- 全部表开启 RLS（`own_data` 策略，仅 `authenticated` 可访问本人数据），回收 `public` 与 `anon` 权限。读写统一通过 `public.fitness_sync(expected, snapshot)` 在同一事务内加用户级咨询锁、校验乐观锁 `revision`、更新快照并同步增删 `checkin_records`。
- 日常改动先落本机，停止编辑约 1.5 秒后静默后台同步。**后台自动同步遇到冲突、断网或训练计时进行中云端修改了目标/频率/当天动作时，绝不弹出 `window.confirm` 或打断当前表单/计时器**，只在状态行提示，留待用户点击「一键同步」交互合并。
- 登录、回到前台、恢复联网时拉取，前台每 30 秒检查更新。小快照在页面隐藏时可用上一次确认的版本号提交。过期写入应被拒绝并重新合并。旧请求不含 `ledger` 时禁止清空云端账本。
- 退出登录后隐藏数据，保留本账号缓存与基线。不同账号独立存储。无归属的旧记录需本人勾选才迁移，原来有归属的记录只能回到原账号。
- 训练页右上角「账号」直接打开器械页的「概览与账号 → 账号与备份」。网站密码交由 Supabase Auth 核验，不得写入前端、文档或日志。会话使用 HttpOnly Cookie，服务端核实当前身份和请求中的用户 ID 后才能访问记录。
- 修改 `supabase/schema.sql` 时必须保持可重复执行（幂等），并同步补充 `test/database.test.ts`。

## 线上部署现状与提交规范

- **代码仓库**：`https://github.com/flyyang12-rgb/gym_excise_v2`（默认分支 `main`）。
- **Vercel 生产环境**：项目 `gym-excise-v2`，已绑定生产域名 `https://dujiao.vercel.app/`（同时保留 `https://gym-excise-v2.vercel.app/`）；推送到 `main` 会自动触发生产构建与部署。
- **Supabase 云端项目**：独立项目 `gym-excise-v2`（Authentication 的 `Site URL` 指向 `https://dujiao.vercel.app`）。
- **提交前必查**：
  1. 代码改动执行 `npm run typecheck`、`npm test`、`npm run build` 并全部通过（纯文档改动无需跑全量构建，但须核对文中命令、路径与声明与代码一致）。
  2. 检查 `git status -sb`，确认未暂存 `.env.local` 或无关文件，且 `../gym_excise_plus` 保持完全干净。
  3. 有推送授权时再推送至 `origin/main`；Windows 本机若直连 GitHub 超时，可按系统代理临时附加 `-c http.proxy=... -c https.proxy=...` 推送，不要把本机代理写入仓库配置。
