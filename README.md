# 健身小助手 v2

面向晚间训练者的 Next.js 单页应用。直接打开即可训练，所有记录与登录均为可选。训练、器械、拉伸和饮食四个模块保持挂载，换标签时休息与有氧计时继续。

## 开发与验证

项目使用 Node.js 24.x，本地验证版本为 24.23.0。

```sh
npm ci --registry=https://registry.npmmirror.com --no-audit --no-fund
npm run dev
```

访问 http://localhost:3000 。生产构建前依次执行以下命令。

```sh
npm run typecheck
npm test
npm run build
npm start
```

测试使用 Node test、tsx、jsdom 和内存 PostgreSQL（PGlite），无需真实 AI 或云端账号。部署到 Vercel 时选择本项目根目录和 Next.js 预设，保留服务端 API 路由。

## 日常使用

- **训练**按本地周一到周日汇总，以当前计划中首个未完成的训练日开始。练完全部训练日后显示恢复日。周历可点击或左右滑动。跨日保留本周已勾选动作，打卡仍按实际日期和原动作名存储。
- **换动作**只在当天和当前动作位置生效，可恢复默认。重量跟随实际动作，回显最近一次有记录的日期，优先使用单数字，否则使用当日最后一组。记一组只保存重量和次数，整项完成需单独勾选。
- **饮食**根据目标、当天安排和实际打卡切换场景。手动选择训练日或恢复日时跟随选择。训练页底部与最后一项拉伸均可直达。在快记区选择最近七天的日期，点击「今天吃稳了 · 打卡」即可记录，再点一次可取消，无需填写食物。也可单独记录餐次，营养值留空保存为 null。
- **近 28 天打卡格**位于器械页的「本周概览」内，按本地日期从左到右排列，最后一格是今天。浅米表示休息，柔赤陶表示饮食，赤陶表示训练，深咖表示两项都有。点击格子查看日期和状态。整套训练完成时自动打卡，取消勾选后若当天没有其他已完成训练，训练标记随之取消。旧记录缺少训练标记时，当天勾选过任一动作也会点亮。
- **器械**下方有本周概览、训练小记、BMI、备份和云同步。身体数据初始为空，只有主动保存完整身高体重后才会随提问发给 AI。饮食只传今日记录数，不传食物名或训练小记。

## 备份与迁移

本地继续使用 `fitness_helper_progress_v2` 与 `fitness_helper_training_notes_v1`。另有同前缀的 `profile_v1`、`nutrition_v1`、`plan_overrides_v1`、`workout_sessions_v1`、`checkins_v1`。读取本地数据时逐条保留有效记录，遇到损坏内容会尝试将对应原文保存到 `fitness_helper_corrupt_backup_v1`。不同域名的浏览器存储相互独立。

在器械页导出 JSON。完整备份为 version 2，包含 profile、progress、notes、nutrition、overrides、sessions、checkins。旧版 v2 备份缺少 checkins 时补为空对象。旧站可用包含 progress 对象和 notes 数组的 JSON，或以两个旧存储键为字段名，值须为解析后的对象和数组。旧格式只替换打卡和小记。导入上限 10 MB，校验通过后需确认覆盖。备份含个人信息，请妥善保存。

## 可选服务

复制 `.env.example` 为 `.env.local`，或在部署平台设置变量。所有 NEXT_PUBLIC_ 变量改动后需重新构建。

| 变量                                                     | 用途                                                               |
| -------------------------------------------------------- | ------------------------------------------------------------------ |
| DEEPSEEK_API_KEY                                         | 服务端模型密钥，留空使用本地建议                                   |
| DEEPSEEK_BASE_URL / DEEPSEEK_MODEL                       | 模型地址与模型名，默认值见模板                                     |
| ALLOWED_ORIGIN                                           | 默认同源。可额外允许一个完整来源，含协议和端口，不带路径和末尾斜线 |
| NEXT_PUBLIC_EXERCISE_MEDIA_ENABLED                       | 设为 false 关闭动作示范媒体                                        |
| NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY | 项目 URL 与公开 anon 或 publishable key，禁止填写服务端特权密钥    |

AI 请求体限制 16 KiB，问题 3–800 字。每实例每来源地址滑动 60 秒最多 10 次。反向代理应覆盖来自客户端的 IP 请求头，保留站点原始来源信息。多实例部署可把 `src/lib/http.ts` 的计数器替换为共享 Redis/KV。服务端模型超时 8 秒，前端 10 秒，限流或服务不可用时返回本地建议。

### 启用云同步

1. 在 Supabase SQL Editor 执行 [schema.sql](supabase/schema.sql)。已有项目也要重新执行以升级表与 RPC，脚本可重复运行。启用 Email 登录和注册。
2. 设置上述两项 Supabase 变量并重新构建，生产环境使用 HTTPS。缺少任一项时，页面隐藏云同步区，本机功能可独立使用。
3. 在器械页展开「云同步（可选）」登录或注册，注册密码至少 6 位。若项目要求邮箱确认，请完成确认后登录。页面加载时自动恢复会话，登录后自动合并一次。日常修改先保存到本机，停止编辑约 1.5 秒后再同步，恢复联网时重试。
4. 同步以最近一次成功的快照为基准，按记录识别修改和删除，同一天的训练与饮食分别合并。遇到冲突时只在状态行提示。计时期间如云端更改了目标、频率或当天动作，也会留待手动合并。点「一键同步」重新读取，若同一条记录仍有冲突，可选择本机、云端或暂缓。退出登录保留本机记录与合并基线。换账号时需手动确认跨账号合并，共用设备请注意隐私。
5. 浏览器通过同源 `/api/sync` 使用服务端会话，单次请求上限 4 MiB。七张快照表按用户保存各类 JSON，其中 `daily_checkins` 保存打卡及取消标记。`checkin_records` 按用户和日期保存明细，两项都取消或日期移除时清理该行。所有表启用 [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security)，`fitness_sync` 在同一事务内核对版本、写快照并更新明细。

## 源码导航

| 路径                          | 内容                                                                                                        |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------- |
| src/app                       | 首页、全局主题、api/ai-coach 和 api/sync                                                                    |
| src/components/FitnessApp.tsx | 单页状态、周计划与跨模块跳转                                                                                |
| src/components                | TrainingModule、ExerciseRecord、EquipmentModule、DataTools、StretchModule、nutrition、modals 和 CSS Modules |
| src/data                      | 训练计划、动作替换、器械与动作教学、拉伸、饮食场景                                                          |
| src/lib                       | 本地存储验证、训练与重量计算、AI 上下文、Supabase 封装及合并                                                |
| src/types                     | 训练领域类型                                                                                                |
| public                        | 器械图片、示范媒体与图标                                                                                    |
| test                          | 纯函数、接口、组件交互与 SQL 回归                                                                           |
