# 健身小助手 v2（Next.js 1:1 复刻骨架）

本目录是 [gym_excise_plus](../gym_excise_plus) 的独立 Next.js（App Router + TypeScript）1:1 复刻项目，与原仓库完全隔离，不影响原 GitHub Pages 与既有 Vercel 接口部署。

## 本地运行

需要 Node.js 20+：

```bash
npm install
npm run dev
```

默认访问：`http://localhost:3000/`

生产构建与启动：

```bash
npm run typecheck
npm run build
npm start
```

## 目录结构

```text
.
├── public/
│   ├── images/                  # 器械照片、主题图标与首页小人素材
│   └── exercise-media/          # 动作示范、热身与拉伸 GIF/JPG 素材
├── src/
│   ├── app/
│   │   ├── api/ai-coach/route.ts # Next.js 服务端 AI 私教接口（POST / OPTIONS）
│   │   ├── globals.css           # 1:1 浅米·赤陶扁平风格样式系统
│   │   ├── layout.tsx            # 页面元数据与视口配置
│   │   └── page.tsx              # 首页入口
│   ├── components/
│   │   ├── FitnessApp.tsx        # 主状态协调器
│   │   ├── TrainingModule.tsx    # 训练模块（周历、周计划、分步动作、组间/有氧计时）
│   │   ├── EquipmentModule.tsx   # 器械轮播、AI 入口、训练小记与 BMI 入口
│   │   ├── StretchModule.tsx     # 练前热身与练后拉伸（含恢复日处理）
│   │   ├── StretchCardCarousel.tsx
│   │   ├── TabBar.tsx            # 底部导航（训练 / 器械 / 拉伸）
│   │   ├── ActionDock.tsx        # 返回顶部 / 返回动作悬浮按钮
│   │   └── modals/               # 动作教学抽屉、拉伸弹窗、BMI 弹窗、AI 问答弹窗
│   ├── data/
│   │   ├── plan-data.ts          # 增肌 / 减脂模板与器械数据
│   │   ├── exercise-guides.ts    # 动作教学、别名与媒体映射
│   │   └── stretch-guide.ts      # 练前热身与练后拉伸配置
│   ├── lib/
│   │   ├── ai-coach-fallback.ts  # AI 问题筛选与本地建议兜底
│   │   ├── audio.ts              # 有氧阶段 Web Audio 声音提醒
│   │   ├── storage.ts            # localStorage 持久化适配层（保留原存储键名）
│   │   └── workout-utils.ts      # 计划计算、BMI、计时阶段与进度工具
│   └── types/
│       └── fitness.ts            # TypeScript 类型定义
├── .env.example                  # 环境变量模板
├── next.config.ts
└── package.json
```

## 部署到 Vercel

1. 将本目录推送到独立的 Git 仓库；
2. 在 Vercel 导入该仓库（Framework Preset 自动识别为 **Next.js**）；
3. 如需启用真实模型回答，在 Vercel 环境变量中配置 `DEEPSEEK_API_KEY`（可选 `DEEPSEEK_BASE_URL`、`DEEPSEEK_MODEL`）；
4. 在 Vercel Domains 绑定你的自定义域名（如通过 Cloudflare 管理 DNS）。
