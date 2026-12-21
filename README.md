# GameplayLoops

[![License: CC BY-NC-SA 4.0](https://img.shields.io/badge/License-CC%20BY--NC--SA%204.0-lightgrey.svg)](https://creativecommons.org/licenses/by-nc-sa/4.0/)

**中文** | [English](#english)

> 在线预览：[https://lawlietc.github.io/Gameplayloop/](https://lawlietc.github.io/Gameplayloop/)

面向**游戏策划、产品经理与独立游戏开发者**的开源双语游戏玩法循环（Gameplay Loop）拆解与可视化知识库。

采用 **Git-as-CMS** 模式，将每款游戏的**局内核心循环（Core Loop）**、**局外成长/社交循环（Meta Loop）**、深度机制笔记与参考来源以结构化文件托管在仓库中，通过 **Astro + React + React Flow** 自动构建为支持暗/亮双主题、环形轨道可视化与多维筛选的静态站点。

---

## 核心特性

- **环形轨道循环引擎**：自动识别主闭环并顺时针排布，多分支外翼扇形展开，四向智能锚点 + 外拱贝塞尔曲线 + 2D 标签防遮挡求解，并支持一键切换「环形循环 / Dagre 流程图」。
- **Game-HUD 蓝图双主题**：默认深炭黑蓝图暗色主题，支持顶部暗/亮一键切换与持久化；内置 7 类现代游戏节点角色（`action` / `decision` / `challenge` / `reward` / `progression` / `social` / `trigger`）及 3 类连线语义（`flow` / `feedback` / `risk`）。
- **Scheme 2B 多语言架构**：`data.json` 仅存语言无关拓扑与元数据，`locales/zh.json`、`locales/en.json` 与 `notes.<lang>.md` 按语言拆分，防结构漂移、方便 AI 翻译与社区翻译 PR，缺失语言自动优雅降级。
- **自动化数据守门**：内置 JSON Schema、跨文件节点/边 ID 对齐、无断连子图与 WebP 文件头/体积校验，配合 GitHub Actions 实现 PR 自动检验与 `main` 分支自动部署至 GitHub Pages。

## 本地开发与常用命令

环境要求：Node.js 22+、pnpm 12+。

```bash
# 安装依赖
pnpm install

# 启动本地预览（默认访问 /zh/ 与 /en/）
pnpm dev

# 校验所有游戏内容（Schema + 双语 ID 对齐 + 图连通性 + 图片体积）
pnpm validate:content

# 类型检查与单元测试
pnpm typecheck
pnpm test

# 一键将 content/games/<id>/images/ 中的 PNG/JPG 转为压缩 WebP
pnpm optimize:images

# 生产构建（支持通过 SITE_URL 与 BASE_PATH 适配子路径部署）
pnpm build
```

## 目录结构

```text
content/games/<game-id>/
├── data.json          # 必填：语言无关的结构骨架、循环拓扑、来源与核验状态
├── locales/
│   ├── zh.json        # 中文标题、简介、节点与连线文案
│   └── en.json        # 英文文案（支持按需扩展更多语言）
├── notes.zh.md        # 选填：中文深度拆解笔记
├── notes.en.md        # 选填：英文深度拆解笔记
└── images/            # 选填：封面与节点截图（统一 .webp，封面 ≤300KB）
```

## 参与贡献

欢迎游戏策划、产品经理与开发者一起完善知识库（详见 [CONTRIBUTING.md](./CONTRIBUTING.md)）：

- **不熟悉 Git**：直接通过仓库 Issues 里的「投稿新游戏循环」或「认领核验 / 纠错」表单提交。
- **熟悉 Git**：按上述目录结构添加或修改游戏数据，本地运行 `pnpm validate:content && pnpm test` 通过后提交 PR。

## 许可协议与商业授权

- **站点代码与脚本**（`src/`、`scripts/`、`schemas/`）：采用 **AGPL-3.0** 协议（见 [LICENSE-AGPL-3.0.txt](./LICENSE-AGPL-3.0.txt)）。
- **游戏循环拆解内容与原创笔记**（`content/games/`）：采用 **CC BY-NC-SA 4.0** 协议（署名-非商业性使用-相同方式共享），详细使用边界与商业授权说明见 [CONTENT-LICENSE.md](./CONTENT-LICENSE.md)。
- 欢迎游戏策划、产品经理与开发者在个人学习与日常团队研发中免费查阅参考；如需用于付费课程、商业产品/SaaS、商用数据集或商业竞品站，请联系维护者获取书面商业授权。

---

<a id="english"></a>

## English

> Live site: [https://lawlietc.github.io/Gameplayloop/en/](https://lawlietc.github.io/Gameplayloop/en/)

An open-source, bilingual (**Chinese & English**) static knowledge base documenting structured **Gameplay Loops** (**Core Loops** and **Meta Loops**) for game designers, product managers, and indie developers.

Built as a **Git-as-CMS** repository rendered with **Astro, React, React Flow, and Dagre**, featuring:

- **Cyclic Orbital Loop Engine**: Automatic primary-cycle detection, clockwise oval layout with radial branch wings, 4-way smart handles, outward-arching Bezier edges with deterministic zero-overlap label placement, hover-focus highlighting, and an instant `Loop Orbit / Flow DAG` view switch.
- **Game-HUD Blueprint Theme**: Dark-by-default blueprint workbench UI with a zero-flash Dark/Light theme toggle, custom vector role icons for 7 modern loop node types, and 3 edge semantics (`flow`, `feedback`, `risk`).
- **Scheme 2B Multilingual Content**: Language-agnostic topology in `data.json` paired with per-language `locales/<lang>.json` and `notes.<lang>.md` files—preventing topology drift across translations while enabling clean localization PRs and graceful fallback.
- **Automated Validation & Pages Deployment**: Strict JSON Schema validation, cross-file node/edge ID parity checks, graph connectivity checks, WebP image budget enforcement, and GitHub Actions deployment to GitHub Pages.

### Quick Start

```bash
pnpm install
pnpm dev                # Local dev server (/zh/ and /en/)
pnpm validate:content   # Validate schemas, locale parity, connectivity & WebP budgets
pnpm typecheck          # Astro + TypeScript strict check
pnpm test               # Vitest suite (validation, loader/fallback, zero-overlap layout)
pnpm build              # Static production build
```

### Contributing & License

See [CONTRIBUTING.md](./CONTRIBUTING.md) for both non-Git Issue form submissions and Pull Request guidelines.

- **Code** (`src/`, `scripts/`, `schemas/`): **GNU AGPL-3.0** ([LICENSE-AGPL-3.0.txt](./LICENSE-AGPL-3.0.txt)).
- **Content** (`content/games/`): **CC BY-NC-SA 4.0** ([CONTENT-LICENSE.md](./CONTENT-LICENSE.md)). Free for personal study, non-profit sharing with attribution, and daily reference by game teams; commercial redistribution, paid products/courses, or commercial licensing requires prior written authorization.
