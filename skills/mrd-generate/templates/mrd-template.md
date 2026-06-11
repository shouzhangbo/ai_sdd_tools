---
# MRD 文档元信息（由 mrd-generator 自动填充）
doc_type: MRD
requirement_id: REQ-{{REQUIREMENT_ID}}
title: "{{REQUIREMENT_TITLE}}"
version: V1.0.0
status: DRAFT  # DRAFT | PENDING_REVIEW | CONFIRMED | LOCKED
created_at: "{{CREATED_AT}}"
confirmed_at: ~
author: "{{AUTHOR}}"
related_skills:
  - mrd-generator (生成)
  - mrd-review (评审 → 生成 PRD)
---

> **📋 MRD（市场需求文档）**
> 本文档聚焦 **"做什么"** 和 **"为什么做"**，面向 PM、业务方、架构师。
> 技术实现细节（接口设计、数据模型、UI 规范）由下游 **mrd-review** 在生成 PRD 时补充。

---

# {{REQUIREMENT_TITLE}}

**需求ID**: `REQ-{{REQUIREMENT_ID}}`
**版本**: V1.0.0
**状态**: DRAFT

---

## 修订历史

| 版本 | 修订时间 | 修订人 | 变更说明 |
|------|----------|--------|----------|
| V1.0.0 | {{CREATED_AT}} | {{AUTHOR}} | 初稿创建 |

---

## 一、市场背景与业务目标

### 1.1 背景

> 描述为什么需要这个需求——市场机会、用户痛点、业务问题或战略驱动。

{{BACKGROUND_DESCRIPTION}}

### 1.2 业务目标

> 本次需求期望达成的业务结果（定量或定性）。

| 目标编号 | 业务目标 | 衡量指标 | 预期收益 |
|----------|----------|----------|----------|
| OBJ-001 | {{GOAL_1}} | {{KPI_1}} | {{BENEFIT_1}} |
| OBJ-002 | {{GOAL_2}} | {{KPI_2}} | {{BENEFIT_2}} |

### 1.3 成功标准

> 验收 MRD 是否达成目标的具体可量化标准。

- [ ] {{SUCCESS_CRITERION_1}}
- [ ] {{SUCCESS_CRITERION_2}}
- [ ] {{SUCCESS_CRITERION_3}}

### 1.4 与战略定位的关系

> 说明本需求如何支撑产品/业务的核心战略目标。

{{STRATEGIC_ALIGNMENT}}

---

## 二、用户角色与价值

### 2.1 用户角色矩阵

| 角色 | 描述 | 与本需求的关系 | 核心诉求 |
|------|------|---------------|----------|
| {{ROLE_1}} | {{ROLE_1_DESC}} | 直接操作者 / 间接影响 | {{ROLE_1_NEED}} |
| {{ROLE_2}} | {{ROLE_2_DESC}} | 直接操作者 / 间接影响 | {{ROLE_2_NEED}} |

### 2.2 用户痛点

| 角色 | 当前痛点 | 严重程度 | 出现频率 |
|------|----------|----------|----------|
| {{ROLE_1}} | {{PAIN_POINT_1}} | 高/中/低 | 高/中/低 |
| {{ROLE_2}} | {{PAIN_POINT_2}} | 高/中/低 | 高/中/低 |

### 2.3 价值主张

> 本需求为每个角色带来的核心价值。

```
对 {{ROLE_1}} 而言:
  ✅ {{VALUE_1}}
  ✅ {{VALUE_2}}

对 {{ROLE_2}} 而言:
  ✅ {{VALUE_3}}
  ✅ {{VALUE_4}}
```

---

## 三、业务范围

### 3.1 本次范围（IN）

> 明确说明本次需求**包含**的业务场景。

| 场景 | 优先级 | 说明 |
|------|--------|------|
| {{SCENE_IN_1}} | P0 | {{SCENE_IN_1_DESC}} |
| {{SCENE_IN_2}} | P1 | {{SCENE_IN_2_DESC}} |
| {{SCENE_IN_3}} | P1 | {{SCENE_IN_3_DESC}} |

### 3.2 本次排除（OUT）

> 明确说明本次需求**不包含**的内容，防止范围蔓延。

| 排除项 | 排除原因 | 是否计划后续迭代 |
|--------|----------|-----------------|
| {{SCENE_OUT_1}} | {{REASON_1}} | 是 / 否 / 待定 |
| {{SCENE_OUT_2}} | {{REASON_2}} | 是 / 否 / 待定 |

### 3.3 灰色地带（GRAY）

> 本期部分支持但后续迭代扩展的功能。

| 灰色地带 | 本期支持程度 | 后续规划 |
|----------|-------------|----------|
| {{GRAY_1}} | {{GRAY_1_CURRENT}} | {{GRAY_1_PLAN}} |

### 3.4 业务场景树

```
{{REQUIREMENT_TITLE}} (L1)
├── {{DOMAIN_1}} (L2)
│   ├── {{SCENE_1_1}} (L3)
│   ├── {{SCENE_1_2}} (L3)
│   └── {{SCENE_1_3}} (L3)
├── {{DOMAIN_2}} (L2)
│   ├── {{SCENE_2_1}} (L3)
│   └── {{SCENE_2_2}} (L3)
└── {{DOMAIN_3}} (L2)
    ├── {{SCENE_3_1}} (L3)
    └── {{SCENE_3_2}} (L3)
```

---

## 四、业务流程与用户旅程

### 4.1 业务主流程图

> 必须使用 Mermaid flowchart，展示完整的业务决策链路。

```mermaid
flowchart TD
    A["🎯 {{TRIGGER}}"] --> B{"{{DECISION_1}}"}
    B -->|"{{PATH_YES}}"| C["{{STEP_1}}"]
    B -->|"{{PATH_NO}}"| D["{{STEP_2}}"]
    C --> E{"{{DECISION_2}}"}
    E -->|"{{PATH_A}}"| F["{{STEP_3}}"]
    E -->|"{{PATH_B}}"| G["{{STEP_4}}"]
    F --> H["✅ {{SUCCESS_END}}"]
    G --> I["❌ {{FAIL_END}}"]
    D --> J["⚠️ {{ALT_END}}"]
```

### 4.2 用户旅程地图

> 从用户视角展示端到端的体验历程，标注情感起伏。

```mermaid
journey
    title {{JOURNEY_TITLE}}
    section {{PHASE_1}}
      {{STEP_1}}: {{SCORE_1}}: {{ACTOR_1}}
      {{STEP_2}}: {{SCORE_2}}: {{ACTOR_1}}
    section {{PHASE_2}}
      {{STEP_3}}: {{SCORE_3}}: {{ACTOR_1}}
      {{STEP_4}}: {{SCORE_4}}: {{ACTOR_1}}
    section {{PHASE_3}}
      {{STEP_5}}: {{SCORE_5}}: {{ACTOR_1}}
      {{STEP_6}}: {{SCORE_6}}: {{ACTOR_1}}
```

### 4.3 核心状态流转图

> 展示业务实体（如订单、申请单）的状态机。

```mermaid
stateDiagram-v2
    [*] --> {{STATE_INIT}}: {{TRIGGER_CREATE}}
    {{STATE_INIT}} --> {{STATE_PROCESSING}}: {{TRIGGER_PROCESS}}
    {{STATE_INIT}} --> {{STATE_REJECTED}}: {{TRIGGER_REJECT}}
    {{STATE_PROCESSING}} --> {{STATE_SUCCESS}}: {{TRIGGER_SUCCESS}}
    {{STATE_PROCESSING}} --> {{STATE_FAILED}}: {{TRIGGER_FAIL}}
    {{STATE_FAILED}} --> {{STATE_PROCESSING}}: {{TRIGGER_RETRY}}
    {{STATE_SUCCESS}} --> [*]
    {{STATE_REJECTED}} --> [*]
    {{STATE_FAILED}} --> [*]
```

### 4.4 关键场景时序（业务层）

> 展示跨角色/系统的交互顺序（只到系统级，不到接口级）。

```mermaid
sequenceDiagram
    participant U as {{ACTOR_USER}}
    participant FE as {{ACTOR_FRONTEND}}
    participant SVC as {{ACTOR_SERVICE}}
    participant EXT as {{ACTOR_EXTERNAL}}

    U->>FE: {{ACTION_1}}
    FE->>SVC: {{ACTION_2}}
    SVC->>EXT: {{ACTION_3}}
    EXT-->>SVC: {{RESPONSE_3}}
    SVC-->>FE: {{RESPONSE_2}}
    FE-->>U: {{FEEDBACK_1}}
```

---

## 五、业务规则与约束

> ⚠️ 此处只记录**业务规则**（What/When/Who），不记录技术实现方案（How）。

### 5.1 核心业务规则

| 规则ID | 规则名称 | 触发条件 | 业务动作 | 优先级 | 备注 |
|--------|----------|----------|----------|--------|------|
| BR-001 | {{RULE_1_NAME}} | {{RULE_1_CONDITION}} | {{RULE_1_ACTION}} | P0 | {{RULE_1_NOTE}} |
| BR-002 | {{RULE_2_NAME}} | {{RULE_2_CONDITION}} | {{RULE_2_ACTION}} | P0 | {{RULE_2_NOTE}} |
| BR-003 | {{RULE_3_NAME}} | {{RULE_3_CONDITION}} | {{RULE_3_ACTION}} | P1 | {{RULE_3_NOTE}} |

### 5.2 异常处理规则

| 异常类型 | 异常场景 | 业务处理策略 | 用户感知 |
|----------|----------|-------------|----------|
| 用户输入异常 | {{EXCEPTION_1}} | {{HANDLE_1}} | {{USER_PERCEPTION_1}} |
| 业务规则冲突 | {{EXCEPTION_2}} | {{HANDLE_2}} | {{USER_PERCEPTION_2}} |
| 外部依赖异常 | {{EXCEPTION_3}} | {{HANDLE_3}} | {{USER_PERCEPTION_3}} |

### 5.3 数据约束

| 数据项 | 类型 | 约束规则 | 示例值 |
|--------|------|----------|--------|
| {{DATA_FIELD_1}} | 数字/文本/枚举 | {{CONSTRAINT_1}} | {{EXAMPLE_1}} |
| {{DATA_FIELD_2}} | 数字/文本/枚举 | {{CONSTRAINT_2}} | {{EXAMPLE_2}} |

---

## 六、上下游影响

### 6.1 上游依赖

| 依赖类型 | 依赖项 | 来源系统 | 就绪状态 | 风险 |
|----------|--------|----------|----------|------|
| 前置数据/状态 | {{UPSTREAM_1}} | {{SOURCE_1}} | ✅ 已有 / 🆕 新增 | {{RISK_1}} |
| 依赖服务 | {{UPSTREAM_2}} | {{SOURCE_2}} | ✅ 已有 / 🆕 新增 | {{RISK_2}} |
| 配置/权限 | {{UPSTREAM_3}} | {{SOURCE_3}} | ✅ 已有 / 🆕 新增 | {{RISK_3}} |

### 6.2 下游影响

| 影响类型 | 影响项 | 影响描述 | 影响程度 | 处置建议 |
|----------|--------|----------|----------|----------|
| 服务影响 | {{DOWNSTREAM_1}} | {{IMPACT_1}} | 高/中/低 | {{SUGGESTION_1}} |
| 数据变更 | {{DOWNSTREAM_2}} | {{IMPACT_2}} | 高/中/低 | {{SUGGESTION_2}} |
| 流程触发 | {{DOWNSTREAM_3}} | {{IMPACT_3}} | 高/中/低 | {{SUGGESTION_3}} |

### 6.3 系统集成点

```mermaid
graph TB
    subgraph 上游依赖
        U1["{{UPSTREAM_SYS_1}}"]
        U2["{{UPSTREAM_SYS_2}}"]
    end
    
    subgraph 本次需求
        C["{{CURRENT_SERVICE}}"]
    end
    
    subgraph 下游影响
        D1["{{DOWNSTREAM_SYS_1}}"]
        D2["{{DOWNSTREAM_SYS_2}}"]
    end
    
    U1 --> C
    U2 --> C
    C --> D1
    C --> D2
```

| 集成点 | 对接系统 | 集成方式 | 数据流向 | 依赖程度 |
|--------|----------|----------|----------|----------|
| INT-001 | {{INT_SYS_1}} | {{INT_METHOD_1}} | {{INT_FLOW_1}} | 强/弱/条件 |
| INT-002 | {{INT_SYS_2}} | {{INT_METHOD_2}} | {{INT_FLOW_2}} | 强/弱/条件 |

---

## 七、非功能性需求

> ⚠️ 此处只记录业务期望，具体技术指标由 mrd-review 在 PRD 中细化。

### 7.1 性能期望

| 场景 | 业务期望 | 参考量级 |
|------|----------|----------|
| {{PERF_SCENE_1}} | {{PERF_EXPECT_1}} | {{PERF_VOLUME_1}} |
| {{PERF_SCENE_2}} | {{PERF_EXPECT_2}} | {{PERF_VOLUME_2}} |

### 7.2 安全与合规要求

| 要求类型 | 具体要求 | 来源（法规/策略/业务） |
|----------|----------|----------------------|
| 数据安全 | {{SECURITY_REQ_1}} | {{SOURCE_1}} |
| 访问控制 | {{SECURITY_REQ_2}} | {{SOURCE_2}} |
| 合规要求 | {{COMPLIANCE_REQ_1}} | {{SOURCE_3}} |

### 7.3 可用性与可靠性

| 指标 | 业务期望 | 说明 |
|------|----------|------|
| 服务可用性 | {{AVAILABILITY}} | {{AVAILABILITY_NOTE}} |
| 数据一致性 | {{CONSISTENCY}} | {{CONSISTENCY_NOTE}} |
| 故障恢复 | {{RECOVERY}} | {{RECOVERY_NOTE}} |

---

## 八、用户故事列表

> 每个用户故事对应一个可独立交付的业务价值单元。

### 用户故事总览

| Story ID | 用户故事 | 优先级 | 业务价值 | 验收标准摘要 |
|----------|----------|--------|----------|-------------|
| US-001 | 作为 {{ROLE}}，我想 {{ACTION}}，以便 {{GOAL}} | P0 | 高 | {{AC_SUMMARY_1}} |
| US-002 | 作为 {{ROLE}}，我想 {{ACTION}}，以便 {{GOAL}} | P0 | 高 | {{AC_SUMMARY_2}} |
| US-003 | 作为 {{ROLE}}，我想 {{ACTION}}，以便 {{GOAL}} | P1 | 中 | {{AC_SUMMARY_3}} |

### 用户故事详情

---

#### US-001: {{US_001_TITLE}}

| 属性 | 内容 |
|------|------|
| **场景ID** | SCENE-{{MODULE}}-001 |
| **用户故事** | 作为 {{ROLE}}，我想 {{ACTION_DETAIL}}，以便 {{GOAL_DETAIL}} |
| **优先级** | P0 |
| **业务价值** | {{BUSINESS_VALUE}} |
| **前置条件** | {{PRECONDITION}} |
| **正常路径** | 1. {{STEP_1}} → 2. {{STEP_2}} → 3. {{STEP_3}} |
| **替代路径** | AP1: {{ALT_PATH_1}} |
| **异常路径** | E1: {{EXCEPTION_PATH_1}}; E2: {{EXCEPTION_PATH_2}} |
| **验收标准** | Given {{GIVEN}} When {{WHEN}} Then {{THEN}} |

---

#### US-002: {{US_002_TITLE}}

| 属性 | 内容 |
|------|------|
| **场景ID** | SCENE-{{MODULE}}-002 |
| **用户故事** | 作为 {{ROLE}}，我想 {{ACTION_DETAIL}}，以便 {{GOAL_DETAIL}} |
| **优先级** | P0 |
| **业务价值** | {{BUSINESS_VALUE}} |
| **前置条件** | {{PRECONDITION}} |
| **正常路径** | 1. {{STEP_1}} → 2. {{STEP_2}} → 3. {{STEP_3}} |
| **替代路径** | AP1: {{ALT_PATH_1}} |
| **异常路径** | E1: {{EXCEPTION_PATH_1}}; E2: {{EXCEPTION_PATH_2}} |
| **验收标准** | Given {{GIVEN}} When {{WHEN}} Then {{THEN}} |

---

## 九、优先级与交付计划

### 9.1 优先级划分

```
P0（Must Have）— 没有则产品无法交付/使用:
  • {{P0_STORY_1}}
  • {{P0_STORY_2}}

P1（Should Have）— 重要但可后续迭代:
  • {{P1_STORY_1}}
  • {{P1_STORY_2}}

P2（Could Have）— 有了更好，没有不影响核心价值:
  • {{P2_STORY_1}}
```

### 9.2 MVP 范围

> 最小可交付版本的业务场景清单。

| 场景 | 说明 | 验收要点 |
|------|------|----------|
| {{MVP_SCENE_1}} | {{MVP_SCENE_1_DESC}} | {{MVP_AC_1}} |
| {{MVP_SCENE_2}} | {{MVP_SCENE_2_DESC}} | {{MVP_AC_2}} |

### 9.3 迭代计划（参考）

| 迭代 | 目标 | 包含 Story | 里程碑 |
|------|------|-----------|--------|
| Iter-1（{{DATE_RANGE_1}}） | {{ITER_1_GOAL}} | US-001, US-002 | {{MILESTONE_1}} |
| Iter-2（{{DATE_RANGE_2}}） | {{ITER_2_GOAL}} | US-003, US-004 | {{MILESTONE_2}} |

---

## 十、附录与术语表

### 10.1 术语表

| 术语 | 定义 | 来源 |
|------|------|------|
| {{TERM_1}} | {{TERM_1_DEF}} | 业务术语 / 行业标准 |
| {{TERM_2}} | {{TERM_2_DEF}} | 业务术语 / 行业标准 |

### 10.2 竞品参考

| 竞品 | 对比维度 | 竞品方案 | 我们的差异化 |
|------|----------|----------|-------------|
| {{COMPETITOR_1}} | {{DIMENSION_1}} | {{COMP_SOLUTION}} | {{OUR_DIFF}} |

### 10.3 参考文档

| 文档名称 | 链接/位置 | 说明 |
|----------|-----------|------|
| {{REF_DOC_1}} | {{REF_LINK_1}} | {{REF_DESC_1}} |

### 10.4 变更记录

> 确认（CONFIRMED）后的修改必须记录在此。

| 变更ID | 变更版本 | 变更时间 | 变更类型 | 变更描述 | 影响范围 | 状态 |
|--------|----------|----------|----------|----------|----------|------|
| — | — | — | — | 初版创建 | — | — |

---

## 🤖 Agent 自检报告

> 由 mrd-generator 在生成时自动填充，不得手动修改。

**需求ID**: REQ-{{REQUIREMENT_ID}}
**版本**: V1.0.0
**生成时间**: {{CREATED_AT}}

### MRD 结构完整性检查

| 检查项 | 结果 | 备注 |
|--------|------|------|
| 需求ID正确且置顶 | ✅ / ⚠️ / ❌ | |
| 市场背景与业务目标清晰（含KPI） | ✅ / ⚠️ / ❌ | |
| 用户角色矩阵完整 | ✅ / ⚠️ / ❌ | 共 N 个角色 |
| 业务范围 IN/OUT 清晰 | ✅ / ⚠️ / ❌ | |
| 业务流程图（Mermaid flowchart） | ✅ / ⚠️ / ❌ | |
| 用户旅程图（Mermaid journey） | ✅ / ⚠️ / ❌ | |
| 核心状态流转图 | ✅ / ⚠️ / ❌ | |
| 业务规则无歧义（无模糊词） | ✅ / ⚠️ / ❌ | 模糊词数量: N |
| 用户故事完整（含验收标准） | ✅ / ⚠️ / ❌ | 共 N 个 Story |
| 上下游分析完整 | ✅ / ⚠️ / ❌ | 上游N项/下游N项 |
| 非功能性需求有描述 | ✅ / ⚠️ / ❌ | |
| 优先级 P0/P1/P2 分层合理 | ✅ / ⚠️ / ❌ | P0:N P1:N P2:N |
| MVP 范围明确 | ✅ / ⚠️ / ❌ | |

### 澄清充分度

| 维度 | 轮次 | 充分度 | 遗留风险 |
|------|------|--------|----------|
| 功能范围 | N 轮 | ✅ 高 / 🟡 中 / 🔴 低 | |
| 用户角色 | N 轮 | ✅ 高 / 🟡 中 / 🔴 低 | |
| 业务流程 | N 轮 | ✅ 高 / 🟡 中 / 🔴 低 | |
| 数据边界 | N 轮 | ✅ 高 / 🟡 中 / 🔴 低 | |
| 上下文关联 | N 轮 | ✅ 高 / 🟡 中 / 🔴 低 | |
| 优先级约束 | N 轮 | ✅ 高 / 🟡 中 / 🔴 低 | |

### MRD → PRD 转化提示（供 mrd-review 参考）

> 以下问题建议在 mrd-review 阶段通过 React+CoT 深入推理后回答:
> - [ ] 具体的 API 接口设计和数据模型设计
> - [ ] 详细的 UI/UX 交互规范和原型
> - [ ] 技术实现方案选型（框架、中间件、存储）
> - [ ] 具体的性能指标（QPS、RT、SLA）和监控方案
> - [ ] 详细的功能点卡片（L3/L4 粒度）
> - [ ] 安全加固和风控方案细节

---

*📝 本文档由 [mrd-generator Skill](../SKILL.md) 自动生成，模板版本 v1.0.0*
*📌 下游：[mrd-review Skill](../../prd-review/SKILL.md) 将读取本文档并生成 PRD*
