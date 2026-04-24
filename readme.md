# 基于 SDD 与 TDD 的 AI 编程规范 Skill 集合 v1.0

> 📖 **CLI 工具使用手册**详见 [AI-SKILL-CLI.md](./AI-SKILL-CLI.md)

---

## 零、快速开始：ai-skill CLI 工具

本 Skill 集合配套了 `ai-skill` 命令行工具，可一键将所有 Skills 安装到你的项目中。

### 0.1 安装到项目

```bash
# 在你的项目根目录下执行
cd /your/project
ai-skill init          # 一键初始化（推荐）
```

执行后，Skills 将被安装到以下目录：

```
your-project/
├── .claude/skills/        # Claude Code 自动识别
│   ├── init/
│   ├── constitution/      # ← 项目宪法（全局最高约束）
│   ├── kb-manager/
│   ├── prd-generate/
│   ├── prd-review/
│   ├── tech-design-generate/
│   ├── tech-design-review/
│   ├── task-planner/
│   ├── task-executor/
│   ├── e2e-generator/
│   ├── delivery-and-archive/
│   ├── git-diff-review/   # ← 分支 diff 代码评审
│   └── pr-review/         # ← GitHub PR 评审建议
├── .cursor/skills/        # Cursor IDE 自动识别（同上结构）
├── .catpaw/skills/        # CatPaw IDE 自动识别（同上结构）
└── .aisdd                 # 初始化生成的配置文件
```

### 0.2 常用命令

| 命令 | 说明 |
|------|------|
| `ai-skill init` | 初始化项目（安装全部 Skills + 创建配置文件）⭐ |
| `ai-skill status` | 查看当前项目的 Skills 安装状态 |
| `ai-skill list` | 列出所有可用的 Skill 及其说明 |
| `ai-skill update` | 更新已安装的 Skills 到最新版本 |
| `ai-skill uninstall` | 卸载已安装的 Skills |
| `ai-skill -h` | 查看完整帮助信息 |

### 0.3 完整命令参考

所有子命令支持以下全局选项：
- `--targets claude,cursor,catpaw` — 指定安装目标，默认全部
- `--skills name1,name2` — 只操作指定的 Skill
- `--dry-run` — 模拟运行，不实际修改文件
- `-f, --force` — 强制覆盖已有文件
- `-v, --verbose` — 显示详细输出

示例：
```bash
# 只给 Claude Code 安装
ai-skill init --targets claude

# 只要任务拆分和执行两个 Skill
ai-skill install --skills task-planner,task-executor

# 先预览再操作
ai-skill init --dry-run -v

# 更新指定 Skill
ai-skill update --skills task-planner -f
```

---

## 一、前置约定与目录结构

所有 AI 产物与本地规则统一存放在项目根目录下的 `.aisdd/` 隐藏文件夹中。

### 1. 目录结构

```text
.aisdd/
├── rules/                    # 规范文档（只读模板）
│   ├── prd-template.md
│   ├── tech-design-template.md
│   ├── coding-standards.md
│   ├── test-standards.md
│   └── review-scoring-cards.yaml
├── knowledges/               # 知识库（持久化索引与内容）
│   ├── INDEX.yaml
│   ├── business/
│   │   ├── requirements/
│   │   └── domain/
│   └── tech/
│       ├── architecture/
│       ├── code_blocks/
│       ├── contracts/
│       └── tests/
├── workspaces/               # 临时工作区（单次 Pipeline 产物）
│   └── session_YYYYMMDD_HHMMSS/
│       ├── prd_draft.md
│       ├── prd_final.lock.md
│       ├── tech_design_final.lock.md
│       ├── task_manifest.json
│       └── e2e_specs/
└── config.yaml               # 项目级配置
```

### 2. 配置文件示例 (`config.yaml`)

```yaml
project_name: "订单退款系统"
language: "Go"
framework: "Gin"
review_pass_threshold: 8.0      # PRD/技术评审通过分数
max_react_loops: 5              # React 评估最大循环次数
sub_agent_mode: "isolated"      # 子 Agent 运行模式：isolated / mock
```

---

## 二、Skill 集合定义

### Skill 0：项目初始化 (`init`)

**目的**：在项目根目录建立 `.aisdd` 环境，拷贝必要的规范模板。

**触发条件**：
- 首次在项目中启用 AI 编程助手。
- 用户手动执行 `init` 命令。

**执行步骤**：
1. 检测当前目录是否存在 `.aisdd/` 文件夹。若存在，提示“环境已存在，跳过初始化”。
2. 创建上述目录结构。
3. 将内置的规范文档模板写入 `rules/` 目录（包括：PRD 模板、技术设计模板、评分卡定义等）。
4. 生成默认 `config.yaml`。
5. **自动触发 `constitution` Skill**，生成项目宪法。
6. 输出提示：“✅ 初始化完成，请配置 `.aisdd/config.yaml` 中的项目基本信息。”

**依赖**：无。

**输出**：
- 完整的 `.aisdd/` 骨架。
- `.aisdd/Constitution.md`（项目宪法，由 constitution skill 生成）

---

### Skill 0.5：项目宪法 (`constitution`) ⭐

**目的**：生成项目宪法文档 `Constitution.md`，作为项目的**最高约束文档**，明确规定技术架构、业务架构与业务边界。

**两种生成模式**：

| 模式 | 触发时机 | 生成方式 |
|------|---------|----------|
| 🆕 新项目模式 | 代码库不存在 | 向用户多轮提问，收集完整信息后生成 |
| 🔍 已有项目模式 | 代码库已存在 | 自动分析代码库生成草案，请用户确认后生效 |

**宪法内容**：
- **第一章**：项目定义（使命、IN SCOPE / OUT OF SCOPE）
- **第二章**：技术架构宪法（技术栈锁定、分层规范、通信规范）
- **第三章**：业务架构宪法（业务域划分、核心实体、业务规则宪法）
- **第四章**：外部交互宪法（上下游依赖、禁止行为）
- **第五章**：工程规范宪法（提交规范、安全规范、禁止技术清单）
- **第六章**：宪法修订程序

**核心约束机制**：
> 所有下游 Skill（prd-generate、tech-design-generate、task-executor 等）在执行前必须读取 Constitution.md。
> 如发现需求或设计与宪法冲突，必须停止执行并向用户报告冲突，等待人工决策。

**依赖**：init。

**输出**：
- `.aisdd/Constitution.md`

---

### Skill 1：知识库生成与维护 (`kb-manager`)

**目的**：建立项目的“大脑”。扫描代码库和已有文档，生成带有元数据索引的双模知识库。

**触发条件**：
- 执行 `init` 后自动触发。
- 每次 Git 合并/提交 PR 后，触发增量更新。
- 用户手动执行 `kb-update`。

**执行逻辑**：

#### 阶段 A：全量初始化（当 `.aisdd/knowledges/INDEX.yaml` 不存在时）

1. **业务知识抽取**：
   - 扫描用户提供的文档目录（如 `/docs`）中的 `.md` 文件。
   - 利用 LLM 提取业务实体、流程描述，生成摘要。
   - 存储至 `knowledges/business/`，文件头强制包含 YAML 元数据（见下方规范）。

2. **技术知识抽取**：
   - 解析代码库（AST 或正则）识别：
     - 开发语言、主要框架（读取 `go.mod` / `package.json`）。
     - 目录分层结构（MVC / DDD）。
     - 领域上下文（根据文件夹名 `user/`, `order/` 判断）。
   - 生成 `knowledges/tech/architecture/overview.md`。
   - **代码块索引**：遍历核心业务逻辑文件，为每个公开函数/类生成一条索引记录存入 `INDEX.yaml`。

3. **索引文件构建**：
   - 生成 `INDEX.yaml`，包含：
     - `global_context` (语言、框架、领域词)
     - 所有文档、代码块的指针与摘要。

#### 阶段 B：增量更新（当知识库已存在时）

1. 对比 Git Diff，计算受影响的 `code_block` 的 `source_files_hash`。
2. 若哈希不匹配，标记该文档为 `stale`。
3. 调用 **Doc Drift Checker** 子 Agent 重写过时的技术文档部分。
4. 更新 `INDEX.yaml` 中的 `last_updated` 字段。

**文档头部元数据规范（强制）**：

```markdown
---
uuid: kb-tech-code-order-refund-001
type: tech.code.block
title: 订单退款处理逻辑
language: go
source_files: ["internal/order/handler/refund.go"]
symbol: "RefundHandler.Process"
dependencies: ["inventory.Rollback", "payment.Refund"]
last_updated: 2026-04-18
---
# 详细内容 ...
```

**输出**：
- `.aisdd/knowledges/INDEX.yaml`
- 填充好的 Business 与 Tech 文件夹。

---

### Skill 2：需求理解与生成 (`prd-generate`)

**目的**：将用户模糊的输入（一句话需求、语音转文字、草稿文档）转化为结构化的、符合模板的 PRD 初稿。

**输入**：用户原始需求文本。

**流程**：
1. **加载规范**：读取 `rules/prd-template.md`。
2. **知识库辅助**：检索 `knowledges/business/` 中的现有业务概念，确保术语统一。
3. **结构化改写**：LLM 将输入填充至模板中，特别强调：
   - 用户故事地图
   - 业务规则决策表
   - 非功能需求章节
4. **输出初稿**：生成 `.aisdd/workspaces/session_xxx/prd_draft.md`。

**输出**：PRD 草稿路径。

> 💡 **提示**：此阶段是创建 **需求 ID**（如 `FEAT-20260422-001`）和**新 Git 分支**（如 `feature/FEAT-20260422-001-xxx`）的最佳时机，便于后续全流程追溯。需求 ID 和分支名应写入 PRD 头部元数据。

---

### Skill 3：需求评审 (`prd-review`)

**目的**：对 PRD 草稿进行 **React + CoT 多角色内省式评审**，直到综合评分 >= 8 分（满分 10）。

**流程**：

1. **加载评分卡**：读取 `rules/review-scoring-cards.yaml` 中的 PRD 评审标准（业务正确性、完整性、可行性、可维护性四大类 12 项）。
2. **循环评审**：
   - **评估委员会 Agent (CoT)**：依次扮演 BA、架构师、QA，逐项打分并给出具体修改指令。
   - **评分判断**：
     - 若加权总分 >= 8.0，跳出循环，生成 `.prd_final.lock.md`。
     - 若 < 8.0 且未超过最大循环次数（默认 5 次），调用 **React 修正 Agent** 根据指令修改 PRD，进入下一轮循环。
     - 若超过最大循环仍未达标，**挂起 Pipeline 并通知用户人工介入**。
3. **锁定**：通过后，文件重命名为 `prd_final.lock.md`，后续流程只读此文件。

**输出**：
- `.aisdd/workspaces/session_xxx/prd_final.lock.md`
- 评审报告（JSON 格式，含各维度历史分数）。

---

### Skill 4：技术文档生成 (`tech-design-generate`)

**目的**：基于锁定的 PRD 和现有代码库上下文，生成技术方案设计文档。

**流程**：
1. **加载规范**：`rules/tech-design-template.md`。
2. **强制 RAG 检索**：
   - 读取 `INDEX.yaml` 中 `global_context` 架构信息。
   - 检索相关的 `tech/code_blocks/` 中的现有接口设计，避免冲突。
3. **内容生成**：包含：
   - API 契约定义（OpenAPI / Proto 结构）。
   - 数据库变更（DDL）。
   - 时序图/流程图（Mermaid）。
   - 影响范围评估。
4. **输出**：`tech_design_draft.md`。

**输出**：技术设计草稿路径。

---

### Skill 5：技术评审 (`tech-design-review`)

**目的**：确保技术方案不破坏现有架构的整洁度，且满足非功能性要求。

**流程**：与 Skill 3 类似，采用 **React + CoT 循环**。
- **评审维度**：架构一致性、设计质量、非功能与可靠性、文档完备性（共 10 项）。
- **特殊检查**：
  - 循环依赖检测（解析 Import 关系）。
  - 数据库索引命中率预估（要求附带 Explain）。
- **通过标准**：总分 >= 8.0 分。

**输出**：
- `.aisdd/workspaces/session_xxx/tech_design_final.lock.md`
- 技术评审报告。

---

### Skill 6：任务拆分与执行计划 (`task-planner`)

**目的**：**这是 V3.0 架构的核心**。主 Agent 将锁定后的技术文档拆分为 **极细粒度的、低依赖的、可并行执行的任务清单**。

**输入**：
- `prd_final.lock.md`
- `tech_design_final.lock.md`
- `.aisdd/knowledges/INDEX.yaml`

**主 Agent 执行逻辑**：

1. **上下文控制**：主 Agent **只读取** INDEX 的 `global_context` 和设计文档的摘要，**不读取**具体代码。
2. **任务拆分原则**：
   - 每个任务仅做**一件事**（如：创建一个枚举、实现一个 Repo 接口、写一个单测）。
   - 任务之间尽量无直接依赖，或仅依赖**稳定的接口定义**（常量、Proto 文件）。
3. **生成 Manifest**：
   - 输出 `task_manifest.json`，格式如下：

```json
{
  "plan_id": "refund-20260418",
  "tasks": [
    {
      "task_id": "T01",
      "title": "定义退款状态枚举",
      "dependency_ids": [],
      "required_context": {
        "rule_ids": ["coding-standards"],
        "code_block_ids": ["internal/order/consts.go"],
        "task_description": "在 consts.go 中添加 RefundStatus 枚举..."
      },
      "expected_output": "包含 4 个状态的枚举定义文件"
    }
  ]
}
```

**输出**：`task_manifest.json`。

---

### Skill 7：任务执行 (`task-executor`)

**目的**：并行调度子 Agent，在**独立隔离的 Context Window** 中执行任务清单，包含代码实现和单元测试（TDD 模式）。

**流程**：

1. **依赖拓扑排序**：解析 `dependency_ids`，构建执行 DAG（有向无环图）。
2. **并行启动子 Agent**：
   - 对于无依赖的任务，并发调用 `sub-agent-executor`。
   - 每个子 Agent 调用时，**ContextResolver** 仅加载 `required_context` 中指定的文件内容。
3. **TDD 执行闭环（针对单个 Task）**：
   - 子 Agent 接收到指令：“先生成单测骨架（红灯），再生成实现代码（绿灯），最后检查测试通过”。
4. **校验与合并**：
   - **Task Validator** 检查子 Agent 输出是否符合 `expected_output`。
   - 若通过，提交至本地 Git 暂存区；若失败，记录日志并重试一次或标记为人工处理。
5. **冲突解决**：`Integration Merger` 合并所有通过验证的代码变更。

**输出**：
- 修改后的源代码文件（已暂存）。
- 单元测试文件（已暂存）。

---

### Skill 8：端到端测试用例生成 (`e2e-generator`)

**目的**：根据锁定的 PRD（Gherkin 场景）和技术设计（API 契约），生成可执行的 E2E 测试脚本。

**流程**：
1. 读取 `prd_final.lock.md` 中的验收标准（Given-When-Then）。
2. 读取 `tech_design_final.lock.md` 中的 API 定义。
3. 检索 `knowledges/tech/tests/e2e_examples` 中的历史测试模式。
4. 生成测试文件（如 Playwright `.spec.ts` 或 Postman Collection）。
5. 将测试用例索引写入 `INDEX.yaml`。

**输出**：
- `test/e2e/specs/feature_name.spec.ts`
- 更新后的 `INDEX.yaml`。

---

### Skill 9：Git Diff 代码评审 (`git-diff-review`)

**目的**：对任意两个 Git 分支执行结构化 diff 分析，结合 codebase 语义理解能力深度解读变更内容，从架构一致性、代码质量、潜在风险、业务逻辑等多个维度给出修改建议。

**触发条件**：
- 用户需要对比两个分支的差异
- 用户提到 "diff"、"分支对比"、"代码评审"、"review"

**默认行为**：以当前所在分支为 source，`master` 为 target，无需任何参数直接执行。  
**自定义分支**：`--source <分支> --target <分支>`

**评审维度**：架构一致性、代码质量、潜在风险（安全/稳定性）、业务逻辑正确性、测试覆盖、数据库变更安全、API 兼容性、配置部署影响。

**依赖**：无（本地 `git` 命令 + codebase 语义搜索能力）。

**输出**：综合评分（0-10）+ 按 P0/P1/P2 优先级排列的修改建议清单。

---

### Skill 10：GitHub PR 评审建议 (`pr-review`)

**目的**：通过 GitHub CLI (`gh`) 拉取 PR 的 diff、元信息和已有评论，结合 codebase 语义理解能力，自动生成结构化评审建议并支持以 Review Comment 形式提交到 GitHub PR。

**触发条件**：
- 用户需要对 GitHub PR 进行代码评审
- 用户提到 "PR 评审"、"review PR"、"帮我 review 这个 PR"

**流程**：
1. `gh pr view` + `gh pr diff` + `gh api` 拉取 PR 完整信息
2. 解析 diff，按优先级分类文件
3. 利用 codebase 语义搜索加载变更上下文
4. 生成按 P0/P1/P2 排列的评审建议
5. 用户确认后，通过 `gh api` 批量提交 Review Comments 到 GitHub

**依赖**：`gh` CLI（需已登录：`gh auth login`）+ codebase 语义搜索能力。

**输出**：本地 Markdown 评审报告 + 可选提交到 GitHub 的 Review Comments。

---

### Skill 11：交付与知识库归档 (`delivery-and-archive`)

**目的**：规范提交、创建 PR，并将本次所有有效产出回写知识库。

**流程**：
1. **本地预检**：运行 Linter、Secret Scan，自动修复格式问题。
2. **生成 Commit**：根据 Diff 生成 Conventional Commits 格式的提交信息。
3. **创建 PR**：调用 GitHub CLI 创建 PR，Body 中包含：
   - 关联的 PRD 摘要链接。
   - 本次变更影响的技术文档列表。
   - E2E 测试运行截图（若有 CI 环境）。
4. **知识库归档**：
   - 调用 **Knowledge Curator** Agent。
   - 将 `prd_final.lock.md` 和 `tech_design_final.lock.md` 复制至 `knowledges/` 对应目录。
   - 扫描新增代码，更新 `INDEX.yaml` 中的 `code_blocks` 指针。
   - 清理临时工作区 `session_xxx/`。

**输出**：Git PR 链接，更新后的知识库。

---

## 三、顺序依赖与调用流程图

```text
[init] -> [kb-manager] -> (用户输入需求) -> [prd-generate] -> [prd-review]
                                                                     |
                                                                     v
[e2e-generator] <---------------------------------------- [tech-design-generate]
       |                                                            |
       |                                                            v
       |                                                  [tech-design-review]
       |                                                            |
       v                                                            v
[delivery-and-archive] <------------------- [task-executor] <-- [task-planner]
```

**检查点机制**：
- 若执行 `prd-review` 时发现 `prd_draft.md` 不存在，提示：“请先执行需求理解 (prd-generate)。”
- 若执行 `task-planner` 时发现 `tech_design_final.lock.md` 不存在，提示：“请先完成技术评审。”

---

## 四、分阶段使用指南

本章从**使用者视角**详细说明每个阶段该做什么、输入什么、得到什么、如何决策。

### 阶段概览

| 阶段 | Skill | 类型 | 核心产出 | 通过标准 |
|------|-------|------|---------|----------|
| ① | `init` | 🟢 基础设施 | `.aisdd/` 环境骨架 | 目录创建成功 |
| ② | `kb-manager` | 🟢 基础设施 | 知识库索引 + 业务/技术切片 | 索引构建完成 |
| ③ | `prd-generate` | 🟡 需求 | 结构化 PRD 草稿 | **用户确认** |
| ④ | `prd-review` | 🔴 质量门禁 | 锁定的 PRD (`*.lock.md`) | **评分 ≥ 8** |
| ⑤ | `tech-design-generate` | 🟡 设计 | 技术设计草稿 + API契约 + DDL | 设计文档完整 |
| ⑥ | `tech-design-review` | 🔴 质量门禁 | 锁定的技术设计 (`*.lock.md`) | **评分 ≥ 8** |
| ⑦ | `task-planner` | 🔵 执行 | 任务清单 DAG (`task_manifest.json`) | 无循环依赖 |
| ⑧ | `task-executor` | 🔵 执行 | 源代码 + 单元测试（已暂存） | 所有任务通过 |
| ⑨ | `e2e-generator` | 🟢 测试 | E2E 测试脚本 | 测试生成成功 |
| ⑩ | `git-diff-review` | 🟣 评审 | 分支 diff 评审报告 + 修改建议 | 按需执行 |
| ⑪ | `pr-review` | 🟣 评审 | PR Review Comments（GitHub） | 按需执行 |
| ⑫ | `delivery-and-archive` | 🟢 交付 | Git PR + 知识库归档 | PR 创建成功 |

> 🟢自动通过 |🟡需人工确认 |🔴评审门禁（≥8分） |🔵并行执行 |🟣代码评审（独立触发）

---

### 阶段① `init` — 项目初始化

**一句话**：建立工作环境，只需做一次。

**你只需要**：在 AI 助手中说「帮我执行 init」或运行 `ai-skill init`。

**它做了什么**：
1. 创建 `.aisdd/rules/`、`.aisdd/knowledges/`、`.aisdd/workspaces/` 目录
2. 拷贝 PRD 模板、技术设计模板、评审评分卡等规范文件
3. 生成默认 `config.yaml`

**完成后**：进入阶段②构建知识库。

---

### 阶段② `kb-manager` — 构建知识库

**一句话**：让 AI 了解你的项目全貌，这是后续所有阶段的基石。

**两种模式**：
- **新项目** → AI 会引导你输入业务领域、技术栈、核心模块等关键信息
- **旧项目** → AI 自动扫描代码库，提取架构、接口、核心逻辑

**它做了什么**：
1. 抽取业务知识（实体、流程、规则）→ 存入 `knowledges/business/`
2. 抽取技术知识（架构、接口、代码块）→ 存入 `knowledges/tech/`
3. 构建全局索引 `INDEX.yaml`，支持精准检索

**完成后**：可以开始提需求了。→ 进入阶段③

> 💡 **增量更新**：每次 Git 提交/合并后可重新执行此阶段，只更新变更部分。

---

### 阶段③ `prd-generate` — 需求澄清与 PRD 生成 ⭐人机协作核心

**一句话**：把你模糊的想法变成结构化的需求文档。

**你输入**：一句需求描述，例如：
> "我需要一个订单退款功能，用户可以在下单后7天内申请退款，退款原路返回"

**AI 和你的交互流程**：

```
① 需求澄清（AI 问，你答）
   ├─ 业务背景是什么？涉及哪些角色？
   ├─ 核心功能点有哪些？（部分退款？全额退款？）
   ├─ 非功能要求？（并发量？超时时间？）
   ├─ 边界条件？（超过7天怎么办？正在发货中呢？）
   └─ 如何衡量成功？
        ↓
② 需求细化 — AI 填补细节，消除歧义
        ↓
③ 上下游分析 — AI 识别依赖的外部系统（支付网关、库存系统...）
        ↓
④ PRD 初稿生成 → prd_draft.md
        ↓
⚠️ ⑤ 你来审阅确认！
   ├─ 确认无误 → ✅ 生成 prd_confirmed.md → 进入阶段④
   └─ 需要修改 → 返回步骤①重新澄清
```

**关键点**：**必须等你确认后**才锁定 PRD，不会自作主张。

---

### 阶段④ `prd-review` — 需求评审 🔴

**一句话**：AI 扮演多个角色给你的 PRD 打分，确保质量过关。

**谁来评**：

| 角色 | 关注重点 |
|------|---------|
| BA（业务分析师） | 业务逻辑是否闭环？规则是否有歧义？ |
| 架构师 | 技术可行性？是否与现有架构冲突？ |
| QA | 边界场景是否覆盖？是否可测试？ |
| PM | 优先级合理？是否符合项目方向？ |

**评审流程**：独立打分 → 交叉讨论 → 综合评分

**决策点**：
- ✅ **评分 ≥ 8 分**且无阻塞性问题 → **通过**，锁定为 `prd_final.lock.md` → 进入阶段⑤
- ⚠️ 评分 < 8 → AI 自动修复后重新评审（最多 3 轮）
- 🔄 超过 3轮未通过 → **暂停，通知你人工决策**

---

### 阶段⑤ `tech-design-generate` — 技术设计生成

**一句话**：基于锁定的 PRD，输出完整的技术实现方案。

**输入**：`prd_final.lock.md` + 知识库中的技术上下文

**输出包含**：
1. **完整入口清单** — HTTP 接口、RPC 方法、定时任务、消息消费者（一个不漏）
2. **API 契约** — 请求/响应结构定义
3. **数据库变更** — DDL 脚本（建表、加字段、索引）
4. **数据流图** — Mermaid 格式，展示数据在各模块间的流转
5. **PRD→技术映射** — 每个需求点对应哪个技术实现（双向追溯）

**完成后**：进入阶段⑥接受技术评审。

---

### 阶段⑥ `tech-design-review` — 技术设计评审 🔴

**一句话**：架构师+DBA+安全专家+SRE联合审核你的技术方案。

**评审维度**：

| 角色 | 审查要点 |
|------|---------|
| 架构师 | 分层是否合理？模块划分是否清晰？ |
| DBA | 表设计是否规范？索引是否合理？ |
| 安全专家 | 有无 SQL 注入风险？权限控制是否到位？ |
| SRE | 是否可监控？日志是否充分？告警策略？ |

**特殊检查**：
- 循环依赖检测（解析 Import/引用关系）
- 数据库查询性能预估（要求附带 Explain 分析）

**决策点**：与阶段④ 相同 — **≥ 8 分通过**，否则返回修改或人工介入。

通过后锁定为 `tech_design_final.lock.md` → 进入阶段⑦

---

### 阶段⑦ `task-planner` — 任务拆分 ⭐V3.0 核心

**一句话**：把技术方案拆成一堆「小任务」，每个任务只做一件事。

**拆分示例**：

```
"实现订单退款功能" (技术方案)
         │
    ┌────┼────────────┬──────────────┬───────────────┐
    ▼    ▼            ▼              ▼               ▼
  T01   T02           T03            T04             T05
定义   创建表      实现Service     实现HTTP入口    编写单测
枚举   DDL         (依赖T01,T02)  (依赖T03)      (依赖T03,与T04并行)
```

**每个任务标注**：
- `dependency_ids` — 依赖哪些前置任务
- `required_context` — 只加载相关的文档切片（节省 Token）
- `expected_output` — 预期产出物

**关键原则**：
- ✅ **极细粒度** — 每个任务最小化（一个枚举、一个接口、一个测试）
- ✅ **低依赖** — 最大化并行度
- ✅ **可断点续跑** — 失败后记录状态，下次从断点继续

**输出**：`task_manifest.json`（任务清单 DAG）→ 进入阶段⑧

---

### 阶段⑧ `task-executor` — 并行任务执行

**一句话**：同时启动多个 AI「工人」并行干活，各自带独立的上下文。

**执行方式**：
```
T01 ██████✅ T02 ██████✅
                    T03 ████████████████✅
                                        T04 ████████████████✅
                                        T05 ████████████████✅ (与T04并行)
```

**每个任务的执行模式（TDD）**：
1. **Red** — 先写失败的单元测试
2. **Green** — 写最少代码让测试通过
3. **Refactor** — 重构保持测试通过

**如果失败了**：
- 记录断点到 `task_state.json`
- 下次执行时加 `--resume` 从断点继续
- 不需要全部重跑

**输出**：源代码 + 单元测试（已加入 Git 暂存区）→ 进入阶段⑨

---

### 阶段⑨ `e2e-generator` — E2E 测试生成

**一句话**：根据 PRD 的验收标准和技术设计的 API 定义，生成端到端测试。

**输入**：
- PRD 中的 Gherkin 场景（Given-When-Then）
- 技术设计中的 API 契约

**输出**：Playwright/E2E 测试脚本 + Mock 测试数据

→ 进入阶段⑩

---

### 阶段⑩ `delivery-and-archive` — 交付与归档

**一句话**：提交代码、创建 PR、归档知识库，形成闭环。

**做4件事**：
1. **预检** — Lint / Secret Scan / 类型检查
2. **规范提交** — Conventional Commits 格式（`feat(refund): add order refund`）
3. **创建 PR** — PR Body 包含 PRD 摘要 + 技术设计关联 + 测试结果
4. **回写知识库** — 本次所有产物归档，更新索引

**完成后**：🎉 等待人工 Code Review，整个 Pipeline 闭环。

---

### 关键决策分支汇总

| 阶段 | 决策点 | 条件 | 下一步 |
|------|--------|------|--------|
| ③ prd-generate | 用户确认？ | 确认 / 修改 | 确认 → ④ / 修改 → 回③澄清 |
| ④ prd-review | 评审分数？ | ≥ 8 / < 8 | 通过 → ⑤ / 重评或回③ |
| ⑥ tech-review | 评审分数？ | ≥ 8 / < 8 | 通过 → ⑦ / 重评或回⑤ |
| ⑦ task-planner | 循环依赖？ | 有 / 无 | 有 → 回⑤调整 / 无 → ⑧ |
| ⑧ task-executor | 执行结果？ | 成功 / 失败 | 成功 → ⑨ / 断点续跑或回⑦ |

---

### 完整使用示例

假设你要做一个**订单退款功能**：

```bash
# Step 0: 安装 Skills（只需一次）
cd /your/order-project
ai-skill init

# Step 1: 在 AI 助手中依次执行：
#
#   你: "帮我执行 kb-manager，这是一个 Go 语言的电商订单系统"
#   AI: [扫描代码库，提取架构信息...]
#   AI: "知识库构建完成，共索引 47 个代码块"
#
#   你: "我需要一个订单退款功能，用户可以在下单后7天内申请退款"
#   AI: "好的，我需要澄清几个问题："
#   AI: "1. 退款方式是原路返回吗？2. 超过7天怎么处理？..."
#   你: [逐一回答]
#   AI: "PRD 已生成，请确认：[显示 PRD 要点]"
#   你: "确认"
#   AI: [自动触发评审...]
#   AI: "PRD 评审通过，评分 8.5/10"
#   AI: [自动生成技术设计...]
#   AI: [自动触发技术评审...]
#   AI: "技术评审通过，评分 8.2/10"
#   AI: [拆分为 12 个任务...]
#   AI: [并行执行任务...]
#   AI: "11/12 完成，T07 失败（库存扣减接口签名不匹配）"
#   你: "继续" （或手动修复后说继续）
#   AI: [断点续跑 T07... 全部完成]
#   AI: [生成 E2E 测试...]
#   AI: [创建 PR + 归档知识库]
#   AI: "✅ 交付完成，PR 链接: https://github.com/.../pull/42"
```

---

## 五、裁剪与灵活运用

不是每次都需要走完全部 10 个阶段。根据场景选择合适的流程：

### 5.1 推荐裁剪方案

| 场景 | 推荐流程 | 说明 |
|------|---------|------|
| **完整功能开发** | ①→②→③→④→⑤→⑥→⑦→⑧→⑨→⑩→⑪→⑫ | 全流程，适合重要功能 |
| **小改动 / Bug修复** | ③→④→⑦→⑧→⑩→⑪→⑫ | 跳过知识库和技术设计 |
| **只要 PRD** | ②→③→④ | 只做到需求评审，用于需求对齐 |
| **已有 PRD 直接开发** | ⑤→⑥→⑦→⑧→⑨→⑩→⑪→⑫ | PRD 已确定，从设计开始 |
| **探索性 / 原型** | ③→⑦→⑧ | 轻量模式，不做正式评审 |
| **纯重构** | ②→⑦→⑧→⑩→⑫ | 基于知识库理解代码后直接动手 |
| **合并前代码评审** | ⑩（`git-diff-review`） | 合并前对分支变更做深度评审 |
| **GitHub PR 评审** | ⑪（`pr-review`） | 评审并直接提交 Review Comments 到 PR |

### 5.2 配置跳过 Skill

在 `.aisdd/config.yaml` 中设置：

```yaml
pipeline:
  skip_skills:
    - e2e-generator        # 不需要端到端测试
    - tech-design-review   # 内部工具跳过技术评审
```

---

## 六、补充与扩展说明

### 1. 人工介入点 (Human-in-the-loop)
- **PRD 评审循环超过 5 次**：发送通知，等待用户在 `prd_draft.md` 上直接批注。
- **技术方案涉及核心表结构变更**：暂停流程，请求人工确认 DBA 审核意见。
- **任务执行时发现无法修复的代码冲突**：提示用户手动解决冲突后回复“继续”。

### 2. 规范文件建议内容

#### `rules/review-scoring-cards.yaml` 片段

```yaml
prd_dimensions:
  - category: "业务正确性"
    weight: 0.35
    items:
      - id: "BA-01"
        question: "核心业务流程是否闭环？"
        score_range: [0, 10]
      - id: "BA-02"
        question: "业务规则是否无歧义（是否存在'适当'、'快速'等模糊词）？"
        score_range: [0, 10]
tech_design_dimensions:
  - category: "架构一致性"
    weight: 0.30
    items:
      - id: "ARC-01"
        question: "是否遵循现有分层架构？"
        penalty: 3 # 违规一次扣 3 分
```

### 3. 缺失项自动补充机制
如果您发现某些 Skill 在特定项目中不适用（例如不需要 E2E），可在 `.aisdd/config.yaml` 中设置：

```yaml
pipeline:
  skip_skills:
    - e2e-generator
```

AI 编排器读取此配置后将自动跳过对应步骤，并输出提示：“⚠️ 根据配置已跳过 E2E 测试生成。”

---

## 七、总结

这套 Skill 集合规范将 AI 编程从“聊天式辅助”升级为 **“可审计、可重复、高质量的企业级软件生产线”**。核心亮点包括：

- **原子化任务与隔离上下文**：解决了大型项目 AI 幻觉和 Token 超限问题。
- **量化评审卡与 React 循环**：用数据和逻辑代替“感觉”来保证文档质量。
- **双模知识库与索引化**：让 AI 像熟悉代码的老员工一样精准检索信息。
- **断点续跑与并行执行**：长耗时任务不怕中断，无依赖任务并行提速。
- **双向追溯**：从 PRD 需求到代码实现，每一步都可正向追踪、逆向定位。

如需具体的 Prompt 模板（如主 Agent 的任务拆分 Prompt）或 ContextResolver 的代码实现示例，我可进一步提供。