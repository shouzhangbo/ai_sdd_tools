# knowledge-init 架构五视图与数据去向分析

> **分析对象**：`skills/knowledge-init/`（v3.0.0）及其在 ai-sdd-tools SDD 管线中的位置
> **配套图表**：
> - 动画全景：[diagrams/knowledge-init-architecture.gif](./diagrams/knowledge-init-architecture.gif)（60 帧循环，展示数据包沿"来源→管线→存储→消费→回流"闭环流动）
> - 信息流：[diagrams/knowledge-init-information-flow.svg](./diagrams/knowledge-init-information-flow.svg)
> - 数据流：[diagrams/knowledge-init-data-flow.svg](./diagrams/knowledge-init-data-flow.svg)
> - 缺口分析：[knowledge-init-gap-analysis.md](./knowledge-init-gap-analysis.md)

---

## 一、整体架构

### 1.1 定位

knowledge-init 是 SDD/TDD 管线的**核心基础设施 Skill**，为 AI Agent 建立项目"长期记忆"（知识库）。它本身**不是一个常驻服务**——没有 HTTP 端口、没有 RPC 服务、没有 MQ 连接、没有定时器进程。它是一份 **Prompt Skill**（SKILL.md + 3 份子文档），由 AI Agent 在四种入口触发下"按剧本执行"。

### 1.2 入口全景（对应"项目有哪些入口"问题）

| 入口类型 | 具体入口 | 触发方式 | 类比传统服务 |
|---------|---------|---------|-------------|
| **CLI 安装入口** | `ai-sdd init / install / update` | 用户命令行 | 部署/分发 |
| **链路自动入口** | init skill 完成后自动触发 | 前置依赖 `dependencies: [init]` | 服务编排中的自动后继 |
| **事件驱动入口** | Git 提交 / PR 合并 → 增量更新（kb-update） | Git 事件（prompt 约定，无 hook 实体） | 类"定时器/事件监听" |
| **手动命令入口** | `kb-update`（增量/全量）、`kb-view --diagrams`、`kb-adr --new`、`kb-manual --refresh` | 用户在 AI 对话中输入 | 控制台命令 |
| **模式入口** | `--mode=fresh-init`（新项目）/ `--mode=codebase-full`（旧项目全量） | 步骤 0 环境检测自动判定 | 双启动模式 |

> ⚠️ **注意**：这里的"入口"是 knowledge-init 自身的触发入口。而 knowledge-init 生成的**目标项目**的入口（HTTP/RPC/MQ/定时器）盘点恰恰是它的缺口——见 [缺口分析·缺口 1](./knowledge-init-gap-analysis.md)。

### 1.3 与 ai-sdd-tools 的关系

```
ai-sdd-tools/                       # 工具仓库（Skill 源码 + 安装器）
├── sdd-install.js                  # Node 安装器：动态扫描 skills/ 并复制
├── ai-sdd                          # Shell shim → exec node sdd-install.js
├── install.sh                      # 全局命令安装（~/.local/bin）
├── specification/                  # 规范文档（init 时复制到 .aisdd/rules/）
└── skills/knowledge-init/          # 本 Skill（AI Agent 运行时执行）
    ├── SKILL.md                    # 主剧本：6 Phase + 增量 + 一致性保障
    └── docs/                       # 子模块：templates / outputs / scenarios

目标项目/                            # 安装与运行地点
├── .claude|.cursor|.catpaw|.codex/skills/knowledge-init/   # Skill 安装副本
└── .aisdd/knowledges/              # 知识库产物（持久化 + Git 共享）
```

---

## 二、架构五视图（4+1 视图）

### 2.1 逻辑视图（Logical View）— 三模知识域 + 六 Phase 管线

知识系统在逻辑上分**三层**：

```mermaid
graph TD
    subgraph KB["三模知识库（逻辑分层）"]
        B["📚 business/ 业务知识库<br/>术语·能力·领域模型·规则·需求"]
        T["🔧 tech/ 技术知识库<br/>指纹·架构·模块·契约·图谱·测试"]
        M["📖 manual/ 工程手册<br/>概述·快速开始·贡献·FAQ·集成·ADR"]
        I["INDEX.md 双维索引<br/>类型维度 + 模块维度"]
    end
    subgraph PIPE["处理管线（逻辑组件）"]
        P0[步骤0 环境检测] --> P1[P1 指纹采集]
        P1 --> P2[P2 业务逆向]
        P2 --> P3[P3 技术索引]
        P3 --> P4[P4 用户验证]
        P4 --> P5[P5 索引持久化]
        P5 --> P6[P6 手册生成]
        INC[增量更新管线]
        CONS[一致性保障: SSOT / staleness / KB-HUMAN]
    end
    PIPE -->|结构化知识条目| KB
    INC -.->|diff 触发| KB
    CONS -.->|约束| KB
```

**关键逻辑约束**：
- SSOT：每类信息只有一个权威定义处（架构分层在 `tech/architecture/overview.md`、实体在 `business/domain-model.md`、契约在 `tech/contracts/`），其余文档只引用不复制；
- 三模之间由 INDEX.md 的"模块维度索引"横向关联（某模块 → 聚合文档/契约/图谱/ADR/测试）。

### 2.2 过程视图（Process View）— 三条主流程

**流程 A：旧项目全量构建（主流程）**

```mermaid
flowchart TD
    A[触发: init 完成/首次接入] --> B{步骤0: .aisdd 与 knowledges/ 检测}
    B -- 缺失 --> E[全量初始化/全量重建]
    B -- 正常且无 KB --> E
    E --> P1[Phase 1 指纹: 技术栈/目录/依赖图]
    P1 --> P2[Phase 2 业务逆向: 术语/能力/实体/规则]
    P2 --> P3[Phase 3 技术索引: 模块/契约/模式/测试]
    P3 --> P36[Phase 3.6 图谱: 组件/时序/类/ER/引用]
    P36 --> P4{Phase 4 用户验证}
    P4 -- 用户确认/修正 --> P5[Phase 5 INDEX + 落盘 + 报告]
    P5 --> P6[Phase 6 工程手册 6 件套]
    P6 --> D[✅ 完成]
```

**流程 B：增量更新（事件驱动主流程）**

```mermaid
flowchart TD
    G[Git 提交/PR 合并 或 kb-update] --> D[Git Diff 分析]
    D --> C{变更分类}
    C -- 新增 --> N[生成新知识条目]
    C -- 修改 --> S[staleness 检测: 源 mtime/hash > 条目 last_updated?]
    S -- 过期 --> R[重写条目, 保留 KB-HUMAN 段]
    S -- 未过期 --> SK[跳过]
    C -- 删除 --> DP[标记 deprecated → 归档]
    N & R & DP --> I[更新 INDEX.md + 变更日志]
    I --> OK[✅ 完成]
```

**流程 C：下游消费（跨 Skill 过程）**

```mermaid
sequenceDiagram
    autonumber
    participant TP as task-planner
    participant IDX as INDEX.md
    participant KB as knowledges/*.md
    participant TE as task-executor

    TP->>IDX: 读取全局上下文 + 模块维度索引
    IDX-->>TP: 技术概要/术语速查/模块→文档路径
    TP->>TP: 规划任务, 生成 knowledge_snippets(UUID 列表)
    TE->>KB: _load_knowledge(uuid) 精准加载
    KB-->>TE: 对应条目内容(frontmatter+正文)
    TE->>TE: 注入子 Agent 上下文 → 按知识约束编码
```

### 2.3 开发视图（Development View）— 源码组织与版本演进

```
skills/knowledge-init/
├── SKILL.md            # 1912 行主剧本
│   ├── frontmatter     # skillId/version/trigger/dependencies/output/tags
│   ├── 步骤 0          # 环境检测 + 扫描成本控制(排除路径/文件上限)
│   ├── 模式一          # 新项目初始化(用户输入驱动)
│   ├── 模式二          # 旧项目全量构建(Phase 0-6)⭐ 主体
│   ├── 增量更新逻辑    # diff→映射表→重写/归档 + 4 个触发示例
│   └── 一致性保障      # SSOT / staleness / KB-HUMAN
└── docs/
    ├── templates.md    # 17 种文档类型模板 + INDEX 规范 + 元数据规范
    ├── outputs.md      # 产物清单(路径/模式/生成阶段)
    └── scenarios.md    # 8 个使用场景 + 5 类注意事项
```

| 版本 | 关键演进 |
|------|---------|
| v2.0 | 双模知识库（Business + Tech） |
| v3.0 | 三模（+Manual）、5 类图谱、工程手册 6 件套、全量模板、模块聚合文档、ER 图、SSOT/staleness/KB-HUMAN 一致性机制 |

### 2.4 物理视图（Physical View）— 部署与数据落点

| 物理实体 | 位置 | 内容 |
|---------|------|------|
| Skill 源码 | `ai_sdd_tools/skills/knowledge-init/` | 主剧本 + docs 子模块 |
| Skill 安装副本 | 目标项目 `.claude/skills/` `.cursor/skills/` `.catpaw/skills/` `.codex/skills/` | 由 sdd-install.js 复制（4 个 Agent 目标） |
| 知识库数据 | 目标项目 `.aisdd/knowledges/` | 三模 Markdown + frontmatter 元数据 |
| 项目配置 | `.aisdd/config.yaml`（knowledge_include/exclude） | 扫描范围控制 |
| 共享通道 | Git 仓库（`.aisdd/knowledges/` 纳入版本控制） | push/pull 团队同步 |
| 规范源 | `ai_sdd_tools/specification/` → `.aisdd/rules/` | init 时复制 |

**关键特征**：无数据库、无缓存、无消息中间件——数据全部以 **Git 版本化文件**形式物理落盘，这是与 Qoder（.qoder/repowiki 同理）一致的"文件即知识库"设计。

### 2.5 场景视图（Scenario View）— 8 个典型场景

| # | 场景 | 入口 | 走哪条流程 |
|---|------|------|-----------|
| 1 | 旧项目首次接入 | init 自动触发 | 流程 A（全量构建） |
| 2 | 新项目初始化 | `--mode=fresh-init` | 模式一（用户输入驱动） |
| 3 | 日常增量更新 | Git 提交 / `kb-update` | 流程 B |
| 4 | 知识库损坏重建 | `kb-update --full` | 流程 A（全量重建） |
| 5 | 查看架构图谱 | `kb-view --diagrams` | 只读消费 |
| 6 | 记录架构决策 | `kb-adr --new` | 定向写入 manual/adr/ |
| 7 | 刷新工程手册 | `kb-manual --refresh` | 定向更新 manual/ |
| 8 | 大型重构后 | 大 diff 自动触发 | 图谱全量重建 + ADR 建议 |

---

## 三、分模块讲解（含模块逻辑流程图）

### 模块 1：环境检测与模式判定（步骤 0）

**职责**：决定走哪条生成路径，控制扫描成本。

```mermaid
flowchart TD
    A[开始] --> B{.aisdd/ 存在?}
    B -- 否 --> X[❌ 终止: 提示先执行 init]
    B -- 是 --> C{.aisdd/knowledges/ 存在?}
    C -- 否 --> F[全量初始化模式]
    C -- 是 --> D{INDEX.md 有效?}
    D -- 否 --> RB[全量重建模式]
    D -- 是 --> I[增量更新模式]
    F --> S[执行前: 排除路径 + 10000 文件上限检查]
    RB --> S
    S --> G{超过上限?}
    G -- 是 --> P[停止, 提示配置 knowledge_include 聚焦]
    G -- 否 --> GO[进入生成/更新流程]
```

### 模块 2：项目指纹采集（Phase 1）

**职责**：识别技术栈、目录结构、依赖关系——所有后续分析的"底图"。

```mermaid
flowchart LR
    A[扫描依赖文件<br/>pom.xml/package.json/go.mod] --> B[技术栈识别表<br/>语言/框架/中间件/置信度]
    C[分析顶级目录] --> D[架构模式识别<br/>分层/DDD/微服务]
    E[解析 import 语句] --> F[依赖关系图谱<br/>+循环依赖检测]
    B & D & F --> G[tech/fingerprint.md<br/>+ architecture/overview.md<br/>+ dependency-graph.md]
```

**数据入**：依赖文件、目录结构、import 语句。
**数据出**：3 份技术文档（作为后续 Phase 与 SSOT 的基础）。

### 模块 3：业务知识逆向工程（Phase 2）⭐ 最关键

**职责**：从代码"逆向还原"业务知识，全部带置信度标记。

```mermaid
flowchart TD
    subgraph 输入
        IN1[类级/方法级注释 + README/docs]
        IN2[API 路由注解]
        IN3[Entity 类 + MyBatis XML + 迁移脚本]
        IN4[application.yml + 常量类/枚举]
    end
    IN1 --> O1[business/glossary.md 术语表<br/>confidence: medium]
    IN2 --> O2[business/capabilities.md 能力清单<br/>按领域分组 + 角色权限映射]
    IN3 --> O3[business/domain-model.md 领域模型<br/>ER 图 + 字段表 + 状态机]
    IN4 --> O4[business/rules-config.md 规则配置<br/>配置值/默认值/影响范围]
    O1 & O2 & O3 & O4 --> V[Phase 4 用户验证: 低置信度内容必须确认]
```

**数据入**：代码注释/路由/实体/配置。
**数据出**：4 份业务文档（低置信度内容由 Phase 4 人工兜底）。

### 模块 4：技术知识深度索引（Phase 3 + 3.6）

**职责**：技术侧的全量索引与可视化。

```mermaid
flowchart TD
    A[Service 类遍历] --> B[code_blocks/*.md 模块功能清单<br/>方法签名/复杂度/测试覆盖]
    B --> BA[modules/*.md 模块聚合文档<br/>功能+API+类+流程+关联]
    C[Controller 解析] --> D[contracts/* API 契约<br/>认证/请求/响应/错误码]
    E[全局代码分析] --> F[patterns.md 设计模式+技术债务]
    G[测试文件扫描] --> H[tests/* 测试覆盖报告]
    I[包结构与调用链] --> J[diagrams/ 5 图: 组件/时序/类/ER/引用热度]
    B & BA & D & F & H & J --> K[INDEX.md 模块维度索引: 每模块一行聚合所有文档路径]
```

**数据入**：Service/Controller/测试文件/包结构。
**数据出**：技术文档 + 5 图 + 模块维度索引。

### 模块 5：用户验证与补充（Phase 4）

**职责**：质量门禁——低置信度知识必须经人确认。

```mermaid
flowchart TD
    A[生成构建摘要报告] --> B[结构化问答: 术语/实体/规则/文档/优先级]
    B --> C{用户修正?}
    C -- 是 --> D[合并用户补充<br/>标记 extraction_source: user_input]
    C -- 否 --> E[维持 AI 提取结果]
    D & E --> F[置信度提升: low→medium/high]
    F --> G[后续 Phase 继续]
```

### 模块 6：索引构建与持久化（Phase 5）

**职责**：生成 INDEX.md（类型维度 + 模块维度）并落盘。

- INDEX 快速导航 → 分类条目表 → 全局上下文 → 模块维度索引 → 技术债务追踪 → 变更日志；
- 所有文档携带 frontmatter（uuid/type/source_files/status/confidence）。

### 模块 7：工程使用手册（Phase 6）

**职责**：把隐性知识显性化为人读手册（AI 检索默认跳过 manual/）。

| 子文档 | 数据来源 |
|--------|---------|
| project-overview.md | 聚合 fingerprint + architecture + glossary |
| quickstart.md | pom/package/go.mod + yml + Dockerfile/Makefile |
| contribution-guide.md | .git/config + .commitlintrc + CONTRIBUTING.md |
| faq.md | 技术债务推断 + 用户补充（confidence: medium） |
| external-integrations.md | HTTP 客户端调用点 + 配置项 + 第三方 SDK |
| adr/*.md | 代码推断 + 用户确认（confidence: low → 用户补充） |

### 模块 8：增量更新管线

**职责**：知识库与代码持续同步。

```mermaid
flowchart TD
    A[Git Diff] --> B[变更文件列表]
    B --> C[变更文件 → 知识条目映射表]
    C --> D{映射命中?}
    D -- entity/*.java --> E[更新领域模型 + 类图 + 引用图]
    D -- controller --> F[更新 API 契约 + 时序图]
    D -- service --> G[更新模块清单 + 时序图 + 组件图]
    D -- *.sql --> H[更新领域模型 + 引用图]
    D -- 依赖文件 --> I[更新指纹 + 快速开始]
    D -- ≥10 文件大重构 --> J[图谱全量重建 + ADR 建议]
    E & F & G & H & I & J --> K[INDEX.md + 变更日志更新]
```

### 模块 9：一致性保障三机制

| 机制 | 解决什么问题 | 实现 |
|------|-------------|------|
| SSOT | 多头维护导致不一致 | 每类信息唯一权威定义处 + `generated_from` 引用 |
| staleness 检测 | 过期条目无人管 | `git log 源文件 mtime > 条目 last_updated → mark stale`，stale 优先重写 |
| KB-HUMAN 保护 | 自动更新覆盖人工修改 | `KB-HUMAN-START/END` 标记段，更新时暂存→重写→回填 |

---

## 四、数据从哪来？最终去哪里？（数据溯源总表）

### 4.1 数据来源总表

| 数据 | 具体来源 | 提取方式 | 置信度 |
|------|---------|---------|--------|
| 业务术语 | 代码注释/README/docs | 关键词抽取 | medium（需确认） |
| 业务能力 | API 路由注解 | 注解解析 | medium |
| 领域实体 | Entity 类/SQL 迁移 | 结构解析 | medium |
| 业务规则 | yml/常量/枚举 | 配置解析 | medium |
| 技术栈 | 依赖清单文件 | 版本解析 | high |
| 架构分层 | 目录结构 | 模式识别 | high |
| 模块方法 | Service 公开方法 | 签名提取 | high |
| 技术债务 | 全局代码分析 | 规则匹配 | high |
| 测试覆盖 | 测试文件/覆盖率报告 | 统计分析 | high |
| 需求文档 | 用户口述/PRD | 人工整理 | high |
| ADR 决策 | 代码推断 + 用户补充 | 推断+确认 | low→high |
| 变更增量 | git diff/时间戳/哈希 | 确定性计算 | 机器判定 |

### 4.2 数据去向判定（存储 or 传递？）

| 数据形态 | 去向 | 性质 |
|---------|------|------|
| 知识文档（.md + frontmatter） | **存储**：`.aisdd/knowledges/` 文件系统 | 持久化落盘，跨会话长期留存 |
| INDEX.md 元数据 | **存储** + **传递**：先落盘，再被下游读取 | 检索入口 |
| knowledge_snippets（UUID 列表） | **传递**：task-planner → task-executor → LLM 上下文 | 随会话消费，会话结束释放 |
| PRD/技术设计/ADR 产物 | **回流存储**：delivery-archive 归档回写知识库 | 闭环写入 |
| 踩坑经验 | **回流存储**：cause-review → faq.md（缺口 4，目前靠手动） | 经验沉淀 |
| 知识库全量 | **外传**：Git push → 团队 pull | 版本化共享 |
| 变更增量 | **传递**：git diff → staleness 检测 → 触发重写 | 事件驱动更新 |

### 4.3 数据生命周期闭环

```mermaid
flowchart LR
    A[代码/文档/用户输入] -->|提取加工| B[.aisdd/knowledges/ 存储]
    B -->|INDEX + snippets| C[下游 skill 上下文]
    C -->|任务执行| D[代码变更 + 交付产物]
    D -->|delivery-archive 回写| B
    D -->|git diff 事件| E[kb-update 增量更新]
    E -->|重写 stale 条目| B
    B -->|git push| F[团队共享]
    F -->|他人提交| E
```

> **一句话回答"数据从哪来、到哪去"**：数据来自**代码库、Git 历史、既有文档、用户输入**四路；经 knowledge-init 逆向加工后，**主体持久化存储在 `.aisdd/knowledges/`**（Git 版本化）；通过 **INDEX.md → knowledge_snippets 传递注入**下游 skill 的 LLM 上下文；最终经 **delivery-archive 回写与 kb-update 增量重写**回流存储，形成"代码↔知识库"双向同步的闭环。

---

## 五、图表清单

| 文件 | 类型 | 内容 |
|------|------|------|
| [knowledge-init-architecture.gif](./diagrams/knowledge-init-architecture.gif) | GIF 动画（60 帧/6.6s 循环） | 数据包沿 5 阶段闭环流动，阶段依次点亮 |
| [knowledge-init-information-flow.svg](./diagrams/knowledge-init-information-flow.svg) | SVG 信息流 | 5 层泳道：来源→管线→存储→消费→回流，含左右两条闭环回路 |
| [knowledge-init-data-flow.svg](./diagrams/knowledge-init-data-flow.svg) | SVG 数据流 | 具体数据项→具体产物文件→具体去向，底部"存储 or 传递"四格判定 |
| [knowledge-init-gap-analysis.md](./knowledge-init-gap-analysis.md) | 文档 | 与 Qoder Repo Wiki 的缺口分析与落地建议 |
| [gen_arch_gif.py](./diagrams/gen_arch_gif.py) | 生成脚本 | GIF 再生成入口（改图后重跑） |
