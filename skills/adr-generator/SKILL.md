---
skillId: adr-generator
name: ADR 架构决策记录生成
version: 1.0.0
description: 从已确认的技术设计文档（tech_design_final.lock.md）中识别并提取高影响度、难以逆转的关键架构决策，生成标准 ADR（Architecture Decision Records）文档。ADR 记录"为什么做此选择"，防止架构决策知识流失。在 delivery-and-archive 归档时自动写入知识库。
trigger:
  - tech-design-review 通过后（tech_design_final.lock.md 生成时）自动触发
  - 用户手动执行 adr-generate
dependencies:
  - tech-design-review
  - constitution
output:
  - .aisdd/workspaces/adr/ADR-{NNN}-{slug}.md（一个决策一个文件）
  - .aisdd/workspaces/session_xxx/adr/adr_index.json（本次生成的 ADR 索引）
tags: [adr, architecture, decision, knowledge, traceability, governance]
---

# ADR 架构决策记录生成 Skill

## 概述

ADR（Architecture Decision Records，架构决策记录）Skill 负责从已评审通过的技术设计文档中**识别关键架构决策**，并将它们格式化为标准 ADR 文档。ADR 是项目的"设计日记"，回答"当初为什么这么做"的问题，防止知识随人员流动而流失。

> **核心理念**：ADR 并非记录每一个技术细节，而只记录那些"**如果不记录下来，未来团队会纳闷当初为什么这么做**"的重大决策。

### 两阶段操作模型

ADR 的生命周期分为两个明确阶段，对应两个命令：

```
adr-generate                          adr-commit
──────────────                        ─────────────────────────
识别决策 → 生成草案                    用户审阅 → 提交生效

.aisdd/adr/init/                      .aisdd/adr/commit/
  ADR-001-xxx.md  (status: init)  →    ADR-001-xxx.md  (status: commit)
  ADR-002-xxx.md  (status: init)  →    ADR-002-xxx.md  (status: commit)
                                       ↓
                              作为后续技术设计的架构约束
```

| 命令 | 触发时机 | 输出目录 | 状态 | 作用 |
|------|---------|---------|------|------|
| `adr-generate` | tech-design-review 通过后，或手动触发 | `.aisdd/adr/init/` | `init` | 生成 ADR 草案，待人工审阅 |
| `adr-commit` | 用户审阅通过后手动执行 | `.aisdd/adr/commit/` | `commit` | 将草案提交为生效约束 |

> **关键规则**：只有 `commit` 状态的 ADR（位于 `.aisdd/adr/commit/`）才会被 `tech-design-generate` 作为架构约束读取。`init` 状态的草案不产生约束效力。

### 目录结构

```
.aisdd/adr/
├── init/                         # 草案区（adr-generate 输出）
│   ├── ADR-001-{slug}.md         # status: init
│   └── ADR-002-{slug}.md         # status: init
├── commit/                       # 生效区（adr-commit 输出）
│   ├── ADR-001-{slug}.md         # status: commit（已生效，作为约束）
│   └── ADR-002-{slug}.md         # status: commit
└── adr_index.json                # 全量索引（含 init/commit 两种状态）
```

### ADR 的三个核心要素

```
┌─────────────────────────────────────────────────────┐
│                     ADR 文档                         │
│                                                     │
│  Context（背景）  →  Decision（决策）  →  Consequences（后果）│
│  为什么需要做决策     选择了什么方案      决策带来的影响       │
└─────────────────────────────────────────────────────┘
```

---

## 何时生成 ADR

ADR 仅在以下情形下生成，**不对普通代码实现决策生成 ADR**：

| 情形 | 示例 | 是否生成 ADR |
|------|------|------------|
| 技术栈选型 | 选择 PostgreSQL vs MongoDB | ✅ 是 |
| 重大架构变更 | 从单体拆分为微服务 | ✅ 是 |
| 难以逆转的决定 | 确定消息队列通信模式 | ✅ 是 |
| 影响质量属性的决策 | 引入 Redis 缓存以满足性能需求 | ✅ 是 |
| 安全架构决策 | 采用 JWT 而非 Session 认证 | ✅ 是 |
| 外部系统集成方式 | 选择 REST 还是 gRPC 对接下游 | ✅ 是 |
| 普通实现细节 | 某个方法用 for 循环还是 stream | ❌ 否 |
| 内部代码结构 | 某个类的命名 | ❌ 否 |
| 可随时调整的配置 | 超时时间设置为 3s | ❌ 否 |

---

## 执行流程

### Phase 0: Constitution 合规检查（前置步骤）

```yaml
检查路径: .aisdd/Constitution.md
如果不存在:
  - 发出警告: "⚠️ 未找到项目宪法文档，ADR 生成将跳过宪法一致性检查。"
  - 继续执行（Constitution 不为 ADR 生成的阻塞项）
如果存在:
  - 加载宪法：提取第二章技术架构宪法条款，用于验证 ADR 决策是否与宪法一致
  - 如 ADR 中记录的决策与宪法存在冲突，在 ADR 中标注 ⚠️ 宪法差异
```

---

### Phase 1: 读取并理解技术设计文档

读取以下输入文件，深度理解技术方案：

```yaml
必须读取:
  - .aisdd/workspaces/session_xxx/tech_design_final.lock.md  # 已评审确认的技术设计
  - .aisdd/workspaces/session_xxx/review_reports/tech_review.json  # 评审报告（含讨论记录）
可选读取:
  - .aisdd/workspaces/session_xxx/prd_final.lock.md   # PRD（理解业务背景）
  - .aisdd/adr/commit/*.md                            # 已生效 ADR（避免重复，了解历史决策）
  - .aisdd/adr/init/*.md                              # 待确认草案（避免编号冲突）
  - .aisdd/Constitution.md                            # 宪法（技术架构约束）
```

> **重要**：只读取 `tech_design_final.lock.md`（已确认状态），**不读取**草稿文件 `tech_design_draft.md`。

---

### Phase 2: 决策识别与筛选

#### 2.1 识别候选决策

从技术设计文档中扫描以下类型的内容，识别候选 ADR：

```
候选决策识别规则：

✅ 出现以下信号词的段落 → 候选 ADR：
  - "选择 X 而非 Y"、"采用 X 方案"、"决定使用 X"
  - "经过对比..."、"综合考虑..."、"权衡后..."
  - "备选方案包括..."、"方案 A vs 方案 B"
  - 技术栈声明段落（语言、框架、数据库、中间件等）
  - 架构模式选择（微服务/单体/事件驱动/CQRS 等）
  - 外部系统集成方式描述
  - 安全机制选型（认证方式、加密策略等）
  - 数据存储策略（分库分表、读写分离、缓存策略等）

❌ 以下内容不生成 ADR：
  - 具体的函数实现逻辑
  - 日志格式配置
  - 代码注释风格
  - 可通过配置随时更改的参数
```

#### 2.2 高影响度筛选

对每个候选决策，评估其 ADR 价值：

| 评估维度 | 低价值（跳过） | 高价值（生成 ADR） |
|---------|--------------|-----------------|
| 可逆性 | 随时可改，成本低 | 难以逆转，成本高 |
| 影响范围 | 仅影响单个模块 | 影响多个系统/团队 |
| 替代方案明确度 | 无明确备选方案 | 有多个备选方案经过对比 |
| 长期影响 | 短期临时方案 | 长期影响系统架构 |

> **原则**：宁可少生成，不乱生成。模糊的决策宁可不生成，等用户补充后再确认。

#### 2.3 与已有 ADR 对比去重

```yaml
读取 .aisdd/adr/commit/ 目录下的已有生效 ADR：
  - 如新识别决策与已有 ADR 高度重叠 → 标记为 "更新已有 ADR" 而非新建
  - 如为新决策 → 分配新编号（基于 commit/ 目录中已有最大编号 + 1）
  - 维护全局编号序列，避免编号冲突
  - 同时检查 .aisdd/adr/init/ 目录，避免与待确认草案编号冲突
```

---

### Phase 3: ADR 文档生成

#### 3.1 ADR 标准模板

> **模板文件**：[templates/adr-template.md](./templates/adr-template.md)

每条 ADR 按模板文件生成，模板结构如下：

| 章节 | 内容职责 |
|------|---------|
| **YAML frontmatter** | `uuid`、`adr_id`、`status`、`confidence`、`deciders`、`tech_design_ref`、`prd_ref`、`supersedes` 等元数据 |
| **1. 背景 (Context)** | 要解决的问题、背景信息、技术债务、驱动力及限制条件 |
| **2. 决策 (Decision)** | 明确简短的决策陈述，使用肯定句（"我们将使用..."） |
| **3. 权衡/理由 (Rationale)** | 备选方案对比表格 + 选择此方案的核心理由列表 |
| **4. 影响 (Consequences)** | 正面影响、负面影响与代价、后续行动清单、宪法一致性检查 |
| **5. 相关决策 (Alternatives/Notes)** | 关联或冲突的旧 ADR、备选方案说明 |

生成每条 ADR 时，读取模板文件并填充占位符，**保留 YAML frontmatter** 中的 `confidence`、`tech_design_ref`、`prd_ref` 等自动化字段，以及 AI 来源提示块（`> 📋 **来源**...`）。

#### 3.2 文件命名与输出路径

```
输出路径: .aisdd/adr/init/ADR-{NNN}-{kebab-case-title}.md

命名规范:
  ADR-{NNN}-{kebab-case-title}.md

示例:
  ADR-001-select-postgresql-as-primary-database.md
  ADR-002-use-kafka-for-async-messaging.md
  ADR-003-adopt-jwt-authentication.md
```

> **路径说明**：`adr-generate` 生成的草案统一输出到 `.aisdd/adr/init/` 目录，状态为 `init`。用户审阅后通过 `adr-commit` 将其移动到 `.aisdd/adr/commit/` 目录，状态变为 `commit`。

---

### Phase 4: 用户确认与提交

> **两阶段操作**：adr-generate 输出草案至 `init/` 目录，用户审阅后通过 `adr-commit` 提交生效。

#### 4.1 adr-generate 输出确认提示

```
📋 ADR 草案生成完成，共识别 {N} 条架构决策：

┌─────────────────────────────────────────────────────────────────┐
│  ADR 预览（请审阅后执行 adr-commit 提交）                          │
├──────┬────────────────────────────────────┬──────────┬─────────┤
│ 编号  │ 标题                               │ 置信度    │ 操作建议 │
├──────┼────────────────────────────────────┼──────────┼─────────┤
│ADR-001│ {标题}                             │ high     │ 建议提交 │
│ADR-002│ {标题}                             │ medium   │ 需要补充 │
│ADR-003│ {标题}                             │ low      │ 请验证   │
└──────┴────────────────────────────────────┴──────────┴─────────┘

📁 草案位置: .aisdd/adr/init/

⚠️  以上 ADR 为草案状态（status: init），需要您：
  1. 审阅内容准确性（特别是"理由"和"后果"部分）
  2. 补充"决策者"（deciders）字段
  3. 删除不需要的 ADR 或合并重复项
  4. 审阅完成后执行以下命令提交生效：

   adr-commit --ids ADR-001,ADR-002   # 提交指定 ADR
   adr-commit --all                   # 提交全部草案
```

#### 4.2 adr-commit 操作流程

当用户执行 `adr-commit` 时：

```yaml
输入参数:
  --ids: 指定要提交的 ADR 编号列表（如 ADR-001,ADR-002）
  --all: 提交 init/ 目录下全部草案

执行步骤:
  1. 读取 .aisdd/adr/init/ 目录下待提交的 ADR 文件
  2. 校验:
     - 检查 deciders 字段是否已填写（警告但不阻塞）
     - 检查与 .aisdd/adr/commit/ 中已有 ADR 是否编号冲突
  3. 移动文件:
     - 将 ADR 文件从 init/ 移动到 commit/
     - 更新 YAML frontmatter 中的 status: init → status: commit
  4. 更新索引:
     - 更新 .aisdd/adr/adr_index.json，标记状态为 commit
  5. 输出确认:
     - 显示已提交的 ADR 列表
     - 提示："✅ ADR 已生效，后续技术设计将受此约束"
```

**输出示例**：

```
✅ ADR 提交成功

已生效 ADR:
  - ADR-001: 选择 PostgreSQL 作为主数据库
  - ADR-002: 使用 Kafka 进行异步消息通信

📁 生效位置: .aisdd/adr/commit/

⚠️ 这些决策将作为后续 tech-design-generate 的架构约束。
```

#### 4.3 状态说明

| 状态 | 含义 | 目录 | 是否生效 |
|------|------|------|---------|
| `init` | AI 生成的草案，待审阅 | `.aisdd/adr/init/` | ❌ 不生效，不产生约束 |
| `commit` | 已审阅并提交生效 | `.aisdd/adr/commit/` | ✅ 生效，作为架构约束 |
| `deprecated` | 决策已废弃但保留记录 | `.aisdd/adr/commit/` | ❌ 不再约束新设计 |
| `superseded` | 被新 ADR 替代 | `.aisdd/adr/commit/` | ❌ 由替代者生效 |

> **关键规则**：
> - 只有 `commit` 状态的 ADR 才会被 `tech-design-generate` 读取并作为约束
> - `init` 状态的草案可随时删除或修改，不影响现有技术设计
> - 废弃或替代 ADR 时，在原文件中更新 `status` 并添加 `supersedes`/`superseded_by` 字段

---

### Phase 5: 生成/更新 ADR 索引文件

```json
// .aisdd/adr/adr_index.json
{
  "version": "2.0",
  "updated_at": "{ISO timestamp}",
  "source": "tech_design_final.lock.md",
  "tech_design_ref": "TD-{timestamp}",
  "summary": {
    "init_count": 2,
    "commit_count": 3,
    "deprecated_count": 0
  },
  "adrs": [
    {
      "adr_id": "ADR-001",
      "title": "{标题}",
      "status": "commit",
      "confidence": "high",
      "location": "commit",
      "file": "ADR-001-{slug}.md",
      "decision_type": "tech-stack",
      "affects_constitution": false,
      "committed_at": "{ISO timestamp}"
    },
    {
      "adr_id": "ADR-002",
      "title": "{标题}",
      "status": "init",
      "confidence": "medium",
      "location": "init",
      "file": "ADR-002-{slug}.md",
      "decision_type": "architecture",
      "affects_constitution": null
    }
  ]
}
```

> **索引更新时机**：
> - `adr-generate` 执行后：新增 `status: init` 的条目
> - `adr-commit` 执行后：将对应条目 `status` 更新为 `commit`，`location` 更新为 `commit`
> - ADR 废弃/替代时：更新 `status` 为 `deprecated`/`superseded`

---

## 输出产物

| 产物 | 路径 | 说明 |
|------|------|------|
| ADR 草案文件 | `.aisdd/adr/init/ADR-{NNN}-*.md` | 草案区，status=init，待审阅 |
| ADR 生效文件 | `.aisdd/adr/commit/ADR-{NNN}-*.md` | 生效区，status=commit，作为架构约束 |
| ADR 索引 | `.aisdd/adr/adr_index.json` | 全量索引，含 init/commit 状态 |

> **与知识库的关系**：ADR 不再归档到 `.aisdd/knowledges/manual/adr/`，统一存放在 `.aisdd/adr/` 目录下。`commit` 目录即为生效的架构决策知识库。

---

## ADR 与宪法的关系

ADR 记录的是**已做的决策**（历史），Constitution.md 定义的是**当前生效的约束**（规范）。两者共同构成项目的架构知识体系：

```
Constitution.md           ADR-xxx.md
（约束现在与未来）          （记录过去的决策过程）
      ↑                         ↑
  演进规则                   决策依据
      └───────────────────────────┘
           互相参照，共同构成
           完整的架构治理体系
```

当 ADR 的决策结果与宪法条款一致时，说明宪法是对历史决策的规范化提炼。当存在差异时，需要人工判断：是宪法需要更新，还是 ADR 中记录了被后来推翻的决策。

---

## 相关 Skill

- **前置 Skill**:
  - [tech-design-review](../tech-design-review/SKILL.md) - 生成已确认的技术设计文档（触发 ADR 生成的来源）
- **下游 Skill**（受 ADR 约束）:
  - [tech-design-generate](../tech-design-generate/SKILL.md) - 读取 `.aisdd/adr/commit/` 下的生效 ADR 作为架构约束
- **关联 Skill**:
  - [constitution](../constitution/SKILL.md) - 项目宪法（ADR 决策应与宪法保持一致）
  - [kb-manager](../kb-manager/SKILL.md) - 知识库管理（ADR 索引可纳入知识库 INDEX.md）
