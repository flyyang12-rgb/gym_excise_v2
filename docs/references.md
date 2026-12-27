# GitHub 实现与需求逐条核对

2026-12-27 查阅下列仓库的固定提交及具体文件。仅借鉴行为与数据建模方式，没有引入这些项目的源码、运行时依赖或在线服务。以下是实现前的设计核对，功能是否通过以[任务验证](tasks.md)为准。

## 查阅的源码

- **Memos** 的[编辑保存逻辑](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/web/src/components/MemoEditor/edit/hooks/useMemoSave.ts#L143-L190)在保存后重置编辑器，保留日历指定的时间。其[日历模型](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/web/src/components/CalendarView/dayModel.ts#L197-L212)将有日期的笔记分到对应日期。适用于记一句话和由记录反映日期状态。
- **Actual** 的[金额类型与安全范围](https://github.com/actualbudget/actual/blob/8d4ba921045d9cef9d54a93d5ed7c144ad462ae7/packages/loot-core/src/shared/util.ts#L404-L441)区分显示文本和整数值，[转换函数](https://github.com/actualbudget/actual/blob/8d4ba921045d9cef9d54a93d5ed7c144ad462ae7/packages/loot-core/src/shared/util.ts#L516-L546)集中处理单位。项目只取整数最小单位思想，人民币输入直接分割元、角、分。
- **Moniflow** 的[按日分组](https://github.com/choieunsoh/moniflow/blob/d20681839889dc8362ac31b08815e5daa8b1658e/src/features/entries/by-date.ts#L3-L23)以日期聚合，按日期倒序排列并保留同日顺序。其[周期合计](https://github.com/choieunsoh/moniflow/blob/d20681839889dc8362ac31b08815e5daa8b1658e/src/features/entries/ui/CycleTotals.tsx#L31-L88)还处理退款与预算。本项目只保留自然月收支和差额。
- **SpendWise** 的[交易表单](https://github.com/sickn33/spendwise/blob/e64a879247352aaf11c9712362b13d236d872696/src/components/TransactionForm.tsx#L16-L57)默认今天和支出，编辑时回填旧值。[提交校验](https://github.com/sickn33/spendwise/blob/e64a879247352aaf11c9712362b13d236d872696/src/components/TransactionForm.tsx#L90-L138)会检查金额、说明、日期和分类。[备份服务](https://github.com/sickn33/spendwise/blob/e64a879247352aaf11c9712362b13d236d872696/src/services/backup.ts#L211-L287)先校验版本及明细关系再在事务中替换。
- **Next.js** 的 [Supabase 登录示例](https://github.com/vercel/next.js/blob/b24905530cf93abd11067aa3fccfe4f10d89f083/examples/with-supabase/components/login-form.tsx#L17-L45)在提交期间锁定按钮，认证后进入受保护页面。本站保留原有同源服务端接口。
- **Supabase** 的[账号页面](https://github.com/supabase/supabase/blob/8e33378315f46a655f86c2cd536a3c06e4ef8296/examples/user-management/nextjs-user-management/app/account/page.tsx)从已验证身份渲染账户。本项目的服务端通过 [getUser](https://supabase.com/docs/reference/javascript/auth-getuser) 确认用户，再由[行级安全策略](https://supabase.com/docs/guides/database/postgres/row-level-security)限制可读写的数据。

## 对照矩阵

| 编号 | 可直接借鉴的思路 | 需要改变或补充的部分 | 本项目的反例检查 |
| --- | --- | --- | --- |
| D1 | Memos 的单个编辑入口 | 只要食物文本，去掉富文本、附件、分享、建议和手动打卡 | 从练后入口进来能立刻填食物，找不到营养表单 |
| D2 | Memos 保存后重置，保留所选日期 | 限 120 字，旧食物编辑保留原 ID | 连记两条、补记昨天、输入空白、取消编辑 |
| D3 | Memos 按日汇总数据 | 本站还要区分独立旧打卡和自动打卡，并保留同日训练 | 逐条删完、旧版只打卡、两端各删一条 |
| D4 | Memos 区分创建和修改 | 参考项目不能证明本站旧字段兼容。以本项目 Zod、三方合并和 PostgreSQL 为准 | 老记录非空营养值往返，新旧混合导出，编辑和删除冲突 |
| F1 | SpendWise 默认支出与今天，编辑回填 | 保留金额、方向、日期和选填备注，去掉必填分类与说明 | 只填 12.80，点保存即可记入支出 |
| F2 | Actual 整数最小单位，SpendWise 限两位小数 | 从原始文本构造分，收支类型和正金额分开。拒绝隐式舍入 | 0.10 加 0.20、0.01、越界、指数、负数和三位小数 |
| F3 | Moniflow 按日倒序，同日顺序稳定 | 自然月内先筛选再求和，结余仅代表当月差额。编辑和删除以 ID 定位 | 12 月跨到 1 月、跨月移动、相同金额同日两笔 |
| F4 | SpendWise 校验文件再替换，检查重复 ID | 统一备份，损坏的本机记录逐条容错，导入前整份校验 | 读到坏行、整份坏文件、写入空间不足、其他标签先修改 |
| A1 | Next.js 示例的提交状态，Supabase 账号页的身份校验 | 账号名由服务端映射，密码不下发，前端无自行注册入口 | 未认证、密码错误、刷新、退出、多标签及不同用户隔离 |
| A2 | Supabase 用户身份与行级安全 | 示例没有跨设备合并，复用本站快照和事务的版本检查，按条目 ID 合并 | 两台设备各新增一笔、同时编辑同笔、旧客户端缺字段、断网恢复 |
| P1 | Moniflow 的分组与 SpendWise 的整份备份 | 账本与饮食都进入个人云端，AI 仍只接收今天的饮食条数 | 检查请求体、合并基线、导出及旧文件恢复前后的账本 |
| P2 | Memos 保存成功后再清草稿 | 参考项目没有训练计时。沿用本站 hidden 挂载，后台更新不得打断编辑 | 五页切换、增肌休息、减脂有氧、编辑中云端改动 |
| P3 | SpendWise 的金额输入与回填，Moniflow 的逐日列表 | 界面遵循本站配色与底栏，触控和键盘各自检查 | 320 像素窄屏、常规手机、桌面、超长文本与最大金额 |
