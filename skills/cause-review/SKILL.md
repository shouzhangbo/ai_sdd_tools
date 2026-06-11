---
skillId: cause-review
name: 问题复盘与根因分析
version: 1.0.0
description: >
  以错误堆栈/日志/用户反馈为输入，通过知识库关联检索、代码定位、5Why 根因分析，
  逐层追溯到最底层原因，并回溯当时的需求背景与设计方案；最终将问题分类为
  Bug 或未实现需求，等待用户指令后转为 bug-fix 任务或新需求，并生成结构化复盘文档；
  用户确认"复盘归档"后将文档归档到 .aisdd/case_review/ 目录。
  当用户口头提到 case-review 或 case review 时，也按 cause-review skill 处理。
trigger:
  - 用户输入错误堆栈 / 日志片段 / 用户反馈
  - 用户手动执行 cause-review
  - 用户明确提到 case-review / case review
commands:
  cause-start:    启动复盘流程（接收错误信息作为输入）
  cause-classify: 对当前已完成 5Why 的问题进行分类（Bug / 未实现需求）
  cause-fix:      将问题转为 Bug Fix 子任务（输出给 task-planner）
  cause-feature:  将问题转为新需求子任务（输出给 mrd-generator）
  cause-archive:  确认复盘归档，将文档存入 .aisdd/case_review/
dependencies:
  - knowledge-init
  - mrd-generator
  - task-planner
output:
  - .aisdd/workspaces/session_xxx/cause-review_draft.md（复盘草稿）
  - .aisdd/case_review/RETRO-{YYYYMMDD}-{slug}.md（归档后的正式复盘文档）
  - .aisdd/case_review/tasks/BUGFIX-{ID}.md（Bug Fix 子任务，可选）
  - .aisdd/case_review/tasks/FEATURE-{ID}.md（新需求子任务，可选）
templates:
  - skills/cause-review/templates/cause-review-template.md
tags: [cause-review, 5why, root-cause, bug, incident, postmortem, knowledge-base]
---

# 问题复盘与根因分析 Skill

## 概述

复盘 Skill 是问题驱动的**逆向追溯引擎**。它不是简单地记录"发生了什么"，而是通过系统性的 5Why 分析，从表象问题一层层深挖到根本原因，再回溯到最初的需求背景和设计决策，最终形成完整的因果闭环。

> **核心理念**: "修复 Bug 很容易，理解 Bug 从哪里来才是真正的价值"。
>
> **别名兼容**: 如果用户在对话里说的是 `case-review` 或 `case review`，统一视为调用 `cause-review`，不要当成新的独立 skill。

### 核心流程概览

```mermaid
flowchart TD
    A["📥 Phase 0: 接收输入\n错误堆栈/日志/用户反馈"] --> B["Phase 1: 知识库关联\n检索 INDEX.md 找对应文档"]
    B --> C["Phase 2: 代码定位\n从文档→代码追溯逻辑"]
    C --> D["Phase 3: 5Why 根因分析\n逐层追问，不止于表象"]
    D --> E["Phase 4: 需求背景回溯\n为什么当时这样设计"]
    E --> F["Phase 5: 问题分类\nBug 还是未实现需求?"]
    F --> G["⏸️ 等待用户指令"]
    G --> H{"用户选择"}
    H -- "cause-fix" --> I["生成 Bug Fix 子任务\n输出给 task-planner"]
    H -- "cause-feature" --> J["生成新需求子任务\n输出给 mrd-generator"]
    H -- "仅记录/暂不处理" --> K["标记为 DEFERRED"]
    I --> L["Phase 6: 生成复盘文档\n使用标准模板"]
    J --> L
    K --> L
    L --> M["⏸️ 等待归档指令"]
    M -- "cause-archive" --> N["Phase 7: 归档\n.aisdd/review/"]
```

---

## Phase 0: 接收与解析输入

### 0.1 输入类型识别

Agent 必须首先识别输入的类型，以确定后续的分析策略：

| 输入类型 | 示例 | 分析策略 |
|----------|------|----------|
| **错误堆栈** | `NullPointerException at OrderService.java:142` | 精确到文件行号，直接代码定位 |
| **日志片段** | `ERROR [RefundService] refund failed: timeout after 30s` | 关键词提取 + 时序分析 |
| **用户反馈** | "退款后钱没到账，但订单显示退款成功" | 业务语义解析 → 功能点映射 |
| **监控告警** | `P99 latency spike: /api/refunds/apply reached 8.5s` | 性能维度 → 链路追踪分析 |
| **混合输入** | 以上多种信息同时提供 | 按重要性排序，逐一分析 |

### 0.2 输入结构化提取

Agent 从原始输入中提取以下结构化信息：

```
╔══════════════════════════════════════════════════════════════╗
║  🔍 输入解析结果（Agent 内部）                                  ║
╠══════════════════════════════════════════════════════════════╣
║  问题ID:       ISSUE-{YYYYMMDD}-{序号}                        ║
║  发生时间:     {从日志提取，或当前时间}                          ║
║  输入类型:     错误堆栈 / 日志 / 用户反馈 / 告警                 ║
║                                                              ║
║  关键信号:                                                    ║
║    • 涉及模块:   {推断出的模块名，如 RefundService}              ║
║    • 涉及操作:   {推断出的业务操作，如 退款申请}                  ║
║    • 错误性质:   {异常类型 / 错误码 / 业务异常描述}               ║
║    • 影响范围:   {单用户 / 部分用户 / 全量}                      ║
║                                                              ║
║  原始输入摘要:                                                 ║
║    {对原始输入的1-3句话概括}                                    ║
╚══════════════════════════════════════════════════════════════╝
```

### 0.3 多输入合并

当用户提供多条错误信息时，Agent 必须：
1. 判断是否属于同一个根因（相关性分析）
2. 如果相关：合并为一次复盘，在复盘文档中列出所有现象
3. 如果不相关：告知用户，建议分多次复盘

---

## Phase 1: 知识库关联检索

### 1.1 检索策略

Agent 必须**主动检索**知识库，而不是依赖用户补充背景。检索顺序：

```
Step 1: 读取 .aisdd/knowledges/INDEX.md
        找到与问题相关的模块/服务/功能的索引条目

Step 2: 按优先级检索以下知识库内容:
  优先级1（直接关联）:
    → .aisdd/knowledges/tech/code_blocks/ 
       查找涉及模块的代码块描述和接口清单
    → .aisdd/knowledges/tech/contracts/
       查找涉及接口的 API 契约文档
  
  优先级2（需求追溯）:
    → .aisdd/knowledges/business/requirements/
       查找与涉及功能相关的 PRD / MRD 文档
    → .aisdd/knowledges/business/domain-model.md
       查找领域模型和状态机定义
  
  优先级3（设计决策追溯）:
    → .aisdd/knowledges/manual/adr/
       查找与涉及模块/技术相关的 ADR（架构决策记录）
    → .aisdd/knowledges/tech/architecture/
       查找架构设计文档

Step 3: 同时检索当前 session 的工作区文档:
    → .aisdd/workspaces/session_*/prd.md（或 mrd_final.lock.md）
    → .aisdd/workspaces/session_*/tech_design_final.lock.md
       如果当前问题属于正在进行中的需求，优先使用 session 文档
```

### 1.2 知识库检索结果记录

```markdown
## 📚 知识库关联结果

| 检索来源 | 关联内容 | 相关性 | 关键摘要 |
|----------|----------|--------|----------|
| tech/code_blocks/refund.md | RefundService 模块说明 | ⭐⭐⭐ 高 | "退款超时处理使用同步阻塞调用..." |
| business/requirements/REQ-xxx.md | 退款功能需求文档 | ⭐⭐ 中 | "要求退款在30s内完成" |
| manual/adr/ADR-003-retry.md | 重试策略架构决策 | ⭐ 低 | "决定使用同步重试而非消息队列" |
```

### 1.3 知识库缺失处理

```
如果知识库中找不到相关内容:
  □ 输出提示: "⚠️ 知识库中未找到 {模块名} 的相关记录"
  □ 建议: "建议执行 kb-update 更新知识库后重试"
  □ 继续: 在知识库缺失的情况下，继续通过代码搜索分析（Phase 2）
  □ 记录: 在复盘文档中标注"知识库缺失项"，供后续 knowledge-init 补充
```

---

## Phase 2: 代码定位

### 2.1 代码定位策略

根据 Phase 0 提取的模块/操作信息和 Phase 1 的知识库结果，进行代码定位：

```
定位路径（按优先级）:

路径A（堆栈直接定位）:
  如果输入包含错误堆栈:
    → 从堆栈提取文件路径和行号
    → 直接读取对应文件的关键代码段
    → 向上追溯调用链（至多3层）

路径B（关键词定位）:
  如果输入是日志或用户反馈:
    → 从知识库 code_blocks 获取模块的文件路径
    → 搜索与错误关键词匹配的代码段
    → 重点关注: 异常处理、边界条件、状态变更、外部调用

路径C（功能反推定位）:
  如果输入是业务层面的用户反馈:
    → 从知识库 contracts 找到对应 API
    → 从 API 反推 Service → Repository → 外部调用链
    → 在每一层检查可能的逻辑缺陷
```

### 2.2 代码逻辑提取

定位到代码后，Agent 必须提取并记录以下内容：

```markdown
## 🔎 代码逻辑定位结果

### 定位路径
{文件路径} → {类名} → {方法名}:{行号}

### 关键代码段

```{language}
// 文件: src/service/RefundService.java:138-155
// 上下文: 退款执行主流程
public RefundResult executeRefund(Long refundId) {
    RefundRecord record = refundRepo.findById(refundId);
    // ⚠️ 问题代码: 此处同步调用第三方支付接口，无超时控制
    PaymentResult result = paymentClient.refund(record.getAmount()); 
    if (result.isSuccess()) {
        record.setStatus(RefundStatus.COMPLETED);
        refundRepo.save(record);
    }
    return RefundResult.of(result);
}
```

### 调用链追溯
```
RefundController.applyRefund(POST /api/refunds/apply)
  └─ RefundService.executeRefund()              ← 问题发生处
       └─ PaymentClient.refund()                ← 外部调用（无超时）
            └─ 第三方支付 API（偶发性慢响应）
```

### 发现的代码问题
1. `paymentClient.refund()` 无超时设置，依赖第三方超时（默认60s）
2. 没有重试逻辑，一旦超时直接失败
3. 异常处理不完整，超时异常未被捕获，导致状态机未更新
```

---

## Phase 3: 5Why 根因分析 ⭐⭐⭐ 核心

### 3.1 5Why 分析规范

**关键原则**: 每一个 Why 都必须有**证据支撑**（来自代码或文档），不允许主观臆断。追问直到满足以下终止条件之一：
- 到达**可控的根本原因**（流程缺失、设计决策错误、规范未遵守等）
- 到达**外部不可控因素**（需标注）
- 连续追问已超过 7 层且仍未收敛（标注为"根因待确认"）

```
╔══════════════════════════════════════════════════════════════╗
║  📐 5Why 分析标准格式                                          ║
╠══════════════════════════════════════════════════════════════╣
║                                                              ║
║  现象（表面问题）:                                             ║
║    {用户/日志/告警描述的表面现象}                               ║
║                                                              ║
║  Why 1: {为什么会出现这个现象?}                                 ║
║    → 证据: {代码行/日志/文档引用}                               ║
║    → 答案: {基于证据的结论}                                     ║
║                                                              ║
║  Why 2: {为什么会 [Why 1 的结论]?}                             ║
║    → 证据: {代码行/日志/文档引用}                               ║
║    → 答案: {基于证据的结论}                                     ║
║                                                              ║
║  Why N: {继续追问...}                                         ║
║    → 证据: {代码行/日志/文档引用}                               ║
║    → 答案: {基于证据的结论}                                     ║
║                                                              ║
║  🎯 根本原因: {最底层、可干预的原因}                             ║
║  类型: 代码缺陷 / 设计遗漏 / 需求不明确 / 流程缺失 / 外部依赖     ║
║                                                              ║
╚══════════════════════════════════════════════════════════════╝
```

### 3.2 5Why 分析示例

```
现象: 用户退款申请成功，但退款3天后仍未到账

Why 1: 为什么退款未到账?
  → 证据: 数据库查询 refund 表，status = 'FAILED'，failed_reason = 'PaymentClientTimeoutException'
  → 答案: 退款执行时支付接口调用超时，导致退款失败

Why 2: 为什么支付接口调用超时会导致退款最终失败（而不是重试）?
  → 证据: RefundService.java:154 — catch 块仅打印日志，未触发重试；
          任务队列中无补偿任务记录
  → 答案: 代码中没有超时重试逻辑，超时后直接更新为 FAILED 状态

Why 3: 为什么没有超时重试逻辑?
  → 证据: ADR-003-retry.md — "决定对退款使用同步调用，原因：实现简单，
          预计成功率>99%，不引入消息队列复杂度"
  → 答案: 架构决策时选择了同步调用方案，当时认为失败率极低可接受

Why 4: 为什么当时认为失败率低是可接受的?
  → 证据: PRD REQ-20260315 §7.1 性能期望 — "退款成功率>99.5%（排除用户侧原因）"
          + ADR-003 — "当前日均退款量<100单，手动重试可接受"
  → 答案: 当时业务量小，手动补偿的成本可接受；随着业务增长，
          该假设已不成立（当前日均已达 2000+ 单）

Why 5: 为什么业务量增长后没有及时更新补偿机制?
  → 证据: 知识库 business/requirements/ 中无关于补偿机制升级的需求记录；
          ADR-003 状态仍为 accepted（未被 superseded）
  → 答案: 缺乏对关键架构假设（"业务量小"）的定期复查机制，
          业务量达到阈值后没有触发技术设计复审

🎯 根本原因: 缺乏对关键架构假设的生命周期管理机制——ADR 中的前提条件
  （业务量级）发生变化时，没有触发架构方案的重新评估。
类型: 流程缺失（架构假设缺乏监控和复查触发器）
```

### 3.3 多因分析

当问题有多个并列根因时：

```mermaid
flowchart TD
    A["现象: 退款未到账"] --> B["直接原因: 支付接口超时"]
    A --> C["直接原因: 状态机未补偿"]
    
    B --> D["Why 2: 无超时控制"]
    C --> E["Why 2: 无重试/补偿逻辑"]
    
    D --> F["Why 3: 架构决策选择同步调用"]
    E --> F
    
    F --> G["Why 4: 当时业务量小，认为可接受"]
    G --> H["Why 5: 缺乏架构假设的复查机制"]
    
    H --> I["🎯 根本原因: 流程缺失"]
```

---

## Phase 4: 需求背景与设计回溯 ⭐

在找到根本原因后，必须回溯**当时的决策上下文**，理解"为什么当时这样做"。

### 4.1 回溯目标

```
回溯内容:
  □ 当时的需求是什么?（从 PRD/MRD 中提取）
  □ 当时的技术方案是什么?（从技术设计文档/ADR 中提取）
  □ 当时做出这个决策的理由是什么?（从 ADR 的 Context + Decision 中提取）
  □ 当时是否考虑过当前暴露的问题?（从 ADR 的 Consequences 中查看）
  □ 现在的上下文与当时相比发生了哪些变化?（对比分析）
```

### 4.2 回溯报告格式

```markdown
## 🕰️ 需求背景与设计回溯

### 原始需求上下文

| 属性 | 内容 |
|------|------|
| 需求ID | REQ-{ID}（来自知识库） |
| 需求名称 | {需求标题} |
| 需求时间 | {创建时间} |
| 核心目标 | {当时的业务目标} |
| 相关约束 | {当时的时间/资源/技术约束} |

**当时需求原文**（关键段落）:
> {从知识库 requirements 中提取的原文引用}

### 当时的设计决策

| 属性 | 内容 |
|------|------|
| ADR 编号 | ADR-{NNN} |
| 决策标题 | {ADR 标题} |
| 决策时间 | {ADR 创建时间} |
| 决策前提 | {ADR Context 中的关键前提条件} |
| 决策内容 | {选择了什么方案} |
| 当时考量 | {为什么选这个方案} |
| 已知风险 | {ADR Consequences 中提及的缺陷或风险} |

### 上下文变化分析

| 维度 | 当时（决策时） | 现在 | 变化程度 |
|------|-------------|------|----------|
| 业务量级 | {当时的量级} | {现在的量级} | 🔴/🟡/🟢 |
| 团队规模 | {当时} | {现在} | 🔴/🟡/🟢 |
| 技术栈 | {当时} | {现在} | 🔴/🟡/🟢 |
| 性能要求 | {当时的 SLA} | {现在的 SLA} | 🔴/🟡/🟢 |

**变化评估**: {当时的决策在现在的上下文下是否仍然合理？为什么？}
```

---

## Phase 5: 问题分类

### 5.1 分类标准

在完成根因分析和背景回溯后，Agent 对问题进行分类：

```mermaid
flowchart TD
    A["根本原因确认"] --> B{"是否与需求文档描述一致?"}
    B -- "一致，但代码实现有误" --> C["🐛 Bug\n代码与需求不符"]
    B -- "一致，代码也对，但需求本身有缺陷" --> D["📋 需求缺陷\n需求设计遗漏/不合理"]
    B -- "需求文档根本没有覆盖此场景" --> E["🆕 未实现需求\n需求范围外的场景"]
    B -- "需求合理，技术方案过时" --> F["🔧 技术债\n架构决策需要升级"]
    
    C --> G["分类: Bug Fix"]
    D --> H["分类: 需求变更 / 澄清"]
    E --> I["分类: 新需求"]
    F --> J["分类: 技术改进需求"]
    
    H --> K["统一走 cause-feature\n输入给 mrd-generator"]
    I --> K
    J --> K
    G --> L["走 cause-fix\n输入给 task-planner"]
```

### 5.2 分类结果呈现

Agent 完成分类后，必须向用户展示以下摘要并**等待用户指令**：

```
╔══════════════════════════════════════════════════════════════╗
║  📊 复盘分析完成 — 等待您的指令                                  ║
╠══════════════════════════════════════════════════════════════╣
║                                                              ║
║  问题ID: ISSUE-20260424-001                                  ║
║  问题描述: 退款申请成功但3天后未到账                             ║
║  分析耗时: ~2min                                              ║
║                                                              ║
║  🎯 根本原因:                                                 ║
║    缺乏对关键架构假设的生命周期管理机制                           ║
║    （ADR-003 的前提"业务量小"已不成立，但未触发复审）             ║
║                                                              ║
║  📂 问题分类: 技术债（架构决策需要升级）                          ║
║                                                              ║
║  🔗 关联的直接修复项（临时措施）:                                ║
║    • RefundService.java:154 — 增加超时控制和重试逻辑（Bug Fix）  ║
║                                                              ║
║  🔗 关联的改进项（根本解决）:                                    ║
║    • 退款补偿机制升级（技术改进需求）                             ║
║    • 增加架构假设监控指标（流程改进）                             ║
║                                                              ║
║  请选择下一步行动:                                             ║
║  ▶ cause-fix    — 仅处理直接 Bug Fix（临时措施）                ║
║  ▶ cause-feature — 立项补偿机制升级需求（根本解决）              ║
║  ▶ 两者都要      — 先 fix 再立项                               ║
║  ▶ 仅记录        — 暂不处理，记录在复盘文档中                    ║
║                                                              ║
╚══════════════════════════════════════════════════════════════╝
```

---

## Phase 5.A: cause-fix — Bug Fix 子任务生成

当用户执行 `cause-fix` 时，生成 Bug Fix 子任务文档并输出给 `task-planner`：

```markdown
### Bug Fix 子任务（精简版，存入 .aisdd/review/tasks/BUGFIX-{ID}.md）

---
task_type: bug-fix
issue_id: ISSUE-{ID}
retro_id: RETRO-{ID}
priority: P0 / P1 / P2
---

## Bug 描述

**现象**: {表面现象描述}
**根因**: {根本原因摘要}
**影响范围**: {受影响的用户/功能范围}

## 修复位置

| 文件 | 行号 | 问题描述 | 修复方向 |
|------|------|----------|----------|
| {文件路径} | {行号} | {具体问题} | {修复建议} |

## 验收标准

- Given {前置条件} When {操作} Then {预期结果}
- 回归测试: {需要覆盖的测试场景}

## 关联上下文

- 复盘文档: RETRO-{ID}
- 关联 ADR: ADR-{NNN}（如适用）
- 关联需求: REQ-{ID}（如适用）
```

> 生成后：自动传递给 `task-planner` Skill 作为输入，走标准的代码实现流程。

---

## Phase 5.B: cause-feature — 新需求/改进需求子任务生成

当用户执行 `cause-feature` 时，生成需求子任务文档并输出给 `mrd-generator`：

```markdown
### 需求子任务（精简版，存入 .aisdd/review/tasks/FEATURE-{ID}.md）

---
task_type: new-feature / tech-improvement
issue_id: ISSUE-{ID}
retro_id: RETRO-{ID}
priority: P0 / P1 / P2
---

## 需求背景（来自复盘）

**触发原因**: {从复盘得出的为什么需要这个需求}
**问题根因**: {根本原因摘要}
**期望解决**: {需要解决的核心问题}

## 初步需求描述

{对新需求/改进需求的初步描述，供 mrd-generator 作为输入启动澄清流程}

## 约束条件

- 不能破坏: {需要保持向后兼容的内容}
- 必须考虑: {已有的架构决策和约束}
- 参考 ADR: ADR-{NNN}（如适用）

## 关联上下文

- 复盘文档: RETRO-{ID}
- 原始需求: REQ-{ID}（如适用）
- 过期 ADR: ADR-{NNN}（如需要 supersede）
```

> 生成后：自动传递给 `mrd-generator` Skill 作为输入，走标准的需求澄清流程。

---

## Phase 6: 生成复盘文档

### 6.1 复盘文档生成规范

基于以上所有分析，使用 `skills/cause-review/templates/cause-review-template.md` 模板生成完整的复盘文档：

```
复盘文档内容来源:
  ├── Phase 0 输入解析   → §一、事件信息
  ├── Phase 1 知识库关联 → §二、知识库关联
  ├── Phase 2 代码定位   → §三、代码定位
  ├── Phase 3 5Why分析  → §四、5Why 根因分析
  ├── Phase 4 背景回溯   → §五、需求背景回溯
  ├── Phase 5 问题分类   → §六、问题分类与处置
  └── Phase 5.A/5.B     → §七、后续行动计划
```

### 6.2 文档命名规范

```
临时草稿: .aisdd/workspaces/session_xxx/cause-review_draft.md
归档文档: .aisdd/review/RETRO-{YYYYMMDD}-{slug}.md

slug 生成规则:
  取问题描述的前5个中文词或英文单词，转为 kebab-case
  示例: "退款申请成功但未到账" → "refund-apply-success-not-credited"
  示例: "Login page 500 error" → "login-page-500-error"
```

---

## Phase 7: 复盘归档（cause-archive）

### 7.1 归档触发条件

用户执行 `cause-archive` 命令，或在对话中明确表示"复盘归档"时触发。

### 7.2 归档流程

```yaml
归档流程:

1. 前置检查:
   □ cause-review_draft.md 是否存在?
   □ 问题分类是否已完成（Phase 5）?
   □ 复盘文档是否包含根本原因?（不允许归档"根因待确认"的文档）

2. 目录准备:
   □ 检查 .aisdd/review/ 目录是否存在，不存在则创建
   □ 检查 .aisdd/review/tasks/ 目录是否存在，不存在则创建

3. 归档主文档:
   源: .aisdd/workspaces/session_xxx/cause-review_draft.md
   目标: .aisdd/review/RETRO-{YYYYMMDD}-{slug}.md
   操作: 复制并在文档头部添加归档标记

4. 归档子任务文档（如已生成）:
   Bug Fix 任务: .aisdd/review/tasks/BUGFIX-{ID}.md （已在 Phase 5.A 生成）
   新需求任务: .aisdd/review/tasks/FEATURE-{ID}.md （已在 Phase 5.B 生成）

5. 更新复盘索引:
   读取: .aisdd/review/INDEX.md（不存在则创建）
   追加: 当前复盘记录到索引表

6. 知识库回写（可选，如发现知识库缺失项）:
   将 Phase 1 记录的"知识库缺失项"写入提示，
   建议用户执行 kb-update 补充相关知识

7. 输出归档结果（见 7.3）
```

### 7.3 归档结果输出

```
╔══════════════════════════════════════════════════════════════╗
║  ✅ 复盘归档完成                                               ║
╠══════════════════════════════════════════════════════════════╣
║                                                              ║
║  📄 复盘文档:                                                 ║
║    .aisdd/review/RETRO-20260424-refund-not-credited.md       ║
║                                                              ║
║  📋 子任务:                                                   ║
║    • .aisdd/review/tasks/BUGFIX-001.md （已传递给 task-planner）║
║    • .aisdd/review/tasks/FEATURE-001.md（已传递给 mrd-generator）║
║                                                              ║
║  📚 知识库缺失提示:                                            ║
║    ⚠️ 发现以下内容未在知识库中记录，建议补充:                     ║
║    • RefundService 的超时配置说明                              ║
║    • 支付系统 SLA 约定文档                                     ║
║                                                              ║
║  下一步:                                                      ║
║    → Bug Fix: 已可执行 task-planner（BUGFIX-001）              ║
║    → 新需求: 已可执行 mrd-generator（FEATURE-001）              ║
║                                                              ║
╚══════════════════════════════════════════════════════════════╝
```

### 7.4 复盘索引文件格式

```markdown
# 复盘记录索引（.aisdd/review/INDEX.md）

| 复盘ID | 日期 | 问题描述 | 分类 | 根本原因摘要 | 关联任务 |
|--------|------|----------|------|-------------|----------|
| RETRO-20260424-001 | 2026-04-24 | 退款申请成功但未到账 | 技术债 | ADR 前提条件过期，缺乏复查机制 | BUGFIX-001, FEATURE-001 |
```

---

## 目录结构

归档后 `.aisdd/review/` 的目录结构：

```
.aisdd/review/
├── INDEX.md                              # 复盘记录索引
├── RETRO-{YYYYMMDD}-{slug}.md           # 复盘主文档
├── RETRO-{YYYYMMDD}-{slug}-2.md         # 同日第2次复盘（如有）
└── tasks/
    ├── BUGFIX-{ID}.md                    # Bug Fix 子任务
    └── FEATURE-{ID}.md                  # 新需求/改进需求子任务
```

---

## 注意事项

1. **证据驱动**: 5Why 的每一层答案都必须有代码/文档证据，不允许主观猜测。
2. **追问到底**: 不能在"代码写错了"这一层停止，必须继续追问为什么会写错，直到可干预的根本原因。
3. **双轨分析**: 既要找到"是什么错了"（代码层），也要找到"为什么当时这样做"（设计层），二者缺一不可。
4. **等待用户确认**: Phase 5 分类后必须**等待用户指令**，不得自动转需求或自动 fix。
5. **子任务瘦身**: Bug Fix 和 Feature 子任务文档要**精简**，只包含必要信息，详细分析保留在主复盘文档中。
6. **归档不可逆**: 执行 `cause-archive` 后，复盘文档进入 review 目录，后续修改需记录变更。
7. **根因未确认不归档**: 如果根本原因仍不明确（标注为"根因待确认"），不允许执行归档，须继续分析。
8. **别名归一**: 用户说 `case-review` / `case review` 时，统一按 `cause-review` 处理，输出目录、命令名和归档规范仍以 `cause-review` 为准。

---

## 相关 Skill

- **前置依赖**:
  - [knowledge-init](../knowledge-init/SKILL.md) - 提供知识库检索能力
  - [init](../init/SKILL.md) - 确保 `.aisdd/` 目录结构存在
- **后续流转**:
  - [task-planner](../task-planner/SKILL.md) - 接收 Bug Fix 子任务，拆解为开发任务
  - [mrd-generator](../prd-generate/SKILL.md) - 接收新需求子任务，启动需求澄清流程
  - [delivery-archive](../delivery-archive/SKILL.md) - 在交付时引用复盘记录作为变更背景
