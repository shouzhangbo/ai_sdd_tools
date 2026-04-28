---
skillId: tech-generate
name: 技术文档生成
version: 3.4.0
description: 基于锁定的PRD和现有代码库上下文,先调用 tech-research skill 执行独立技术调研（生成含权威来源/代码示例/四维对比的调研报告），再生成三份独立技术设计文档（技术设计文档、API接口契约、数据模型设计文档）。强制要求完整入口清单、数据流/信息流图、技术与业务的映射关系、多方案对比分析（基于调研结论）、E-R图与类图、OpenAPI 3.1 规范接口文档、技术特性评估,确保技术文档与业务文档可双向追溯。技术设计必须遵循已生效的 ADR 架构决策约束。
trigger:
  - prd_final.lock.md 生成并通过评审后自动触发
  - 用户手动执行 tech-design
dependencies:
  - prd-review
  - knowledge-init
  - constitution
  - adr                   # commit 状态的 ADR 作为架构约束
  - tech-research          # 技术调研（步骤 1.5 委托给独立 Skill 执行）
output:
  - .aisdd/workspaces/session_xxx/research/tech-research-YYYYMMDD.md   # 技术调研报告（由 tech-research skill 生成）
  - .aisdd/workspaces/session_xxx/tech-design.md
  - .aisdd/workspaces/session_xxx/contracts/api-contract.yaml
  - .aisdd/workspaces/session_xxx/data-model/data-model.md
templates:
  - skills/tech-generate/templates/tech-design-template.md
  - skills/tech-generate/templates/api-contract-template.yaml
  - skills/tech-generate/templates/data-model-template.md
  # 注：技术调研报告模板已迁移至 skills/tech-research/templates/tech-research-template.md
tags: [tech-design, architecture, api, entry-point, data-flow, traceability, openapi, er-diagram, class-diagram, multi-scheme-comparison, tech-assessment, three-doc-split, adr-constraint, tech-research]
---

# 技术文档生成 Skill

## 概述

技术文档生成 Skill 负责将评审通过的 PRD 转化为可执行的技术设计方案。它遵循"规范驱动开发"理念,在编码前先完成设计文档的编写。

> **v2.0 核心升级**: 强制要求技术文档必须建立**完整的入口清单 + 数据流/信息流追踪 + 技术↔业务双向映射**,确保技术设计与PRD之间可以无缝追溯。任何无法追溯到业务需求的技术设计都是过度工程;任何无法找到技术落地的业务需求都是空谈。

> **v3.1 核心升级**：强制要求将技术设计输出**拆分为三份独立文档**，职责分离、便于独立评审和维护：
>
> | 文档 | 文件名 | 职责 | 模板 |
> |------|--------|------|------|
> | **技术设计文档** | `tech-design.md` | 整体架构、入口清单、数据流、时序图、技术特性评估、多方案对比 | [tech-design-template.md](./templates/tech-design-template.md) |
> | **API 接口契约** | `contracts/api-contract.yaml` | 所有 HTTP API 的 OpenAPI 3.1 定义，包含请求/响应 Schema、错误码、枚举 | [api-contract-template.yaml](./templates/api-contract-template.yaml) |
> | **数据模型文档** | `data-model/data-model.md` | E-R 图、类图、DDL、字段↔PRD术语对照表、索引设计、迁移方案 | [data-model-template.md](./templates/data-model-template.md) |
>
> 三份文档相互引用，通过 `EP-xxx` 入口编号和 `FR-xxx` 需求编号建立追溯链路。

## 核心原则

### 1. 规范优先,而非代码优先

在编写任何代码之前,必须先完成设计文档的编写和评审。AI Agent 应优先进入"规划模式"(Plan Mode),先探索现有代码库、起草设计文档,待文档经人工审核确认后再进入编码阶段。

### 2. 单一事实来源(SSoT)

每一份技术设计文档应成为相关功能模块的权威参考。文档中的每个规则、流程、接口定义都应具有唯一标识,并在全文范围内保持一致的命名和引用方式。

### 3. 可追溯性 (Traceability) ⭐ v2.0 强化

所有技术设计内容必须能追溯到 PRD 中的需求条目。**同时,每个 PRD 业务概念也必须能追溯到对应的数据结构和接口**。这是双向追溯:

```
PRD 需求条目 ←→ 技术功能点 ←→ 接口/数据结构 ←→ 代码实现
   ↑                                                              ↓
   └──────────────── 双向可追溯 ──────────────────────────────────┘
```

### 4. 入口完整性 (Entry Completeness) ⭐ v2.0 新增

技术文档必须枚举本需求涉及的所有系统入口,包括但不限于:

| 入口类型 | 说明 | 示例 |
|----------|------|------|
| HTTP API | 同步请求入口 | POST /api/v1/orders/{id}/refund |
| RPC 服务 | 内部服务间调用 | refundService.Refund() |
| 定时任务 | Cron/Scheduled 触发 | RefundTimeoutChecker |
| MQ Consumer | 异步消息消费 | orderRefundCreatedTopic |
| Webhook/回调 | 外部系统回调 | paymentCallbackHandler |
| 事件监听 | 框架级事件 | @EventListener(OrderPaidEvent) |
| CLI 命令 | 命令行工具入口 | php artisan refund:process |
| 文件导入/导出 | 批量数据处理 | OrderBatchImportJob |

> **规则**: 如果一个功能有多个入口(如HTTP+MQ双写),必须全部列出并说明各自的职责边界和数据一致性策略。

### 5. 数据流透明 (Data Flow Transparency) ⭐ v2.0 新增

技术文档必须清晰描述数据从入口到存储的完整流转路径,包括:

- **请求流(Request Flow)**: 从入口到响应的完整调用链
- **数据变换(Data Transformation)**: 数据在每一步如何被读取/修改/写入
- **状态变更(State Transition)**: 业务实体在流程中经历的状态变化
- **副作用(Side Effects)**: 除主流程外触发的异步操作(MQ/缓存/日志)

## 执行流程

### 0. Constitution 合规检查（前置强制步骤）

> ⚠️ **此步骤是强制前置步骤，不可跳过。** 任何绕过此检查直接生成技术设计的行为都违反 Skill 规范。

#### 0.1 检查 Constitution.md 是否存在

```yaml
检查路径: .aisdd/Constitution.md
如果不存在:
  - 停止执行
  - 输出错误: "❌ 未找到项目宪法文档 (.aisdd/Constitution.md)。请先执行 constitution skill 生成项目宪法后再继续。"
  - 终止当前 Skill
```

#### 0.2 加载并解析 Constitution.md

读取 `.aisdd/Constitution.md`，重点提取以下约束条款：

| 章节 | 提取内容 | 用于约束 |
|------|---------|--------|
| 第一章 IN SCOPE | 功能范围边界 | 检查技术方案是否超出业务范围 |
| 第一章 OUT OF SCOPE | 禁止实现的功能 | 阻止越界设计 |
| 第二章 技术栈锁定 | 允许的语言/框架/组件 | 检查选型合规性 |
| 第二章 架构约束规则 | 分层/调用规则 | 检查架构设计合规性 |
| 第二章 通信规范 | API风格/协议要求 | 检查接口设计合规性 |
| 第三章 业务域划分 | 各域的职责边界 | 检查是否跨域越权 |
| 第三章 业务规则宪法 | 不可违背的业务规则 | 检查业务逻辑合规性 |
| 第四章 外部交互约束 | 禁止的集成行为 | 检查外部依赖合规性 |
| 第五章 禁止技术清单 | 禁止使用的技术/做法 | 检查技术选型合规性 |

#### 0.3 PRD 与宪法边界核查

在加载 PRD 之后，对照宪法进行边界核查：

```
宪法合规核查（技术设计生成前）:
□ 本次 PRD 的功能是否在宪法第一章 IN SCOPE 范围内？
□ 是否涉及宪法第一章 OUT OF SCOPE 中明确禁止的功能？
□ 计划使用的技术选型是否在宪法第二章技术栈锁定范围内？
□ 设计方案是否符合宪法第二章的架构约束规则？
□ API 设计是否符合宪法第二章的通信规范？
□ 是否存在跨越宪法第三章业务域边界的设计？
□ 是否违反宪法第三章的业务规则宪法？
□ 外部系统集成方式是否符合宪法第四章规定？
□ 是否使用了宪法第五章禁止技术清单中的技术？
```

**如发现任何违规：**

```
⚠️ 宪法冲突检测

【冲突描述】
当前任务: 生成技术设计文档
冲突条款: Constitution.md 第 [X] 章 [X.X] 节 "[条款名]"
冲突内容: [详细描述冲突点]

【选项】
A. 调整技术设计方案，使其符合宪法约束
B. 启动宪法修订程序（修改 Constitution.md，需人工确认）
C. 确认此为已知豁免项（需提供充分理由）

⛔ 等待人工决策后继续。严禁绕过宪法约束自动生成设计。
```

> **只有通过全部核查项（或人工明确豁免），才可继续执行后续步骤。**

#### 0.4 ADR 架构约束检查

> **重要**：commit 状态的 ADR 是项目已确认的架构决策，技术设计必须与之保持一致。

```yaml
检查路径: .aisdd/adr/commit/
索引文件: .aisdd/adr/adr_index.json

如果 commit/ 目录为空:
  - 输出提示: "ℹ️ 未找到生效的 ADR 约束，技术设计不受历史决策约束。"
  - 继续执行

如果存在生效 ADR:
  1. 读取 .aisdd/adr/adr_index.json，筛选 status=commit 的条目
  2. 逐一读取 commit/ 目录下的 ADR 文件
  3. 提取每条 ADR 的决策内容（Decision 章节）作为约束
  4. 建立约束清单，用于后续技术方案校验
```

**ADR 约束提取规则**：

| ADR decision_type | 约束内容 | 影响的技术设计部分 |
|-------------------|---------|-------------------|
| `tech-stack` | 技术选型决策 | 不得使用被否决的技术，必须使用选定的技术 |
| `architecture` | 架构模式决策 | 必须遵循选定的架构模式（如微服务/单体） |
| `communication` | 通信方式决策 | API 风格、协议必须符合决策（如 REST/gRPC） |
| `data-storage` | 数据存储决策 | 数据库选型、存储策略必须符合决策 |
| `security` | 安全机制决策 | 认证授权方式必须符合决策 |
| `external-integration` | 外部集成决策 | 第三方系统集成方式必须符合决策 |

**约束冲突处理**：

```
⚠️ ADR 约束冲突检测

【冲突描述】
当前技术设计: [设计内容]
冲突 ADR: ADR-{NNN} - {标题}
ADR 决策内容: [从 Decision 章节提取]

【选项】
A. 调整技术设计方案，遵循 ADR 决策
B. 发起新 ADR 以替代旧决策（需执行 adr-generate + adr-commit）
C. 确认此为特殊场景豁免（需提供充分理由并记录）

⛔ 等待人工决策后继续。严禁绕过 ADR 约束自动生成设计。
```

> **ADR 与 Constitution 的优先级**：
> - Constitution 定义的是**项目级规范**（适用于所有需求）
> - ADR 记录的是**具体决策**（针对特定问题）
> - 当两者存在冲突时，优先遵循 Constitution，同时提示用户考虑更新 ADR

---

### 1. 加载输入

#### 1.1 加载锁定PRD

```yaml
必须加载: .aisdd/workspaces/session_xxx/prd_final.lock.md
用途: 
  - 提取所有业务术语和概念定义
  - 提取所有用户故事和验收标准
  - 确保每个技术设计点都有业务来源
```

#### 1.2 加载知识库

```yaml
必须加载: .aisdd/knowledges/INDEX.md
用途:
  - 了解项目现有的技术栈和架构约定
  - 复用已有的代码块和接口规范
  - 避免与现有设计冲突
```

#### 1.3 加载模板

```yaml
必须加载: .aisdd/rules/tech-design-template.md
用途: 确保生成的文档符合团队规范格式
```

#### 1.4 加载生效 ADR（可选但推荐）

```yaml
可选加载: .aisdd/adr/adr_index.json + .aisdd/adr/commit/*.md
用途:
  - 了解项目已有的架构决策约束
  - 确保技术方案与历史决策保持一致
  - 避免重复讨论已决策的问题
注: 此步骤已在 0.4 ADR 架构约束检查 中执行，此处为再次确认
```

### 1.5 技术调研（前置必要步骤）⭐ v3.4 委托给独立 tech-research Skill

> ⚠️ **此步骤是生成技术设计的前置步骤**，必须在「步骤 2 技术方案选型」之前完成。调研结论是多方案对比的事实依据，严禁跳过调研直接填写方案对比表。
>
> **v3.4 变更**：技术调研已拆分为独立的 [`tech-research` Skill](../tech-research/SKILL.md)，本步骤统一委托给该 Skill 执行。tech-research Skill 对调研质量有以下强制约束：
> - 🔐 所有调研信息必须有权威来源（官网/GitHub Star≥1000 等），每条数据必须标注来源 URL
> - 💻 涉及新技术/项目未引入的组件，必须提供核心 API/SDK 使用指南和可运行代码示例
> - ⚖️ 多方案必须从「与当前项目技术融合度（权重最高 40%）、技术复杂度、社区活跃度、使用广泛度」四个维度对比
> - 🎯 必须明确说明为什么选择该技术，以及嵌入当前项目的改造成本（逐项列出改造工时）

#### 1.5.1 判断调研必要性

根据以下条件决定是否触发 tech-research Skill：

| 场景 | 调研深度 | 说明 |
|------|---------|------|
| **涉及新技术引入**（当前代码库/知识库中无相关方案记录） | 🔴 完整调研 | 必须触发 tech-research Skill，生成完整调研报告（含代码示例） |
| **涉及多个竞争方案**（如：选 Kafka 还是 RocketMQ） | 🟠 标准调研 | 必须触发 tech-research Skill，执行四维对比 |
| **技术决策已有历史结论**（ADR 或知识库中有明确记录） | 🟢 快速确认 | 触发 tech-research Skill，在报告中引用已有结论，无需重复调研 |
| **仅配置变更/纯业务逻辑**（无新增技术组件） | ⚪ 跳过 | 无需触发，在技术设计文档中注明跳过原因 |

> **判断规则**：只要存在至少一个 🔴/🟠 场景，就必须触发 tech-research Skill 并生成 `tech-research-{YYYYMMDD}.md`。

#### 1.5.2 触发 tech-research Skill

```yaml
触发方式: 读取并执行 skills/tech-research/SKILL.md

传入上下文:
  - PRD 文档路径: .aisdd/workspaces/session_xxx/prd_final.lock.md
  - 知识库路径: .aisdd/knowledges/INDEX.md
  - Constitution 路径: .aisdd/Constitution.md
  - ADR 索引路径: .aisdd/adr/adr_index.json
  - 当前会话目录: .aisdd/workspaces/session_YYYYMMDD_HHMMSS/

期待产出:
  - 输出路径: .aisdd/workspaces/session_YYYYMMDD_HHMMSS/research/tech-research-YYYYMMDD.md
  - 模板文件: skills/tech-research/templates/tech-research-template.md
  - 调研报告版本: 1.0.0
```

tech-research Skill 输出的调研报告结构：

```
§1  调研概述（调研编号、关联PRD、状态）
§2  调研背景与目标
§3  约束条件（宪法约束 + ADR约束 + 非功能约束）
§4  调研方法
§5  候选方案详细调研（每方案：原理/优劣/性能/运维/集成 + 权威来源标注 + 代码示例）
§6  四维对比分析汇总（融合度40% + 技术复杂度25% + 社区活跃度20% + 使用广泛度15% + 约束一票否决检查）
§7  调研结论与选型建议（四项强制论证：核心理由/改造成本/融合性/必要性 + 推荐方案 + 排除理由）
§8  POC 验证计划（如需要）
§9  参考资料汇总（含权威性等级标注）
```

#### 1.5.3 调研结论与步骤 2 的衔接

tech-research Skill 执行完成后，**步骤 2「技术方案选型」中的对比表必须基于调研结论填写**，不得凭空生成：

```
tech-research-YYYYMMDD.md §7 调研结论
           │
           ▼
tech-design.md §4 技术方案选型对比
  ├── 对比表数据         ← 来自调研报告 §6 四维对比汇总
  ├── 推荐方案           ← 来自调研报告 §7 调研结论
  ├── 改造成本说明       ← 来自调研报告 §7.2 改造成本评估表
  └── 引用注明: "详细调研依据见: research/tech-research-YYYYMMDD.md"
```

> **调研报告是技术设计的前置输出物**，发布后不可删除，需与 tech-design.md 一同归档。

---

### 2. 技术方案选型（多方案对比）⭐

> **强制要求**：技术方案设计必须包含多方案对比，严禁直接给出唯一方案而不提备选项。选型对比是技术决策透明化的核心，也是后续 ADR 生成的来源。**方案对比的数据必须来自步骤 1.5 的调研报告**，每个对比章节需注明关联的调研报告路径。

#### 2.1 方案识别

针对本次需求中涉及的每一个**关键技术决策点**，必须识别并提出至少 2 个可行方案：

```
需要进行多方案对比的决策点示例：
  - 数据存储选型（关系型 / 文档型 / KV / 图数据库）
  - 消息队列选型（Kafka / RabbitMQ / RocketMQ / Redis Stream）
  - 缓存策略（本地缓存 / 分布式缓存 / 多级缓存）
  - 服务通信方式（REST / gRPC / GraphQL / 事件驱动）
  - 并发处理策略（线程池 / 响应式 / 协程 / 异步队列）
  - 分布式锁方案（Redis / ZooKeeper / 数据库乐观锁）
  - 认证方式（JWT / Session / OAuth2 / API Key）
  - 部署模式（单体 / 微服务 / Serverless）
  - 数据一致性方案（强一致 / 最终一致 / SAGA / TCC）
```

#### 2.2 方案对比表模板

每个技术决策点使用以下结构输出对比：

```markdown
### 技术决策 TD-{N}：{决策点名称}

> 🎯 **背景**：[为什么需要做这个选型决策，来自 PRD 哪个需求]

#### 方案对比

| 维度 | 方案 A：{名称} | 方案 B：{名称} | 方案 C：{名称}（可选）|
|------|--------------|--------------|--------------------|
| **技术成熟度** | ★★★★★ | ★★★★☆ | ★★★☆☆ |
| **性能** | 高吞吐，低延迟 | 中等 | 极高延迟，适合批量 |
| **运维复杂度** | 低（云托管）| 高（需要自建集群）| 中 |
| **开发成本** | 低（SDK 成熟）| 中 | 高（学习曲线陡）|
| **团队熟悉度** | 熟悉 | 不熟悉 | 不熟悉 |
| **与现有架构兼容性** | 高（已在用）| 需改造 | 需重构 |
| **社区/生态** | 活跃 | 活跃 | 较小 |
| **许可证** | Apache 2.0 | MIT | 商业许可 |
| **适用场景** | 高并发写多读少 | 低延迟 OLTP | 超大规模离线 |

#### 优劣分析

**方案 A：{名称}**
- ✅ 优势：[详细描述]
- ⚠️ 劣势/风险：[详细描述]
- 📦 典型使用场景：[描述]

**方案 B：{名称}**
- ✅ 优势：[详细描述]
- ⚠️ 劣势/风险：[详细描述]
- 📦 典型使用场景：[描述]

#### 适用性分析（结合本项目约束）

| 约束因素 | 说明 | 影响哪个方案 |
|---------|------|------------|
| 团队技术栈 | [当前团队主要使用 X 技术] | 倾向方案 A |
| 性能要求 | [PRD 要求 QPS ≥ N] | 方案 B 不满足 |
| 宪法约束 | [Constitution.md 第二章锁定了 X] | 方案 C 违规 |
| 成本约束 | [预算限制] | 方案 C 排除 |

#### 采用建议

> **推荐方案：方案 {X}（{名称}）**
>
> 理由：[综合以上对比，结合项目约束，给出清晰的推荐理由。必须说明为什么不选其他方案。]
>
> ⚠️ 注意事项：[使用本方案时需要关注的风险或前提条件]
>
> 📋 本决策将生成 ADR-{N}，归档至知识库。
```

> **禁止行为**：严禁只列出一个方案直接说明采用，必须有对比才能体现选型的合理性。

---

### 3-prev. 需求规模评估

根据 PRD 的规模和复杂度,自动决定产出的文档层级:

| 需求规模 | 判断标准 | 产出文档 |
|---------|---------|---------|
| **小型需求** | 功能点 ≤ 3 个,影响模块 ≤ 2 个,预计工作量 ≤ 3 人天 | 合并版设计文档(概要与详细合一) |
| **中型需求** | 功能点 3~10 个,影响模块 2~5 个,预计工作量 ≤ 10 人天 | 概要设计 + 详细设计 |
| **大型需求** | 功能点 > 10 个,影响模块 > 5 个,预计工作量 > 10 人天 | 总体设计 + 概要设计 + 详细设计 |

### 4-entry. 入口清单生成 ⭐ v2.0 核心

这是 v2.0 的**第一步核心工作**——在开始任何详细设计之前,先穷举所有入口。

#### 3.1 入口发现过程

```mermaid
flowchart TD
    A["解析PRD<br/>提取所有用户操作和触发条件"] --> B{"是用户主动操作?"}
    B -- 是 --> C["→ HTTP/RPC 入口"]
    B -- 否 --> D{"是时间触发?"}
    D -- 是 --> E["→ 定时任务入口"]
    D -- 否 --> F{"是外部系统通知?"}
    F -- 是 --> G["→ MQ/Webhook/回调入口"]
    F -- 否 --> H{"是内部事件?"}
    H -- 是 --> I["→ 事件监听入口"]
    
    C --> J["汇总入口清单"]
    E --> J
    G --> J
    I --> J
    
    J --> K["为每个入口标注:<br/>1. 触发条件<br/>2. 输入数据<br/>3. 处理逻辑<br/>4. 输出数据<br/>5. 关联PRD需求"]
```

#### 3.2 入口清单模板

```markdown
## N. 系统入口清单 (Entry Point Registry)

> 本章节列出了本次需求涉及的所有系统入口。**每个入口都必须有明确的触发条件、输入输出定义和关联的业务需求。**

### N.1 入口总览表

| 入口ID | 入口类型 | 入口名称 | 触发条件 | 关联PRD需求 | 优先级 |
|--------|----------|----------|----------|-------------|--------|
| EP-001 | HTTP API | 发起退款 | 用户点击"申请退款"按钮 | FR-001, FR-002 | P0 |
| EP-002 | HTTP API | 查询退款详情 | 用户进入退款详情页 | FR-005 | P0 |
| EP-003 | MQ Consumer | 退款结果通知消费 | 支付系统退款完成后发送消息 | FR-003 | P0 |
| EP-004 | 定时任务 | 超时未处理退款自动关闭 | 每5分钟扫描 | FR-007 | P1 |
| EP-005 | RPC Service | 内部退款查询 | 订单服务内部调用 | FR-006 | P0 |
| EP-006 | Webhook | 支付渠道回调 | 第三方支付平台回调 | FR-004 | P0 |

### N.2 各入口详细定义

#### EP-001: 发起退款 (HTTP API)

**基本信息**
| 属性 | 值 |
|------|-----|
| 入口类型 | HTTP RESTful API |
| 请求方法 | POST |
| 请求路径 | `/api/v1/orders/{orderId}/refund` |
| 认证方式 | JWT Bearer Token |
| 权限要求 | 用户只能对自己的订单发起退款 |
| 幂等性 | 支持 (基于 orderId + userId 去重) |
| 关联PRD | FR-001 (买家发起退款), FR-002 (填写退款原因和金额) |

**请求定义**
```json
{
  "orderId": "ORD20260419001",
  "reason": "商品质量问题",
  "amount": 99.00,
  "evidenceImages": ["https://cdn.example.com/img/001.jpg"]
}
```

**请求字段 → 业务概念映射**
| 请求字段 | 字段类型 | 必填 | 业务含义 | 对应PRD术语 | 校验规则 |
|----------|---------|------|----------|-------------|----------|
| orderId | string | ✅ | 订单标识符 | "订单编号" | 格式: ORD + 14位时间戳 |
| reason | string | ✅ | 退款原因 | "退款原因" | 枚举值,见附录A |
| amount | number | ✅ | 申请退款金额 | "退款金额" | > 0 且 <= 订单实付金额 |
| evidenceImages | string[] | ❌ | 凭证图片 | "退款凭证" | 最多5张,每张<5MB |

**响应定义**
```json
{
  "code": 0,
  "message": "success",
  "data": {
    "refundId": "REF20260419001",
    "status": "PENDING_REVIEW",
    "estimatedCompletionTime": "2026-04-19T17:00:00Z"
  }
}
```

**处理流程摘要**
```
1. 参数校验 (orderId格式, amount范围)
2. 身份认证 & 权限校验 (JWT解析, 订单归属检查)
3. 业务规则校验 (订单状态是否允许退款, 是否在退款时效内)
4. 幂等性检查 (同一订单是否已有进行中的退款)
5. 创建退款记录 (写入 refund_records 表)
6. 发送退款创建事件 (MQ: order.refund.created)
7. 返回退款ID和初始状态
```

**数据流概要**
```
[HTTP Request]
    │
    ▼
[Auth Middleware] ──→ 解析JWT获取userId
    │
    ▼
[RefundHandler.Create()] 
    │  ├─→ [RefundService.ValidateOrder()] ──→ 查询 orders 表
    │  ├─→ [RefundService.CheckRefundEligibility()] ──→ 业务规则引擎
    │  ├─→ [RefundRepository.Create()] ───→ INSERT refund_records
    │  └─→ [EventBus.Publish(RefundCreatedEvent)] ──→ MQ Topic
    │
    ▼
[HTTP Response] ──→ 返回 refundId + status
```

#### EP-003: 退款结果通知消费 (MQ Consumer)

**基本信息**
| 属性 | 值 |
|------|-----|
| 入口类型 | Message Queue Consumer |
| 消息队列 | RabbitMQ / Kafka |
| Topic/Queue | `order.refund.result.notification` |
| 消费者组 | refund-notification-group |
| 并发数 | 3 |
| 重试策略 | 指数退避, 最大重试3次 |
| 死信队列 | order.refund.result.dlq |
| 关联PRD | FR-003 (退款结果通知) |

**消息体定义**
```json
{
  "eventId": "evt_abc123",
  "eventType": "REFUND_RESULT_NOTIFICATION",
  "timestamp": "2026-04-19T16:30:00Z",
  "payload": {
    "refundId": "REF20260419001",
    "orderId": "ORD20260419001",
    "userId": 10086,
    "result": "SUCCESS",
    "actualAmount": 99.00,
    "channel": "ALIPAY",
    "channelTradeNo": "2026041922001401234567890123"
  },
  "metadata": {
    "sourceSystem": "payment-service",
    "traceId": "abc-def-123",
    "retryCount": 0
  }
}
```

**消息字段 → 业务概念映射**
| 消息字段 | 业务含义 | 对应PRD术语 | 数据去向 |
|----------|----------|-------------|----------|
| result | 退款执行结果 | "退款状态:成功/失败" | 更新 refund_records.status |
| actualAmount | 实际退款金额 | "实际退款金额" | 更新 refund_records.actual_amount |
| channel | 退款渠道 | "退款方式" | 写入 refund_records.channel |
| channelTradeNo | 渠道交易号 | "第三方流水号" | 写入 refund_records.channel_trade_no |

**处理流程摘要**
```
1. 消息体校验 (schema validation)
2. 幂等性处理 (基于 eventId 去重)
3. 更新退款记录状态 (refund_records.status = SUCCESS/FAILED)
4. 发送用户通知 (站内信 / SMS / Push)
5. 记录审计日志
```

#### EP-004: 超时未处理退款自动关闭 (定时任务)

**基本信息**
| 属性 | 值 |
|------|-----|
| 入口类型 | Scheduled Task / Cron Job |
| 调度表达式 | `0 */5 * * * *` (每5分钟) |
| 任务名称 | RefundTimeoutAutoCloseJob |
| 执行超时 | 4分钟 (小于调度间隔) |
| 分布式锁 | 是 (Redis: lock:refund:timeout:check) |
| 关联PRD | FR-007 (超时自动关闭) |

**处理逻辑**
```
1. 获取分布式锁 (防止多实例重复执行)
2. 查询超时退款记录:
   SELECT * FROM refund_records 
   WHERE status = 'PENDING_REVIEW' 
     AND created_at < NOW() - INTERVAL 72 HOUR
     LIMIT 100
3. 批量更新状态为 TIMEOUT_CLOSED
4. 发送超时关闭事件 (MQ: order.refund.timeout)
5. 释放分布式锁
```

---

### 5-flow. 数据流与信息流设计 ⭐ v2.0 核心

在完成入口清单后,绘制完整的数据流和信息流图。

#### 4.1 数据流图 (Data Flow Diagram - DFD)

使用标准 DFD 符号描述数据在系统各组件间的流动:

```mermaid
flowchart LR
    subgraph "外部实体"
        U[👤 用户]
        PS[💳 支付宝/微信]
        IS[📱 IM推送服务]
    end

    subgraph "系统入口层"
        API[API网关<br/>HTTP Entry]
        MQ_IN[MQ Consumer<br/>Async Entry]
        CRON[调度器<br/>Scheduled Entry]
        WH[Webhook接收器<br/>Callback Entry]
    end

    subgraph "业务逻辑层"
        RS[退款Service<br/>RefundService]
        OS[订单Service<br/>OrderService]
        NS[通知Service<br/>NotificationService]
    end

    subgraph "数据访问层"
        RR[退款Repo<br/>refund_records]
        OR[订单Repo<br/>orders]
        UL[用户日志Repo<br/>user_action_logs]
    end

    subgraph "基础设施层"
        DB[(MySQL)]
        RDS[(Redis)]
        MQ_OUT[消息队列<br/>RabbitMQ/Kafka]
    end

    %% 数据流
    U -->|"①POST /refund<br/>{orderId,reason,amount}"| API
    API -->|"②RefundRequest"| RS
    RS -->|"③查询订单"| OS
    OS -->|"④OrderDTO"| RS
    RS -->|"⑤INSERT"| RR
    RR -->|"⑥写入"| DB
    RS -->|"⑦RefundCreatedEvent"| MQ_OUT
    MQ_OUT -->|"⑧退款消息"| MQ_IN
    MQ_IN -->|"⑨RefundResultPayload"| RS
    RS -->|"⑩UPDATE status"| RR
    RR -->|"⑪更新"| DB
    RS -->|"⑫NotifyCommand"| NS
    NS -->|"⑬推送指令"| IS
    
    PS -->|"退款回调"| WH
    WH -->|"PaymentCallback"| RS
    
    CRON -->|"定时触发"| RS
    RS -->|"读取超时记录"| RR
    RDS -.->|"分布式锁"| CRON
```

#### 4.2 信息流与业务数据对照表 ⭐ v2.0 核心

这是连接**技术设计**与**PRD业务文档**的关键桥梁。每一行都是一个"技术 ↔ 业务"的映射点。

```markdown
## M. 信息流与业务数据对照表 (Information Flow Mapping)

> 本表建立了技术数据结构与 PRD 业务术语之间的精确映射关系。
> **规则**: PRD 中出现的每一个业务术语,必须在本表中找到对应的技术字段;反之亦然。

### M.1 核心业务实体映射

| PRD 业务术语 | 定义(来自PRD) | 技术实体 | 数据库表 | 核心字段 | 状态枚举 |
|-------------|---------------|----------|----------|----------|----------|
| **订单** | 用户购买商品产生的交易记录 | Order | orders | id, user_id, total_amount, status | PENDING/PAID/SHIPPED/COMPLETED/CANCELLED |
| **退款单** | 用户发起的资金退还申请 | RefundRecord | refund_records | id, order_id, user_id, amount, status | PENDING_REVIEW/APPROVED/PROCESSING/SUCCESS/FAILED/TIMEOUT_CLOSED/CANCELLED |
| **退款原因** | 用户选择或填写的退款原因 | RefundReason | enum (代码内) | code, label, description | QUALITY_ISSUE/NOT_AS_DESCRIBED/CHANGE_MIND/OTHER |
| **退款凭证** | 用户上传的证明材料 | EvidenceImage | evidence_images (独立表或OSS路径) | id, refund_id, url, uploaded_at | — |
| **退款时效** | 从下单到可以发起退款的时间窗口 | RefundWindow | 配置项/常量 | max_hours_after_delivery | 默认72小时 |

### M.2 全链路数据变换追踪

以"发起退款"为例,追踪数据从用户输入到持久化的完整变换过程:

| 步骤 | 组件 | 输入数据 | 变换动作 | 输出数据 | 对应业务规则 |
|------|------|----------|----------|----------|-------------|
| 1 | API Gateway | HTTP Raw Body | JSON反序列化 + 参数校验 | RefundCreateRequest DTO | FR-002: 必须填写退款原因和金额 |
| 2 | Auth Middleware | JWT Token | Token解析 + 用户身份提取 | UserContext(userId, roles) | 安全基线: 必须已登录 |
| 3 | RefundHandler | RefundCreateRequest + UserContext | 组装Service入参 | CreateRefundCommand | — |
| 4 | RefundService | CreateRefundCommand | **业务规则校验** | ValidationResult | FR-001: 仅买家可发起; 订单状态必须在[PAID, SHIPPED]; 在退款时效内 |
| 5 | RefundService | 通过校验的 Command | **构建领域对象** | Refund Aggregate | DDD: 创建退款聚合根 |
| 6 | RefundRepository | Refund Aggregate | **ORM映射** | INSERT SQL | 持久化 |
| 7 | EventBus | Refund Aggregate | **领域事件序列化** | RefundCreatedEvent (JSON) | FR-003: 触发后续通知流程 |
| 8 | ResponseAssembler | Refund Aggregate | **DTO组装** | RefundCreateResponse | 返回给前端 |

### M.3 状态机与业务流程对应

```mermaid
stateDiagram-v2
    [*] --> PENDING_REVIEW : 用户发起退款(EP-001)\nFR-001
    PENDING_REVIEW --> APPROVED : 审核通过\n(FR-008 自动审核 / FR-009 人工审核)
    PENDING_REVIEW --> REJECTED : 审核拒绝\n(FR-010)
    PENDING_REVIEW --> TIMEOUT_CLOSED : 超过72小时\n(FR-007 定时任务EP-004)
    PENDING_REVIEW --> CANCELLED : 用户取消\n(FR-011)
    
    APPROVED --> PROCESSING : 进入退款处理\n(调用支付渠道)
    PROCESSING --> SUCCESS : 退款到账\n(EP-003 MQ消费)\nFR-003
    PROCESSING --> FAILED : 退款失败\n(EP-003 MQ消费)\nFR-004
    
    SUCCESS --> [*]
    FAILED --> [*]: 可重新发起
    REJECTED --> [*]: 可修改后重新发起
    TIMEOUT_CLOSED --> [*]
    CANCELLED --> [*]

    note right of PENDING_REVIEW
        PRD术语: "待审核"
        业务含义: 退款申请已提交,
        等待系统自动审核或人工审核
    end note
    
    note right of SUCCESS
        PRD术语: "退款成功"
        业务含义: 资金已原路返回,
        用户可在支付App查看
    end note
```

### M.4 接口 → 业务功能 → 数据表 三角追溯矩阵

```markdown
## T. 三角追溯矩阵 (Triangulation Traceability Matrix)

> 这是技术文档最重要的索引表。它确保:每一个接口都能追溯到业务功能,每一个业务功能都能追溯到数据表。

| 接口(入口) | 业务功能(PRD) | 操作的数据表 | 涉及的字段 | 数据变更类型 |
|-----------|--------------|-------------|-----------|------------|
| EP-001 POST /refund | FR-001 发起退款 | refund_records | id, order_id, user_id, amount, reason, status | INSERT |
| EP-001 POST /refund | FR-001 发起退款 | orders | status (可能变更) | UPDATE (可选) |
| EP-002 GET /refund/{id} | FR-005 查询退款详情 | refund_records | 全部字段 (只读) | SELECT |
| EP-003 MQ Consumer | FR-003 退款结果通知 | refund_records | status, actual_amount, channel, channel_trade_no | UPDATE |
| EP-003 MQ Consumer | FR-003 退款结果通知 | user_action_logs | action_type, ref_id, detail | INSERT (审计日志) |
| EP-004 Cron Job | FR-007 超时自动关闭 | refund_records | status, closed_reason, closed_at | UPDATE |
| EP-005 RPC | FR-006 内部查询 | refund_records | 全部字段 (只读) | SELECT |
| EP-006 Webhook | FR-004 支付回调 | refund_records | channel_callback_raw | UPDATE (追加原始回调) |
```

---

### 6-design. 整体设计与详细设计的图表规范 ⭐

> **强制要求**：整体设计和详细设计都必须包含 Mermaid 可视化图表，禁止只有文字描述。以下图表类型为强制输出项。

#### 6.1 整体设计必须包含的图表

| 图表类型 | Mermaid 语法 | 用途 | 强制程度 |
|---------|------------|------|---------|
| **系统架构图/模块图** | `flowchart TD` | 展示整体分层架构和模块划分 | ✅ 必须 |
| **数据流图 (DFD)** | `flowchart LR` | 展示数据在系统各组件间的流动 | ✅ 必须 |
| **用例图 (Use Case)** | `flowchart TD` (模拟UML) | 展示各类角色与功能的交互关系 | ✅ 必须 |
| **状态机图** | `stateDiagram-v2` | 展示业务实体的状态流转 | ✅ 有状态时必须 |
| **E-R 图** | `erDiagram` | 展示数据模型与表关系 | ✅ 必须 |
| **类图** | `classDiagram` | 展示核心类的结构与关系 | ✅ 必须 |

#### 6.2 详细设计必须包含的图表

| 图表类型 | Mermaid 语法 | 用途 | 强制程度 |
|---------|------------|------|---------|
| **时序图** | `sequenceDiagram` | 按每个入口展示完整调用链 | ✅ 每入口必须 |
| **活动图/流程图** | `flowchart TD` | 展示核心业务流程决策分支 | ✅ 复杂流程必须 |
| **交互图** | `sequenceDiagram` | 展示组件间协作 | ✅ 跨模块调用必须 |

#### 6.3 用例图规范（Use Case Diagram）

> 用例图必须展示：**参与者（Actor）**、**用例（Use Case）**、**系统边界（System Boundary）** 三要素。

**用例图示例（以退款为例）**：

```mermaid
flowchart TD
    subgraph "退款系统边界"
        UC1["💳 发起退款申请\n(FR-001)"]
        UC2["📋 填写退款原因和金额\n(FR-002)"]
        UC3["🔍 查询退款进度\n(FR-005)"]
        UC4["❌ 取消退款申请\n(FR-011)"]
        UC5["✅ 审核退款（自动）\n(FR-008)"]
        UC6["👨‍💼 审核退款（人工）\n(FR-009)"]
        UC7["💰 执行资金退还\n(FR-003)"]
        UC8["⏰ 超时自动关闭\n(FR-007)"]
        UC9["📱 发送退款结果通知\n(FR-004)"]
    end

    Buyer["👤 买家 (Buyer)"]
    Reviewer["👨‍💼 审核人员\n(Reviewer)"]
    PaySystem["💳 支付系统\n(External)"]
    Scheduler["⏰ 调度系统\n(System)"]

    Buyer --> UC1
    Buyer --> UC3
    Buyer --> UC4
    UC1 --> UC2
    UC5 --> UC6
    Reviewer --> UC6
    UC7 --> UC9
    PaySystem --> UC7
    Scheduler --> UC8

    style UC1 fill:#d4edda
    style UC5 fill:#fff3cd
    style UC6 fill:#fff3cd
    style UC7 fill:#cce5ff
```

**用例图要求**：
- 每个用例标注关联的 PRD 功能需求编号（FR-xxx）
- 清晰区分系统内部用例和外部触发用例
- 标注主要业务流程和备选流程的差异

#### 6.4 整体架构图规范

整体设计中的架构图必须展示分层结构：

```mermaid
flowchart TD
    subgraph "接入层 (Entry Layer)"
        HTTP["🌐 HTTP API\n/api/v1/..."]
        MQ_C["📨 MQ Consumer\nRefundResultConsumer"]
        CRON["⏰ Cron Job\nRefundTimeoutJob"]
        WH["🔗 Webhook\nPaymentCallback"]
    end

    subgraph "业务逻辑层 (Business Layer)"
        RS["🔧 RefundService\n退款核心逻辑"]
        OS["📦 OrderService\n订单查询"]
        NS["📢 NotificationService\n通知发送"]
        AuditS["📋 AuditService\n审计日志"]
    end

    subgraph "基础设施层 (Infrastructure Layer)"
        RR["🗄️ RefundRepository"]
        OR["🗄️ OrderRepository"]
        EventBus["📤 EventBus"]
        Cache["⚡ Redis Cache"]
    end

    subgraph "外部系统 (External Systems)"
        DB[("💾 MySQL")]
        Redis[("⚡ Redis")]
        MQ[("📨 RabbitMQ")]
        Push["📱 推送服务"]
    end

    HTTP --> RS
    MQ_C --> RS
    CRON --> RS
    WH --> RS

    RS --> OS
    RS --> NS
    RS --> AuditS

    RS --> RR
    OS --> OR
    RS --> EventBus
    RS --> Cache

    RR --> DB
    OR --> DB
    EventBus --> MQ
    Cache --> Redis
    NS --> Push
```

#### 6.5 数据模型设计（E-R 图）⭐

> **强制要求**：必须使用 Mermaid `erDiagram` 语法绘制 E-R 图，清晰展示实体关系和关键字段。

**E-R 图规范**：

```mermaid
erDiagram
    ORDERS {
        bigint id PK "主键"
        bigint user_id FK "用户ID"
        varchar order_no "订单编号"
        decimal total_amount "订单金额"
        tinyint status "订单状态"
        timestamp created_at "创建时间"
    }

    REFUND_RECORDS {
        bigint id PK "主键"
        varchar order_id FK "订单编号"
        bigint user_id FK "买家ID"
        decimal apply_amount "申请退款金额"
        decimal actual_amount "实际退款金额"
        tinyint status "退款状态"
        varchar reason_code "退款原因编码"
        varchar reason_detail "原因补充说明"
        varchar channel "退款渠道"
        varchar channel_trade_no "渠道交易号"
        timestamp created_at "创建时间"
        timestamp finished_at "完成时间"
    }

    EVIDENCE_IMAGES {
        bigint id PK "主键"
        bigint refund_id FK "退款记录ID"
        varchar url "图片地址"
        bigint file_size "文件大小(bytes)"
        timestamp uploaded_at "上传时间"
    }

    REFUND_AUDIT_LOGS {
        bigint id PK "主键"
        bigint refund_id FK "退款记录ID"
        bigint operator_id "操作人ID"
        varchar action "操作类型"
        varchar before_status "操作前状态"
        varchar after_status "操作后状态"
        varchar remark "备注"
        timestamp operated_at "操作时间"
    }

    ORDERS ||--o{ REFUND_RECORDS : "一个订单可有多次退款申请"
    REFUND_RECORDS ||--o{ EVIDENCE_IMAGES : "一个退款单可有多张凭证"
    REFUND_RECORDS ||--o{ REFUND_AUDIT_LOGS : "一个退款单有多条审计记录"
```

**E-R 图注意事项**：
- 标注每个实体的主键（PK）和外键（FK）
- 使用语义化的关系描述（中文说明关系含义）
- 包含本次需求涉及的所有数据实体
- 对于已有表新增字段的情况，在字段旁标注 `"NEW"` 说明

#### 6.6 类图设计（Class Diagram）⭐

> **强制要求**：必须使用 Mermaid `classDiagram` 语法绘制核心类图，展示领域模型的结构和关系。

**类图规范**：

```mermaid
classDiagram
    class RefundRecord {
        +Long id
        +String orderId
        +Long userId
        +BigDecimal applyAmount
        +BigDecimal actualAmount
        +RefundStatus status
        +String reasonCode
        +String reasonDetail
        +LocalDateTime createdAt
        +LocalDateTime finishedAt
        +approve() void
        +reject(reason String) void
        +close(reason String) void
        +markSuccess(actualAmount BigDecimal, channel String) void
        +markFailed(errorMsg String) void
    }

    class RefundStatus {
        <<enumeration>>
        PENDING_REVIEW
        APPROVED
        PROCESSING
        SUCCESS
        FAILED
        TIMEOUT_CLOSED
        CANCELLED
    }

    class RefundService {
        -RefundRepository refundRepo
        -OrderService orderService
        -EventBus eventBus
        +createRefund(cmd CreateRefundCommand) RefundRecord
        +processResult(cmd ProcessResultCommand) void
        +timeoutClose(refundIds List) int
        -validateOrder(orderId String) Order
        -checkEligibility(order Order, cmd CreateRefundCommand) void
    }

    class RefundRepository {
        <<interface>>
        +save(refund RefundRecord) RefundRecord
        +findById(id Long) Optional~RefundRecord~
        +findByOrderId(orderId String) List~RefundRecord~
        +findPendingTimeout(before LocalDateTime, limit int) List~RefundRecord~
        +batchUpdateStatus(ids List, status RefundStatus) int
    }

    class RefundRepositoryImpl {
        -JdbcTemplate jdbcTemplate
        +save(refund RefundRecord) RefundRecord
        +findById(id Long) Optional~RefundRecord~
        +findByOrderId(orderId String) List~RefundRecord~
        +findPendingTimeout(before LocalDateTime, limit int) List~RefundRecord~
        +batchUpdateStatus(ids List, status RefundStatus) int
    }

    class CreateRefundCommand {
        +String orderId
        +Long userId
        +BigDecimal amount
        +String reasonCode
        +String reasonDetail
        +List~String~ evidenceImages
    }

    class RefundCreatedEvent {
        +Long refundId
        +String orderId
        +Long userId
        +BigDecimal amount
        +LocalDateTime occurredAt
    }

    RefundRecord --> RefundStatus : uses
    RefundService --> RefundRepository : depends on
    RefundRepositoryImpl ..|> RefundRepository : implements
    RefundService ..> CreateRefundCommand : processes
    RefundService ..> RefundCreatedEvent : publishes
```

**类图要求**：
- 必须展示核心领域对象（Entity/Aggregate）
- 必须展示 Service 层的主要方法签名
- 必须展示 Repository 接口（不展示实现细节）
- 使用 `<<enumeration>>` 标注枚举类型
- 使用 `<<interface>>` 标注接口
- 清晰展示依赖（`..>`）、实现（`..|>`）、组合（`*--`）等关系

---

### 7-api. API 契约定义（OpenAPI 3.1 规范）

> **强制要求**：所有 HTTP API 必须符合 **OpenAPI 3.1** 规范（注意：不是 3.0）。
> OpenAPI 3.1 与 3.0 的关键差异：
> - `nullable` 字段废弃，改用 `type: ["string", "null"]` 语法
> - `$schema` 使用 JSON Schema Draft 2020-12
> - 支持 `webhooks` 顶层字段
> - `exclusiveMinimum`/`exclusiveMaximum` 改为数值而非 boolean

生成符合 OpenAPI 3.1 规范的 API 定义：

```yaml
openapi: 3.1.0
info:
  title: 订单退款 API
  version: 1.0.0
  description: |
    关联 PRD: prd_final.lock.md Vx.x.x
    业务域: 退款域（Refund Domain）
paths:
  /api/v1/orders/{orderId}/refund:
    post:
      summary: 发起退款 (EP-001)
      description: |
        关联PRD: FR-001, FR-002
        入口类型: HTTP API
        幂等性: 支持 (基于 orderId + userId)
      parameters:
        - name: orderId
          in: path
          required: true
          schema:
            type: string
            pattern: '^ORD\\d{14}$'
            description: '订单编号 (PRD术语: "订单编号")'
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/RefundCreateRequest'
      responses:
        '200':
          description: 退款申请创建成功
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/RefundCreateResponse'
        '400':
          description: 参数错误
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/ErrorResponse'
        '409':
          description: 冲突 (重复发起/状态不允许)
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/ErrorResponse'
components:
  schemas:
    RefundCreateRequest:
      type: object
      required: [reason, amount]
      properties:
        reason:
          $ref: '#/components/schemas/RefundReasonEnum'
          description: '退款原因 (PRD术语: "退款原因", 见FR-002)'
        amount:
          type: number
          format: decimal
          minimum: 0.01
          description: '退款金额 (PRD术语: "退款金额"), 单位:元, 必须 <= 订单实付金额'
        evidenceImages:
          type: array
          items:
            type: string
            format: uri
          maxItems: 5
          description: '凭证图片URL列表 (PRD术语: "退款凭证")'
    RefundCreateResponse:
      type: object
      properties:
        refundId:
          type: string
          description: '退款单号 (PRD术语: "退款编号")'
        status:
          $ref: '#/components/schemas/RefundStatusEnum'
          description: '当前退款状态 (PRD术语: "退款状态")'
        estimatedCompletionTime:
          type: string
          format: date-time
          description: '预计完成时间'
```

#### 7.2 数据库变更(DDL)

生成数据库表结构变更脚本,**每个字段都标注业务含义**:

```sql
-- ============================================================
-- 表名: refund_records (退款记录表)
-- PRD对应: "退款单" 业务实体 (详见 M.1 核心业务实体映射)
-- 职责: 存储每一次退款申请的完整生命周期数据
-- ============================================================
CREATE TABLE `refund_records` (
  -- ---- 主键 ----
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '主键',
  
  -- ---- 业务关联字段 ----
  `order_id` VARCHAR(64) NOT NULL COMMENT '订单编号 (关联orders.id, PRD术语:"订单编号")',
  `user_id` BIGINT UNSIGNED NOT NULL COMMENT '买家用户ID (关联users.id)',
  
  -- ---- 金额字段 ----
  `apply_amount` DECIMAL(10,2) NOT NULL COMMENT '申请退款金额 (PRD术语:"申请退款金额", 单位:元)',
  `actual_amount` DECIMAL(10,2) DEFAULT NULL COMMENT '实际退款金额 (PRD术语:"实际退款金额", 退款成功后由支付回调写入)',
  
  -- ---- 状态字段 ----
  `status` TINYINT NOT NULL DEFAULT 0 COMMENT '退款状态 (见状态枚举定义): 0-待审核 1-审核通过 2-处理中 3-成功 4-失败 5-超时关闭 6-已取消',
  `status_desc` VARCHAR(32) DEFAULT NULL COMMENT '状态描述 (冗余字段,便于展示和排查)',
  
  -- ---- 退款原因 ----
  `reason_code` VARCHAR(32) NOT NULL COMMENT '原因编码 (PRD术语:"退款原因", 枚举值见附录A)',
  `reason_detail` VARCHAR(500) DEFAULT NULL COMMENT '原因补充说明 (用户手动输入的文字描述)',
  
  -- ---- 退款凭证 ----
  `evidence_count` TINYINT UNSIGNED DEFAULT 0 COMMENT '凭证图片数量 (0-5张)',
  
  -- ---- 渠道信息 (退款处理后由回调填充) ----
  `channel` VARCHAR(16) DEFAULT NULL COMMENT '退款渠道 (ALIPAY/WXPAY/BANK_TRANSFER), 由支付回调写入',
  `channel_trade_no` VARCHAR(64) DEFAULT NULL COMMENT '渠道交易号 (第三方流水号, 用于对账和查账)',
  `channel_callback_raw` TEXT DEFAULT NULL COMMENT '渠道回调原始报文 (JSON格式, 用于问题排查)',
  
  -- ---- 审核信息 ----
  `review_type` TINYINT DEFAULT 0 COMMENT '审核方式: 0-自动审核 1-人工审核',
  `reviewer_id` BIGINT UNSIGNED DEFAULT NULL COMMENT '审核人ID (人工审核时填写)',
  `reviewed_at` TIMESTAMP NULL DEFAULT NULL COMMENT '审核时间',
  `reject_reason` VARCHAR(255) DEFAULT NULL COMMENT '拒绝原因 (审核拒绝时填写)',
  
  -- ---- 时间字段 ----
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间 (即用户发起退款的时间)',
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '最后更新时间',
  `finished_at` TIMESTAMP NULL DEFAULT NULL COMMENT '完成时间 (终态时写入: 成功/失败/超时/取消)',
  
  -- ---- 主键与索引 ----
  PRIMARY KEY (`id`),
  -- 业务查询索引: 按订单号查退款记录
  KEY `idx_order_id` (`order_id`),
  -- 用户维度查询: 查询某用户的退款列表
  KEY `idx_user_id` (`user_id`),
  -- 状态筛选: 查询待处理的退款 (定时任务使用)
  KEY `idx_status_created` (`status`, `created_at`),
  -- 渠道对账: 按渠道交易号查询
  KEY `idx_channel_trade_no` (`channel_trade_no`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='退款记录表 (PRD业务实体: 退款单)';
```

**字段 → PRD 业务术语 完整对照表**:

| 字段名 | PRD术语 | 数据来源 | 写入时机 | 可读/可写 |
|--------|---------|----------|----------|----------|
| id | 退款编号(系统生成) | 自增主键 | INSERT时 | 只读 |
| order_id | 订单编号 | 用户输入(路径参数) | INSERT时 | 只读 |
| user_id | 买家身份 | JWT解析 | INSERT时 | 只读 |
| apply_amount | 申请退款金额 | 用户输入 | INSERT时 | 只读 |
| actual_amount | 实际退款金额 | 支付渠道回调 | UPDATE(EP-003/EP-006) | 只读 |
| status | 退款状态 | 业务流程驱动 | 多步骤UPDATE | 只读 |
| reason_code | 退款原因 | 用户选择 | INSERT时 | 只读 |
| reason_detail | 原因补充说明 | 用户输入 | INSERT时 | 只读 |
| channel | 退款方式 | 支付渠道决定 | UPDATE(EP-003) | 只读 |
| channel_trade_no | 第三方流水号 | 支付渠道返回 | UPDATE(EP-006) | 只读 |
| review_type | 审核方式 | 系统判定 | UPDATE(审核时) | 只读 |
| reject_reason | 拒绝原因 | 审核人填写 | UPDATE(拒绝时) | 只读 |

#### 7.3 时序图（必须覆盖所有入口）

**不再只有一个大时序图,而是按入口分别绘制**:

##### EP-001: 发起退款 (HTTP同步流程)

```mermaid
sequenceDiagram
    participant U as 👤 用户
    participant GW as 🌐 API网关
    participant H as Handler<br/>RefundHandler
    participant S as Service<br/>RefundService
    participant O as OrderService
    participant R as Repo<br/>RefundRepo
    participant DB as 💾 MySQL
    participant MQ as 📨 RabbitMQ
    participant Cache as ⚡ Redis

    U->>GW: POST /api/v1/orders/{orderId}/refund<br/>{reason, amount}
    GW->>H: 路由 + 认证中间件
    
    Note over H: Step1: 参数校验
    H->>H: 校验 orderId 格式<br/>校验 amount > 0
    
    Note over H: Step2: 权限校验
    H->>Cache: 分布式锁 lock:refund:{orderId}:create
    Cache-->>H: 获取锁成功
    
    Note over S: Step3: 业务规则校验
    H->>S: CreateRefundCommand
    S->>O: GetOrder(orderId)
    O->>DB: SELECT * FROM orders WHERE id=?
    DB-->>O: OrderEntity
    O-->>S: OrderDTO
    S->>S: 校验规则:<br/>1. order.userId == currentUserId<br/>2. order.status IN [PAID, SHIPPED]<br/>3. now - order.deliveredAt < 72h<br/>4. amount <= order.paidAmount
    
    Note over R: Step4: 持久化
    S->>R: Save(refundAggregate)
    R->>DB: INSERT INTO refund_records ...
    DB-->>R: InsertResult (refundId)
    R-->>S: RefundAggregate with ID
    
    Note over MQ: Step5: 发布领域事件
    S->>MQ: Publish(RefundCreatedEvent)<br/>Topic: order.refund.created
    
    Note over Cache: Step6: 释放锁
    S->>Cache: DEL lock:refund:{orderId}:create
    
    S-->>H: RefundCreateResult
    H-->>GW: {refundId, status: PENDING_REVIEW}
    GW-->>U: 201 Created
```

##### EP-003: 退款结果通知 (MQ异步流程)

```mermaid
sequenceDiagram
    participant PS as 💳 支付服务
    participant MQ as 📨 RabbitMQ
    participant C as Consumer<br/>RefundResultConsumer
    participant S as Service<br/>RefundService
    participant R as Repo<br/>RefundRepo
    participant DB as 💾 MySQL
    participant NS as 📢 通知服务
    participant Log as 📋 审计日志

    PS->>MQ: 发送退款结果消息<br/>Topic: order.refund.result.notification
    MQ->>C: 投递消息
    
    Note over C: Step1: 消息校验
    C->>C: Schema Validation<br/>EventId 去重检查
    
    Note over S: Step2: 更新退款状态
    C->>S: ProcessRefundResultCommand
    S->>R: FindById(refundId)
    R->>DB: SELECT * FROM refund_records WHERE id=?
    DB-->>R: RefundRecord
    R-->>S: RefundEntity
    
    alt 退款成功
        S->>S: status = SUCCESS<br/>actual_amount = payload.amount<br/>channel = payload.channel<br/>channel_trade_no = payload.tradeNo
    else 退款失败
        S->>S: status = FAILED<br/>记录失败原因
    end
    
    S->>R: UpdateStatus(refundEntity)
    R->>DB: UPDATE refund_records SET ... WHERE id=?
    DB-->>R: OK
    
    Note over NS: Step3: 发送通知
    S->>NS: SendRefundNotification(userId, refundId, result)
    NS->>NS: 推送站内信 + SMS + AppPush
    
    Note over Log: Step4: 审计日志
    S->>Log: AuditLog(action=REFUND_RESULT, detail=...)
    
    S-->>C: ProcessResult(ACK)
    C-->>MQ: ACK (消息消费成功)
```

##### EP-004: 超时自动关闭 (定时任务流程)

```mermaid
sequenceDiagram
    participant Scheduler as ⏰ 调度器
    participant Job as 🔧 TimeoutCloseJob
    participant Lock as 🔒 Redis锁
    participant S as Service<br/>RefundService
    participant R as Repo<br/>RefundRepo
    participant DB as 💾 MySQL
    participant MQ as 📨 RabbitMQ

    Scheduler->>Job: 触发 (每5分钟)
    
    Note over Lock: Step1: 获取分布式锁
    Job->>Lock: SETNX lock:refund:timeout:check TTL=240s
    Lock-->>Job: 获取成功 (另一实例未执行)
    
    Note over R: Step2: 查询超时记录
    Job->>S: ExecuteTimeoutCheck()
    S->>R: FindPendingTimeoutRecords(limit=100)
    R->>DB: SELECT * FROM refund_records<br/>WHERE status='PENDING_REVIEW'<br/>AND created_at < NOW() - INTERVAL 72 HOUR<br/>LIMIT 100
    DB-->>R: RefundRecord[] (最多100条)
    R-->>S: records
    
    Note over DB: Step3: 批量更新
    loop 每条超时记录
        S->>R: BatchUpdateStatus(ids, TIMEOUT_CLOSED)
        R->>DB: UPDATE refund_records<br/>SET status=5, closed_reason='TIMEOUT'<br/>WHERE id IN (...)
    end
    DB-->>R: affected rows
    
    Note over MQ: Step4: 发布超时事件
    S->>MQ: Publish(RefundTimeoutEvents[])
    
    Note over Lock: Step5: 释放锁
    Job->>Lock: DEL lock:refund:timeout:check
    
    Job-->>Scheduler: 完成 (耗时 < 4min)
```

#### 7.4 技术特性评估（并发参数、技术缺陷与特点）⭐

> **强制要求**：每份技术设计文档必须包含技术特性评估章节，量化说明关键技术参数，并坦诚指出技术方案的缺陷与特点，为后续运维和演进提供参考依据。

##### 7.4.1 并发与性能参数

```markdown
### 并发与性能参数评估

| 参数 | 数值 | 依据/说明 |
|------|------|----------|
| **预估 QPS（峰值）** | X req/s | [来自 PRD 或历史数据估算] |
| **预估 TPS（写入峰值）** | X tx/s | [并发写入事务数] |
| **数据库连接池大小** | 推荐: min=10, max=50 | [基于 QPS × 平均响应时间估算] |
| **线程池参数（核心线程）** | 推荐: CPU 核心数 × 2 | [IO 密集型任务推荐] |
| **线程池参数（最大线程）** | 推荐: CPU 核心数 × 4 | [根据 P99 响应时间调整] |
| **线程池队列容量** | 推荐: 1000 | [防止 OOM，超出后触发 Reject 策略] |
| **MQ 消费并发数** | 推荐: 3~5 | [基于消费速率与分区数] |
| **Redis 连接池大小** | 推荐: min=5, max=20 | [基于缓存调用频率] |
| **接口超时时间（P99 目标）** | ≤ 500ms | [依据 PRD 非功能需求] |
| **定时任务最大执行时长** | < 调度间隔的 80% | [防止任务堆叠] |

> ⚠️ **说明**：以上参数为初始推荐值，需在压测后根据实际数据调整。
```

##### 7.4.2 技术缺陷与风险点

```markdown
### 技术缺陷与已知风险

| # | 缺陷/风险点 | 严重程度 | 根因 | 缓解措施 | 是否可接受 |
|---|------------|---------|------|---------|----------|
| 1 | [缺陷描述] | 🔴 高 / 🟠 中 / 🟡 低 | [技术原因] | [缓解方案] | 是/否 |
| 2 | 分布式锁超时导致重复执行 | 🟠 中 | Redis 锁未正确续期 | 使用 Redisson WatchDog / 幂等设计 | 是 |
| 3 | 大事务性能瓶颈 | 🟠 中 | 多表操作在同一事务中 | 拆分事务 + 补偿机制 | 是 |
| 4 | 消息堆积导致延迟 | 🟡 低 | MQ 消费者单点 | 水平扩展消费者 + 死信队列 | 是 |
```

##### 7.4.3 技术方案特点与适用说明

```markdown
### 技术方案特点

**本方案的核心技术特点**：

1. **[特点名称]**
   - 描述：[详细说明该技术方案的特点]
   - 对系统的影响：[正面或负面影响]
   - 运维关注点：[运维人员需要关注的事项]

2. **[特点名称]**
   - 描述：...

**与同类方案的差异**：
| 维度 | 本方案 | 同类方案 A | 说明 |
|------|--------|-----------|------|
| 消息可靠性 | At-Least-Once | At-Most-Once | 需配合幂等设计 |
| 状态一致性 | 最终一致 | 强一致 | 适合高吞吐场景 |

**使用本技术方案的前提条件**：
- [ ] [前提条件 1]
- [ ] [前提条件 2]
```

##### 7.4.4 容量规划估算

```markdown
### 容量规划

| 资源 | 当前估算 | 1年后估算 | 计算依据 |
|------|---------|---------|--------|
| 数据库存储 | X GB/月 | Y GB/月 | [单条记录大小 × 日均单量 × 30] |
| Redis 内存 | X MB | Y MB | [缓存 Key 数 × 平均 Value 大小] |
| 日志存储 | X GB/天 | Y GB/天 | [日志级别 × QPS × 平均日志大小] |
| 带宽消耗 | X Mbps | Y Mbps | [平均响应包大小 × QPS] |
```

---

#### 7.5 影响范围评估

评估本次设计对现有系统的影响:

```markdown
## 影响范围评估

### 直接影响模块
1. **订单模块** (`internal/order/`)
   - 新增退款相关接口
   - 修改订单状态流转逻辑 (增加 REFUNDING 中间状态)
   
2. **支付模块** (`internal/payment/`)
   - 新增退款渠道适配
   - 新增退款结果回调处理
   
3. **库存模块** (`internal/inventory/`)
   - 新增库存回滚逻辑 (退款成功后恢复库存)

### 间接影响
- **消息队列**: 新增 2 个 Topic (order.refund.created, order.refund.result.notification)
- **数据库**: 新增 `refund_records` 表, `orders` 表新增 `refund_status` 字段
- **缓存**: 需要缓存退款状态 (Redis Key: refund:{orderId}:status)
- **定时任务**: 新增 1 个超时关闭 Job

### 入口影响清单
| 受影响的现有入口 | 影响类型 | 说明 |
|-----------------|---------|------|
| GET /api/v1/orders/{id} | 响应扩展 | 返回数据新增 refundInfo 字段段 |
| POST /api/v1/orders/{id}/cancel | 前置校验增强 | 有进行中的退款时不允许取消订单 |
| GET /api/v1/users/{id}/orders | 查询扩展 | 列表接口支持按退款状态筛选 |
```

### 8-output. 输出产物（三份独立文档）

> **v3.1 强制要求**：必须生成以下**三份独立文档**，每份文档职责单一，相互引用，共同构成完整的技术设计体系。

#### 文档 1：技术设计文档

- **路径**: `.aisdd/workspaces/session_YYYYMMDD_HHMMSS/tech-design.md`
- **模板**: `skills/tech-generate/templates/tech-design-template.md`
- **版本号**: V1.0.0
- **内容职责**:
  - 文档信息 & 版本修订记录
  - 需求映射（FR-xxx 追溯）
  - 技术方案选型对比（多方案 + 采用建议）
  - 系统入口清单（EP-xxx 枚举）
  - 整体设计（架构图 + 用例图）
  - 数据流与信息流（DFD + 状态机）
  - 三角追溯矩阵
  - 详细设计（时序图 + 交互图 + 前端设计）
  - 技术特性评估（并发参数 + 缺陷 + 容量规划）
  - 影响范围 & 测试要点 & 风险评估
- **外部引用**:
  - `> 详细接口契约请见: contracts/api-contract.yaml`
  - `> 数据模型及 DDL 请见: data-model/data-model.md`

#### 文档 2：API 接口契约

- **路径**: `.aisdd/workspaces/session_YYYYMMDD_HHMMSS/contracts/api-contract.yaml`
- **模板**: `skills/tech-generate/templates/api-contract-template.yaml`
- **版本号**: 1.0.0（遵循 OpenAPI `info.version`）
- **内容职责**:
  - `openapi: 3.1.0` 规范头
  - 所有 HTTP API 路径定义（对应 tech-design.md 中的 EP-xxx）
  - 请求体 Schema（含 PRD 术语注释）
  - 响应体 Schema（含状态码和错误响应）
  - 枚举类型 Schema
  - 安全认证方案（securitySchemes）
  - 可复用参数和响应组件（components）
- **注意事项**: 仅包含 HTTP API 契约；MQ/RPC/定时任务的契约在 tech-design.md 中内联定义

#### 文档 3：数据模型设计文档

- **路径**: `.aisdd/workspaces/session_YYYYMMDD_HHMMSS/data-model/data-model.md`
- **模板**: `skills/tech-generate/templates/data-model-template.md`
- **版本号**: V1.0.0
- **内容职责**:
  - E-R 图（Mermaid `erDiagram`，标注 PK/FK）
  - 类图（Mermaid `classDiagram`，含 Entity/Service/Repository）
  - 数据库 DDL（所有新建表 + ALTER TABLE）
  - 字段 ↔ PRD 业务术语完整对照表
  - 索引设计说明
  - 数据迁移方案（如有）
  - 存储方案选型说明
  - 枚举值定义附录

---

## 文档结构模板

> **v3.1 三文档拆分说明**：以下模板仅展示**技术设计文档**（tech-design.md）的结构大纲。  
> - API 接口契约结构请参考模板文件：`templates/api-contract-template.yaml`  
> - 数据模型文档结构请参考模板文件：`templates/data-model-template.md`  
> - 技术设计文档内通过引用语句（`> 详细接口契约请见 ...` 和 `> 数据模型及 DDL 请见 ...`）指向另外两份文档，避免内容冗余。

### 小型需求(合并版)模板

```markdown
# [功能名称] 技术设计文档

## 1. 文档信息
- **文档版本**: V1.0.0
- **关联 PRD**: [PRD 文档标题] Vx.x.x
- **需求规模评估**: [小型] —— 功能点 N 个,影响模块 N 个
- **创建日期**: YYYY-MM-DD

## 2. 版本修订记录
| 版本号 | 修订日期 | 修订人 | 关联 PRD 版本 | 变更类型 | 变更描述 | 影响范围 |
|-------|---------|-------|-------------|---------|---------|---------|
| V1.0.0 | YYYY-MM-DD | AI Agent | PRD Vx.x.x | 新建 | 初始版本 | — |

## 3. 需求映射
| PRD 需求编号 | 需求描述 | 优先级 | 来源版本 |
|------------|---------|-------|---------|
| FR-001 | XXX | P0 | PRD V1.0.0 |

## 4. 技术方案选型对比 ⭐（多方案）
### 4.1 TD-001：[决策点名称] — 方案对比表 + 优劣分析 + 采用建议

## 5. 系统入口清单 ⭐
### 5.1 入口总览表
### 5.2 各入口详细定义 (含请求/响应/字段映射)

## 6. 整体设计概述
### 6.1 设计目标
### 6.2 技术方案简述
### 6.3 系统架构图（Mermaid flowchart — 分层结构）
### 6.4 用例图（Mermaid flowchart — 参与者 + 用例 + 系统边界）

## 7. 数据流与信息流 ⭐
### 7.1 数据流图 (DFD)
### 7.2 业务实体映射表 (技术↔PRD术语)
### 7.3 全链路数据变换追踪
### 7.4 状态机图 (含PRD术语注释)

## 8. 三角追溯矩阵 ⭐
### 8.1 接口→功能→数据表 映射

## 9. 数据模型设计 ⭐
### 9.1 E-R 图（Mermaid erDiagram）
### 9.2 类图（Mermaid classDiagram — 核心类结构与关系）

## 10. 详细设计
### 10.1 API 接口文档（OpenAPI 3.1 规范）
- 所有接口使用 `openapi: 3.1.0` 规范
- 每个接口标注关联 PRD 需求编号

### 10.2 后端设计
- 数据库变更(DDL 语句 + 字段业务含义标注)
- 核心业务逻辑(按时序图分入口绘制，每入口独立时序图)
- 交互图（跨模块调用）

### 10.3 前端设计 (如有)
- UI 组件设计
- 页面路由
- 状态管理
- 接口调用封装

## 11. 技术特性评估 ⭐
### 11.1 并发与性能参数（线程池/连接池/QPS 估算）
### 11.2 技术缺陷与已知风险
### 11.3 技术方案特点
### 11.4 容量规划估算

## 12. 影响范围与依赖
### 12.1 影响的现有模块
### 12.2 外部依赖
### 12.3 入口影响清单

## 13. 测试要点
## 14. 风险评估
```

### 概要设计模板(中型及以上需求)

```markdown
# [系统/模块名称] 概要设计说明书

## 1. 文档信息
## 2. 版本修订记录
## 3. 需求概述
### 3.1 需求来源
### 3.2 功能需求清单
### 3.3 非功能需求
### 3.4 UI 设计概述 (如有)

## 4. 技术方案选型对比 ⭐（多方案）
### 4.1 技术决策点识别
### 4.2 TD-001：[决策点] — 方案对比表 + 优劣分析 + 适用性分析 + 采用建议
### 4.N 其他关键技术决策...

## 5. 系统架构设计
### 5.1 整体架构图（Mermaid flowchart — 分层结构）
### 5.2 用例图（Mermaid flowchart — 参与者 + 用例 + 系统边界）
### 5.3 模块划分与职责
### 5.4 模块间依赖关系图

## 6. 系统入口清单 ⭐
### 6.1 入口总览表 (全类型)
### 6.2 HTTP API 入口详解
### 6.3 RPC / MQ / 定时任务 / 回调入口详解

## 7. 数据架构设计
### 7.1 E-R 图（Mermaid erDiagram — 核心数据模型）
### 7.2 类图（Mermaid classDiagram — 核心类结构与关系）
### 7.3 数据流转设计 (DFD)
### 7.4 业务实体映射 (技术↔PRD术语对照)
### 7.5 存储方案选型

## 8. 接口总体设计（OpenAPI 3.1 规范）
### 8.1 内部接口规范
### 8.2 外部接口规范
> 所有外部对外 HTTP API 使用 `openapi: 3.1.0` 规范输出 YAML

## 9. 信息流与追溯设计 ⭐
### 9.1 全链路数据变换追踪
### 9.2 状态机定义 (含PRD术语)
### 9.3 三角追溯矩阵 (接口→功能→数据表)

## 10. 技术特性评估 ⭐
### 10.1 并发与性能参数（线程池/连接池/QPS）
### 10.2 技术缺陷与已知风险
### 10.3 技术方案特点
### 10.4 容量规划估算

## 11. 部署架构设计
## 12. 关键技术决策与折衷
## 13. 风险评估与应对策略
## 14. 后续详细设计任务拆解
```

### 详细设计模板

```markdown
# [模块名称] 详细设计说明书

## 1. 文档信息
## 2. 版本修订记录
## 3. 模块概述
### 3.1 模块定位与职责
### 3.2 与概要设计的关系
### 3.3 需求映射

## 4. 入口级详细设计 ⭐ (按入口组织,而非按功能组织)
### 4.1 EP-xxx: [入口名称] 详细设计
#### 4.1.1 接口契约（OpenAPI 3.1 语法 `openapi: 3.1.0`）
#### 4.1.2 请求/响应字段 → PRD术语映射表
#### 4.1.3 处理流程（Mermaid sequenceDiagram 时序图）
#### 4.1.4 数据变换追踪表
#### 4.1.5 异常分支处理
### 4.2 EP-xxx: [下一个入口] 详细设计
...

## 5. 数据结构详细设计
### 5.1 E-R 图（Mermaid erDiagram）
### 5.2 类图（Mermaid classDiagram — 核心领域对象与服务类）
### 5.3 数据库表结构(DDL + 每个字段的业务含义)
### 5.4 字段 → PRD术语 完整对照表
### 5.5 索引设计及理由
### 5.6 数据迁移方案

## 6. 技术特性评估 ⭐
### 6.1 并发与性能参数（线程池/连接池/QPS 估算）
### 6.2 技术缺陷与已知风险
### 6.3 技术方案特点与适用说明
### 6.4 容量规划估算

## 7. 核心算法/业务规则说明
## 8. 异常处理设计 (按异常场景→对应入口组织)
## 9. 配置项说明
## 10. 性能设计
## 11. 安全设计
## 12. 测试要点 (按入口组织测试用例)
```

---

## 版本管理

### 版本号规范

采用语义化版本号(SemVer)格式: `主版本号.次版本号.修订号`

- **主版本号(Major)**: 重大架构变更、不兼容的接口改动
- **次版本号(Minor)**: 新增功能模块、新增接口、向前兼容的功能扩展
- **修订号(Patch)**: Bug 修复、文档错误更正、小幅优化

### 版本联动机制

技术设计文档的版本必须与 PRD 文档的版本联动:

| PRD 变更类型 | 技术设计文档操作 | 版本变更 |
|------------|----------------|---------|
| 新增功能需求 | 新增对应的设计章节 + 入口定义 + 数据流 | 次版本号 +1 |
| 修改/删除现有需求 | 修改或删除对应设计内容 + 更新入口/数据流 | 次版本号 +1 |
| 仅修正 PRD 文字/格式 | 无需变更设计文档 | 不变更 |
| 架构级重大调整 | 重新设计并标注废弃内容 | 主版本号 +1 |

---

## 质量检查

Agent 在生成文档后、交付前必须执行以下自检:

| # | 检查项 | 通过标准 | 版本 |
|---|-------|---------|------|
| 1 | PRD 依赖检查 | 文档中明确标注了关联 PRD 的版本号 | v1 |
| 2 | 需求映射检查 | 每个设计功能点都能追溯到 PRD 需求条目 | v1 |
| 3 | **入口完整性检查**⭐ | 所有入口(HTTP/RPC/MQ/Cron/Webhook/事件)均已枚举,无遗漏 | v2 |
| 4 | **入口→需求关联检查**⭐ | 每个入口都标注了关联的 PRD 需求编号 | v2 |
| 5 | **数据流完整性检查**⭐ | 每个入口都有对应的完整数据流(从输入到持久化) | v2 |
| 6 | **业务术语映射检查**⭐ | PRD 中的每个业务术语都能找到对应的技术字段 | v2 |
| 7 | **三角追溯检查**⭐ | 接口→功能→数据表的追溯矩阵无断裂 | v2 |
| 8 | **时序图覆盖检查**⭐ | 每个入口都有独立的时序图,不是笼统的一个大图 | v2 |
| 9 | 接口完整性检查 | 每个接口定义了完整的请求/响应参数和错误码 | v1 |
| 10 | DDL字段标注检查 | 每个数据库字段都有业务含义注释和PRD术语映射 | v2 |
| 11 | 异常处理检查 | 覆盖了主要异常场景及处理方式 | v1 |
| 12 | 影响范围检查 | 标注了对现有模块和入口的影响 | v2 |
| 13 | 引用完整性检查 | 所有文档内引用和外部引用均可追溯 | v1 |
| 14 | 模板完整性检查 | 各章节无缺失,无空占位符 | v1 |
| 15 | **多方案对比检查**⭐ | 每个关键技术决策点都有 ≥2 个方案的对比表 + 优劣分析 + 采用建议 | v3 |
| 16 | **用例图检查**⭐ | 整体设计包含用例图，体现参与者/用例/系统边界三要素 | v3 |
| 17 | **系统架构图检查**⭐ | 整体设计包含分层架构图（Mermaid flowchart） | v3 |
| 18 | **E-R 图检查**⭐ | 包含使用 Mermaid `erDiagram` 绘制的 E-R 图，标注 PK/FK 和关系描述 | v3 |
| 19 | **类图检查**⭐ | 包含使用 Mermaid `classDiagram` 绘制的核心类图，含 Service/Entity/Repository | v3 |
| 20 | **OpenAPI 3.1 检查**⭐ | 所有 HTTP API 文档使用 `openapi: 3.1.0`，不是 3.0.0 | v3 |
| 21 | **技术特性评估检查**⭐ | 包含并发参数估算（线程池/连接池/QPS）+ 技术缺陷列表 + 容量规划 | v3 |
| 22 | **三文档完整性检查**⭐ | 必须同时生成 tech-design.md + api-contract.yaml + data-model.md 三份文档，缺一不可 | v3.1 |
| 23 | **文档交叉引用检查**⭐ | tech-design.md 中有引用链接指向 api-contract.yaml 和 data-model.md；operationId 与 EP-xxx 编号一致 | v3.1 |
| 24 | **数据模型独立性检查**⭐ | E-R 图、类图、DDL 均在 data-model.md 中，tech-design.md 中通过引用指向而非重复内容 | v3.1 |
| 25 | **API 契约独立性检查**⭐ | 所有 HTTP API 的 Schema 均在 api-contract.yaml 中定义，tech-design.md 不重复定义 Schema | v3.1 |

## 禁止行为

Agent 在生成文档时严禁以下行为:

- ❌ 在 PRD 缺失或 PRD 版本无效的情况下生成技术设计文档
- ❌ **遗漏任何类型的入口**（特别是 MQ Consumer 和定时任务这类"隐形入口"） ⭐ v2.0
- ❌ **只画一个大时序图而不按入口拆分** ⭐ v2.0
- ❌ **DDL 字段缺少业务含义注释** ⭐ v2.0
- ❌ **缺少技术字段与 PRD 业务术语的映射关系** ⭐ v2.0
- ❌ 在有 UI 文档的情况下忽略 UI 信息，生成与设计稿不一致的前端设计
- ❌ 跳过规模评估，盲目套用模板
- ❌ 生成空洞的章节内容（如"待补充"、"略"等占位语）
- ❌ 忽略 PRD 更新，仍基于旧版本 PRD 生成或更新文档
- ❌ 在更新文档时遗漏修改版本修订记录
- ❌ 生成的技术方案与 PRD 需求无追溯关系
- ❌ **只给出唯一技术方案而不提备选项**——每个关键技术决策必须有 ≥2 个方案对比 ⭐ v3.0
- ❌ **整体设计缺少 Mermaid 图表**——禁止只有文字描述，必须有架构图、用例图、E-R 图等可视化图表 ⭐ v3.0
- ❌ **缺少用例图（Use Case Diagram）**——整体设计必须包含展示参与者、用例、系统边界的用例图 ⭐ v3.0
- ❌ **缺少 E-R 图**——数据模型设计必须使用 Mermaid `erDiagram` 绘制实体关系图 ⭐ v3.0
- ❌ **缺少类图**——核心领域设计必须使用 Mermaid `classDiagram` 展示类结构与关系 ⭐ v3.0
- ❌ **使用 OpenAPI 3.0.0 而非 3.1.0**——所有 HTTP API 文档必须使用 `openapi: 3.1.0` ⭐ v3.0
- ❌ **缺少技术特性评估**——必须量化并发参数（线程池/连接池/QPS）并列出已知技术缺陷 ⭐ v3.0
- ❌ **方案对比只列表格不做结论**——每个技术决策对比必须有"采用建议"章节，给出明确的推荐和理由 ⭐ v3.0
- ❌ **只生成一份文档而不拆分**——必须同时输出 tech-design.md、api-contract.yaml、data-model.md 三份独立文档 ⭐ v3.1
- ❌ **将 API Schema 内联在技术设计文档中**——HTTP API 的请求/响应 Schema 必须在 api-contract.yaml 中定义，tech-design.md 通过引用指向 ⭐ v3.1
- ❌ **将 E-R 图/DDL 重复写在多份文档中**——E-R 图、类图、DDL 属于 data-model.md 的专属内容，其他文档通过引用链接指向 ⭐ v3.1
- ❌ **文档间 EP-xxx 编号不一致**——tech-design.md 的入口编号（EP-001 等）必须与 api-contract.yaml 的 operationId 保持一致 ⭐ v3.1
- ❌ **跳过技术调研直接填写方案对比表**——步骤 2 的多方案对比必须以步骤 1.5 调研报告为依据，禁止凭印象或经验直接填写方案对比数据 ⭐ v3.3
- ❌ **在存在新技术引入时省略调研报告**——只要本次需求引入了代码库/知识库中无记录的新技术组件，就必须生成 `tech-research-YYYYMMDD.md`，不可跳过 ⭐ v3.3
- ❌ **方案对比表中的数据无来源引用**——tech-design.md 的技术方案选型章节必须注明对应调研报告路径（`详细调研依据见: research/tech-research-YYYYMMDD.md`） ⭐ v3.3
- ❌ **以"已有经验"为由跳过调研而不留书面记录**——即使技术决策有历史结论（ADR/知识库），也必须在调研报告中引用来源，确保决策可追溯 ⭐ v3.3
- ❌ **调研报告缺少权威来源**——tech-research Skill 要求每条关键数据必须标注 URL 来源，无来源数据不得写入调研报告 ⭐ v3.4
- ❌ **新技术缺少代码示例**——对于项目未引入的新技术组件，调研报告必须包含可运行代码示例（依赖配置+最小化配置+业务场景示例+集成适配示例） ⭐ v3.4
- ❌ **多方案对比缺少融合度维度**——四维对比中"与当前项目技术融合度"权重最高（40%），缺少该维度则调研报告不合格 ⭐ v3.4
- ❌ **缺少改造成本评估**——选型建议中必须包含改造成本评估表（改造项/类型/工时/风险），缺少则调研报告不合格 ⭐ v3.4

## 输出产物

> **v3.4 规范**：每次执行依次产出以下文档——先调用 **tech-research Skill** 生成**技术调研报告**（步骤 1.5），再生成**三份核心技术设计文档**（步骤 2 之后）。各文档有独立版本号，相互交叉引用。

### 前置输出文档（步骤 1.5 产出，由 tech-research Skill 生成）

| 产物类型 | 输出路径 | 模板文件 | 核心内容 |
|---------|---------|---------|---------|
| **🔍 技术调研报告** | `.aisdd/workspaces/session_xxx/research/tech-research-YYYYMMDD.md` | `skills/tech-research/templates/tech-research-template.md` | 权威来源调研结论、四维对比（融合度40%+复杂度25%+社区20%+广泛15%）、代码示例、改造成本评估、选型建议、POC 计划 |

> 当所有技术决策点均已有历史结论（ADR/知识库）时，调研报告可简化为引用文档，但**文件必须存在**，不可省略。

### 核心输出文档（步骤 2 之后产出，三份，必须全部生成）

| 产物类型 | 输出路径 | 模板文件 | 核心内容 |
|---------|---------|---------|---------|
| **📄 技术设计文档** | `.aisdd/workspaces/session_xxx/tech-design.md` | `templates/tech-design-template.md` | 架构图、用例图、入口清单(EP-xxx)、数据流、时序图、交互图、技术特性评估、多方案对比（引用调研报告结论） |
| **📋 API 接口契约** | `.aisdd/workspaces/session_xxx/contracts/api-contract.yaml` | `templates/api-contract-template.yaml` | OpenAPI 3.1 定义，含所有 HTTP API 的请求/响应 Schema、枚举、错误码 |
| **🗄️ 数据模型文档** | `.aisdd/workspaces/session_xxx/data-model/data-model.md` | `templates/data-model-template.md` | E-R 图、类图、DDL、字段↔PRD术语对照表、索引设计、迁移方案 |

### 可选补充文档

| 产物类型 | 输出路径 | 说明 |
|---------|---------|------|
| 入口清单（可选） | `.aisdd/workspaces/session_xxx/entry_registry.md` | 独立的入口清单文件，用于快速查阅（已包含在技术设计文档中，可按需独立输出） |
| DDL 脚本（可选） | `.aisdd/workspaces/session_xxx/ddl/` | 独立 DDL 脚本文件，用于数据库变更执行（已包含在数据模型文档中，可按需独立输出） |

### 文档间引用规范

四份文档通过以下方式建立完整追溯链路：

```
tech-research-YYYYMMDD.md          ← 第一份产出（调研结论来源）
├── §7 调研结论  →  tech-design.md §4 技术方案选型对比
└── 调研报告版本、编号贯穿后续文档引用

tech-design.md
├── "技术调研依据见: research/tech-research-YYYYMMDD.md"    →  tech-research.md
├── "详细接口契约请见: contracts/api-contract.yaml #EP-001"  →  api-contract.yaml
├── "数据模型及 DDL 请见: data-model/data-model.md"         →  data-model.md
└── 入口 EP-xxx 编号、需求 FR-xxx 编号贯穿三份文档

api-contract.yaml
├── operationId: ep001-xxx  (对应 tech-design.md EP-001)
└── 字段描述中注明 PRD术语 和 FR-xxx

data-model.md
├── DDL 字段 COMMENT 注明 PRD术语
├── 字段对照表关联 FR-xxx
└── 类图方法签名与 tech-design.md 的时序图保持一致
```

## 相关 Skill

- **前置 Skill**:
  - [prd-review](../prd-review/SKILL.md) - PRD 评审通过后触发
  - [knowledge-init](../knowledge-init/SKILL.md) - 提供知识库上下文(现有入口和技术栈)
  - [tech-research](../tech-research/SKILL.md) - 技术调研（步骤 1.5 委托），生成含权威来源/代码示例/四维对比/改造成本的调研报告
- **后续 Skill**:
  - [tech-review](../tech-review/SKILL.md) - 技术设计评审(会重点检查入口完整性和追溯性)
  - [task-planner](../task-planner/SKILL.md) - 基于设计拆分任务(可按入口拆分任务)
  - [adr-generator](../adr-generator/SKILL.md) - 将调研结论归档为 ADR（建议）
