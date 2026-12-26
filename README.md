# 健身小助手 v2

面向晚间训练者的 Next.js 单页应用。直接打开即可训练，所有记录与登录均为可选。训练、器械、拉伸和饮食四个模块保持挂载，换标签时休息与有氧计时继续。

## 开发与验证

本地验证环境为 Node.js 24.23。使用 Node 22.22.2+（22 系列）、24.15+（24 系列）或 26+，以满足 Supabase SDK 与 jsdom 的版本要求。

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
- **饮食**根据目标、当天安排和实际打卡切换场景。手动选择训练日或恢复日时跟随选择。训练页底部与最后一项拉伸均可直达。支持最近七个本地日期的餐次增删改、常用餐、蛋白补给和饮水。营养值留空保存为 null。
- **器械**下方有本周概览、训练小记、BMI、备份和云同步。身体数据初始为空，只有主动保存完整身高体重后才会随提问发给 AI。饮食只传今日记录数，不传食物名或训练小记。

## 备份与迁移

本地继续使用 `fitness_helper_progress_v2` 与 `fitness_helper_training_notes_v1`。另有同前缀的 `profile_v1`、`nutrition_v1`、`plan_overrides_v1`、`workout_sessions_v1`。不同域名的浏览器存储相互独立。

在器械页导出 JSON。完整备份为 version 2，包含 profile、progress、notes、nutrition、overrides、sessions。旧站可用包含 progress 对象和 notes 数组的 JSON，或以两个旧存储键为字段名，值须为解析后的对象和数组。旧格式只替换打卡和小记。导入上限 10 MB，校验通过后需确认覆盖。备份含个人信息，请妥善保存。

## 可选服务

复制 `.env.example` 为 `.env.local`，或在部署平台设置变量。所有 NEXT_PUBLIC_ 变量改动后需重新构建。

| 变量 | 用途 |
| --- | --- |
| DEEPSEEK_API_KEY | 服务端模型密钥，留空使用本地建议 |
| DEEPSEEK_BASE_URL / DEEPSEEK_MODEL | 模型地址与模型名，默认值见模板 |
| ALLOWED_ORIGIN | 默认同源。可额外允许一个完整来源，含协议和端口，不带路径和末尾斜线 |
| NEXT_PUBLIC_EXERCISE_MEDIA_ENABLED | 设为 false 关闭动作示范媒体 |
| NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY | 项目 URL 与公开 anon 或 publishable key，禁止填写服务端特权密钥 |

AI 请求体限制 16 KiB，问题 3–800 字。每实例每来源地址滑动 60 秒最多 10 次。反向代理应覆盖来自客户端的 IP 请求头，保留站点原始来源信息。多实例部署可把 `src/lib/http.ts` 的计数器替换为共享 Redis/KV。服务端模型超时 8 秒，前端 10 秒，限流或服务不可用时返回本地建议。

### 启用云同步

1. 在新的 Supabase 项目 SQL Editor 执行 [schema.sql](supabase/schema.sql)。启用 Email 登录，在 Authentication 中准备已确认的邮箱密码账号。
2. 设置两项 Supabase 变量并重新构建。生产环境使用 HTTPS。器械页展开「云同步（可选）」后登录，点击「一键同步」才上传本机数据。
3. 浏览器经同源 /api/sync 使用服务端会话。六张表按用户各保存一份分类 JSON，user_id 为主键，启用 [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security)。RPC 在同一事务检查版本并写入，单次请求上限 4 MiB。
4. 本机保存上次同步快照用于判别修改与删除。不同记录自动合并，双方修改同一记录时可选择本机、云端或取消。如云端版本变化，重新同步再核对。同步过的账号退出前请先同步或导出，确认退出将清除此浏览器的本机记录和同步快照，云端保留。

## 源码导航

| 路径 | 内容 |
| --- | --- |
| src/app | 首页、全局主题、api/ai-coach 和 api/sync |
| src/components/FitnessApp.tsx | 单页状态、周计划与跨模块跳转 |
| src/components | TrainingModule、ExerciseRecord、EquipmentModule、DataTools、StretchModule、nutrition、modals 和 CSS Modules |
| src/data | 训练计划、动作替换、器械与动作教学、拉伸、饮食场景 |
| src/lib | 本地存储验证、训练与重量计算、AI 上下文、Supabase 封装及合并 |
| src/types | 训练领域类型 |
| public | 器械图片、示范媒体与图标 |
| test | 纯函数、接口、组件交互与 SQL 回归 |
