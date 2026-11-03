# 基于 SDD 与 TDD 的 AI 编程规范 Skill 集合 v3.0

> 📖 **CLI 工具使用手册**详见 [AI-SKILL-CLI.md](./AI-SKILL-CLI.md)

---

## 零、快速开始：ai-sdd CLI 工具

本 Skill 集合配套了 `ai-sdd` 命令行工具，可一键将所有 Skills 安装到你的项目中。

### 0.1 安装到项目

```bash
# 在你的项目根目录下执行
cd /your/project
ai-sdd init          # 一键初始化（推荐）
```

执行后，Skills 将被安装到以下目录：

```
your-project/
├── .claude/skills/        # Claude Code 自动识别
│   ├── init/              # ← 项目初始化（安装全部 Skill 的入口）
│   ├── constitution/      # ← 项目宪法（全局最高约束）
│   ├── knowledge-init/    # ← 知识库构建与维护
│   ├── mrd-generate/      # ← MRD 需求澄清与生成（可选）
│   ├── mrd-review/        # ← MRD 评审
│   ├── prd-generate/      # ← PRD 生成（需求澄清与技术转化）
│   ├── prd-review/        # ← PRD 技术评审
│   ├── tech-research/     # ← 技术调研（选型事实依据）
│   ├── tech-generate/     # ← 技术设计生成
│   ├── tech-review/       # ← 技术设计评审
│   ├── adr-generate/      # ← ADR 架构决策记录生成
│   ├── task-planner/      # ← 任务拆分 DAG
│   ├── task-executor/     # ← 任务并行执行（TDD 强制）
│   ├── task-verify/       # ← 任务验收质量门禁
│   ├── change-request/    # ← 需求/任务变更管理（版本化+修改点标记+级联询问）
│   ├── e2e-generate/      # ← E2E 测试用例生成
│   ├── e2e-executor/      # ← E2E 测试用例执行（含覆盖率）
│   ├── quick-dev/         # ← 快速研发模式（跳过正式评审）
│   ├── git-opt/           # ← Git 分支/提交/推送操作
│   ├── git-diff-review/   # ← 分支 diff 代码评审
│   ├── pr-review/         # ← GitHub PR 评审建议
│   ├── github-pr-workflow/# ← GitHub PR 创建与审核流转
│   ├── test-feedback/     # ← 测试结果反馈与修复
│   ├── cause-review/      # ← 问题复盘与根因分析
│   ├── ui-designer/       # ← UI 设计生成
│   └── delivery-archive/  # ← 交付归档与知识库回写
├── .cursor/skills/        # Cursor IDE 自动识别（同上结构）
├── .catpaw/skills/        # CatPaw IDE 自动识别（同上结构）
├── .codex/skills/         # OpenAI Codex 自动识别（从 .claude/skills 复制）
└── .aisdd                 # 初始化生成的配置文件
```

### 0.2 常用命令

| 命令 | 说明 |
|------|------|
| `ai-sdd init` | 初始化项目（安装全部 Skills + 创建配置文件）⭐ |
| `ai-sdd status` | 查看当前项目的 Skills 安装状态 |
| `ai-sdd list` | 列出所有可用的 Skill 及其说明 |
| `ai-sdd update` | 更新已安装的 Skills 到最新版本 |
| `ai-sdd uninstall` | 卸载已安装的 Skills |
| `ai-sdd -h` | 查看完整帮助信息 |

---

## 一、Git 版本管理为核心 ⭐

**本 SDD 规范全程以 Git 作为版本管理和任务管理的核心基础设施**。每个阶段都与 Git 分支、提交、PR 紧密集成，确保开发过程可追溯、可回滚、可协作。

### 1.1 分支管理策略

```
master/main
    │
    ├── feature/{需求ID}-{描述}     # 功能开发分支（从 master 创建）
    │   ├── PRD 生成阶段
    │   ├── 技术设计阶段
    │   ├── 编码实现阶段
    │   └── E2E 测试阶段
    │
    ├── design/{需求ID}-tech-design # 技术设计分支（从 feature 创建）
    │   └── 技术方案文档
    │
    └── quick-dev/{日期}-{描述}     # 快速研发分支
        └── 轻量级功能快速迭代
```

### 1.2 各阶段 Git 操作

| 阶段 | Git 操作 | 说明 |
|------|---------|------|
| **prd-generate** | `git checkout -b feature/{需求ID}` | 从 master 创建功能分支 |
| **prd-review** | `git commit -m "docs: add PRD v{N}"` | PRD 定稿后提交 |
| **tech-generate** | `git checkout -b design/{需求ID}` | 创建技术设计分支 |
| **tech-review** | `git commit -m "docs: add tech design"` | 技术设计定稿后提交 |
| **task-executor** | `git add . && git commit` | 每完成一批任务后提交 |
| **e2e-executor** | `git push origin feature/{需求ID}` | 推送代码到远程 |
| **delivery-archive** | `gh pr create` | 创建 PR 并关联所有文档 |

### 1.3 提交信息规范

遵循 [Conventional Commits](https://www.conventionalcommits.org/) 规范：

```
<type>(<scope>): <subject>

<body>

Refs: <需求ID>
```

**类型说明：**
- `feat`: 新功能
- `fix`: Bug 修复
- `docs`: 文档变更（PRD、技术设计）
- `test`: 测试相关（单测、E2E）
- `refactor`: 重构
- `chore`: 构建/工具变更

---

## 二、前置约定与目录结构

所有 AI 产物与本地规则统一存放在项目根目录下的 `.aisdd/` 隐藏文件夹中。它是**本地辅助目录**：在 Git 仓库执行 `init` 时会自动写入 `.gitignore`，不应通过 `git add .aisdd` 纳入业务仓库；需要共享时请导出或使用独立文档仓库。

### 2.1 目录结构

```text
.aisdd/
├── Constitution.md           # 项目宪法（全局最高约束）
├── rules/                    # 规范文档（从 specification/ 复制，共 26 个，见 2.2 清单）
│   ├── prd_specification.md
│   ├── tech_specification.md
│   ├── java_basic_specification.md
│   ├── java_springboot_specification.md
│   ├── java_concurrency_specification.md
│   ├── java_webflux_specification.md
│   ├── ... （其余规范见 2.2）
│   └── research_specification.md
├── knowledges/               # 知识库（持久化索引与内容）⭐
│   ├── INDEX.md
│   ├── business/
│   │   ├── requirements/
│   │   └── domain/
│   └── tech/
│       ├── architecture/
│       ├── api/
│       ├── code_blocks/
│       └── data/
├── workspaces/               # 临时工作区（单次 Pipeline 产物）
│   └── session_YYYYMMDD_HHMMSS/
│       ├── prd_v{N}.md               # PRD 文档（版本化）
│       ├── prd_versions.json         # PRD 版本索引
│       ├── review_reports/           # 评审报告目录
│       │   ├── prd_review.json
│       │   ├── prd_review_architect.md
│       │   ├── prd_review_tester.md
│       │   └── prd_review_developer.md
│       ├── tech_design.md            # 技术设计文档
│       ├── data-model/
│       │   └── data-model.md
│       ├── contracts/
│       │   └── api-contract.yaml
│       ├── task_manifest.json        # 任务 DAG
│       ├── task_state.json           # 任务执行状态
│       ├── test_report.md            # 单测报告
│       ├── task_verify_report.md     # 任务验收报告
│       └── e2e/
│           ├── {feature}.testcase.md
│           └── runs/
│               ├── {branch_slug}/{timestamp}/
│               │   ├── test-report.md
│               │   └── coverage/
│               └── runs_index.json
└── config.yaml               # 项目级配置
```

### 2.2 规范文档清单（`specification/` → `.aisdd/rules/`，共 26 个）

| 分类 | 规范文件 | 覆盖内容 | 核心加载 Skill（完整加载方清单见 [init 3.1](./skills/init/SKILL.md)） |
|------|---------|---------|--------------|
| 流程 | `prd_specification.md` | PRD 结构、字段、版本与评审 | `prd-generate`, `prd-review` |
| 流程 | `tech_specification.md` | 技术设计文档结构与内容 | `tech-generate`, `tech-review`, `task-planner` |
| 流程 | `research_specification.md` | 调研类文档产出 | `tech-research`, `prd-generate` |
| 流程 | `ui_specification.md` | UI 文档生成与界面约束 | `prd-generate`, `tech-generate` |
| Java | `java_ai_constraints.md` | AI 生成 Java 代码最高优先级约束（清晰架构/不过度编程/中文注释/敏感日志） | `task-executor`, `quick-dev`, `task-planner` |
| Java | `java_basic_specification.md` | 命名/集合/异常/类型/变量/方法/类/注释 | `task-executor`, `quick-dev`, `test-feedback` |
| Java | `java_logging_specification.md` | 日志级别/核心模块/敏感操作/格式与脱敏 | `task-executor`, `quick-dev`, `tech-review` |
| Java | `java_spring_specification.md` | Spring 核心 DI/事务、Spring MVC 控制器/映射/参数/拦截器/过滤器 | `task-executor`, `quick-dev`, `tech-generate` |
| Java | `java_springboot_specification.md` | Boot 工程层：依赖与 starter 治理/配置绑定与密钥/自动配置/Bean 与循环依赖/Web 层 Controller 精简与统一响应/全局异常与 ProblemDetail/数据层与 OSIV/Actuator 与探针/优雅停机/超时与熔断重试/测试分层/安全/容器化 | `task-executor`, `quick-dev`, `tech-generate`, `tech-review` |
| Java | `java_concurrency_specification.md` | 线程池七参数与提交顺序/有界队列与选型表/拒绝策略/优雅停机/CompletableFuture/锁与并发容器/ThreadLocal 与 MDC/虚拟线程 | `task-executor`, `quick-dev`, `tech-generate`, `tech-review` |
| Java | `java_webflux_specification.md` | WebFlux 选型判定/禁止阻塞事件循环/Scheduler 与 boundedElastic/BlockHound/背压与缓冲/错误处理/Reactor Context/R2DBC/StepVerifier | `task-executor`, `quick-dev`, `tech-generate`, `tech-review` |
| Java | `java_middleware_specification.md` | Spring 集成 Redis/MyBatis/Kafka/HTTP | `task-executor`, `quick-dev`, `tech-generate` |
| Python | `python_specification.md` | Python 编码/日志/注释/`.venv`/运行与测试 | `task-executor`, `quick-dev`, `test-feedback` |
| Python | `langgraph_specification.md` | LangGraph Agent：StateGraph/ToolNode/Checkpoint/人工反馈/Subgraph/观测性 | `tech-generate`, `task-executor`, `quick-dev` |
| Python | `flask_specification.md` | Flask：应用工厂/Blueprint/配置分层/鉴权/部署 | `task-executor`, `quick-dev` |
| Python | `fastapi_specification.md` | FastAPI：依赖注入/Pydantic v2/异步 SQLAlchemy/中间件/OpenAPI | `task-executor`, `quick-dev` |
| Python | `python_mysql_specification.md` | Python 访问 MySQL：驱动/连接池/SQLAlchemy 2.0/事务/N+1/Alembic | `task-executor`, `quick-dev`, `tech-generate` |
| Python | `python_redis_specification.md` | Python 访问 Redis：连接池/Key 命名/Cache Aside/分布式锁/Pipeline/Lua | `task-executor`, `quick-dev`, `tech-generate` |
| Python | `python_mq_specification.md` | Python 消息队列：Producer 幂等/Consumer offset/重试与死信/消息落地表 | `task-executor`, `quick-dev`, `tech-generate` |
| 前端 | `js_specification.md` | 前端 / JavaScript 开发规范 | `task-executor`, `quick-dev` |
| Node.js | `node_specification.md` | Node.js 后端：清晰架构/不过度编程/中文注释/敏感日志/异步错误处理 | `task-executor`, `quick-dev`, `test-feedback` |
| 数据与中间件 | `mysql_specification.md` | MySQL 表/索引/SQL 与存储规范 | `tech-generate`, `task-executor` |
| 数据与中间件 | `redis_specification.md` | 缓存与 DB 一致性/Key 与数据结构设计/分布式锁/落地表 | `task-executor`, `quick-dev`, `tech-generate` |
| 数据与中间件 | `mq_specification.md` | Topic 与消息设计/Producer 与 Consumer/幂等重试死信/事务消息 | `task-executor`, `quick-dev`, `tech-generate` |
| 接口 | `http_restful_specification.md` | RESTful 资源命名/方法语义/状态码/分页/幂等/限流/CORS | `tech-generate`, `task-executor`, `quick-dev` |
| 通用 | `logging_specification.md` | 跨语言日志设计、级别与敏感信息约束 | `task-executor`, `test-feedback`, `tech-review` |

> 三处必须保持一致：`specification/` 目录、`sdd-install.js` 的 `SPECIFICATION_META`、[init Skill 的规范清单](./skills/init/SKILL.md)。新增规范时同步更新，并在本文与 init 的 `.aisdd/INDEX.md` 示例中补一条。

### 2.3 配置文件示例 (`config.yaml`)

```yaml
project_name: "订单退款系统"
language: "Go"
framework: "Gin"
review_pass_threshold: 7.5      # PRD/技术评审通过分数
test_coverage_threshold: 0.80   # 测试覆盖率阈值（80%）
max_react_loops: 3              # 评审循环最大次数
sub_agent_mode: "isolated"      # 子 Agent 运行模式

# Git 配置
git:
  default_branch: "master"
  require_pr: true              # 是否强制要求 PR
  commit_style: "conventional"  # 提交信息规范
```

---

## 三、核心 Skill 定义

> **Skill 集合总览（29 个）**：完整清单与版本见下表，各 Skill 的详细定义以其目录下的 `SKILL.md` 为准。

### Skill 集合全景

| Skill | 版本 | 阶段 | 说明 |
|-------|------|------|------|
| `init` | 1.2.0 | 基建 | 项目初始化，建立 `.aisdd` 环境；支持 `init <agent>` 按 agent 名只安装 skill 集合 |
| `constitution` | 1.0.0 | 基建 | 项目宪法生成与约束（全局最高约束） |
| `knowledge-init` | 3.7.0 | 基建 | 知识库生成与维护（项目"大脑"，配套引擎 `knowledge-engine.js` v0.4.0） |
| `mrd-generate` | 3.0.0 | 需求 | 需求澄清与 MRD 生成（可选前置） |
| `mrd-review` | 4.0.0 | 评审 | MRD 评审 |
| `prd-generate` | 1.1.0 | 需求 | PRD 生成（需求澄清与技术转化） |
| `prd-review` | 2.0.0 | 评审 | PRD 评审：Phase 0.5 65 条流转门禁（定义/术语/矛盾/仓库冲突）+ 三角色加权打分 |
| `tech-research` | 1.0.0 | 设计 | 技术调研（选型事实依据） |
| `tech-generate` | 3.5.0 | 设计 | 技术设计文档生成（后续进入实现映射） |
| `tech-review` | 2.0.0 | 评审 | 技术设计评审 |
| `implementation-map` | 1.0.0 | 设计→执行 | 实现映射：代码落点、特殊技术边界、实现草图、规则伪代码与测试门禁 |
| `adr-generate` | 1.0.0 | 设计 | ADR 架构决策记录生成 |
| `task-planner` | 3.2.0 | 执行 | 基于实现映射的任务拆分 DAG（按语言/技术栈自动挂载对应规范） |
| `task-executor` | 2.2.0 | 执行 | 任务并行执行（消费实现映射，TDD 强制） |
| `task-verify` | 1.0.0 | 执行 | 任务验收质量门禁（6 项检查） |
| `change-request` | 1.0.0 | 变更 | 需求/任务变更管理（版本化 + 修改点标记 + 级联询问） |
| `e2e-generate` | 2.0.0 | 测试 | E2E 测试用例生成 |
| `e2e-executor` | 2.1.0 | 测试 | E2E 测试执行（含覆盖率） |
| `quick-dev` | 1.1.0 | 快通 | 快速研发模式（跳过正式评审） |
| `module-dev` | 1.1.0 | 执行 | 单模块开发（强制全文加载语言编程模板） |
| `sdd-pipeline-workflow` | 1.2.0 | 编排 | SDD 全流程编排（需求→设计→实现映射→任务→验证→交付） |
| `git-opt` | 1.0.0 | 辅助 | Git 分支/提交/推送操作 |
| `git-diff-review` | 1.0.0 | 评审 | 分支 diff 代码评审 |
| `pr-review` | 1.0.0 | 评审 | GitHub PR 评审建议 |
| `github-pr-workflow` | 1.0.0 | 辅助 | GitHub PR 创建与审核流转 |
| `test-feedback` | 1.0.0 | 辅助 | 测试结果反馈与修复 |
| `cause-review` | 1.0.0 | 辅助 | 问题复盘与根因分析（5Why） |
| `ui-designer` | 1.0.0 | 辅助 | UI 设计生成 |
| `delivery-archive` | 1.0.0 | 交付 | 交付归档与知识库回写 |

---

### Skill 0：项目初始化 (`init`)

**目的**：在项目根目录建立 `.aisdd` 环境，拷贝必要的规范模板。

**触发条件**：
- 首次在项目中启用 AI 编程助手
- 用户手动执行 `init` 命令

**执行步骤**：
1. 检测当前目录是否存在 `.aisdd/` 文件夹
2. 创建目录结构和规则模板
3. 生成默认 `config.yaml`
4. **自动触发 `constitution` Skill**，生成项目宪法
5. **自动触发 `knowledge-init` Skill**，构建知识库
6. 若目标是 Git 仓库，确保 `.gitignore` 包含 `.aisdd/`

**输出**：
- 完整的 `.aisdd/` 骨架
- `.aisdd/Constitution.md`（项目宪法）
- `.aisdd/knowledges/INDEX.md`（知识库索引）

---

### Skill 0.5：项目宪法 (`constitution`) ⭐

**目的**：生成项目宪法文档 `Constitution.md`，作为项目的**最高约束文档**。

**宪法内容**：
- **第一章**：项目定义（使命、IN SCOPE / OUT OF SCOPE）
- **第二章**：技术架构宪法（技术栈锁定、分层规范、通信规范）
- **第三章**：业务架构宪法（业务域划分、核心实体、业务规则宪法）
- **第四章**：外部交互宪法（上下游依赖、禁止行为）
- **第五章**：工程规范宪法（提交规范、安全规范、禁止技术清单）
- **第六章**：宪法修订程序

**核心约束机制**：
> 所有下游 Skill 在执行前必须读取 Constitution.md。如发现需求或设计与宪法冲突，必须停止执行并向用户报告冲突。

---

### Skill 1：知识库生成与维护 (`knowledge-init`) ⭐

**目的**：建立项目的"大脑"。扫描代码库和已有文档，生成带有元数据索引的**三模**知识库（Business + Tech + Engineering Manual），并由配套引擎做机器对账。

**触发条件**：
- 执行 `init` 后自动触发（`init` 同时把引擎装到 `.aisdd/bin/knowledge-engine.js`）
- 每次 Git 合并/提交 PR 后，触发增量更新
- 用户手动执行 `kb-update`

**执行逻辑**：

1. **预检**：Git 可用性三态（`ok`/`no-commits`/`no-git`）与 `wiki_plan.yaml` 的 `scope`（`.gitignore` 语义子集）
2. **业务知识抽取**：扫描既有文档与代码，提取业务实体、流程、规则
3. **技术知识抽取**：技术指纹、架构、模块聚合、入口全景、**路由台账 + 逐接口契约**（必产物）
4. **工程手册**：概述/快速开始/贡献指南/FAQ/外部集成/ADR + 仓库演进历史 + 部署与运行拓扑、故障排查手册（条件必产物）
5. **索引与卡片**：`INDEX.md`、`.engine/cards.json`（可选 embedding 索引）

**机器门禁**（`knowledge-engine.js`，退出码即验收结果）：
- `scan` → `manifest.json`（文件哈希、入口/路由事实、`gitState`、有效 `scope`）
- `diff` → `factChanges`（`ROUTE {METHOD} {path}` 等）与 `requiresLedgerUpdate`
- `validate` → 接口完整性、Git 降级留痕、多语言漂移、部署/排障手册四类对账，任一不一致 `exit=2`，禁止宣告完成
- `language-init` / `export` / `hook install` / `search`（关键字 + 依赖图一跳）

**增量更新**：
- `diff` 算出受影响知识页（精确路径 + 目录前缀 + glob 匹配 `source_files`）
- 标记过时文档为 `stale`，人工段 `KB-HUMAN-START/END` 保留不覆盖

**输出**：
- `.aisdd/knowledges/INDEX.md`、`business/**`、`tech/**`、`manual/**`
- `.aisdd/knowledges/.engine/`（派生产物，默认不入库；知识库整体默认也是本地生成物）

---

### Skill 2：PRD 生成 (`prd-generate`) ⭐ v3.0

**目的**：将用户模糊的需求输入通过多轮交互式澄清，结合 CoT（链式推理）生成结构化的 PRD（产品需求文档）。

**输入**：用户原始需求文本、调研文档或直接输入

**命令**：
- `prd-generate` — 启动需求澄清与 PRD 生成流程
- `prd-confirm` — 确认 PRD 草稿，锁定为 `prd_v{N}.md`

**核心流程**：
```
① 需求澄清（多轮交互，AI 问，你答）
   ├─ 功能目标澄清（解决什么问题？）
   ├─ 输入输出确认（数据格式？）
   ├─ 使用场景明确（CLI/API/库？）
   ├─ 边界条件定义（异常情况处理？）
   └─ 优先级约束（MVP 范围？）
        ↓
② CoT 推理补全 — 逐步推导技术细节
   ├─ 功能点细化（L3→L4 粒度）
   ├─ 接口设计推导
   ├─ 数据模型推导
   └─ 量化性能指标推导
        ↓
③ PRD 初稿生成 → prd_v1.md
        ↓
④ PRD 质量门禁（自动评分 ≥7.5 通过）
        ↓
⚠️ ⑤ 你来审阅确认！
   ├─ 确认无误 → prd-confirm → 锁定 PRD → 进入 prd-review
   └─ 需要修改 → 返回继续澄清
```

**Git 集成**：
```bash
# 自动执行
 git checkout -b feature/{需求ID}-{描述}
```

**输出**：
- `.aisdd/workspaces/session_xxx/prd_v{N}.md`
- `.aisdd/workspaces/session_xxx/prd_versions.json`（版本索引）
- `.aisdd/workspaces/session_xxx/review_reports/prd_cot_reasoning_log.md`

---

### Skill 3：PRD 技术评审 (`prd-review`) ⭐ v3.0

**目的**：读取锁定的 PRD，先跑 **Phase 0.5 流转门禁**判定"这份 PRD 有没有资格进技术文档阶段"，再通过**多角色技术评审（架构师/测试专家/开发专家）**评估技术方案，识别技术风险、可测试性问题、实现复杂度。

**核心机制**：
- **流转门禁（v2.0.0）**：按 `skills/prd-review/resources/gates.yaml` 的 65 条门禁逐条判定（定义无歧义、术语一致、前后不矛盾、不与仓库既有逻辑冲突、争议已裁决），任一 BLOCK FAIL 即一票否决，不进入打分；产物 `prd_gate_result.json` 由 `tools/prd-gate-check.js` 复跑校验
- **多角色并行评审**：三个 subAgent 独立分析，最后汇总
- **代码与知识库关联**：自动关联项目现有代码和知识库
- **CoT 链式推理**：从技术角度推导实现风险

**评审维度**：

| 维度 | 权重 | 评审重点 | 主审角色 |
|------|------|---------|---------|
| 架构合理性 | 35% | 系统架构适配、技术选型、扩展性 | 架构师 |
| 可测试性 | 25% | 测试覆盖度、边界条件、Mock 可行性 | 测试专家 |
| 实现可行性 | 25% | 开发复杂度、工期评估、代码冲突 | 开发专家 |
| 业务逻辑一致性 | 10% | 与知识库业务规则一致性 | 全角色 |
| 非功能风险 | 5% | 性能、安全、兼容性风险 | 架构师 |

**决策点**：
- ⛔ **门禁 `flow_decision=BLOCK`** → 一票否决（不论总分），按 `block_fail` 修订 PRD 后从 Phase 0 重新评审
- ✅ **门禁 PASS 且总分 ≥ 8.0 且无阻塞性问题** → 通过，进入 tech-generate
- ⚠️ **7.5 ≤ 总分 < 8.0** → 有条件通过，需用户确认 WARN/NA 项
- ⚠️ 6.0 ≤ 总分 < 7.5 → 需优化，修改后重新评审
- ❌ 总分 < 6.0 或存在阻塞性问题 → 不通过，必须解决

**Git 集成**：
```bash
git add prd_v{N}.md
git commit -m "docs: add PRD v{N} for {需求ID}"
```

**输出**：
- `.aisdd/workspaces/session_xxx/review_reports/prd_gate_result.json`（门禁逐条结论，下游流转的硬依据）
- `.aisdd/workspaces/session_xxx/review_reports/prd_review.json`
- `.aisdd/workspaces/session_xxx/review_reports/prd_review_{architect|tester|developer}.md`
- `.aisdd/workspaces/session_xxx/review_reports/prd_improvement_suggestions.md`

---

### Skill 4：技术设计生成 (`tech-generate`)

**目的**：基于评审通过的 PRD 和现有代码库上下文，生成完整的技术方案设计文档。

**流程**：
1. **加载规范**：读取 `rules/tech-design-template.md`
2. **强制 RAG 检索**：从知识库获取架构信息和现有接口设计
3. **创建设计分支**：
   ```bash
   git checkout -b design/{需求ID}-tech-design
   ```
4. **内容生成**：
   - 技术调研报告（如有新技术）
   - `tech-design.md` — 整体架构、入口清单、数据流
   - `contracts/api-contract.yaml` — OpenAPI 3.1 接口契约
   - `data-model/data-model.md` — E-R 图、DDL、数据模型

**Git 集成**：
```bash
git add .
git commit -m "docs: add technical design for {需求ID}"
git push origin design/{需求ID}-tech-design
```

**输出**：技术设计文档套件

> 技术设计锁定后，不直接进入任务拆分；必须先生成并校验 `implementation-map.md`，将设计中的 FR/EP 映射到真实代码文件、符号、关键技术和规则控制流。

---

### Skill 5：技术设计评审 (`tech-review`)

**目的**：确保技术方案不破坏现有架构的整洁度，且满足非功能性要求。

**流程**：与 PRD 评审类似，采用多角色评审
- **评审维度**：架构一致性、设计质量、非功能与可靠性、文档完备性
- **特殊检查**：
  - 循环依赖检测（解析 Import 关系）
  - 数据库索引命中率预估
- **通过标准**：总分 >= 7.5 分

**Git 集成**：
```bash
git add .
git commit -m "docs: finalize tech design after review"
```

**输出**：
- 锁定技术设计文档
- 技术评审报告

---

### Skill 5.5：实现映射 (`implementation-map`)

**目的**：将已锁定的技术设计转为可编码规格，消除任务拆分阶段对代码落点和规则实现的二次猜测。

**输入**：锁定技术设计、API 契约、数据模型、相关 ADR、知识库以及真实源码/测试。

**输出**：`implementation-map.md`。每个 `IM-xxx` 需包含 FR/EP 追溯、目标文件/符号、特殊技术约束、实现草图、规则伪代码、测试场景、源码证据和无阻塞声明。

**门禁**：`node .aisdd/bin/implementation-map-check.js . --map .aisdd/workspaces/session_xxx/implementation-map.md` 必须通过；存在待确认事项时不得进入任务规划。

---

### Skill 6：任务拆分 (`task-planner`)

**目的**：将锁定的技术文档拆分为**极细粒度的、低依赖的、可并行执行的任务清单**。

**输入**：
- `tech_design.md`
- `data-model/data-model.md`
- `contracts/api-contract.yaml`
- `implementation-map.md`（已校验为 `implementation_ready`）

**执行逻辑**：
1. **上下文控制**：只读取 `global_context` 和设计文档摘要
2. **任务拆分原则**：
   - 每个任务仅做**一件事**（一个枚举、一个 Repo 接口、一个单测）
   - 任务之间尽量无直接依赖，或仅依赖**稳定的接口定义**
3. **强制 TDD 定义**：每个编码任务必须包含 `test_generation` 字段
4. **覆盖率目标**：默认 ≥ 80%

**生成 Manifest**：
```json
{
  "plan_id": "refund-20260418",
  "git_branch": "feature/REQ-xxx-refund",
  "tasks": [
    {
      "task_id": "T01",
      "title": "定义退款状态枚举",
      "implementation_map_ids": ["IM-REFUND-001"],
      "dependency_ids": [],
      "test_generation": {
        "coverage_target": 0.80,
        "test_cases": [...]
      }
    }
  ]
}
```

**输出**：`task_manifest.json`

---

### Skill 7：任务执行 (`task-executor`)

**目的**：并行调度子 Agent，在**独立隔离的 Context Window** 中执行任务清单，包含代码实现和单元测试（TDD 模式）。

**流程**：
1. **依赖拓扑排序**：解析 `dependency_ids`，构建执行 DAG
2. **并行启动子 Agent**：
   - 对于无依赖的任务，并发调用
   - 每个子 Agent 仅加载 `required_context` 指定的文件
3. **TDD 执行闭环（强制）**：
   - Step 1：代码生成
   - Step 2：单测生成（红灯 ❌）
   - Step 3：执行单测，循环修复（绿灯 ✅）
4. **校验与合并**：
   - 测试未通过 → 任务不得标记为 `success`
   - 覆盖率 < 80% → 任务失败
   - 通过后提交至 Git 暂存区

**Git 集成**：
```bash
# 每完成一批任务后提交
git add .
git commit -m "feat: implement {功能描述}

- Add {模块} implementation
- Unit tests with {coverage}% coverage

Refs: {需求ID}"
```

**输出**：
- 修改后的源代码文件（已暂存）
- 单元测试文件（已暂存）
- `test_report.md`

---

### Skill 7.5：任务验收 (`task-verify`) ⭐ v3.0

**目的**：作为 `task-executor` 的后置质量守门员，独立校验执行产物。

**6 个检查项**：

| 代码 | 检查内容 | 适用范围 |
|------|---------|--------|
| **EX** | `task_state.json` 中执行状态是否 `success` | 所有任务 |
| **FE** | 产物文件存在且非空 | 所有任务 |
| **FN** | 关键函数/接口存在 | 编码任务 |
| **TR** | `test_report.md` 中有测试记录 | 编码任务 |
| **TP** | 测试结果全部通过 | 编码任务 |
| **CV** | 实际覆盖率 ≥ `coverage_target` | 编码任务 |

**质量门禁判定**：

| 条件 | 结论 |
|------|------|
| `fail_count == 0` | ✅ **PASSED** — 可进入后续阶段 |
| `fail_count > 0` | ❌ **FAILED** — 必须修复后重新验收 |

> **核心原则**：task-verify 不信任 task-executor 报告的状态，只信任可观测的事实。

**输出**：
- `task_verify_report.md`（可读验收报告）
- `task_verify_state.json`（结构化状态）

---

### Skill 8：E2E 测试用例生成 (`e2e-generate`) ⭐ v3.0

**目的**：根据技术文档中的 API/RPC 契约定义，生成可执行的 E2E 测试用例（YAML 格式），测试用例与当前 Git Commit 绑定。

**前置约束**：执行前强制检查 `git push` 状态

**流程**：
1. **Git 状态校验**：检查工作区是否干净、本地是否已 push
2. **读取技术文档**：提取 API/RPC 接口定义
3. **读取 PRD 验收标准**：提取 Given-When-Then 验收场景
4. **用例生成**：按接口逐一生成测试用例
5. **Commit 签名绑定**：将当前 `git commit hash` 写入用例文件

**Git 集成**：
```bash
# 必须先 push 代码
git push origin feature/{需求ID}
```

**输出**：
- `.aisdd/workspaces/session_xxx/e2e/{feature}.testcase.md`
- 更新后的 `e2e_index.json`

---

### Skill 8.5：E2E 测试执行 (`e2e-executor`) ⭐ v3.0

**目的**：执行 E2E 测试用例，采集代码覆盖率，生成多版本可对比的测试报告。

**核心约束**：
- 只能执行 `e2e-generate` 生成的测试用例（Commit 签名校验）
- 支持 Java（JaCoCo）和 Python（coverage.py）代码覆盖率采集

**多版本管理**：
```
.aisdd/workspaces/session_xxx/e2e/
├── {feature}.testcase.md
├── e2e_index.json
└── runs/
    ├── feature-xxx/20260424_143022/
    │   ├── run.json
    │   ├── test-report.md
    │   └── coverage/
    └── runs_index.json
```

**测试报告内容**：
- Git 版本信息（branch、commit hash、时间）
- 需求 ID 与任务追溯
- 用例执行结果
- 代码覆盖率（行覆盖率、分支覆盖率）
- 接口覆盖率
- 性能指标（P50/P99 响应时间）

**Git 集成**：
```bash
git add e2e/
git commit -m "test: add E2E test cases and reports

- E2E coverage: {coverage}%
- All test cases passed

Refs: {需求ID}"
```

**输出**：
- `.aisdd/workspaces/session_xxx/e2e/runs/{branch_slug}/{timestamp}/test-report.md`
- `.aisdd/workspaces/session_xxx/e2e/runs_index.json`

---

### Skill 9：快速研发 (`quick-dev`) ⭐ v3.0

**目的**：**场景 C 快速研发模式**的一键执行入口。将 `prd-generate` → `prd-review` → `tech-generate` → `task-planner` → `task-executor` → `task-verify` 简化为一条命令，20~50 分钟内完成"需求澄清 + 技术方案 + 代码 + 单测 + 验收"的完整交付。

**适用场景**：
- 工具脚本、CLI 工具
- SDK 小功能、实验性功能
- 内部辅助工具
- **需求明确、无需正式评审**

**触发命令**：
- "帮我快速开发 xxx"
- "快速实现 xxx"
- `quick-dev`

**核心流程**：
```
用户需求（一句话）
        │
        ▼
  Phase 0: 需求澄清 ⭐
        │
        ▼
  Phase 1: 技术方案生成（精简模式）
        │  ⚠️ 人工确认（可跳过）
        ▼
  Phase 2: 任务拆分
        │  强制含 test_generation，覆盖率 ≥ 80%
        ▼
  Phase 3: 并行执行 + TDD
        │  红灯 → 绿灯强制闭环
        ▼
  Phase 4: 质量验收（6 项检查）
        │
        ▼
  🎉 完成 + Git 提交
```

**Git 集成（自动执行）**：
```bash
# 创建分支
git checkout -b quick-dev/$(date +%Y%m%d)-{描述}

# 完成后自动提交
git add .
git commit -m "feat: quick-dev implement {功能}

- Coverage: {coverage}%
- All tests passed

Refs: quick-dev-$(date +%Y%m%d)"

git push origin quick-dev/$(date +%Y%m%d)-{描述}
```

**与正式流程的区别**：

| 对比项 | 正式流程 | quick-dev |
|--------|---------|-----------|
| 流程步骤 | 8+ 阶段 | 5 阶段 |
| PRD 评审 | 多角色评审 | 跳过 |
| 技术评审 | tech-review | 跳过 |
| E2E 测试 | 有 | 可选 |
| 任务数量 | 无限制 | ≤ 12 |
| 覆盖率 | 按任务定义 | ≥ 80% |
| 适用场景 | 核心业务功能 | 工具/脚本/小功能 |

**输出**：
- `quick-dev-plan.md`（精简技术方案）
- `task_manifest.json`
- `test_report.md`
- `task_verify_report.md`
- 实现代码 + 单测（已暂存并提交）

---

### Skill 10：Git Diff 代码评审 (`git-diff-review`)

**目的**：对任意两个 Git 分支执行结构化 diff 分析，结合 codebase 语义理解能力深度解读变更内容。

**触发条件**：
- 用户需要对比两个分支的差异
- 用户提到 "diff"、"分支对比"、"代码评审"

**默认行为**：以当前所在分支为 source，`master` 为 target

**评审维度**：架构一致性、代码质量、潜在风险、业务逻辑正确性、测试覆盖、数据库变更安全

**输出**：综合评分 + 按 P0/P1/P2 优先级排列的修改建议清单

---

### Skill 11：GitHub PR 评审 (`pr-review`)

**目的**：通过 GitHub CLI 拉取 PR 的 diff、元信息和已有评论，自动生成结构化评审建议并支持提交到 GitHub PR。

**流程**：
1. `gh pr view` + `gh pr diff` 拉取 PR 完整信息
2. 解析 diff，按优先级分类文件
3. 利用 codebase 语义搜索加载变更上下文
4. 生成 P0/P1/P2 评审建议
5. 用户确认后，通过 `gh api` 批量提交 Review Comments

**输出**：本地 Markdown 评审报告 + 可选提交到 GitHub 的 Review Comments

---

### Skill 12：交付与知识库归档 (`delivery-archive`)

**目的**：规范提交、创建 PR，并将本次所有有效产出回写知识库。

**流程**：
1. **本地预检**：运行 Linter、Secret Scan
2. **生成 Commit**：根据 Diff 生成 Conventional Commits 格式提交
3. **创建 PR**：调用 `gh pr create`，Body 中包含：
   - 关联的 PRD/技术设计摘要链接
   - 本次变更影响的文档列表
   - E2E 测试运行结果
4. **知识库归档**：
   - 将 PRD、技术设计、代码块复制至 `knowledges/`
   - 扫描新增代码，更新 `INDEX.md`
   - 清理临时工作区

**Git 集成（核心）**：
```bash
# 创建 PR
gh pr create \
  --title "feat: {功能描述}" \
  --body "$(cat .aisdd/workspaces/session_xxx/pr_summary.md)" \
  --base master \
  --head feature/{需求ID}

# PR 模板包含：
# - PRD 链接
# - 技术设计链接
# - 测试报告摘要
# - 变更范围说明
```

**输出**：Git PR 链接，更新后的知识库

---

## 四、顺序依赖与主流程图

### 4.1 标准开发流程

```text
[init] → [knowledge-init]
              ↓
    用户输入需求 → [prd-generate] → [prd-review]（门禁 PASS + ≥8.0分）
                                              ↓
                                    [tech-generate] → [tech-review]（≥7.5分）
                                                                    ↓
                                                      [implementation-map]
                                                                    ↓
                                                          [task-planner]
                                                                ↓
                                                    [task-executor]（TDD强制）
                                                                ↓
                                                      [task-verify]（6项检查）
                                                                ↓
                                                              git push
                                                                ↓
                                                    [e2e-generate]（Commit签名）
                                                                ↓
                                                    [e2e-executor]（覆盖率采集）
                                                                ↓
                                                    [git-diff-review]（可选）
                                                                ↓
                                                    [pr-review]（可选）
                                                                ↓
                                                    [delivery-archive] → PR创建
```

### 4.2 快速研发流程（quick-dev）

```text
用户需求（一句话）
        ↓
   [quick-dev]（编排器）
        ↓
   ┌────┴────┬────────┬──────────┬───────────┐
   ↓         ↓        ↓          ↓           ↓
prd-generate tech-  task-     task-      task-verify
（精简）   generate planner  executor
   └────────┴────────┴──────────┴───────────┘
                    ↓
              git commit + push
                    ↓
              [delivery-archive]（可选）
```

### 4.3 检查点机制

| 检查点 | 触发条件 | 提示信息 |
|--------|---------|---------|
| PRD 评审 | `prd-review` 发现 PRD 未锁定 | "请先执行 prd-generate 并确认 PRD" |
| 技术评审 | `task-planner` 发现技术设计未锁定 | "请先完成 tech-review" |
| Git Push | `e2e-generate` 发现未 push | "请先推送代码到远程分支" |
| Commit 签名 | `e2e-executor` 发现签名不匹配 | "测试用例版本不一致，请重新运行 e2e-generate" |
| Constitution | 任意 Skill 发现与宪法冲突 | "检测到与 Constitution.md 冲突，请人工决策" |

---

## 五、分阶段使用指南

### 阶段概览

| 阶段 | Skill | 类型 | 核心产出 | 通过标准 |
|------|-------|------|---------|----------|
| ① | `init` | 基础设施 | `.aisdd/` 环境骨架 + Constitution | 目录创建成功 |
| ② | `knowledge-init` | 基础设施 | 知识库索引 + 业务/技术切片 | 索引构建完成 |
| ③ | `prd-generate` | 需求 | 结构化 PRD 文档 | **用户确认 + 质量门禁** |
| ④ | `prd-review` | 质量门禁 | 评审报告 + 门禁结果 + 优化建议 | **门禁 flow_decision=PASS 且评分 ≥ 8.0** |
| ⑤ | `tech-generate` | 设计 | 技术设计文档套件 | 设计文档完整 |
| ⑥ | `tech-review` | 质量门禁 | 锁定技术设计 | **评分 ≥ 7.5** |
| ⑦ | `task-planner` | 执行 | 任务清单 DAG | 无循环依赖 |
| ⑧ | `task-executor` | 执行 | 源代码 + 单元测试 | TDD 强制通过 |
| ⑧.5 | `task-verify` | 质量门禁 | 验收报告 | **6 项检查 PASSED** |
| ⑨ | `e2e-generate` | 测试 | E2E 测试用例 | git push 校验通过 |
| ⑩ | `e2e-executor` | 测试 | 测试报告 + 覆盖率 | 按需执行 |
| ⑪ | `git-diff-review` | 评审 | 分支 diff 评审报告 | 按需执行 |
| ⑫ | `pr-review` | 评审 | PR Review Comments | 按需执行 |
| ⑬ | `delivery-archive` | 交付 | Git PR + 知识库归档 | PR 创建成功 |
| 🚀 | `quick-dev` | 快速通道 | 代码 + 单测 + 验收（50分钟内） | 验收 PASSED |

### 推荐裁剪方案

| 场景 | 推荐流程 | 说明 |
|------|---------|------|
| **完整功能开发（企业级）** | ①→②→③→④→⑤→⑥→⑦→⑧→⑧.5→⑨→⑩→⑬ | 全流程，适合重要功能 |
| **快速迭代（工具/脚本）** | ①→②→🚀→⑬ | 使用 quick-dev 快速交付 |
| **已有 PRD 直接开发** | ⑤→⑥→⑦→⑧→⑨→⑩→⑬ | 从设计开始 |
| **纯重构** | ②→⑦→⑧→⑪→⑬ | 基于知识库理解代码后直接动手 |
| **Bug 修复** | ②→🚀→⑬ | 快速修复，轻量流程 |
| **合并前代码评审** | ⑪（`git-diff-review`） | 合并前对分支变更做深度评审 |
| **GitHub PR 评审** | ⑫（`pr-review`） | 评审并提交 Review Comments |

---

## 六、与其他 SDD 工具对比

> 详见 [SDD 工具深度调研：ai-sdd-tools vs OpenSpec vs Spec Kit](./research/sdd-vs-openspec-vs-speckit-comparison.md)

### 核心差异速览

| 特性 | ai-sdd-tools | OpenSpec | Spec Kit |
|------|:----------:|:--------:|:--------:|
| 强制 TDD 内建 | ✅ | ❌ | ❌ |
| 知识库 RAG 驱动 | ✅ | ❌ | ❌ |
| 多角色 AI 评审打分 | ✅ | ❌ | ⚠️ |
| Git 版本管理集成 | ✅ 全程 | ⚠️ 有限 | ✅ 基础 |
| 问题复盘/根因分析 | ✅ | ❌ | ❌ |
| E2E 生成+执行+覆盖率 | ✅ | ❌ | ❌ |
| 任务验收 6 项检查 | ✅ | ❌ | ❌ |
| 快速研发模式 | ✅ quick-dev | ❌ | ❌ |
| AI 工具兼容性 | ⚠️（3种） | ✅（25+） | ✅（7+） |
| Delta 增量规范 | ❌ | ✅ | ❌ |

### 选型建议

| 场景 | 推荐工具 |
|------|---------|
| **企业级功能开发，要求全流程质量可审计** | ✅ **ai-sdd-tools** |
| **已有大型项目，渐进式引入规范** | ✅ **OpenSpec** |
| **从零启动新项目，重视规范体系建设** | ✅ **Spec Kit** |
| **工具脚本/小功能快速交付** | ✅ **ai-sdd-tools（quick-dev）** |
| **同时使用多种 AI 工具（25+ 混用）** | ✅ **OpenSpec** |

---

## 七、完整使用示例

假设你要做一个**订单退款功能**：

```bash
# Step 0: 安装 Skills（只需一次）
cd /your/order-project
ai-sdd init

# Step 1: AI 自动执行 knowledge-init，扫描代码库...

# Step 2: 启动 PRD 生成
# 你: "我需要一个订单退款功能，用户可以在下单后7天内申请退款"
# AI: "好的，我需要澄清几个问题："
# AI: "1. 退款方式是原路返回吗？2. 超过7天怎么处理？3. 发货中和已发货的处理区别？"
# 你: [逐一回答]
# AI: [生成 PRD 初稿]
# 你: "确认"
# AI: [锁定 PRD v1] → [自动触发 prd-review]

# Step 3: PRD 评审
# AI: "PRD 评审完成，评分 8.2/10，通过！"
# AI: [生成技术设计...]

# Step 4: 技术设计
# AI: "技术设计已生成，创建 design/ 分支"
# AI: [自动触发 tech-review]

# Step 5: 技术评审
# AI: "技术评审通过，评分 7.8/10"
# AI: [拆分为 12 个原子任务...]

# Step 6: 任务执行
# AI: "正在并行执行 TDD 循环..."
# AI: "11/12 完成，T07 失败（接口签名不匹配）"
# 你: "继续"
# AI: [断点续跑 T07... 全部完成]

# Step 7: 任务验收
# AI: [执行 6 项检查...]
# AI: "✅ 验收 PASSED，所有检查通过"

# Step 8: E2E 测试
# 你: [git push]
# AI: [生成 E2E 测试用例（绑定 Commit）...]
# AI: [执行 E2E 测试，采集 JaCoCo 覆盖率...]
# AI: "E2E 测试报告已生成，接口覆盖率 85%"

# Step 9: 交付
# AI: [创建 PR + 归档知识库]
# AI: "✅ 交付完成，PR 链接: https://github.com/.../pull/42"
```

### 快速研发模式示例

```bash
# 快速开发一个 CSV 解析工具（50分钟内完成）
你: "帮我快速开发一个 CSV 解析工具，支持自动类型推断"

# AI 自动执行：
# 1. 创建 quick-dev 分支
# 2. 精简版 PRD 生成
# 3. 精简版技术设计
# 4. 任务拆分（≤12 个）
# 5. 并行 TDD 执行
# 6. 质量验收
# 7. Git 提交并推送

AI: "🎉 快速研发完成！代码已提交到 quick-dev/20260424-csv-parser"
```

---

## 八、总结

这套 Skill 集合将 AI 编程从"聊天式辅助"升级为 **"可审计、可重复、高质量的企业级软件生产线"**。核心亮点包括：

- **Git 版本管理为核心**：每个阶段都与 Git 分支、提交、PR 紧密集成
- **PRD → 技术设计 → 代码三层解耦**：通过 `prd-generate` → `prd-review` → `tech-generate` 的链式流程，保证从需求到实现的完整推理链
- **多角色 React+CoT 评审**：`prd-review` 和 `tech-review` 引入架构师、测试专家、开发专家三角色，量化评分保证质量
- **强制 TDD + 独立验收**：代码生成强制红绿重构，`task-verify` 6 项检查杜绝虚假完成
- **快速研发模式**：`quick-dev` 让工具脚本/小功能在 50 分钟内完成从需求到交付
- **双模知识库与索引化**：让 AI 像熟悉代码的老员工一样精准检索信息
- **E2E 多版本管理**：同一需求按 `branch + timestamp` 独立存档，支持跨版本质量对比

如需具体的 Prompt 模板或 ContextResolver 的代码实现示例，可进一步提供。
