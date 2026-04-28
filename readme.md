# 基于 SDD 与 TDD 的 AI 编程规范 Skill 集合 v2.0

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
│   ├── init/
│   ├── constitution/      # ← 项目宪法（全局最高约束）
│   ├── knowledge-init/
│   ├── mrd-generator/     # ← 需求澄清与 MRD 生成（原 prd-generate）
│   ├── mrd-review/        # ← MRD 评审与 PRD 生成（原 prd-review）
│   ├── tech-generate/
│   ├── tech-review/
│   ├── task-planner/
│   ├── task-executor/
│   ├── task-verify/       # ← 任务验收质量门禁
│   ├── e2e-generator/     # ← E2E 测试用例生成
│   ├── e2e-executor/      # ← E2E 测试用例执行（含覆盖率）
│   ├── cause-review/      # ← 问题复盘与根因分析
│   ├── delivery-archive/
│   ├── git-diff-review/   # ← 分支 diff 代码评审
│   └── pr-review/         # ← GitHub PR 评审建议
├── .cursor/skills/        # Cursor IDE 自动识别（同上结构）
├── .catpaw/skills/        # CatPaw IDE 自动识别（同上结构）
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
ai-sdd init --targets claude

# 只要任务拆分和执行两个 Skill
ai-sdd install --skills task-planner,task-executor

# 先预览再操作
ai-sdd init --dry-run -v

# 更新指定 Skill
ai-sdd update --skills task-planner -f
```

---

## 一、前置约定与目录结构

所有 AI 产物与本地规则统一存放在项目根目录下的 `.aisdd/` 隐藏文件夹中。

### 1. 目录结构

```text
.aisdd/
├── rules/                    # 规范文档（只读模板）
│   ├── mrd-template.md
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
│       ├── mrd_draft.md
│       ├── mrd_final.lock.md
│       ├── prd.md
│       ├── tech_design_final.lock.md
│       ├── task_manifest.json
│       ├── cause-review_draft.md
│       └── e2e/
│           ├── {feature}.testcase.md
│           └── runs/
│               ├── {branch_slug}/{timestamp}/test-report.md
│               └── runs_index.json
├── review/                   # 复盘归档目录
│   ├── INDEX.md
│   ├── RETRO-{YYYYMMDD}-{slug}.md
│   └── tasks/
│       ├── BUGFIX-{ID}.md
│       └── FEATURE-{ID}.md
└── config.yaml               # 项目级配置
```

### 2. 配置文件示例 (`config.yaml`)

```yaml
project_name: "订单退款系统"
language: "Go"
framework: "Gin"
review_pass_threshold: 8.0      # MRD/PRD/技术评审通过分数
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
1. 检测当前目录是否存在 `.aisdd/` 文件夹。若存在，提示"环境已存在，跳过初始化"。
2. 创建上述目录结构。
3. 将内置的规范文档模板写入 `rules/` 目录（包括：MRD 模板、PRD 模板、技术设计模板、评分卡定义等）。
4. 生成默认 `config.yaml`。
5. **自动触发 `constitution` Skill**，生成项目宪法。
6. 输出提示："✅ 初始化完成，请配置 `.aisdd/config.yaml` 中的项目基本信息。"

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
> 所有下游 Skill（mrd-generator、tech-generate、task-executor 等）在执行前必须读取 Constitution.md。
> 如发现需求或设计与宪法冲突，必须停止执行并向用户报告冲突，等待人工决策。

**依赖**：init。

**输出**：
- `.aisdd/Constitution.md`

---

### Skill 1：知识库生成与维护 (`knowledge-init`)

**目的**：建立项目的"大脑"。扫描代码库和已有文档，生成带有元数据索引的双模知识库。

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

### Skill 2：需求澄清与 MRD 生成 (`mrd-generator`) ⭐ v3.0

**目的**：将用户模糊的输入（一句话需求、语音转文字、草稿文档）通过多轮交互式澄清，生成结构化的 MRD（市场需求文档）。

> **MRD vs PRD**：MRD 聚焦于"做什么"（业务目标、用户价值、市场背景），PRD 聚焦于"怎么做"（功能规格、交互细节）。本 Skill 产出 MRD，`mrd-review` Skill 负责从 MRD 生成 PRD。

**输入**：用户原始需求文本。

**命令**：
- `mrd-generate` — 启动需求澄清与 MRD 生成流程
- `mrd-confirm` — 确认 MRD 草稿，锁定为 `mrd_final.lock.md`

**流程**：
```
① 澄清阶段（多轮交互，AI 问，你答）
   ├─ 功能范围澄清（必做什么？不做什么？）
   ├─ 用户角色与场景澄清（谁在用？什么场景？）
   ├─ 业务规则与约束（核心规则？边界条件？）
   ├─ 上下游影响（依赖哪些系统？影响哪些流程？）
   └─ 优先级约束（MVP 范围？分期规划？）
        ↓
② 需求细化 — AI 填补细节，消除歧义
        ↓
③ Mermaid 可视化生成（流程图 / 用户旅程图 / 状态图）
        ↓
④ MRD 初稿生成 → mrd_draft.md
        ↓
⚠️ ⑤ 你来审阅确认！
   ├─ 确认无误 → mrd-confirm → 锁定为 mrd_final.lock.md → 进入 mrd-review
   └─ 需要修改 → 返回①继续澄清
```

**输出**：
- `.aisdd/workspaces/session_xxx/mrd_draft.md`
- `.aisdd/workspaces/session_xxx/mrd_final.lock.md`（用户确认后）

> 💡 **提示**：此阶段是创建 **需求 ID**（如 `FEAT-20260422-001`）和**新 Git 分支**（如 `feature/FEAT-20260422-001-xxx`）的最佳时机，需求 ID 和分支名应写入 MRD 头部元数据。

---

### Skill 3：MRD 评审与 PRD 生成 (`mrd-review`) ⭐ v3.0

**目的**：读取锁定的 `mrd_final.lock.md`，通过 **React（多角色评审） + CoT（链式推理）** 机制，深度理解业务目标和用户价值，最终生成详细的 PRD 文档。

**核心机制**：
- **React**：BA、架构师、QA、PM 四个角色独立评审，交叉讨论，消除分歧
- **CoT**：从业务目标 → 功能点，从业务规则 → 接口设计，从用户旅程 → 交互规格，显式推理链

**流程**：

1. **读取 MRD**：加载 `mrd_final.lock.md`，提取业务背景、用户角色、业务规则和场景
2. **CoT 四角色推理**：
   - BA：从业务规则推导功能点完整性
   - 架构师：从技术约束推导接口设计可行性
   - QA：从验收条件推导测试场景覆盖度
   - PM：从优先级推导功能范围合理性
3. **多维度对比与综合**：四角色评审结果对比，形成综合建议
4. **PRD 文档生成**：基于推理结果生成 PRD，包含接口时序图、错误码设计、MRD 溯源章节
5. **评审打分**：综合评分 ≥ 8 分通过，否则触发修订循环

**决策点**：
- ✅ **评分 ≥ 8 分** → 生成 `prd.md` → 进入技术设计阶段
- ⚠️ 评分 < 8 → AI 自动修订后重新评审（最多 3 轮）
- 🔄 超过 3 轮未通过 → **暂停，通知你人工决策**

**输出**：
- `.aisdd/workspaces/session_xxx/prd.md`
- 评审报告（含各维度历史分数）

---

### Skill 4：技术文档生成 (`tech-generate`)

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

### Skill 5：技术评审 (`tech-review`)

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
- `prd.md`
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
   - 子 Agent 接收到指令："先生成单测骨架（红灯），再生成实现代码（绿灯），最后检查测试通过"。
4. **校验与合并**：
   - **Task Validator** 检查子 Agent 输出是否符合 `expected_output`。
   - 若通过，提交至本地 Git 暂存区；若失败，记录日志并重试一次或标记为人工处理。
5. **冲突解决**：`Integration Merger` 合并所有通过验证的代码变更。

**输出**：
- 修改后的源代码文件（已暂存）。
- 单元测试文件（已暂存）。

---

### Skill 7.5：任务验收 (`task-verify`) ⭐ v1.0

**目的**：作为 `task-executor` 的后置质量守门员，独立校验执行产物。读取 `task_manifest.json`、`task_state.json` 和 `tester_report.md`，为每个任务生成验收清单（6 项检查），最终输出结构化的验收报告与质量门禁结论。

**6 个检查项**：

| 代码 | 检查内容 | 适用范围 |
|------|---------|--------|
| **EX** | `task_state.json` 中执行状态是否 `success` | 所有任务 |
| **FE** | checkpoint 中 `file_exists` 项是否满足（产物文件存在且非空）| 所有任务 |
| **FN** | checkpoint 中 `function_exists` 项是否满足（函数/接口存在）| 编码任务 |
| **TR** | `tester_report.md` 中是否有该任务的测试记录 | 编码任务 |
| **TP** | 测试结果是否全部通过（`failed_cases == 0`）| 编码任务 |
| **CV** | 实际覆盖率是否 ≥ `coverage_target`（未定义则跳过）| 编码任务 |

**质量门禁判定**：

| 条件 | 结论 |
|------|------|
| `fail_count == 0` 且 `partial_count == 0` | ✅ **PASSED** — 可进入后续阶段 |
| `fail_count == 0` 且 `partial_count > 0` | ⚠️ **PASSED_WITH_WARNINGS** — 覆盖率警告，可继续 |
| `fail_count > 0` | ❌ **FAILED** — 必须修复后重新验收 |

> **核心原则**：task-verify 不信任 task-executor 报告的状态，只信任可观测的事实。每个 `FAIL` 条目必须附带具体的修复建议和下游影响分析。

**依赖**：`task-planner`（提供 manifest/state）、`task-executor`（提供产物和测试报告）。

**输出**：
- `.aisdd/workspaces/session_xxx/task_verify_report.md`（可读验收报告）
- `.aisdd/workspaces/session_xxx/task_verify_state.json`（结构化状态，供后续 Skill 读取）

---

### Skill 8：端到端测试用例生成 (`e2e-generator`) ⭐ v2.0

**目的**：在 **git push 状态校验通过后**，根据技术文档中的 API/RPC 契约定义，生成可执行的 E2E 测试用例（YAML 格式），测试用例与当前 Git Commit 绑定。

**前置约束**：执行前强制检查 `git push` 状态，本地代码必须已推送至远程分支才可执行。

**流程**：
1. **Git 状态校验**：检查工作区是否干净、本地是否已 push 到远程。
2. **读取技术文档**：从 `tech_design_final.lock.md` 提取所有 API/RPC 接口定义（接口路径、请求/响应结构、业务规则）。
3. **读取 PRD 验收标准**：从 `prd.md` 提取 Given-When-Then 验收场景。
4. **用例生成**：按接口逐一生成测试用例，包含 setup/teardown、断言规范、边界场景。
5. **Commit 签名绑定**：将当前 `git commit hash` 写入用例文件 frontmatter，作为后续执行时的版本校验依据。
6. **更新索引**：将测试用例写入 `e2e_index.json`。

**输出**：
- `.aisdd/workspaces/session_xxx/e2e/{feature}.testcase.md`（YAML 格式测试用例，含 Commit 签名）
- 更新后的 `e2e_index.json`

---

### Skill 8.5：端到端测试用例执行 (`e2e-executor`) ⭐ v2.0

**目的**：执行 `e2e-generator` 生成的 E2E 测试用例，采集代码覆盖率，生成多版本可对比的测试报告。支持同一需求（session）在不同 Git 分支上**多次执行**，每次按 `branch + timestamp` 独立存档。

**核心约束**：
- 只能执行 `e2e-generator` 生成的测试用例（通过 Commit 签名校验）。
- 支持 Java（JaCoCo）和 Python（coverage.py）代码覆盖率采集。

**命令**：
- `e2e-execute` — 执行当前 branch 的全部 E2E 用例并生成报告
- `e2e-execute --case TC-001` — 执行指定单个用例
- `e2e-compare` — 对比同一 session 内不同 branch 的测试报告

**多版本管理**：

```
.aisdd/workspaces/session_xxx/e2e/
├── {feature}.testcase.md             # 测试用例（不变）
├── e2e_index.json
└── runs/
    ├── feature-xxx/                  # 开发分支执行记录
    │   └── 20260424_143022/
    │       ├── run.json
    │       ├── test-report.md        # 含需求ID、Git信息、覆盖率
    │       └── coverage/
    ├── release-1.0/                  # 发布分支执行记录
    │   └── 20260426_090000/
    └── runs_index.json               # 所有历史执行索引
```

**测试报告内容**：
- Git 版本信息（branch、commit hash、时间）
- 需求 ID 与任务追溯
- 用例执行结果（通过/失败/跳过）
- 代码覆盖率（行覆盖率、分支覆盖率）
- 接口覆盖率（已覆盖接口 / 总接口数）
- 性能指标（P50/P99 响应时间）
- 本需求历史执行记录对比

**输出**：
- `.aisdd/workspaces/session_xxx/e2e/runs/{branch_slug}/{timestamp}/test-report.md`
- `.aisdd/workspaces/session_xxx/e2e/runs_index.json`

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

### Skill 11：交付与知识库归档 (`delivery-archive`)

**目的**：规范提交、创建 PR，并将本次所有有效产出回写知识库。

**流程**：
1. **本地预检**：运行 Linter、Secret Scan，自动修复格式问题。
2. **生成 Commit**：根据 Diff 生成 Conventional Commits 格式的提交信息。
3. **创建 PR**：调用 GitHub CLI 创建 PR，Body 中包含：
   - 关联的 MRD/PRD 摘要链接。
   - 本次变更影响的技术文档列表。
   - E2E 测试运行截图（若有 CI 环境）。
4. **知识库归档**：
   - 调用 **Knowledge Curator** Agent。
   - 将 `mrd_final.lock.md`、`prd.md` 和 `tech_design_final.lock.md` 复制至 `knowledges/` 对应目录。
   - 扫描新增代码，更新 `INDEX.yaml` 中的 `code_blocks` 指针。
   - 清理临时工作区 `session_xxx/`。

**输出**：Git PR 链接，更新后的知识库。

---

### Skill 12：问题复盘与根因分析 (`cause-review`) ⭐ v1.0

**目的**：以错误堆栈/日志/用户反馈为输入，通过知识库关联检索、代码定位、**5Why 根因分析**，逐层追溯到最底层原因，并回溯当时的需求背景与设计方案；最终将问题分类为 Bug 或未实现需求，等待用户指令后转为 bug-fix 任务或新需求，并生成结构化复盘文档。

**触发条件**：
- 用户提供错误堆栈、日志片段、用户反馈或监控告警
- 用户手动执行 `cause-review`

**命令**：
- `cause-start` — 启动复盘流程（接收错误信息作为输入）
- `cause-classify` — 对已完成 5Why 分析的问题进行分类（Bug / 需求缺陷 / 未实现需求 / 技术债）
- `cause-fix` — 将问题转为 Bug Fix 子任务（输出给 task-planner）
- `cause-feature` — 将问题转为新需求子任务（输出给 mrd-generator）
- `cause-archive` — 确认复盘归档，将文档存入 `.aisdd/review/`

**核心流程（7 个 Phase）**：

| Phase | 名称 | 关键动作 |
|-------|------|----------|
| Phase 0 | 接收与解析输入 | 识别输入类型（堆栈/日志/反馈/告警），提取模块、操作、错误性质 |
| Phase 1 | 知识库关联检索 | 按优先级检索 code_blocks、contracts、requirements、ADR |
| Phase 2 | 代码定位 | 堆栈直接定位 / 关键词定位 / 功能反推，向上追溯调用链 |
| Phase 3 | **5Why 根因分析** | 每层 Why 必须有代码/文档证据支撑，追问至可干预的根本原因 |
| Phase 4 | 需求背景与设计回溯 | 回溯 PRD/MRD、ADR 中的原始决策和当时的上下文条件 |
| Phase 5 | 问题分类 | 分类为 Bug / 需求缺陷 / 未实现需求 / 技术债，**等待用户指令** |
| Phase 6~7 | 文档生成与归档 | 生成结构化复盘文档，`cause-archive` 后归档至 `.aisdd/review/` |

**注意事项**：
- **证据驱动**：5Why 每层答案都必须有代码/文档证据，不允许主观猜测
- **双轨分析**：既要找"是什么错了"（代码层），也要找"为什么当时这样做"（设计层）
- **等待用户确认**：Phase 5 分类后必须等待用户指令，不得自动 fix 或转需求
- **子任务瘦身**：Bug Fix 和 Feature 子任务文档精简，详细分析保留在主复盘文档中
- **根因未确认不归档**：根本原因仍不明确时，不允许执行归档

**输出**：
- `.aisdd/workspaces/session_xxx/cause-review_draft.md`（复盘草稿）
- `.aisdd/review/RETRO-{YYYYMMDD}-{slug}.md`（归档后的正式复盘文档）
- `.aisdd/review/tasks/BUGFIX-{ID}.md`（Bug Fix 子任务，可选）
- `.aisdd/review/tasks/FEATURE-{ID}.md`（新需求子任务，可选）

---

## 三、顺序依赖与主流程图

```text
[init] -> [knowledge-init] -> (用户输入需求) -> [mrd-generator] -> [mrd-review(生成PRD)]
                                                                       |
                                                                       v
[e2e-executor] <-- [e2e-generator] <--------------------- [tech-generate]
       |                                                               |
       |                                                               v
       |                                                     [tech-review]
       |                                                               |
       v                                                               v
[delivery-archive] <--- [e2e-generator/executor] <-- [task-verify] <- [task-executor] <- [task-planner]

独立触发路径:
  [cause-review] ─── (cause-fix)    ─→ [task-planner]
                  └── (cause-feature) ─→ [mrd-generator]
```

**检查点机制**：
- 若执行 `mrd-review` 时发现 `mrd_final.lock.md` 不存在，提示："请先执行需求澄清 (mrd-generator) 并确认 MRD。"
- 若执行 `task-planner` 时发现 `tech_design_final.lock.md` 不存在，提示："请先完成技术评审。"
- 若执行 `e2e-generator` 时发现未 git push，提示："请先推送代码到远程分支。"
- 若执行 `e2e-executor` 时发现测试用例签名与当前 Commit 不匹配，提示："测试用例版本不一致，请重新运行 e2e-generator。"

---

## 四、分阶段使用指南

本章从**使用者视角**详细说明每个阶段该做什么、输入什么、得到什么、如何决策。

### 阶段概览

| 阶段 | Skill | 类型 | 核心产出 | 通过标准 |
|------|-------|------|---------|----------|
| ① | `init` | 🟢 基础设施 | `.aisdd/` 环境骨架 | 目录创建成功 |
| ② | `knowledge-init` | 🟢 基础设施 | 知识库索引 + 业务/技术切片 | 索引构建完成 |
| ③ | `mrd-generator` | 🟡 需求 | 结构化 MRD 草稿 | **用户确认** |
| ④ | `mrd-review` | 🔴 质量门禁 | 锁定的 MRD + 生成的 PRD | **评分 ≥ 8** |
| ⑤ | `tech-generate` | 🟡 设计 | 技术设计草稿 + API契约 + DDL | 设计文档完整 |
| ⑥ | `tech-review` | 🔴 质量门禁 | 锁定的技术设计 (`*.lock.md`) | **评分 ≥ 8** |
| ⑦ | `task-planner` | 🔵 执行 | 任务清单 DAG (`task_manifest.json`) | 无循环依赖 |
| ⑧ | `task-executor` | 🔵 执行 | 源代码 + 单元测试（已暂存） | 所有任务通过 |
| ⑧.5 | `task-verify` | 🔴 质量门禁 | 验收报告 + 质量门禁结论 | **质量门禁 PASSED** |
| ⑨ | `e2e-generator` | 🟢 测试 | E2E 测试用例（YAML + Commit 签名） | git push 校验通过 |
| ⑩ | `e2e-executor` | 🟢 测试 | 测试报告 + 覆盖率（多版本存档） | 按需执行 |
| ⑪ | `git-diff-review` | 🟣 评审 | 分支 diff 评审报告 + 修改建议 | 按需执行 |
| ⑫ | `pr-review` | 🟣 评审 | PR Review Comments（GitHub） | 按需执行 |
| ⑬ | `delivery-archive` | 🟢 交付 | Git PR + 知识库归档 | PR 创建成功 |
| 🔄 | `cause-review` | 🟠 复盘 | 复盘文档 + Bug/需求子任务 | 根因确认后归档 |

> 🟢自动通过 |🟡需人工确认 |🔴评审门禁（≥8分或质量门禁PASSED） |🔵并行执行 |🟣代码评审（独立触发） |🟠问题复盘（随时触发）

---

### 阶段① `init` — 项目初始化

**一句话**：建立工作环境，只需做一次。

**你只需要**：在 AI 助手中说「帮我执行 init」或运行 `ai-sdd init`。

**它做了什么**：
1. 创建 `.aisdd/rules/`、`.aisdd/knowledges/`、`.aisdd/workspaces/`、`.aisdd/review/` 目录
2. 拷贝 MRD 模板、PRD 模板、技术设计模板、评审评分卡等规范文件
3. 生成默认 `config.yaml`

**完成后**：进入阶段②构建知识库。

---

### 阶段② `knowledge-init` — 构建知识库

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

### 阶段③ `mrd-generator` — 需求澄清与 MRD 生成 ⭐人机协作核心

**一句话**：把你模糊的想法通过多轮对话澄清，生成聚焦业务目标和用户价值的 MRD。

**你输入**：一句需求描述，例如：
> "我需要一个订单退款功能，用户可以在下单后7天内申请退款，退款原路返回"

**AI 和你的交互流程**：

```
① 需求澄清（AI 问，你答）
   ├─ 功能范围: 必须做什么？明确不做什么？
   ├─ 用户角色: 谁在使用？使用场景是什么？
   ├─ 业务规则: 核心约束？边界条件？（超7天？发货中？）
   ├─ 上下游影响: 依赖哪些系统？影响哪些流程？
   └─ 优先级约束: MVP 范围？分期规划？
        ↓
② 需求细化 — AI 填补细节，消除歧义
        ↓
③ Mermaid 可视化（业务流程图 + 用户旅程图）
        ↓
④ MRD 初稿生成 → mrd_draft.md
        ↓
⚠️ ⑤ 你来审阅确认！
   ├─ 确认无误 → mrd-confirm → ✅ 锁定 mrd_final.lock.md → 进入阶段④
   └─ 需要修改 → 返回步骤①重新澄清
```

**关键点**：**必须等你确认后**才锁定 MRD，不会自作主张。

---

### 阶段④ `mrd-review` — MRD 评审与 PRD 生成 🔴

**一句话**：AI 通过 React + CoT 多角色推理，从 MRD 中提取业务意图，生成详细的 PRD。

**谁来评**：

| 角色 | CoT 推理链 |
|------|---------|
| BA（业务分析师） | 从业务规则 → 推导功能点完整性 → 识别遗漏场景 |
| 架构师 | 从技术约束 → 推导接口设计 → 验证可行性 |
| QA | 从验收条件 → 推导测试场景 → 确认可测试性 |
| PM | 从优先级 → 验证范围合理性 → 确认交付计划 |

**评审流程**：独立推理 → CoT 链整合 → 交叉对比 → 综合评分 → 生成 PRD

**决策点**：
- ✅ **评分 ≥ 8 分**且无阻塞性问题 → **通过**，生成 `prd.md` → 进入阶段⑤
- ⚠️ 评分 < 8 → AI 自动修复后重新评审（最多 3 轮）
- 🔄 超过 3 轮未通过 → **暂停，通知你人工决策**

---

### 阶段⑤ `tech-generate` — 技术设计生成

**一句话**：基于锁定的 PRD，输出完整的技术实现方案。

**输入**：`prd.md` + 知识库中的技术上下文

**输出包含**：
1. **完整入口清单** — HTTP 接口、RPC 方法、定时任务、消息消费者（一个不漏）
2. **API 契约** — 请求/响应结构定义
3. **数据库变更** — DDL 脚本（建表、加字段、索引）
4. **数据流图** — Mermaid 格式，展示数据在各模块间的流转
5. **PRD→技术映射** — 每个需求点对应哪个技术实现（双向追溯）

**完成后**：进入阶段⑥接受技术评审。

---

### 阶段⑥ `tech-review` — 技术设计评审 🔴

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

**输出**：源代码 + 单元测试（已加入 Git 暂存区）→ 进入阶段⑧.5

---

### 阶段⑧.5 `task-verify` — 任务验收质量门禁 🔴

**一句话**：独立校验 task-executor 的所有产出，发现遗漏的单测、失败的用例和缺失的文件，给出量化的质量门禁结论。

**它检查什么**（逐任务 6 项）：
```
 EX 执行状态 → 是否真正完成（不只看 state.json 报告的状态）
 FE 产物文件 → 代码文件是否存在且非空
 FN 函数/接口 → 关键函数签名是否实际写入了代码
 TR 测试记录 → tester_report.md 中是否有该任务的测试条目
 TP 测试通过 → 所有单测用例是否全部绿灯
 CV 覆盖率   → 实际覆盖率是否 ≥ 任务定义的目标值
```

**决策点**：
- ✅ **质量门禁 PASSED** → 所有任务验收通过 → 进入阶段⑨
- ⚠️ **PASSED_WITH_WARNINGS** → 覆盖率未达标（可继续，需关注）→ 进入阶段⑨
- ❌ **FAILED** → 存在未完成/单测失败任务 → **必须修复，重新执行对应任务后再次验收**

**输出**：`task_verify_report.md`（含每个 FAIL 任务的修复建议）→ 质量门禁通过后进入阶段⑨

---

### 阶段⑨ `e2e-generator` — E2E 测试用例生成

**一句话**：git push 后，根据 API 契约生成可执行的端到端测试用例，与当前 Commit 绑定。

**前置条件**：代码已 `git push` 到远程分支（强制校验）

**输入**：
- `prd.md` 中的验收场景（Given-When-Then）
- `tech_design_final.lock.md` 中的 API/RPC 契约

**输出**：YAML 格式 E2E 测试用例（含 git_commit 签名）→ 进入阶段⑩

---

### 阶段⑩ `e2e-executor` — E2E 测试用例执行

**一句话**：执行测试用例，采集代码覆盖率，生成带版本追溯的测试报告。

**支持多次执行**：
- 同一需求可在不同 branch 上多次执行，按 `branch + timestamp` 独立存档
- 用 `e2e-compare` 命令对比不同 branch 的测试报告，追踪质量变化

**覆盖率支持**：
- Java → JaCoCo
- Python → coverage.py

**输出**：测试报告（含 Git 信息、需求追溯、覆盖率、执行结果）→ 进入阶段⑬

---

### 阶段⑬ `delivery-archive` — 交付与归档

**一句话**：提交代码、创建 PR、归档知识库，形成闭环。

**做4件事**：
1. **预检** — Lint / Secret Scan / 类型检查
2. **规范提交** — Conventional Commits 格式（`feat(refund): add order refund`）
3. **创建 PR** — PR Body 包含 MRD/PRD 摘要 + 技术设计关联 + E2E 测试结果
4. **回写知识库** — 本次所有产物归档，更新索引

**完成后**：🎉 等待人工 Code Review，整个 Pipeline 闭环。

---

### 问题复盘 `cause-review` — 随时可触发 🟠

**一句话**：线上出了问题，用 5Why 把根因找出来，决定是修 Bug 还是补需求。

**你输入**：错误堆栈、日志、用户反馈，例如：
> "退款申请成功，但3天后钱未到账，日志报 PaymentClientTimeoutException"

**AI 做了什么**：
```
① 解析输入 — 识别模块（RefundService）、操作（退款）、错误性质（超时）
        ↓
② 检索知识库 — 找 code_blocks、contracts、ADR、需求文档
        ↓
③ 定位代码 — 从堆栈找到文件行号，追溯调用链
        ↓
④ 5Why 分析 — 每层必须有证据，追问到可干预的根本原因
        ↓
⑤ 背景回溯 — 找到当时为什么这样设计（ADR/PRD）
        ↓
⑥ 分类 + 等你决定 — "是 Bug？是欠了个需求？还是技术债？"
        ↓
⑦ 生成复盘文档
        ↓
⑧ 你说"复盘归档" → 存入 .aisdd/review/
```

---

### 关键决策分支汇总

| 阶段 | 决策点 | 条件 | 下一步 |
|------|--------|------|--------|
| ③ mrd-generator | 用户确认？ | 确认 / 修改 | 确认 → ④ / 修改 → 回③澄清 |
| ④ mrd-review | 评审分数？ | ≥ 8 / < 8 | 通过 → ⑤ / 重评或回③ |
| ⑥ tech-review | 评审分数？ | ≥ 8 / < 8 | 通过 → ⑦ / 重评或回⑤ |
| ⑦ task-planner | 循环依赖？ | 有 / 无 | 有 → 回⑤调整 / 无 → ⑧ |
| ⑧ task-executor | 执行结果？ | 成功 / 失败 | 成功 → ⑧.5 / 断点续跑或回⑦ |
| ⑧.5 task-verify | 质量门禁？ | PASSED / FAILED | PASSED → ⑨ / FAILED → 修复后重新验收 |
| ⑨ e2e-generator | git push？ | 已推送 / 未推送 | 已推送 → 生成用例 / 未推送 → 先 push |
| 🔄 cause-review | 问题分类？ | Bug / 需求 / 暂不处理 | cause-fix / cause-feature / 记录 |

---

### 完整使用示例

假设你要做一个**订单退款功能**：

```bash
# Step 0: 安装 Skills（只需一次）
cd /your/order-project
ai-sdd init

# Step 1: 在 AI 助手中依次执行：
#
#   你: "帮我执行 knowledge-init，这是一个 Go 语言的电商订单系统"
#   AI: [扫描代码库，提取架构信息...]
#   AI: "知识库构建完成，共索引 47 个代码块"
#
#   你: "我需要一个订单退款功能，用户可以在下单后7天内申请退款"
#   AI: "好的，我需要澄清几个问题（需求澄清 mrd-generator）:"
#   AI: "1. 退款方式是原路返回吗？2. 超过7天怎么处理？..."
#   你: [逐一回答]
#   AI: "MRD 已生成，请确认：[显示 MRD 要点]"
#   你: "mrd-confirm"
#   AI: [自动触发 mrd-review，React + CoT 四角色推理...]
#   AI: "MRD 评审通过，评分 8.5/10，PRD 已生成"
#   AI: [自动生成技术设计...]
#   AI: [自动触发技术评审...]
#   AI: "技术评审通过，评分 8.2/10"
#   AI: [拆分为 12 个任务...]
#   AI: [并行执行任务...]
#   AI: "11/12 完成，T07 失败（库存扣减接口签名不匹配）"
#   你: "继续" （或手动修复后说继续）
#   AI: [断点续跑 T07... 全部完成]
#   AI: "请先 git push 后再执行 e2e-generator"
#   你: [git push]
#   AI: [生成 E2E 测试用例（绑定 Commit）...]
#   AI: [执行 E2E 测试，采集 JaCoCo 覆盖率...]
#   AI: "测试报告已生成，覆盖率 82.3%，详见 runs/feature-refund/20260424_143022/"
#   AI: [创建 PR + 归档知识库]
#   AI: "✅ 交付完成，PR 链接: https://github.com/.../pull/42"
```

---

## 五、裁剪与灵活运用

不是每次都需要走完全部阶段。根据场景选择合适的流程：

### 5.1 推荐裁剪方案

| 场景 | 推荐流程 | 说明 |
|------|---------|------|
| **完整功能开发** | ①→②→③→④→⑤→⑥→⑦→⑧→⑧.5→⑨→⑩→⑬ | 全流程，适合重要功能 |
| **小改动 / Bug修复** | ③→④→⑦→⑧→⑧.5→⑩→⑬ | 跳过知识库和技术设计 |}]}
| **只要 MRD** | ②→③ | 只做需求澄清，用于需求对齐 |
| **只要 PRD** | ②→③→④ | 含 MRD 评审生成 PRD，用于技术启动 |
| **已有 PRD 直接开发** | ⑤→⑥→⑦→⑧→⑨→⑩→⑬ | PRD 已确定，从设计开始 |
| **探索性 / 原型** | ③→⑦→⑧ | 轻量模式，不做正式评审 |
| **纯重构** | ②→⑦→⑧→⑪→⑬ | 基于知识库理解代码后直接动手 |
| **合并前代码评审** | ⑪（`git-diff-review`） | 合并前对分支变更做深度评审 |
| **GitHub PR 评审** | ⑫（`pr-review`） | 评审并直接提交 Review Comments 到 PR |
| **线上问题复盘** | 🔄 `cause-review` | 随时触发，不影响主流程 |

### 5.2 配置跳过 Skill

在 `.aisdd/config.yaml` 中设置：

```yaml
pipeline:
  skip_skills:
    - e2e-executor         # 不需要执行端到端测试
    - tech-review   # 内部工具跳过技术评审
```

---

## 六、补充与扩展说明

### 1. 人工介入点 (Human-in-the-loop)
- **MRD/PRD 评审循环超过 5 次**：发送通知，等待用户在草稿文档上直接批注。
- **技术方案涉及核心表结构变更**：暂停流程，请求人工确认 DBA 审核意见。
- **任务执行时发现无法修复的代码冲突**：提示用户手动解决冲突后回复"继续"。
- **复盘分析后问题分类不确定**：向用户展示分析结果，等待人工决策。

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

AI 编排器读取此配置后将自动跳过对应步骤，并输出提示："⚠️ 根据配置已跳过 E2E 测试生成。"

---

## 七、多场景执行流程图

### 场景一：完整功能开发流程

```mermaid
flowchart TD
    A(["🚀 开始"]) --> B["① init\n项目初始化"]
    B --> C["② knowledge-init\n构建知识库"]
    C --> D["③ mrd-generator\n需求澄清与 MRD 生成"]
    D --> D1{"用户确认?"}
    D1 -- "修改" --> D
    D1 -- "mrd-confirm ✅" --> E["④ mrd-review\nMRD 评审 + PRD 生成\nReact + CoT 四角色"]
    E --> E1{"评分 ≥ 8?"}
    E1 -- "< 8 自动修订" --> E
    E1 -- "≥ 8 ✅" --> F["⑤ tech-generate\n技术设计生成"]
    F --> G["⑥ tech-review\n技术评审\n架构师+DBA+安全+SRE"]
    G --> G1{"评分 ≥ 8?"}
    G1 -- "< 8 自动修订" --> G
    G1 -- "≥ 8 ✅" --> H["⑦ task-planner\n任务拆分 DAG"]
    H --> I["⑧ task-executor\n并行 TDD 执行"]
    I --> I1{"执行结果?"}
    I1 -- "失败 断点续跑" --> I
    I1 -- "全部通过 ✅" --> IV["⑧.5 task-verify\n任务验收质量门禁"]
    IV --> IV1{"质量门禁?"}  
    IV1 -- "FAILED 修复重跑" --> I
    IV1 -- "PASSED ✅" --> J["git push"]
    J --> K["⑨ e2e-generator\nE2E 用例生成\n绑定 Commit 签名"]
    K --> L["⑩ e2e-executor\n用例执行 + 覆盖率采集\nJaCoCo / coverage.py"]
    L --> M["⑬ delivery-archive\n提交 + 创建 PR + 归档知识库"]
    M --> N(["🎉 交付完成"])

    style A fill:#4CAF50,color:#fff
    style N fill:#4CAF50,color:#fff
    style E1 fill:#FF9800,color:#fff
    style G1 fill:#FF9800,color:#fff
    style D1 fill:#FF9800,color:#fff
    style I1 fill:#FF9800,color:#fff
    style IV1 fill:#FF9800,color:#fff
```

---

### 场景二：小改动 / Bug 修复流程

```mermaid
flowchart TD
    A(["🐛 Bug 修复开始"]) --> B["③ mrd-generator\n（可选）澄清 Bug 修复范围"]
    B --> C["⑦ task-planner\n直接拆解修复任务"]
    C --> D["⑧ task-executor\nTDD 修复实现"]
    D --> D1{"修复完成?"}
    D1 -- "失败 续跑" --> D
    D1 -- "通过 ✅" --> D2["⑧.5 task-verify\n任务验收"]
    D2 --> D3{"质量门禁?"}  
    D3 -- "FAILED 续跑" --> D
    D3 -- "PASSED ✅" --> E["⑪ git-diff-review\n分支 Diff 评审"]
    E --> F["git push + e2e-executor\n回归测试验证"]
    F --> G["⑬ delivery-archive\n提交 + PR"]
    G --> H(["✅ 修复完成"])

    style A fill:#F44336,color:#fff
    style H fill:#4CAF50,color:#fff
    style D1 fill:#FF9800,color:#fff
    style D3 fill:#FF9800,color:#fff
```

---

### 场景三：问题复盘流程

```mermaid
flowchart TD
    A(["⚠️ 线上问题触发"]) --> B["📥 cause-start\n接收错误堆栈 / 日志 / 用户反馈"]
    B --> C["Phase 1: 知识库关联\n检索 code_blocks / contracts / ADR"]
    C --> D["Phase 2: 代码定位\n堆栈 → 文件行号 → 调用链"]
    D --> E["Phase 3: 5Why 根因分析\n每层必须有代码/文档证据"]
    E --> F["Phase 4: 需求背景回溯\n回溯 PRD/MRD 和 ADR 设计决策"]
    F --> G["Phase 5: cause-classify\n问题分类"]
    G --> H{"分类结果?"}
    H -- "🐛 Bug" --> I["cause-fix\n生成 Bug Fix 子任务\n→ task-planner"]
    H -- "🆕 未实现需求 / 技术债" --> J["cause-feature\n生成需求子任务\n→ mrd-generator"]
    H -- "⏸️ 暂不处理" --> K["标记 DEFERRED"]
    I --> L["Phase 6: 生成复盘文档\n使用 cause-review-template"]
    J --> L
    K --> L
    L --> M["⏸️ 等待归档指令"]
    M -- "cause-archive" --> N["Phase 7: 归档\n.aisdd/review/RETRO-{date}-{slug}.md"]
    N --> O(["📄 复盘归档完成"])

    style A fill:#FF5722,color:#fff
    style O fill:#4CAF50,color:#fff
    style H fill:#FF9800,color:#fff
    style E fill:#9C27B0,color:#fff
```

---

### 场景四：E2E 多版本执行与对比流程

```mermaid
flowchart TD
    A(["📋 同一需求 session"]) --> B["feature/xxx 分支\n第一轮冒烟测试"]
    B --> B1["git push"]
    B1 --> B2["e2e-executor\nruns/feature-xxx/timestamp-1/"]
    B2 --> B3{"测试通过?"}
    B3 -- "存在失败" --> C["修复问题\n提交新 Commit"]
    C --> C1["git push"]
    C1 --> C2["e2e-executor\nruns/feature-xxx/timestamp-2/\n第二轮回归"]
    C2 --> D["PR 合并到 release/1.0"]
    B3 -- "全部通过" --> D
    D --> D1["e2e-executor\nruns/release-1.0/timestamp-3/\n发布前验收测试"]
    D1 --> E["e2e-compare\n对比三次执行报告\n覆盖率趋势 / 性能变化"]
    E --> F(["📊 多版本报告对比完成"])

    style A fill:#2196F3,color:#fff
    style F fill:#4CAF50,color:#fff
    style B3 fill:#FF9800,color:#fff
    style E fill:#9C27B0,color:#fff
```

---

### 场景五：纯需求澄清与文档产出流程

```mermaid
flowchart TD
    A(["💡 需求对齐开始"]) --> B["② knowledge-init\n加载业务上下文"]
    B --> C["③ mrd-generator\nmrd-generate 启动澄清"]
    C --> D["多轮交互澄清\n功能范围 / 用户角色\n业务规则 / 上下游影响"]
    D --> E["Mermaid 可视化\n业务流程图 + 用户旅程图"]
    E --> F["生成 mrd_draft.md"]
    F --> G{"用户确认?"}
    G -- "修改" --> D
    G -- "mrd-confirm ✅" --> H["锁定 mrd_final.lock.md"]
    H --> I["④ mrd-review\nReact + CoT 生成 PRD"]
    I --> J["生成 prd.md\n接口时序图 + 错误码设计\n+ MRD 溯源章节"]
    J --> K(["📝 需求文档完成\n可交由开发团队评审"])

    style A fill:#607D8B,color:#fff
    style K fill:#4CAF50,color:#fff
    style G fill:#FF9800,color:#fff
    style D fill:#2196F3,color:#fff
```

---

### 场景六：代码评审流程（双模式）

```mermaid
flowchart TD
    A(["🔍 代码评审触发"]) --> B{"评审类型?"}
    B -- "本地分支 Diff" --> C["⑪ git-diff-review\ngit diff current → master"]
    B -- "GitHub PR" --> D["⑫ pr-review\ngh pr view + gh pr diff"]
    
    C --> C1["语义搜索\n加载变更文件上下文"]
    D --> D1["语义搜索\n加载变更文件上下文"]
    
    C1 --> E["多维度评审\n架构一致性 / 代码质量\n安全风险 / 业务逻辑"]
    D1 --> E
    
    E --> F["生成 P0/P1/P2\n优先级建议清单"]
    F --> G{"提交方式?"}
    G -- "git-diff-review" --> H["输出本地 Markdown 报告"]
    G -- "pr-review" --> I["gh api 批量提交\nReview Comments 到 GitHub PR"]
    
    H --> J(["📋 评审完成"])
    I --> J

    style A fill:#795548,color:#fff
    style J fill:#4CAF50,color:#fff
    style B fill:#FF9800,color:#fff
    style G fill:#FF9800,color:#fff
```

---

## 八、与 OpenSpec / Spec Kit 的对比

> OpenSpec（[@fission-ai/openspec](https://github.com/Fission-AI/OpenSpec)）和 Spec Kit（[github/spec-kit](https://github.com/github/spec-kit)）是目前社区最活跃的两款规范驱动开发（SDD）工具。本章从定位差异、核心功能、优劣势和使用场景四个维度，说明 **ai-sdd** 与它们的异同。

---

### 8.1 三者定位一览

| 维度 | ai-sdd | OpenSpec | Spec Kit |
|------|--------|----------|----------|
| **所属** | 美团内部孵化，开源 | Fission-AI（独立团队） | GitHub 官方 |
| **核心定位** | **企业级 AI 编程全流程规范**，从需求到交付的端到端质量保障 | AI 助手的**轻量规范增强层**，棕地迭代友好 | **方法论工具包**，将规范作为软件第一公民 |
| **核心创新** | MRD→PRD→技术设计三层解耦 + React+CoT 多角色评审 + 原子任务并行执行 | **Delta Spec**（增量规范，只描述变化部分） | **Constitution 宪法体系**（全局约束所有 AI 行为） |
| **实现语言** | Markdown Skill（无运行时依赖） | TypeScript（Node.js 20+） | Python（uv 管理） |
| **安装方式** | `ai-sdd init`（注入 Skill 文件） | `npm install -g @fission-ai/openspec` | `uv tool install specify-cli` |
| **流程风格** | 阶段化、有质量门禁，可裁剪 | 流动非线性，随时可修改任意产物 | 阶段化、有序，步骤清晰 |
| **社区规模** | 美团内部使用 | ~42,000 Stars，中等社区 | ~90,000 Stars，GitHub 官方背书 |

---

### 8.2 功能对比

#### 规范生产能力

| 功能 | ai-sdd | OpenSpec | Spec Kit |
|------|:------:|:--------:|:--------:|
| 多轮交互式需求澄清 | ✅ `mrd-generator` | ⚠️ `explore` 命令（轻量） | ⚠️ `clarify` 命令（局部澄清） |
| MRD 需求文档 | ✅ | ❌ | ❌ |
| PRD 产品需求文档 | ✅ `mrd-review` 自动生成 | ⚠️ 含在 `specs.md` 中 | ✅ `spec.md`（用户故事格式） |
| 技术调研文档 | ⚠️ 含在技术设计中 | ⚠️ 含在 `design.md` 中 | ✅ 独立 `research.md` |
| 数据模型文档 | ✅ DDL 含在技术设计中 | ⚠️ 含在 `design.md` 中 | ✅ 独立 `data-model.md` |
| API 契约文档 | ✅ 含在技术设计中 | ⚠️ 含在 `specs/` 中 | ✅ 独立 `contracts/` 目录 |
| 全局宪法约束 | ✅ `constitution` Skill | ❌ 无 | ✅ `constitution.md` |
| 增量/Delta 规范 | ❌ 全量文档 | ✅ Delta Spec（唯一设计） | ❌ 全量规范 |

#### 评审与质量保障

| 功能 | ai-sdd | OpenSpec | Spec Kit |
|------|:------:|:--------:|:--------:|
| 多角色 AI 评审（React+CoT） | ✅ BA/架构师/QA/PM 四角色 | ❌ | ❌ |
| 量化评审评分（≥8分门禁） | ✅ | ❌ | ⚠️ `analyze` 命令（质性评估） |
| 三维验证（完整性/正确性/一致性） | ⚠️ 含在评审中 | ✅ `/opsx:verify` | ❌ |
| 任务执行后独立验收 | ✅ `task-verify`（6项检查） | ❌ | ❌ |
| 循环依赖检测 | ✅ tech-review | ❌ | ❌ |

#### 任务执行与代码生成

| 功能 | ai-sdd | OpenSpec | Spec Kit |
|------|:------:|:--------:|:--------:|
| 原子化任务拆分 DAG | ✅ `task-planner` | ✅ `tasks.md`（含并行标记） | ✅ `tasks.md`（`[P]`并行标记） |
| 并行子 Agent 执行 | ✅ `task-executor`（DAG 调度） | ⚠️ AI 工具自行决定 | ⚠️ AI 工具自行决定 |
| TDD 红绿重构闭环 | ✅ 内置 | ❌ | ❌ |
| 断点续跑 | ✅ `task_state.json` | ⚠️ 依赖 AI 工具 | ⚠️ 依赖 AI 工具 |
| 上下文隔离（ContextResolver） | ✅ 每任务精准加载 | ❌ | ❌ |

#### 测试与交付

| 功能 | ai-sdd | OpenSpec | Spec Kit |
|------|:------:|:--------:|:--------:|
| E2E 测试用例生成 | ✅ `e2e-generator`（Commit 签名绑定） | ❌ | ❌ |
| E2E 多版本执行与对比 | ✅ `e2e-executor` + `e2e-compare` | ❌ | ❌ |
| 代码覆盖率采集 | ✅ JaCoCo / coverage.py | ❌ | ❌ |
| 分支 Diff 代码评审 | ✅ `git-diff-review` | ❌ | ❌ |
| GitHub PR 自动评审 | ✅ `pr-review` | ❌ | ❌ |
| 知识库沉淀与索引 | ✅ `knowledge-init` + `delivery-archive` | ⚠️ Archive 机制（规范历史） | ⚠️ 依赖 Git 历史 |
| 5Why 根因复盘 | ✅ `cause-review` | ❌ | ❌ |

---

### 8.3 优势与局限

#### ai-sdd

**优势**：
- **全流程端到端**：从一句话需求到代码提交、E2E 测试、知识库归档，覆盖整个研发生命周期，是三者中覆盖范围最广的
- **多角色 React+CoT 评审**：MRD、PRD、技术设计均有 BA/架构师/QA/PM 四角色量化评审，文档质量有数据保障
- **独立质量门禁**：`task-verify` 以外部视角逐任务校验，不依赖执行者自报
- **TDD 内置**：代码生成强制红绿重构，测试覆盖率有机制保障
- **企业级功能**：E2E 多版本管理、代码覆盖率、PR 评审、5Why 复盘等在其他工具中均无内置支持
- **无运行时依赖**：纯 Markdown Skill 方式注入，不引入额外包依赖

**局限**：
- **流程较重**：完整流程 13 个阶段，适合中大型功能；小改动需要手动裁剪
- **不支持 Delta 增量规范**：对已有大型项目的渐进式引入不如 OpenSpec 灵活
- **无可视化 Dashboard**：不像 OpenSpec 提供 `openspec view` 本地仪表板
- **生态尚在建设中**：无类似 Spec Kit 的 40+ 社区扩展或第三方系统集成

---

#### OpenSpec

**优势**：
- **棕地项目首选**：Delta Spec 机制专为渐进式迭代设计，新旧规范无缝共存
- **最低仪式感**：core 路径只需 3 步（`propose` → `apply` → `archive`），5 分钟上手
- **并发开发无冲突**：多个功能分支同时修改规范，Delta 机制天然隔离
- **最广 AI 工具支持**：官方支持 25+ AI 工具（Claude、Cursor、Copilot、Gemini CLI 等）
- **可视化 Dashboard**：`openspec view` 提供本地交互式变更管理界面
- **Schema 自定义**：可完全自定义产物依赖图和工作流步骤

**局限**：
- **无多角色评审**：没有质量门禁机制，文档质量依赖个人能力
- **无全局约束层**：多人协作时无法统一约束 AI 行为
- **技术文档不够细分**：调研、数据模型、API 契约都合并在 `design.md` 中
- **不覆盖测试与交付**：E2E 测试、覆盖率采集、PR 评审等均不支持

---

#### Spec Kit

**优势**：
- **GitHub 官方背书**：90,000+ Stars，行业认可度最高，学术可引用
- **Constitution 体系**：团队级 AI 行为约束，确保多人协作下 AI 生成内容一致
- **文档最完整**：技术调研、数据模型、API 契约各有独立文档，分类清晰
- **最丰富的扩展生态**：40+ 社区扩展，覆盖 Jira、Azure DevOps、Confluence 等企业工具集成
- **绿地项目体验极佳**：15 分钟内完成一个完整特性的规范与实施规划

**局限**：
- **绿地场景才发挥最大价值**：对棕地项目的渐进式改造不如 OpenSpec 自然
- **无多角色评审机制**：`analyze` 命令是质性建议，没有量化评分和循环修订
- **不覆盖测试与交付**：E2E 测试、代码覆盖率、PR 评审等均不支持
- **归档依赖 Git 历史**：无独立 archive 机制，规范历史不如 OpenSpec 独立可查

---

### 8.4 使用场景推荐

| 场景 | 推荐工具 | 理由 |
|------|---------|------|
| **企业级功能开发，要求全流程质量可审计** | ✅ **ai-sdd** | 端到端覆盖，多角色评审 + 独立质量门禁 + E2E 测试 |
| **已有大型项目，希望渐进式引入规范** | ✅ **OpenSpec** | Delta Spec 机制，棕地友好，低仪式感 |
| **从零启动新项目，重视规范体系建设** | ✅ **Spec Kit** | 绿地场景最优体验，Constitution 体系，文档最完整 |
| **小型项目 / 个人开发，快速上手** | ✅ **OpenSpec** | 3 步完成，最低摩擦 |
| **深度使用 GitHub 生态（Copilot + Actions）** | ✅ **Spec Kit** | 官方最深度集成 |
| **同时使用多种 AI 工具（25+ 工具混用）** | ✅ **OpenSpec** | 最广 AI 工具覆盖 |
| **团队需要统一约束 AI 生成内容** | ✅ **Spec Kit** 或 **ai-sdd** | 均有全局宪法约束层 |
| **重视 E2E 测试与代码覆盖率** | ✅ **ai-sdd** | 唯一内置 E2E 生成/执行与覆盖率采集 |
| **线上问题复盘与根因分析** | ✅ **ai-sdd** | 唯一内置 5Why 复盘 + 知识库联动 |
| **需要 Jira/Azure DevOps 等外部系统集成** | ✅ **Spec Kit** | 40+ 社区扩展覆盖主流企业工具 |

---

### 8.5 组合使用策略

三个工具并不互斥，可以根据团队实际情况组合使用：

**策略 A：ai-sdd 主导 + OpenSpec 棕地补充**  
在主流程中使用 ai-sdd 全流程，对于小范围的存量代码改造，用 OpenSpec 的 Delta Spec 做轻量变更，不必每次走完 13 个阶段。

**策略 B：Spec Kit 宪法 + ai-sdd 执行**  
用 Spec Kit 的 Constitution 体系建立团队 AI 行为规范，日常开发流程采用 ai-sdd；Spec Kit 的 40+ 社区扩展补充企业工具集成能力。

**策略 C：三者互补分工**  
- 新功能完整开发 → **ai-sdd** 全流程（MRD→PRD→设计→编码→测试→交付）
- 已有功能小迭代 → **OpenSpec** 轻量增量（propose→apply→archive）
- 团队 AI 行为规范 → **Spec Kit** Constitution 体系

---

## 九、总结

这套 Skill 集合规范将 AI 编程从"聊天式辅助"升级为 **"可审计、可重复、高质量的企业级软件生产线"**。核心亮点包括：

- **MRD → PRD → 技术设计三层解耦**：通过 `mrd-generator` → `mrd-review` → `tech-generate` 的链式流程，保证从业务目标到技术实现的完整推理链和双向追溯。
- **React + CoT 多角色推理**：`mrd-review` 和 `tech-review` 引入 BA、架构师、QA、PM 四角色，通过链式推理代替直觉判断，保证文档质量。
- **原子化任务与隔离上下文**：解决了大型项目 AI 幻觉和 Token 超限问题。
- **量化评审卡与 React 循环**：用数据和逻辑代替"感觉"来保证文档质量。
- **双模知识库与索引化**：让 AI 像熟悉代码的老员工一样精准检索信息。
- **断点续跑与并行执行**：长耗时任务不怕中断，无依赖任务并行提速。
- **独立验收质量门禁**：`task-verify` 以独立外部视角逐任务校验执行完成度、单测运行及覆盖率，杜绝“执行者自我声明通过”的风险，确保 E2E 测试和交付基于真实可靠的代码产出。
- **E2E 多版本管理**：同一需求按 `branch + timestamp` 独立存档，`e2e-compare` 支持跨版本质量对比。
- **5Why 复盘闭环**：`cause-review` Skill 将问题从表象追溯到根因，与知识库和代码库联动，形成"问题 → 分析 → 修复/立项 → 归档"的完整闭环。
- **双向追溯**：从 MRD 需求到代码实现，每一步都可正向追踪、逆向定位。

如需具体的 Prompt 模板（如主 Agent 的任务拆分 Prompt）或 ContextResolver 的代码实现示例，我可进一步提供。