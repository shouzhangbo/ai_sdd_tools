# OpenSpec vs spec-kit：规范驱动开发（SDD）工具深度对比

> 整理时间：2026-04-23  
> 来源：[OpenSpec](https://github.com/Fission-AI/OpenSpec) · [spec-kit](https://github.com/github/spec-kit)

---

## 目录

1. [项目概览](#一项目概览)
2. [设计思路与哲学](#二设计思路与哲学)
3. [核心功能](#三核心功能)
4. [技术架构](#四技术架构)
5. [目录结构](#五目录结构)
6. [工作流程详解](#六工作流程详解)
7. [使用方式](#七使用方式)
8. [AI 工具集成](#八ai-工具集成)
9. [社区与生态](#九社区与生态)
10. [综合性对比分析](#十综合性对比分析)
11. [详细对比表格](#十一详细对比表格)
12. [选型建议](#十二选型建议)

---

## 一、项目概览

### 基本数据

| 指标 | OpenSpec | spec-kit |
|------|----------|----------|
| **所属组织** | Fission-AI（独立团队） | GitHub（官方） |
| **创建时间** | 2025-08-05 | 2025-08-21 |
| **⭐ Stars** | ~42,360 | ~90,308 |
| **Forks** | ~2,915 | ~7,779 |
| **主要语言** | TypeScript | Python |
| **许可证** | MIT | MIT |
| **官网** | https://openspec.dev | https://github.github.com/spec-kit/ |
| **安装包** | `@fission-ai/openspec`（npm） | `specify-cli`（uv/pip） |
| **最低运行时** | Node.js 20.19.0+ | Python 3.x（uv 管理） |

### 一句话定位

- **OpenSpec**：面向 AI 编码助手的**轻量规范驱动开发工具**，专为棕地（brownfield）项目和快速迭代设计，以 Delta 增量规范为核心创新。
- **spec-kit**：GitHub 官方的**完整规范驱动开发工具包**，将规范视为软件的第一公民，通过 Constitution（宪法）体系约束所有 AI 生成行为，定义了 SDD 的行业标准。

---

## 二、设计思路与哲学

### 2.1 OpenSpec 的设计哲学

OpenSpec 的核心出发点是：**AI 编码助手功能强大，但其行为不可预测**。当需求只存在于聊天历史中时，AI 会产生不一致且难以追踪的结果。OpenSpec 在人类和 AI 写代码之前，先就"构建什么"达成共识，通过一个轻量级的规范层来保持有序和可预测。

**五大原则**：

| 原则 | 含义 |
|------|------|
| **fluid not rigid**（流动不僵化） | 无阶段门，可随时修改已有产物 |
| **iterative not waterfall**（迭代不瀑布） | 学中做，做中改 |
| **easy not complex**（简单不复杂） | 轻量启动，最少仪式感 |
| **built for brownfield**（棕地优先） | 专为修改和扩展现有系统而设计 |
| **scalable**（可伸缩） | 从个人项目到企业级均可适用 |

**核心创新 — Delta Spec（增量规范）**：

Delta Spec 是 OpenSpec 最重要的设计创新。不同于传统规范工具中"重写整个规范"的方式，Delta Spec 只描述**变化了什么**，通过 `ADDED`、`MODIFIED`、`REMOVED` 三种标记来精准表达增量变更。

> 这使得两个并行的功能分支可以修改同一规范文件而不产生冲突，极大地改善了团队协作场景下的体验。

**传统开发 vs OpenSpec 流程对比**：

```
传统（阶段锁定）：
PLANNING ──────────► IMPLEMENTING ──────────► DONE
   "规划结束后几乎无法回头"

OpenSpec（流动动作）：
proposal → specs → design → tasks → implement
    ↑─────────────────────────────────────────┘
          任意阶段均可更新已有产物，循环改进
```

---

### 2.2 spec-kit 的设计哲学

spec-kit 的核心哲学是**"权力倒置"（Power Inversion）**：

> 几十年来，代码是王。规范服务于代码——文档在代码写完后才产生，往往一旦写就就被束之高阁。  
> spec-kit 彻底颠覆这一结构：**规范不服务代码，代码服务规范。**  
> PRD 不再是开发指南，而是直接生成实现的源头。

**驱动 SDD 成为必要的三大趋势**：

1. **AI 能力跃迁**：AI 已达到可以从自然语言规范可靠生成代码的能力阈值
2. **系统复杂性爆炸**：软件复杂度指数级增长，手工维护规范与代码的对齐变得越来越难
3. **需求变化加速**：传统开发将每次需求变更视为破坏，SDD 将其视为对规范的自然精化

**五大核心原则**：

| 原则 | 说明 |
|------|------|
| **规范作为通用语言（Lingua Franca）** | 规范是主要产物，代码只是其在某种语言和框架中的表达形式 |
| **可执行规范（Executable Specifications）** | 规范必须足够精确、完整、无歧义，以直接驱动系统生成 |
| **持续精化（Continuous Refinement）** | 一致性验证持续进行，而非一次性的门控检查 |
| **研究驱动的上下文（Research-Driven Context）** | 研究 Agent 全程收集技术选型、性能影响、组织约束等关键上下文 |
| **双向反馈（Bidirectional Feedback）** | 生产环境的现实经验反馈到规范演进中，形成闭环 |

**Constitution（宪法）体系**：

spec-kit 独创了"项目宪法"概念。Constitution 是整个项目的最高原则文档，在项目初始化时创建，约束所有后续 AI 生成的规范和代码。它建立了一个"项目智能层"——所有 AI 行为必须符合宪法约定的原则。

---

## 三、核心功能

### 3.1 OpenSpec 核心功能

| 功能模块 | 描述 |
|---------|------|
| **Artifact-guided Workflow** | 以规范产物（artifact）为中心的引导式工作流，每步产出有明确定义 |
| **Delta Specs** | 增量规范系统：只描述变化，而非重写全量规范，支持并行开发不冲突 |
| **Change Folders** | 每个变更一个独立文件夹，自包含所有规划产物，边界清晰 |
| **Schemas 系统** | 可自定义产物依赖图的工作流模式，支持团队定义自己的开发节奏 |
| **Archive 机制** | 变更完成后将增量规范合并到主规范，并将整个变更目录移入历史归档 |
| **Verify 验证** | 从完整性（Completeness）、正确性（Correctness）、一致性（Coherence）三维验证实现 |
| **Explore 探索** | 在承诺创建变更之前，先探索问题空间，适合需求不明确的场景 |
| **CLI 管理工具** | `openspec` 命令行：init、list、show、validate、view、update 等管理命令 |
| **交互式 Dashboard** | `openspec view` 启动本地可视化仪表板，展示所有变更状态 |
| **25+ AI 工具集成** | 官方支持 Claude Code、Cursor、Windsurf、Copilot、Gemini CLI 等 25+ 工具 |
| **Profile 系统** | `core`（4 命令精简版）和 `expanded`（11 命令完整版）两种工作流配置 |

### 3.2 spec-kit 核心功能

| 功能模块 | 描述 |
|---------|------|
| **Constitution 体系** | 项目宪法：建立治理规范和开发原则，约束所有后续开发行为 |
| **Specify CLI** | Python 实现的 `specify` 命令行，负责初始化项目和文件脚手架 |
| **Branch-based Feature Management** | 以 Git 分支管理特性规范，`001-feature-name` 格式，自动感知当前分支 |
| **Template-driven Generation** | 模板驱动生成，通过精心设计的模板约束 LLM 产出高质量规范 |
| **NEEDS CLARIFICATION 标记** | 规范中强制标记不确定性，防止 LLM 擅自做假设，保持诚实 |
| **研究文档（research.md）** | 自动生成技术调研文档（如库对比分析） |
| **数据模型文档（data-model.md）** | 自动生成标准化的数据模型定义 |
| **API 契约（contracts/）** | 自动生成 API 契约文档，建立接口边界 |
| **Quickstart 文档** | 生成关键验证场景文档，加速 MVP 验证 |
| **扩展系统（Extensions）** | 活跃的社区扩展生态，覆盖文档、代码、流程、集成、可视化等多个维度，超过 40 个社区扩展 |
| **预设系统（Presets）** | 可复用的项目配置预设，快速套用最佳实践 |
| **跨平台支持** | Bash + PowerShell 双脚本，同时支持 macOS/Linux 和 Windows |

---

## 四、技术架构

### 4.1 OpenSpec 技术架构

**技术栈**：TypeScript（Node.js 20.19.0+）

**核心架构概念——产物依赖图（Artifact Dependency Graph）**：

OpenSpec 的核心是通过 Schemas 定义的**产物依赖图**。每个变更由多个规范产物组成，产物之间有明确的依赖关系：

```
proposal ─┬──► specs ──┐
           └──► design ─┴──► tasks
```

这意味着 `tasks` 不能在 `specs` 和 `design` 完成之前创建，保证了产物质量的递进式保障。

**两种内置工作流 Profile**：

- **core**（默认精简版）：`propose` → `apply` → `archive`
- **expanded**（完整版）：`new` → `ff/continue` → `apply` → `verify` → `archive`

**工具集成双轨机制**：

```
Skills 方式：注入 SKILL.md 指令文件 → AI 工具在处理相关请求时自动读取语境
Commands 方式：向各工具注入格式化的斜杠命令提示文件
```

不同 AI 工具有不同的文件格式要求，OpenSpec 全部处理好了转换逻辑：
- Claude Code → `.claude/commands/opsx/<id>.md`
- GitHub Copilot → `.github/prompts/opsx-<id>.prompt.md`
- Cursor → `.cursor/commands/opsx-<id>.md`
- Gemini CLI → `.gemini/commands/opsx-<id>.toml`

---

### 4.2 spec-kit 技术架构

**技术栈**：Python（通过 `uv` 工具链管理）

**核心架构概念——Branch-Spec 映射**：

spec-kit 将 Git 分支和规范目录一一对应。当开发者切换到某个功能分支时，CLI 命令自动感知并操作对应的规范目录：

```
Git Branch: 001-chat-system
    ↓
specs/001-chat-system/  ← 自动映射
```

**Constitution 约束层架构**：

```
Constitution（宪法）
    ↓ 约束
所有 /speckit.* 命令
    ↓ 生成
spec.md → plan.md → research.md → data-model.md → contracts/ → tasks.md
```

宪法作为全局约束层，确保每一步 AI 生成的内容都符合项目原则。

**模板驱动系统**：

spec-kit 通过精心设计的提示词模板来约束 LLM 的输出格式，强制要求：
- 使用结构化的用户故事格式（As a / I want / So that）
- 明确标记 `[NEEDS CLARIFICATION]` 而非假设
- 验收标准必须是可测试的具体行为描述

---

## 五、目录结构

### 5.1 OpenSpec 项目结构

```
项目根目录/
├── openspec/
│   ├── config.yaml                        ← 项目配置（可选）
│   │
│   ├── specs/                             ← 主规范（系统当前行为的真相来源）
│   │   ├── auth/
│   │   │   └── spec.md                    ← 认证模块规范
│   │   ├── payments/
│   │   │   └── spec.md                    ← 支付模块规范
│   │   └── ui/
│   │       └── spec.md                    ← UI 模块规范
│   │
│   ├── changes/                           ← 进行中的变更提案
│   │   ├── add-dark-mode/                 ← 单个变更（自包含）
│   │   │   ├── proposal.md                ← 为什么做、做什么
│   │   │   ├── design.md                  ← 技术方案（怎么做）
│   │   │   ├── tasks.md                   ← 实施任务清单
│   │   │   ├── .openspec.yaml             ← 变更元数据（状态、依赖等）
│   │   │   └── specs/                     ← Delta 规范（只有变化的部分）
│   │   │       └── ui/
│   │   │           └── spec.md            ← 仅描述变化，不重写全部
│   │   │
│   │   └── archive/                       ← 已完成并归档的变更
│   │       └── 2025-01-24-add-dark-mode/  ← 时间戳前缀
│   │           └── [完整变更目录快照]
│   │
│   └── schemas/                           ← 自定义工作流模式（可选）
│       └── my-schema/
│           └── schema.yaml
│
└── .claude/                               ← AI 工具集成文件（以 Claude Code 为例）
    ├── skills/
    │   └── openspec-*/SKILL.md
    └── commands/
        └── opsx/
            ├── propose.md
            ├── apply.md
            └── archive.md
```

**主规范（`spec.md`）格式示例**：

```markdown
# Auth Specification

## Purpose
认证和会话管理，确保只有授权用户可以访问受保护资源。

## Requirements

### Requirement: User Authentication
The system SHALL issue a JWT token upon successful login.

#### Scenario: Valid credentials
- GIVEN a user with valid credentials
- WHEN the user submits login form
- THEN a JWT token is returned with 24h expiry
- AND the user is redirected to dashboard
```

**Delta 规范（`changes/*/specs/*/spec.md`）格式示例**：

```markdown
# Delta for Auth

## ADDED Requirements
### Requirement: Two-Factor Authentication
The system SHALL support TOTP-based 2FA...

## MODIFIED Requirements
### Requirement: Session Expiration
Previously: Sessions expire after 30 minutes of inactivity.
Now: Sessions MUST expire after 15 minutes of inactivity.

## REMOVED Requirements
### Requirement: Remember Me
(Deprecated in favor of 2FA security policy)
```

---

### 5.2 spec-kit 项目结构

```
项目根目录/
│
├── constitution.md                    ← 项目宪法（全局开发原则，约束所有 AI 行为）
│
├── specs/                             ← 所有特性规范（按分支名称组织）
│   └── 003-chat-system/               ← 与 Git 分支 "003-chat-system" 对应
│       ├── spec.md                    ← 功能规范（用户故事 + 验收标准）
│       ├── plan.md                    ← 技术实施计划（架构决策、技术选型）
│       ├── research.md                ← 技术调研（库对比、方案分析）
│       ├── data-model.md              ← 数据模型定义（实体、关系、字段）
│       ├── contracts/                 ← API 契约（接口边界定义）
│       │   ├── websocket.md
│       │   └── rest-endpoints.md
│       ├── tasks.md                   ← 任务清单（含并行标记 [P]）
│       └── quickstart.md             ← 关键验证场景（MVP 快速验证）
│
├── extensions/                        ← 扩展目录
│   └── catalog.community.json         ← 社区扩展目录（40+ 扩展）
│
├── presets/                           ← 可复用预设配置
│   └── *.json
│
├── integrations/                      ← 第三方集成配置
│
└── .github/prompts/                   ← GitHub Copilot 斜杠命令
    ├── speckit.constitution.prompt.md
    ├── speckit.specify.prompt.md
    ├── speckit.clarify.prompt.md
    ├── speckit.plan.prompt.md
    ├── speckit.tasks.prompt.md
    └── speckit.implement.prompt.md
```

---

## 六、工作流程详解

### 6.1 OpenSpec 工作流程

#### 两种内置 Profile

**core 精简路径**（默认，适合大多数场景）：

```
/opsx:propose ──► /opsx:apply ──► /opsx:archive
```

**expanded 完整路径**（适合需要精细控制的场景）：

```
/opsx:explore（可选）
     ↓
/opsx:new ──► /opsx:ff（或逐步 /opsx:continue）
     ↓
/opsx:apply
     ↓
/opsx:verify（可选，归档前验证）
     ↓
/opsx:archive
```

#### 完整命令参考

| 命令 | 作用 | 适用场景 |
|------|------|---------|
| `/opsx:explore` | 探索问题空间，不创建任何实际产物 | 需求不明确、想先头脑风暴时 |
| `/opsx:propose <描述>` | 一步创建变更并生成全部规划产物 | **默认快速路径**，大多数情况 |
| `/opsx:new <名称>` | 仅创建变更脚手架（目录+元数据），不生成产物 | 扩展模式下精细控制每步 |
| `/opsx:continue` | 根据依赖图创建下一个应该创建的产物 | 逐步推进，每次一个产物 |
| `/opsx:ff` | 快速一次性生成所有规划产物 | 需求清晰时加速 |
| `/opsx:apply` | 按 `tasks.md` 执行实施，逐项打勾确认 | 开始写代码时 |
| `/opsx:verify` | 三维验证实现（完整性、正确性、一致性） | 归档前的质量检查 |
| `/opsx:sync` | 将 Delta 规范合并到主规范（不归档） | 长期运行的变更需要中期同步 |
| `/opsx:archive` | 完成变更：合并规范 + 移入归档目录 | 所有工作完成后 |
| `/opsx:bulk-archive` | 批量归档多个已完成变更 | 并行工作流的批量收尾 |
| `/opsx:onboard` | 交互式新手引导教程 | 初次使用 |

#### 示例：添加暗色模式（core 路径）

```
Step 1: /opsx:propose add dark mode to the app
    ✓ 创建 openspec/changes/add-dark-mode/
    ✓ proposal.md   — 为什么做（改善用户夜间使用体验）
    ✓ specs/ui/spec.md  — Delta 规范（UI 需求变化）
    ✓ design.md     — 技术方案（CSS variables + context）
    ✓ tasks.md      — 任务清单（4 个任务，2 个并行）

Step 2: /opsx:apply
    ✓ [1.1] 添加 ThemeContext provider
    ✓ [1.2] 创建 ThemeToggle 组件
    ✓ [2.1] 添加 CSS 自定义属性（--color-bg 等）
    ✓ [2.2] 连接 localStorage 持久化
    → 所有 4 个任务完成

Step 3: /opsx:archive
    ✓ Delta 规范合并至 openspec/specs/ui/spec.md
    ✓ 变更归档至 openspec/changes/archive/2025-01-23-add-dark-mode/
    → 准备好进行下一个功能
```

---

### 6.2 spec-kit 工作流程

#### 标准 7 步流程

```
Step 1: specify init <项目名>           ← 初始化项目结构
Step 2: /speckit.constitution           ← 建立项目宪法（仅首次）
Step 3: /speckit.specify <功能描述>     ← 将描述转化为结构化规范
Step 4: /speckit.clarify <关注点>       ← 澄清歧义（可选，可迭代）
Step 5: /speckit.plan <技术栈选择>      ← 生成技术实施计划
         → 自动生成：plan.md, research.md, data-model.md, contracts/
Step 6: /speckit.tasks                  ← 生成可执行任务清单
Step 7: /speckit.implement              ← 执行实施
        （可选: /speckit.analyze 先审计计划质量）
```

#### 完整命令参考

| 命令 | 作用 | 输出物 |
|------|------|-------|
| `/speckit.constitution` | 创建/更新项目宪法 | `constitution.md` |
| `/speckit.specify <描述>` | 将功能描述转化为结构化规范 | `spec.md` |
| `/speckit.clarify <关注点>` | 澄清规范中的歧义，标记不确定项 | 更新 `spec.md`（添加 `[NEEDS CLARIFICATION]`） |
| `/speckit.checklist` | 验证规范完整性 | 完整性报告 |
| `/speckit.plan <技术选择>` | 将规范转化为技术实施计划 | `plan.md` + `research.md` + `data-model.md` + `contracts/` |
| `/speckit.tasks` | 从实施计划生成任务清单 | `tasks.md`（含 `[P]` 并行标记） |
| `/speckit.analyze` | 审计实施计划质量 | 审计报告 |
| `/speckit.implement` | 执行所有任务 | 实际代码 |

#### 示例：构建实时聊天系统（15 分钟 vs 传统 12 小时）

```
Step 1: git checkout -b 003-chat-system

Step 2: /speckit.specify
    "Real-time chat system with message history and user presence indicators"
    ✓ 创建 specs/003-chat-system/spec.md
      → 用户故事、验收标准、功能边界

Step 3: /speckit.plan
    "WebSocket for real-time, PostgreSQL for history, Redis for presence"
    ✓ 创建 specs/003-chat-system/plan.md
      → 架构决策、技术选型
    ✓ 创建 specs/003-chat-system/research.md
      → Socket.io vs ws vs uWebSockets.js 对比
    ✓ 创建 specs/003-chat-system/data-model.md
      → Message、Room、Presence 实体定义
    ✓ 创建 specs/003-chat-system/contracts/
      → WebSocket 事件契约 + REST 端点契约

Step 4: /speckit.tasks
    ✓ 创建 specs/003-chat-system/tasks.md
      → 18 个任务，其中 6 个标记 [P]（可并行）

总计：约 15 分钟，传统方式需 ~12 小时
```

---

## 七、使用方式

### 7.1 OpenSpec 安装与使用

```bash
# 安装（全局）
npm install -g @fission-ai/openspec@latest

# 项目初始化（交互式）
cd your-project
openspec init
# 选择 AI 工具（Claude Code、Cursor 等）
# 选择工作流 Profile（core 或 expanded）

# 非交互式初始化（CI/CD 友好）
openspec init --tools claude,cursor --profile core
openspec init --tools all --profile expanded

# 日常管理命令
openspec list              # 查看所有活跃变更
openspec show <name>       # 查看某个变更详情
openspec validate <name>   # 验证规范格式
openspec view              # 启动交互式 Dashboard
openspec config profile    # 切换工作流 Profile
openspec update            # 刷新 AI 指导文件（升级后运行）
```

**模型推荐**（思考能力越强效果越好）：
- Claude Opus 4.5+
- GPT 5.2+

---

### 7.2 spec-kit 安装与使用

```bash
# 推荐：安装特定稳定版本（持久化工具）
uv tool install specify-cli --from git+https://github.com/github/spec-kit.git@vX.Y.Z

# 验证安装
specify version
specify check

# 一次性使用（无需全局安装）
uvx --from git+https://github.com/github/spec-kit.git@vX.Y.Z specify init <PROJECT_NAME>

# 初始化新项目
specify init <PROJECT_NAME>

# 在已有项目中初始化
specify init . --ai copilot
specify init --here --ai cursor

# 工作流（AI 聊天界面中按顺序执行）
/speckit.constitution     # ← 仅首次建立宪法
/speckit.specify <描述>   # ← 每个功能的起点（切换到功能分支后）
/speckit.clarify <关注点> # ← 可选，处理不确定性
/speckit.plan <技术选择>  # ← 生成完整技术计划
/speckit.tasks            # ← 生成任务清单
/speckit.analyze          # ← 可选，审计计划质量
/speckit.implement        # ← 执行实施
```

---

## 八、AI 工具集成

### 8.1 OpenSpec 集成矩阵（25+ 工具）

| AI 工具 | Skills 文件路径 | Commands 文件路径 |
|--------|----------------|-----------------|
| **Claude Code** | `.claude/skills/openspec-*/SKILL.md` | `.claude/commands/opsx/<id>.md` |
| **Cursor** | `.cursor/skills/openspec-*/SKILL.md` | `.cursor/commands/opsx-<id>.md` |
| **GitHub Copilot** | `.github/skills/openspec-*/SKILL.md` | `.github/prompts/opsx-<id>.prompt.md` |
| **Windsurf** | `.windsurf/skills/openspec-*/SKILL.md` | `.windsurf/workflows/opsx-<id>.md` |
| **Gemini CLI** | `.gemini/skills/openspec-*/SKILL.md` | `.gemini/commands/opsx-<id>.toml` |
| **Amazon Q** | `.amazonq/skills/openspec-*/SKILL.md` | `.amazonq/prompts/opsx-<id>.md` |
| **OpenAI Codex** | `.codex/skills/openspec-*/SKILL.md` | `$CODEX_HOME/prompts/opsx-<id>.md` |
| **Kiro** | `.kiro/skills/openspec-*/SKILL.md` | `.kiro/prompts/opsx-<id>.prompt.md` |
| **Cline / RooCode** | 各有专属路径 | 各有专属路径 |
| ...（共 25+ 工具） | — | — |

**集成机制说明**：
- **Skills 通道**：向 AI 工具注入 `SKILL.md` 语境指令，AI 在处理相关请求时自动读取、理解 OpenSpec 的工作方式
- **Commands 通道**：向各工具注入格式化的斜杠命令提示文件，激活 `/opsx:*` 系列命令

---

### 8.2 spec-kit 集成支持

**官方支持的 AI Coding Agent**：

| AI 工具 | 支持程度 |
|--------|---------|
| **GitHub Copilot** | ⭐⭐⭐⭐⭐ 最深度集成（官方出品） |
| **Claude Code** | ⭐⭐⭐⭐ 完整支持 |
| **OpenAI Codex CLI** | ⭐⭐⭐⭐ 完整支持 |
| **Google Gemini CLI** | ⭐⭐⭐⭐ 完整支持 |
| **Cursor** | ⭐⭐⭐ 支持 |
| **Continue** | ⭐⭐⭐ 支持 |
| **Windsurf** | ⭐⭐⭐ 支持 |

**集成原理**：  
`specify init --ai <tool>` 时在对应目录下创建格式化的提示词文件，作为该 AI 工具的自定义斜杠命令。Constitution 系统作为全局约束，影响所有 AI 生成内容。

---

## 九、社区与生态

### 9.1 OpenSpec 社区

- **Discord**：活跃社区（https://discord.gg/YctCnvvshC）
- **Stars 增长**：从 2025-08 创建至今约 8 个月达到 **42,360 stars**，增长迅猛
- **AI 贡献政策**：明确欢迎 AI 生成的代码贡献，要求 PR 中注明所用 Agent 和模型
- **Telemetry**：收集匿名使用数据（命令名称和版本），可通过 `--no-telemetry` 关闭
- **更新渠道**：@0xTab 在 X（Twitter）上发布项目更新

### 9.2 spec-kit 社区

- **Stars**：**90,308 stars**，GitHub 官方背书，行业认可度更高
- **学术引用**：提供 `CITATION.cff`，可正式学术引用；已在 Zenodo 学术档案平台注册
- **40+ 社区扩展生态**（按类别）：

| 类别 | 典型扩展 |
|------|---------|
| **文档（docs）** | Archive Extension、DocGuard、Blueprint |
| **代码（code）** | Cleanup Extension、FixIt Extension、Checkpoint |
| **流程（process）** | AIDE（AI驱动工程）、Fleet Orchestrator、MAQA |
| **集成（integration）** | Jira、Azure DevOps、GitHub Issues、Confluence、Linear、Trello |
| **可视化（visibility）** | Architect Impact Previewer、CI Guard |

- **预设系统**：可分享的项目配置模板，支持最佳实践快速套用
- **社区演练（Walkthroughs）**：社区贡献的教程，覆盖各类使用场景
- **独立扩展网站**：https://speckit-community.github.io/extensions/

---

## 十、综合性对比分析

### 10.1 定位差异

两个工具都聚焦于**规范驱动开发（SDD）**，但在定位上存在根本性差异：

**OpenSpec** 是一个**工作流增强工具**：它并不试图定义什么是"正确的规范"，而是为现有的开发流程添加一个轻量级的规范层。它的哲学是"添加结构而不增加摩擦"，特别强调对棕地项目（已有系统的迭代改造）的支持。Delta Spec 的设计使得两个并行的变更可以同时进行而不发生冲突。

**spec-kit** 是一个**方法论工具包**：它不仅提供工具，还在定义什么是"规范驱动开发"本身。Constitution 体系要求开发团队先建立项目的治理原则，然后所有 AI 行为都在这个框架内运行。它更接近于一套完整的开发方法论，而不仅仅是工具。

### 10.2 适用场景分析

**OpenSpec 更适合**：
- 已有大量存量代码的项目（棕地场景）
- 需要快速上手、不想改变现有工作方式的团队
- 个人开发者或小型团队
- 需要高度灵活性、不想遵循固定阶段流程的场景
- 同时使用多种 AI 工具的场景（25+ 工具支持）

**spec-kit 更适合**：
- 从零开始的新项目（绿地场景）
- 希望将规范作为核心工件的团队
- 重视文档完整性和可追溯性的企业级项目
- 深度使用 GitHub 生态（Copilot、Actions 等）的团队
- 需要与外部系统（Jira、Azure DevOps 等）集成的场景

### 10.3 关键技术差异

**Delta Spec vs 全量规范**：  
OpenSpec 的 Delta Spec 是其最独特的设计。它解决了一个真实问题：在大型棕地项目中，一次功能迭代通常只影响现有规范的一小部分，重写整份规范不仅低效，还会掩盖真正的变化点。Delta Spec 让"变化"本身成为一等公民。

spec-kit 则采用全量规范模式，每个特性有自己完整的规范文件集合，不需要与其他特性的规范合并。这在绿地项目中更自然，但在棕地项目中可能需要额外处理与已有系统的关系。

**Constitution vs 无中心约束**：  
spec-kit 的 Constitution 是其独有的创新。它解决了一个 AI 时代的新问题：当团队中有多人都在使用 AI 工具生成代码时，如何保证所有 AI 行为都符合团队的技术原则和文化？Constitution 就是这个问题的答案。

OpenSpec 没有类似的中心约束层，它相信 AI 模型本身有足够的能力理解上下文，通过 `specs/` 目录中已有的规范来推断应有的行为方式。

**并发控制**：  
OpenSpec 的 Delta Spec 机制天然支持并发开发——两个变更可以同时存在于 `changes/` 目录下，互不干扰。  
spec-kit 通过 Git 分支隔离来实现并发，每个分支对应一个独立的规范目录，合并规范的工作依靠 Git 合并来完成。

---

## 十一、详细对比表格

### 核心设计维度

| 维度 | OpenSpec | spec-kit |
|------|----------|----------|
| **核心创新** | Delta Spec（增量规范，只描述变化） | Constitution 系统（项目宪法约束 AI 行为） |
| **核心哲学** | 为 AI 助手添加轻量规范层，减少不可预测性 | 规范是第一公民，代码服务于规范 |
| **流程风格** | 流动、非线性，可随时回退修改 | 阶段化、有序，步骤清晰 |
| **棕地支持** | ⭐⭐⭐⭐⭐（明确设计目标，Delta Spec 专为此设计） | ⭐⭐⭐（通过社区扩展支持） |
| **绿地支持** | ⭐⭐⭐⭐（良好支持） | ⭐⭐⭐⭐⭐（主要设计场景） |
| **上手门槛** | 低（`npm install -g` + `openspec init`，5 分钟上手） | 中（需要理解 Constitution 概念，但文档完善） |
| **仪式感** | 极低（可跳过多数步骤） | 中等（有明确的阶段步骤）  |
| **灵活性** | 高（Schema 可完全自定义工作流） | 中（固定的命令集，通过扩展扩充） |

### 技术实现维度

| 维度 | OpenSpec | spec-kit |
|------|----------|----------|
| **实现语言** | TypeScript | Python |
| **包管理** | npm（`@fission-ai/openspec`） | uv（`specify-cli`） |
| **运行时要求** | Node.js 20.19.0+ | Python 3.x（uv 管理） |
| **离线使用** | ✅ 完全支持 | ✅ 完全支持 |
| **并发变更支持** | ✅ 原生支持（Delta Spec 机制） | ⚠️ 通过 Git 分支隔离 |
| **规范格式** | Markdown（带结构化标记） | Markdown（模板约束格式） |
| **版本控制集成** | ✅ 通过 Archive 机制 | ✅ 深度集成 Git 分支 |
| **CI/CD 集成** | ⚠️ 有限（需自行配置） | ✅ 社区扩展提供 CI Guard |

### AI 工具集成维度

| 维度 | OpenSpec | spec-kit |
|------|----------|----------|
| **支持的 AI 工具数量** | 25+ | 7+（主流全覆盖） |
| **Claude Code** | ✅ 深度集成 | ✅ 完整支持 |
| **GitHub Copilot** | ✅ 支持 | ✅⭐ 最深度（官方出品） |
| **Cursor** | ✅ 深度集成 | ✅ 支持 |
| **Gemini CLI** | ✅ 支持 | ✅ 支持 |
| **多工具并存** | ✅ 同一项目可安装多工具集成 | ✅ `--ai` 参数选择工具 |
| **AI 约束机制** | 通过规范文件上下文 | Constitution + 模板双重约束 |

### 规范文档维度

| 维度 | OpenSpec | spec-kit |
|------|----------|----------|
| **规范组织方式** | 按领域（domain）分层，变更用 Delta | 按功能分支（feature branch）组织 |
| **技术调研文档** | ⚠️ 包含在 `design.md` 中 | ✅ 独立 `research.md`（自动生成库对比） |
| **数据模型文档** | ⚠️ 包含在 `design.md` 中 | ✅ 独立 `data-model.md` |
| **API 契约文档** | ⚠️ 包含在 `specs/` 中 | ✅ 独立 `contracts/` 目录 |
| **快速验证文档** | ⚠️ 无独立文档 | ✅ `quickstart.md`（关键场景验证） |
| **全局约束文档** | ⚠️ 无（通过现有规范隐式约束） | ✅ `constitution.md`（显式全局宪法） |
| **历史归档** | ✅ `archive/` 目录，带时间戳 | ⚠️ 依赖 Git 历史 |
| **文档自动生成** | ✅ AI 驱动生成所有产物 | ✅ AI 驱动生成，模板结构更丰富 |

### 工作流维度

| 维度 | OpenSpec | spec-kit |
|------|----------|----------|
| **最快路径** | 3 步（propose → apply → archive） | 5 步（init → specify → plan → tasks → implement） |
| **可跳步骤** | 多（verify、sync 可选） | 部分（clarify、analyze 可选） |
| **命令数量** | 11 个斜杠命令（core 模式仅 4 个） | 8 个斜杠命令 |
| **并行任务标记** | ✅ `tasks.md` 中标记 | ✅ `[P]` 并行标记 |
| **实施验证** | ✅ 专用 `/opsx:verify` 命令（三维验证） | ✅ `/speckit.analyze` 命令 |
| **工作流自定义** | ✅ Schema 系统可完全自定义 | ⚠️ 通过扩展系统扩充 |

### 生态与社区维度

| 维度 | OpenSpec | spec-kit |
|------|----------|----------|
| **GitHub Stars** | ~42,360 | ~90,308 |
| **社区规模** | 中等，快速增长 | 大型，GitHub 官方背书 |
| **扩展生态** | Schema 自定义工作流 | 40+ 社区扩展（覆盖集成、流程、可视化等） |
| **第三方集成** | ⚠️ 通过 AI 工具间接集成 | ✅ Jira、Azure DevOps、Confluence、Linear 等 |
| **企业支持** | ⚠️ 社区主导 | ✅ GitHub 官方（间接企业支持） |
| **学术认可** | ⚠️ 无 | ✅ CITATION.cff + Zenodo 存档 |
| **文档质量** | 良好 | 极佳（GitHub 官方出品标准） |

---

## 十二、选型建议

### 推荐使用 OpenSpec 的场景

1. **你在维护一个已有项目**（棕地场景），需要渐进式地引入规范，不想一次性重写所有文档
2. **你的团队规模较小**（1-10 人），需要低仪式感、快速上手的工具
3. **你习惯多种 AI 工具混用**，需要一个能同时支持 Claude Code、Cursor、Copilot 等多工具的方案
4. **你有多个功能并行开发**，需要 Delta Spec 机制避免规范冲突
5. **你不喜欢固定的流程**，希望保持灵活性，随时能修改任意阶段的产物

### 推荐使用 spec-kit 的场景

1. **你在启动一个新项目**（绿地场景），想从第一天就建立正确的规范体系
2. **你深度使用 GitHub 生态**（Copilot、Actions、Issues 等），需要最深度的集成
3. **你的团队需要与 Jira、Azure DevOps 等项目管理工具集成**
4. **你希望建立团队级的 AI 行为约束**（Constitution 体系），确保 AI 生成内容符合团队原则
5. **你需要完整的技术文档**（research.md、data-model.md、contracts/），对文档深度有要求
6. **你在学术或企业环境**，需要规范化的、可引用的方法论

### 两者结合使用

两个工具并不互斥。一种可能的组合策略：

- 使用 **spec-kit** 的 Constitution 体系建立项目全局原则
- 使用 **OpenSpec** 的 Delta Spec 机制管理日常的增量变更
- 新功能开发时用 spec-kit 的完整规范体系，已有功能迭代时用 OpenSpec 的增量方式

---

## 附录：参考资源

| 资源 | OpenSpec | spec-kit |
|-----|----------|----------|
| **GitHub 仓库** | https://github.com/Fission-AI/OpenSpec | https://github.com/github/spec-kit |
| **官方网站** | https://openspec.dev | https://github.github.com/spec-kit/ |
| **npm 包** | `@fission-ai/openspec` | — |
| **社区扩展** | — | https://speckit-community.github.io/extensions/ |
| **Discord** | https://discord.gg/YctCnvvshC | — |

---

## 十三、完整执行流程对比（Mermaid 图）

### 13.1 OpenSpec 完整执行流程

```mermaid
flowchart TD
    START(["👤 开发者有一个需求/变更想法"])

    subgraph INIT["🔧 一次性初始化（仅首次）"]
        I1["npm install -g @fission-ai/openspec"]
        I2["openspec init\n选择 AI 工具 + 工作流 Profile"]
        I3["生成 AI 集成文件\n(.claude/commands/opsx/*.md 等)"]
        I1 --> I2 --> I3
    end

    subgraph EXPLORE["🔍 可选：探索阶段"]
        E1["/opsx:explore\n探索问题空间\n不创建任何产物"]
    end

    subgraph PLAN["📋 规划阶段（core 路径：一步完成）"]
        direction TB
        P1["/opsx:propose '需求描述'\n一步生成全部规划产物"]
        P2["changes/feature-name/ 目录结构\n├── proposal.md  ← 为什么做\n├── specs/domain/spec.md  ← Delta 规范（只有变化）\n├── design.md  ← 技术方案\n├── tasks.md  ← 任务清单\n└── .openspec.yaml  ← 变更元数据"]
        P1 --> P2
    end

    subgraph PLAN_EX["📋 规划阶段（expanded 路径：分步控制）"]
        direction TB
        PE1["/opsx:new 'feature-name'\n仅创建目录脚手架"]
        PE2["/opsx:continue\n按依赖图逐步生成下一产物\nproposal → specs → design → tasks"]
        PE3["或 /opsx:ff\n一次性生成所有规划产物"]
        PE1 --> PE2
        PE1 --> PE3
    end

    subgraph IMPL["⚡ 实施阶段"]
        direction TB
        IM1["/opsx:apply\n按 tasks.md 逐项执行\nAI 逐步打勾确认完成"]
        IM2{"所有任务\n完成？"}
        IM3["继续执行剩余任务"]
        IM1 --> IM2
        IM2 -- "否" --> IM3 --> IM1
        IM2 -- "是" --> IM4["实施完成 ✅"]
    end

    subgraph VERIFY["✅ 可选：验证阶段"]
        V1["/opsx:verify\n三维验证实现质量"]
        V2["完整性 Completeness\n需求是否全部实现？"]
        V3["正确性 Correctness\n实现是否符合规范？"]
        V4["一致性 Coherence\n实现内部是否一致？"]
        V1 --> V2 & V3 & V4
        V5{"验证通过？"}
        V2 & V3 & V4 --> V5
        V5 -- "否" --> IM1
    end

    subgraph ARCHIVE["📦 归档阶段"]
        A1["/opsx:archive\n合并 Delta 规范到主规范\n移动变更目录到 archive/"]
        A2["openspec/specs/domain/spec.md\n主规范更新（含本次变更）"]
        A3["openspec/changes/archive/\n2025-01-24-feature-name/\n完整变更快照永久保留"]
        A1 --> A2 & A3
    end

    START --> INIT
    INIT --> EXPLORE
    EXPLORE --> PLAN
    INIT --> PLAN
    INIT --> PLAN_EX
    PLAN --> IMPL
    PLAN_EX --> IMPL
    IMPL --> VERIFY
    VERIFY --> ARCHIVE
    V5 -- "通过" --> ARCHIVE
    ARCHIVE --> NEXT(["🔁 下一个变更\n主规范已更新，Delta 机制支持并行开发"])

    style INIT fill:#EBF5FB,stroke:#3498DB
    style EXPLORE fill:#F8F9FA,stroke:#BDC3C7
    style PLAN fill:#EAF7F0,stroke:#27AE60
    style PLAN_EX fill:#FEF9E7,stroke:#F39C12
    style IMPL fill:#F9EBEA,stroke:#E74C3C
    style VERIFY fill:#F5EEF8,stroke:#8E44AD
    style ARCHIVE fill:#FDFEFE,stroke:#7F8C8D
```

---

### 13.2 spec-kit 完整执行流程

```mermaid
flowchart TD
    START(["👤 开发者有一个新功能需求"])

    subgraph INIT["🔧 一次性初始化（仅首次）"]
        I1["uv tool install specify-cli"]
        I2["specify init PROJECT_NAME\n或 specify init . --ai copilot"]
        I3["生成项目骨架\n├── specs/\n├── extensions/\n├── presets/\n└── .github/prompts/ (AI 命令)"]
        I1 --> I2 --> I3
    end

    subgraph CONSTITUTION["📜 宪法建立（仅首次）"]
        C1["/speckit.constitution\n建立项目宪法\n定义全局开发原则和约束"]
        C2["constitution.md\n✓ 技术原则\n✓ 架构风格\n✓ 代码规范\n✓ AI 行为约束"]
        C1 --> C2
        C3["⚡ 此后所有命令都受宪法约束"]
        C2 --> C3
    end

    subgraph BRANCH["🌿 功能分支创建"]
        B1["git checkout -b 003-feature-name\n分支名格式：序号-功能名"]
        B2["CLI 自动感知当前分支\n所有命令操作对应 specs/003-feature-name/ 目录"]
        B1 --> B2
    end

    subgraph SPEC["📋 规范生成"]
        direction TB
        S1["/speckit.specify '功能描述'\n将自然语言转为结构化规范"]
        S2["specs/003-feature-name/spec.md\n✓ 用户故事（As a/I want/So that）\n✓ 验收标准（可测试行为）\n✓ 功能边界\n[NEEDS CLARIFICATION] 标记歧义"]
        S1 --> S2
    end

    subgraph CLARIFY["🔍 可选：澄清阶段"]
        CL1["/speckit.clarify '关注点'\n处理不确定性\n禁止 AI 擅自假设"]
        CL2["更新 spec.md\n歧义 → 明确定义\n[NEEDS CLARIFICATION] → 解决"]
        CL1 --> CL2
        CL3{"规范是否\n足够清晰？"}
        CL2 --> CL3
        CL3 -- "否" --> CL1
    end

    subgraph PLAN["🏗️ 技术规划"]
        direction TB
        PL1["/speckit.plan '技术栈选择'\n根据规范生成完整技术计划"]
        PL2["plan.md\n✓ 架构决策\n✓ 技术选型理由\n✓ 实现策略"]
        PL3["research.md\n✓ 库对比分析\n✓ 方案权衡"]
        PL4["data-model.md\n✓ 实体定义\n✓ 字段与关系"]
        PL5["contracts/\n✓ API 接口契约\n✓ WebSocket 事件契约"]
        PL1 --> PL2 & PL3 & PL4 & PL5
    end

    subgraph ANALYZE["🔎 可选：计划审计"]
        AN1["/speckit.analyze\n审计实施计划质量"]
        AN2{"计划质量\n是否达标？"}
        AN1 --> AN2
        AN2 -- "否" --> PL1
    end

    subgraph TASKS["📦 任务生成"]
        T1["/speckit.tasks\n从实施计划生成可执行任务清单"]
        T2["specs/003-feature-name/tasks.md\n✓ 具体可执行的原子任务\n✓ [P] 标记可并行任务\n✓ 依赖关系明确"]
        T1 --> T2
    end

    subgraph IMPL["⚡ 实施阶段"]
        IM1["/speckit.implement\n按 tasks.md 执行所有任务"]
        IM2{"所有任务\n完成？"}
        IM3["继续执行剩余任务"]
        IM1 --> IM2
        IM2 -- "否" --> IM3 --> IM1
        IM2 -- "是" --> IM4["实施完成 ✅\n提交代码 + PR"]
    end

    subgraph MERGE["🔀 合并与归档"]
        M1["Code Review + PR Merge\n规范文件随代码一起合并"]
        M2["specs/ 目录历史\n通过 Git 历史追溯\n（无独立 archive 机制）"]
        M1 --> M2
    end

    START --> INIT
    INIT --> CONSTITUTION
    CONSTITUTION --> BRANCH
    BRANCH --> SPEC
    SPEC --> CLARIFY
    CLARIFY --> PLAN
    CL3 -- "是" --> PLAN
    PLAN --> ANALYZE
    ANALYZE --> TASKS
    AN2 -- "是" --> TASKS
    TASKS --> IMPL
    IMPL --> MERGE
    MERGE --> NEXT(["🔁 下一个功能\n切换新分支，重复 SPEC 之后的步骤"])

    style INIT fill:#EBF5FB,stroke:#3498DB
    style CONSTITUTION fill:#FDEDEC,stroke:#E74C3C
    style BRANCH fill:#EAF7F0,stroke:#27AE60
    style SPEC fill:#FEF9E7,stroke:#F39C12
    style CLARIFY fill:#F8F9FA,stroke:#BDC3C7
    style PLAN fill:#F5EEF8,stroke:#8E44AD
    style ANALYZE fill:#F8F9FA,stroke:#BDC3C7
    style TASKS fill:#EAF7F0,stroke:#27AE60
    style IMPL fill:#F9EBEA,stroke:#E74C3C
    style MERGE fill:#FDFEFE,stroke:#7F8C8D
```

---

### 13.3 两者执行流程并排对比

```mermaid
flowchart LR
    subgraph OS["OpenSpec 流程"]
        direction TB
        OS1["① 初始化\nopenspec init"]
        OS2["② 提出变更\n/opsx:propose '描述'\n(core 路径：一步生成所有产物)"]
        OS3["③ 代码实施\n/opsx:apply\n逐任务执行打勾"]
        OS4["④ 可选验证\n/opsx:verify\n(完整性/正确性/一致性)"]
        OS5["⑤ 归档\n/opsx:archive\nDelta→主规范合并"]
        OS1 --> OS2 --> OS3 --> OS4 --> OS5

        OSK["🔑 关键产物\nchanges/feature/\n├── proposal.md\n├── specs/(Delta)\n├── design.md\n└── tasks.md"]
    end

    subgraph SK["spec-kit 流程"]
        direction TB
        SK0["① 初始化\nspecify init + 建立宪法\n/speckit.constitution"]
        SK1["② 创建功能分支\ngit checkout -b 001-feature"]
        SK2["③ 规范生成\n/speckit.specify '描述'"]
        SK3["④ 可选澄清\n/speckit.clarify\n消除 [NEEDS CLARIFICATION]"]
        SK4["⑤ 技术规划\n/speckit.plan\n(4 个文档同时生成)"]
        SK5["⑥ 可选审计\n/speckit.analyze"]
        SK6["⑦ 任务生成\n/speckit.tasks"]
        SK7["⑧ 代码实施\n/speckit.implement"]
        SK0 --> SK1 --> SK2 --> SK3 --> SK4 --> SK5 --> SK6 --> SK7

        SKK["🔑 关键产物\nspecs/001-feature/\n├── spec.md\n├── plan.md\n├── research.md\n├── data-model.md\n├── contracts/\n└── tasks.md"]
    end

    subgraph DIFF["⚡ 核心差异"]
        D1["OpenSpec\n最少 3 步\npropose→apply→archive\n\n棕地友好\nDelta 增量规范\n无全局约束层\n可随时修改任意产物"]
        D2["spec-kit\n最少 5 步\nspecify→plan→tasks→implement→merge\n\n绿地友好\nConstitution 全局宪法\n独立调研/数据模型文档\n步骤更严格有序"]
    end

    OS ~~~ DIFF
    SK ~~~ DIFF

    style OS fill:#EBF5FB,stroke:#3498DB
    style SK fill:#EAF7F0,stroke:#27AE60
    style DIFF fill:#FEF9E7,stroke:#F39C12
```

---

### 13.4 关键阶段产物对比

```mermaid
flowchart TD
    subgraph INPUT["📥 共同输入"]
        IN["自然语言需求描述\n'给应用添加暗色模式'"]
    end

    subgraph OS_OUT["OpenSpec 产物结构"]
        direction TB
        OP1["proposal.md\n为什么做 + 做什么（业务视角）"]
        OP2["specs/ui/spec.md（Delta）\n只描述 UI 规范的变化部分\nADDED / MODIFIED / REMOVED"]
        OP3["design.md\n技术方案（怎么做）\n架构 + API + 数据结构合并在一起"]
        OP4["tasks.md\n可执行任务清单\n含并行标记"]
        OP5[".openspec.yaml\n变更元数据（状态/依赖）"]
        OP1 --- OP2 --- OP3 --- OP4 --- OP5
    end

    subgraph SK_OUT["spec-kit 产物结构"]
        direction TB
        SP1["spec.md\n用户故事 + 验收标准\n功能边界（更规范化）"]
        SP2["plan.md\n架构决策 + 技术选型（独立文档）"]
        SP3["research.md\n技术调研（库对比等独立文档）"]
        SP4["data-model.md\n数据模型定义（独立文档）"]
        SP5["contracts/\nAPI 契约目录（独立文档）"]
        SP6["tasks.md\n任务清单（含 [P] 并行标记）"]
        SP7["quickstart.md\n关键验证场景（可选）"]
        SP1 --- SP2 --- SP3 --- SP4 --- SP5 --- SP6 --- SP7
    end

    subgraph COMPARE["对比维度"]
        C1["文档数量\nOpenSpec: 4~5 个文件\nspec-kit: 6~7 个文件（更细分）"]
        C2["规范粒度\nOpenSpec: Delta（仅变化部分）\nspec-kit: 全量（每特性完整规范）"]
        C3["技术文档\nOpenSpec: 合并在 design.md 中\nspec-kit: 调研/数据模型/契约各自独立"]
        C4["全局约束\nOpenSpec: 无（通过现有规范隐式）\nspec-kit: constitution.md 显式约束"]
    end

    INPUT --> OS_OUT & SK_OUT
    OS_OUT --> COMPARE
    SK_OUT --> COMPARE

    style INPUT fill:#F8F9FA,stroke:#6C757D
    style OS_OUT fill:#EBF5FB,stroke:#3498DB
    style SK_OUT fill:#EAF7F0,stroke:#27AE60
    style COMPARE fill:#FEF9E7,stroke:#F39C12
```
