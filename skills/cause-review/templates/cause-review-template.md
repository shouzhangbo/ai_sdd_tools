---
# 复盘文档元信息（由 cause-review Skill 自动填充）
doc_type: RETROSPECTIVE
retro_id: RETRO-{{YYYYMMDD}}-{{SLUG}}
issue_id: ISSUE-{{YYYYMMDD}}-{{SEQ}}
title: "{{ISSUE_TITLE}}"
status: DRAFT  # DRAFT | ARCHIVED
severity: P0 / P1 / P2 / P3
created_at: "{{CREATED_AT}}"
archived_at: ~
author: "{{AUTHOR}}"
problem_type: bug / unimplemented-feature / tech-debt / design-flaw
related_tasks:
  - BUGFIX-{{ID}}    # 如有
  - FEATURE-{{ID}}   # 如有
related_requirements:
  - REQ-{{ID}}       # 关联需求（如有）
related_adr:
  - ADR-{{NNN}}      # 关联架构决策（如有）
---

> **📋 复盘文档（Retrospective）**
> 本文档记录从表象问题到根本原因的完整分析过程，以及对应的处置行动。
> 归档路径：`.aisdd/review/RETRO-{{YYYYMMDD}}-{{SLUG}}.md`

---

# {{ISSUE_TITLE}}

**复盘ID**: `RETRO-{{YYYYMMDD}}-{{SLUG}}`
**问题ID**: `ISSUE-{{YYYYMMDD}}-{{SEQ}}`
**严重程度**: {{SEVERITY}}
**问题类型**: {{PROBLEM_TYPE}}

---

## 修订历史

| 版本 | 时间 | 操作人 | 变更说明 |
|------|------|--------|----------|
| V1.0.0 | {{CREATED_AT}} | {{AUTHOR}} | 初版创建 |

---

## 一、事件信息

### 1.1 问题描述

> 用一段话概括这个问题的表象，让没有背景的人能够理解。

{{ISSUE_DESCRIPTION}}

### 1.2 原始输入

> 触发本次复盘的原始信息（错误堆栈 / 日志 / 用户反馈 / 告警）。

**输入类型**: 错误堆栈 / 日志片段 / 用户反馈 / 监控告警

```
{{RAW_INPUT}}
```

### 1.3 基本信息

| 属性 | 内容 |
|------|------|
| **问题发现时间** | {{DISCOVERED_AT}} |
| **问题发生时间** | {{OCCURRED_AT}}（从日志推断，或填"未知"） |
| **涉及模块** | {{AFFECTED_MODULES}} |
| **涉及接口/操作** | {{AFFECTED_OPERATIONS}} |
| **影响范围** | {{IMPACT_SCOPE}} |
| **严重程度** | {{SEVERITY}} |

### 1.4 现象时间线

> 按时间顺序描述问题的发现和蔓延过程。

| 时间 | 事件 | 来源 |
|------|------|------|
| {{TIME_1}} | {{EVENT_1}} | 日志 / 用户反馈 / 监控 |
| {{TIME_2}} | {{EVENT_2}} | 日志 / 用户反馈 / 监控 |

---

## 二、知识库关联

> Agent 在分析过程中检索知识库的发现，以及与本次问题相关的文档。

### 2.1 检索结果

| 知识库路径 | 关联内容 | 相关性 | 关键摘要 |
|-----------|----------|--------|----------|
| {{KB_PATH_1}} | {{KB_CONTENT_1}} | ⭐⭐⭐ 高 | {{KB_SUMMARY_1}} |
| {{KB_PATH_2}} | {{KB_CONTENT_2}} | ⭐⭐ 中 | {{KB_SUMMARY_2}} |

### 2.2 知识库缺失项

> 本次分析发现但尚未在知识库中记录的内容，供后续 `knowledge-init` 补充。

- [ ] {{KB_MISSING_1}}
- [ ] {{KB_MISSING_2}}

---

## 三、代码定位

### 3.1 定位路径

```
{{CALL_CHAIN}}
示例:
  ApiController.handler() → ServiceA.method() → ServiceB.method() ← 问题发生处
                                                    └─ ExternalClient.call()  ← 外部依赖
```

### 3.2 问题代码段

> 定位到的关键问题代码，使用注释标注问题所在。

**文件**: `{{FILE_PATH}}:{{LINE_START}}-{{LINE_END}}`

```{{LANGUAGE}}
{{CODE_SNIPPET}}
```

**代码问题说明**:

| 行号 | 问题描述 | 问题类型 |
|------|----------|----------|
| {{LINE_1}} | {{CODE_ISSUE_1}} | 逻辑错误 / 边界缺失 / 异常未处理 / 性能问题 |
| {{LINE_2}} | {{CODE_ISSUE_2}} | 逻辑错误 / 边界缺失 / 异常未处理 / 性能问题 |

### 3.3 调用链分析

> 从入口到问题点的完整调用链，标注各层的状态。

```mermaid
flowchart TD
    A["{{ENTRY_POINT}}"] --> B["{{LAYER_1}}"]
    B --> C["{{LAYER_2}} ⚠️ 问题发生处"]
    C --> D["{{EXTERNAL_DEP}} ❌ 异常来源"]
    
    style C fill:#fff3cd,stroke:#ffc107
    style D fill:#f8d7da,stroke:#dc3545
```

---

## 四、5Why 根因分析 ⭐⭐⭐

> 从表面现象逐层追问，每一层必须有证据支撑，直到找到可干预的根本原因。

### 4.1 分析概览

```mermaid
flowchart TD
    P["现象\n{{SURFACE_PROBLEM}}"]
    W1["Why 1\n{{WHY_1_SHORT}}"]
    W2["Why 2\n{{WHY_2_SHORT}}"]
    W3["Why 3\n{{WHY_3_SHORT}}"]
    W4["Why 4\n{{WHY_4_SHORT}}"]
    W5["Why 5\n{{WHY_5_SHORT}}"]
    R["🎯 根本原因\n{{ROOT_CAUSE_SHORT}}"]
    
    P --> W1 --> W2 --> W3 --> W4 --> W5 --> R
    
    style R fill:#d4edda,stroke:#28a745
```

### 4.2 逐层分析

---

#### 现象（表面问题）

> {直接观察到的问题，来自用户/日志/告警的原始描述}

**{{SURFACE_PROBLEM}}**

---

#### Why 1: {{WHY_1_QUESTION}}

> 追问: 为什么会出现上述现象?

**证据**:
```
{{WHY_1_EVIDENCE}}
（来源: 代码行 / 日志 / 数据库记录）
```

**答案**: {{WHY_1_ANSWER}}

---

#### Why 2: {{WHY_2_QUESTION}}

> 追问: 为什么会 [Why 1 的结论]?

**证据**:
```
{{WHY_2_EVIDENCE}}
（来源: 代码行 / 日志 / 数据库记录）
```

**答案**: {{WHY_2_ANSWER}}

---

#### Why 3: {{WHY_3_QUESTION}}

> 追问: 为什么会 [Why 2 的结论]?

**证据**:
```
{{WHY_3_EVIDENCE}}
（来源: 代码行 / 文档 / ADR）
```

**答案**: {{WHY_3_ANSWER}}

---

#### Why 4: {{WHY_4_QUESTION}}（如适用）

> 追问: 为什么会 [Why 3 的结论]?

**证据**:
```
{{WHY_4_EVIDENCE}}
```

**答案**: {{WHY_4_ANSWER}}

---

#### Why 5: {{WHY_5_QUESTION}}（如适用）

> 追问: 为什么会 [Why 4 的结论]?

**证据**:
```
{{WHY_5_EVIDENCE}}
```

**答案**: {{WHY_5_ANSWER}}

---

### 4.3 根本原因

> 5Why 分析的最终结论——最底层的、可干预的原因。

```
🎯 根本原因:
{{ROOT_CAUSE_FULL}}

类型: 代码缺陷 / 设计遗漏 / 需求不明确 / 流程缺失 / 外部依赖 / 测试覆盖不足
```

### 4.4 直接原因汇总

| 层级 | 原因描述 | 类型 | 是否可直接修复 |
|------|----------|------|---------------|
| 直接原因（Why 1） | {{WHY_1_ANSWER}} | 代码/配置/数据 | 是 / 否 |
| 间接原因（Why 2） | {{WHY_2_ANSWER}} | 设计/逻辑 | 是 / 否 |
| 根本原因（Why N） | {{ROOT_CAUSE_SHORT}} | 流程/决策 | 是 / 否 |

---

## 五、需求背景与设计回溯

> 追溯当时做出相关需求和设计决策时的上下文，理解"为什么当时这样做"。

### 5.1 原始需求上下文

| 属性 | 内容 |
|------|------|
| **需求ID** | {{ORIGINAL_REQ_ID}} |
| **需求名称** | {{ORIGINAL_REQ_TITLE}} |
| **创建时间** | {{ORIGINAL_REQ_DATE}} |
| **核心目标** | {{ORIGINAL_REQ_GOAL}} |
| **当时约束** | {{ORIGINAL_CONSTRAINTS}} |

**原始需求关键段落**（来自知识库引用）:

> {{ORIGINAL_REQ_QUOTE}}
> ——来源: `.aisdd/knowledges/business/requirements/{{ORIGINAL_REQ_FILE}}`

### 5.2 当时的设计决策

| 属性 | 内容 |
|------|------|
| **ADR 编号** | {{ADR_ID}} |
| **决策标题** | {{ADR_TITLE}} |
| **决策时间** | {{ADR_DATE}} |
| **决策前提** | {{ADR_CONTEXT_KEY_PREMISE}} |
| **选择方案** | {{ADR_DECISION}} |
| **当时理由** | {{ADR_RATIONALE}} |
| **已知缺陷** | {{ADR_KNOWN_CONSEQUENCES}} |

**ADR 关键内容引用**:

> {{ADR_QUOTE}}
> ——来源: `.aisdd/knowledges/manual/adr/{{ADR_FILE}}`

### 5.3 上下文变化分析

| 维度 | 当时（决策时） | 现在 | 变化程度 |
|------|-------------|------|----------|
| 业务量级 | {{THEN_VOLUME}} | {{NOW_VOLUME}} | 🔴 大幅变化 / 🟡 小幅变化 / 🟢 基本不变 |
| 性能要求 | {{THEN_SLA}} | {{NOW_SLA}} | 🔴 / 🟡 / 🟢 |
| 团队规模 | {{THEN_TEAM}} | {{NOW_TEAM}} | 🔴 / 🟡 / 🟢 |
| 技术栈 | {{THEN_STACK}} | {{NOW_STACK}} | 🔴 / 🟡 / 🟢 |

**评估结论**:

> {{CONTEXT_CHANGE_EVALUATION}}
> （当时的决策在现在的上下文下是否仍然合理？为什么不再合理？）

---

## 六、问题分类与处置

### 6.1 分类结果

| 属性 | 内容 |
|------|------|
| **问题类型** | 🐛 Bug / 📋 需求缺陷 / 🆕 未实现需求 / 🔧 技术债 |
| **分类依据** | {{CLASSIFICATION_REASON}} |

**分类说明**:

```
问题类型判断依据:
  🐛 Bug:      代码实现与需求文档不符
  📋 需求缺陷: 需求文档设计有遗漏，代码按需求实现但需求本身有问题
  🆕 未实现需求: 需求文档未覆盖此场景，属于新场景
  🔧 技术债:   需求合理，但技术方案已不适应当前上下文，需要升级
```

### 6.2 处置决策

> 记录用户的处置决策（等待用户执行 cause-fix / cause-feature 后填充）。

| 处置项 | 类型 | 优先级 | 状态 | 关联文档 |
|--------|------|--------|------|----------|
| {{ACTION_1}} | Bug Fix / 新需求 | P0/P1/P2 | 待处理 / 处理中 / 已完成 | BUGFIX-{{ID}} |
| {{ACTION_2}} | Bug Fix / 新需求 | P0/P1/P2 | 待处理 / 处理中 / 已完成 | FEATURE-{{ID}} |

### 6.3 临时缓解措施（如有）

> 在根本解决方案落地之前，已采取或建议采取的临时措施。

| 措施 | 有效期 | 负责人 | 状态 |
|------|--------|--------|------|
| {{TEMP_MEASURE_1}} | {{EXPIRY_1}} | {{OWNER_1}} | 已实施 / 待实施 |

---

## 七、后续行动计划

### 7.1 Bug Fix 任务（如适用）

> 直接修复代码的任务，已生成子任务文档。

| 任务ID | 任务描述 | 涉及文件 | 优先级 | 状态 |
|--------|----------|----------|--------|------|
| BUGFIX-{{ID}} | {{BUGFIX_DESC}} | {{BUGFIX_FILES}} | {{BUGFIX_PRIORITY}} | 待处理 |

🔗 子任务文档: `.aisdd/review/tasks/BUGFIX-{{ID}}.md`

### 7.2 新需求/改进任务（如适用）

> 需要立项的改进或新需求，已生成子任务文档。

| 任务ID | 任务描述 | 期望目标 | 优先级 | 状态 |
|--------|----------|----------|--------|------|
| FEATURE-{{ID}} | {{FEATURE_DESC}} | {{FEATURE_GOAL}} | {{FEATURE_PRIORITY}} | 待处理 |

🔗 子任务文档: `.aisdd/review/tasks/FEATURE-{{ID}}.md`

### 7.3 流程改进建议

> 为避免同类问题再次发生，建议在研发流程中增加以下环节。

| 改进建议 | 涉及阶段 | 优先级 | 负责人 |
|----------|----------|--------|--------|
| {{PROCESS_IMPROVEMENT_1}} | 需求 / 设计 / 开发 / 测试 / 部署 | P0/P1/P2 | - |
| {{PROCESS_IMPROVEMENT_2}} | 需求 / 设计 / 开发 / 测试 / 部署 | P0/P1/P2 | - |

### 7.4 知识库更新建议

> 本次复盘发现的知识库缺失或过期内容，建议更新。

| 更新类型 | 目标路径 | 更新内容描述 | 优先级 |
|----------|----------|-------------|--------|
| 新增 | `.aisdd/knowledges/{{PATH}}` | {{KB_UPDATE_1}} | P1 |
| 更新(过期) | `.aisdd/knowledges/manual/adr/{{ADR_FILE}}` | 标记 ADR-{{NNN}} 为 superseded | P1 |

---

## 八、经验沉淀

> 从本次复盘中提炼出的通用经验，避免同类问题发生。

### 8.1 技术教训

> {从这次 Bug/问题中学到的技术层面的教训}

1. {{LESSON_TECH_1}}
2. {{LESSON_TECH_2}}

### 8.2 流程教训

> {从这次问题中发现的流程或规范层面的不足}

1. {{LESSON_PROCESS_1}}
2. {{LESSON_PROCESS_2}}

### 8.3 值得保留的好实践

> {在这次分析中发现的、值得继续坚持的好做法}

1. {{GOOD_PRACTICE_1}}
2. {{GOOD_PRACTICE_2}}

### 8.4 知识沉淀段（交付归档时自动汇入知识库）🆕

> 本段由 delivery-archive 归档时自动汇入 `.aisdd/knowledges/manual/faq.md` 的「🧠 经验沉淀」区，勿删除。
> 四要素格式对齐 knowledge-init docs/templates.md §13（kb.experience.entry）。

### 🧠 {{一句话问题标题}}

| 维度 | 内容 |
|------|------|
| 问题现象 | {{可复现的症状描述}} |
| 根因分析 | {{5Why 结论}} |
| 修复模式 | {{可复用的修复方法}} |
| 适用边界 | {{什么场景适用 / 不适用}} |

> 来源: RETRO-{{YYYYMMDD}}-{{SLUG}}

---

## 九、相关文档链接

| 文档类型 | 路径 | 说明 |
|----------|------|------|
| 原始需求 | `.aisdd/knowledges/business/requirements/{{REQ_FILE}}` | {{REQ_TITLE}} |
| 技术设计 | `.aisdd/knowledges/tech/architecture/{{DESIGN_FILE}}` | {{DESIGN_TITLE}} |
| ADR | `.aisdd/knowledges/manual/adr/{{ADR_FILE}}` | {{ADR_TITLE}} |
| Bug Fix 任务 | `.aisdd/review/tasks/BUGFIX-{{ID}}.md` | 代码修复任务 |
| 新需求任务 | `.aisdd/review/tasks/FEATURE-{{ID}}.md` | 需求立项任务 |

---

## 🤖 Agent 分析报告

> 由 cause-review Skill 自动生成，不得手动修改。

**复盘ID**: `RETRO-{{YYYYMMDD}}-{{SLUG}}`
**分析时间**: {{CREATED_AT}}

### 分析完整性检查

| 检查项 | 结果 | 备注 |
|--------|------|------|
| 输入类型识别 | ✅ / ⚠️ / ❌ | |
| 知识库关联检索 | ✅ / ⚠️ / ❌ | 检索了 N 处 |
| 代码定位完成 | ✅ / ⚠️ / ❌ | 定位到 N 处问题代码 |
| 5Why 追问层数 | ✅ / ⚠️ / ❌ | 共 N 层（建议≥3层） |
| 每层有证据支撑 | ✅ / ⚠️ / ❌ | |
| 根本原因类型明确 | ✅ / ⚠️ / ❌ | 类型: {{ROOT_CAUSE_TYPE}} |
| 需求背景回溯完成 | ✅ / ⚠️ / ❌ | 来源: {{RETRO_SOURCE}} |
| 设计决策回溯完成 | ✅ / ⚠️ / ❌ | ADR: {{ADR_ID}} |
| 问题已分类 | ✅ / ⚠️ / ❌ | 类型: {{PROBLEM_TYPE}} |
| 处置行动已定义 | ✅ / ⚠️ / ❌ | N 项行动 |

### 质量评估

| 维度 | 评分 | 说明 |
|------|------|------|
| 根因分析深度 | ⭐⭐⭐⭐⭐ | 追问了 N 层，到达根本原因 |
| 证据完整性 | ⭐⭐⭐⭐⭐ | N/N 层有明确证据 |
| 背景回溯完整性 | ⭐⭐⭐⭐⭐ | 找到原始需求 + ADR |
| 行动计划可执行性 | ⭐⭐⭐⭐⭐ | N 项行动有明确责任方 |

---

*📝 本文档由 [cause-review Skill](../SKILL.md) 自动生成，模板版本 v1.0.0*
*📌 归档路径: `.aisdd/review/RETRO-{{YYYYMMDD}}-{{SLUG}}.md`*
