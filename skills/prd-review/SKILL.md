---
skillId: prd-review
name: PRD 评审
version: 1.1.0
description: >
  对 PRD 文档进行技术评审，通过多角色（架构师、测试专家、开发专家）subAgent 协作，
  结合当前项目代码和知识库中的业务逻辑，从技术实现角度和业务逻辑角度全面评审 PRD，
  识别技术风险、可测试性问题、实现复杂度，输出评审报告和优化建议。
  核心流程：PRD 深度解读 → 代码/知识库关联 → 多角色技术评审 → 评审报告生成。
trigger:
  - prd.md 生成后自动触发
  - 用户手动执行 prd-review
  - 输入为 prd.md 和可选的项目代码路径
dependencies:
  - prd-generate
input:
  - .aisdd/workspaces/session_xxx/prd.md（PRD 文档）
  - .aisdd/workspaces/session_xxx/mrd_final.lock.md（关联的 MRD，可选）
  - .aisdd/knowledges/（项目知识库）
  - 项目代码路径（当前工作目录或指定路径）
output:
  - .aisdd/workspaces/session_xxx/review_reports/prd_review.json（结构化评审报告）
  - .aisdd/workspaces/session_xxx/review_reports/prd_review_discussion.md（多角色讨论记录）
  - .aisdd/workspaces/session_xxx/review_reports/prd_review_{architect|tester|developer}.md（各角色详细报告）
  - .aisdd/workspaces/session_xxx/review_reports/prd_improvement_suggestions.md（优化建议清单）
tags: [prd-review, prd, technical-review, architecture, testing, code-review]
---

# PRD 技术评审 Skill

## 概述

PRD 技术评审 Skill 是 SDD/TDD 流程中的**技术质量关卡**。它接收已生成的 PRD（产品需求文档），通过以下核心机制对技术方案进行全面评审：

1. **多角色技术评审（React）**: 模拟架构师、测试专家、开发专家三个技术角色，结合项目现有代码和知识库，从不同技术视角对 PRD 进行深度评审。
2. **代码与知识库关联**: 自动关联项目现有代码实现和知识库中的业务逻辑，识别与现有系统的冲突、复用机会和集成风险。
3. **CoT（Chain-of-Thought 链式推理）**: 每个评审环节必须展开显式的"思维链"，从技术角度推导实现风险、测试覆盖度和开发复杂度。

> **核心理念**: "不只是评审 PRD 写得好不好，而是评审技术方案能不能在现有系统中实现、好不好测试、有没有风险"。

### 角色、评审内容与评分标准

角色定义、角色系统提示词、详细评审内容、评分标准、阻塞性问题标准和角色报告模板已拆分到 [review-roles-and-rubric.md](./review-roles-and-rubric.md)。

执行 `prd-review` 时必须先读取该文档,并按其中的 `角色系统提示词` 依次创建 3 个独立评审上下文。`SKILL.md` 只保留流程编排、输入输出、汇总评分和版本升级规则。

---

## 整体流程

```mermaid
flowchart TD
    Start(["开始"]) --> P0["Phase 0: PRD 深度解读
读取并解析 PRD 文档"]
    
    P0 --> P1["Phase 1: 代码与知识库关联
扫描项目代码和知识库"]
    
    P1 --> P2["Phase 2: 多角色技术评审
并行启动 3 个 subAgent"]
    
    P2 --> Architect["👨‍💻 架构师 Agent
评审架构合理性"]
    P2 --> Tester["🧪 测试专家 Agent
评审可测试性"]
    P2 --> Developer["👨‍💻 开发专家 Agent
评审实现可行性"]
    
    Architect --> P3["Phase 3: 评审汇总与冲突消解
整合三角色评审结果"]
    Tester --> P3
    Developer --> P3
    
    P3 --> Check{"总分 >= 7.5<br>且无阻塞性问题?"}
    
    Check -- 是 --> P4["Phase 4: 生成评审报告
prd_review.json + 优化建议"]
    P4 --> Output["✅ 输出评审报告"]
    Output --> Next(["→ 进入 tech-generate"])
    
    Check -- 否，有阻塞性问题 --> Block["⏸️ 挂起，通知用户
必须解决阻塞性问题"]
    
    Check -- 否，可优化 --> Improve["🔧 生成优化建议
允许进入后续流程但需关注"]
    Improve --> P4
```

---

## Phase 0: PRD 深度解读

### 0.1 输入校验

```
✅ 必须校验:
  □ PRD 文件路径: .aisdd/workspaces/session_xxx/prd.md
  □ PRD 文档状态: status == LOCKED 或 CONFIRMED
  □ 需求ID: requirement_id 字段存在且格式正确
  □ 关键章节: 功能范围、接口设计、数据模型 至少存在两项
  □ 项目代码路径: 当前工作目录或用户指定路径可访问

❌ 拒绝执行的情况:
  • prd_draft.md（未确认的草稿）
  • 缺少需求ID的文档
  • 功能点完全为空的文档
  • 无法访问项目代码（需要代码关联评审）
```

### 0.2 PRD 结构化解析

Agent 读取 PRD 后，必须构建以下**技术评审认知模型**（用于后续 subAgent 评审）：

```
╔══════════════════════════════════════════════════════════════╗
║  📊 PRD 技术认知模型（Agent 内部）                            ║
╠══════════════════════════════════════════════════════════════╣
║                                                              ║
║  需求基础信息:                                                ║
║    • 需求ID: {REQ-xxx}                                       ║
║    • 来源 MRD: {MRD 引用}                                     ║
║    • PRD 版本: {V x.y.z}                                     ║
║    • 生成时间: {timestamp}                                   ║
║                                                              ║
║  功能范围:                                                    ║
║    • 功能点列表: [{FUNC-xxx}, {FUNC-xxx}, ...]                ║
║    • P0 功能: [{高优先级功能}]                                 ║
║    • 新增/修改/删除: 标注各功能点的性质                        ║
║                                                              ║
║  接口设计:                                                    ║
║    • HTTP API: [{path, method, 输入, 输出}]                  ║
║    • RPC 接口: [{service, method, 参数}]                     ║
║    • 消息事件: [{topic, event, payload}]                     ║
║                                                              ║
║  数据模型:                                                    ║
║    • 新增表: [{表名, 字段, 索引}]                            ║
║    • 修改表: [{表名, 变更类型, 影响评估}]                    ║
║    • 缓存/ES: [{数据类型, 同步策略}]                         ║
║                                                              ║
║  业务规则:                                                    ║
║    • 核心规则: [{规则ID, 条件, 动作}]                        ║
║    • 状态机: [{实体, 状态流转}]                              ║
║    • 边界条件: [{边界场景, 处理方式}]                        ║
║                                                              ║
║  非功能需求:                                                  ║
║    • 性能指标: {QPS, RT, SLA}                                ║
║    • 安全要求: {认证, 鉴权, 脱敏}                            ║
║    • 兼容性: {向后兼容, 数据迁移}                            ║
║                                                              ║
║  待评审重点（用于 subAgent）:                                  ║
║    □ 与现有代码的冲突点                                       ║
║    □ 需要 Mock 的外部依赖                                     ║
║    □ 复杂业务规则的实现难度                                   ║
║    □ 数据一致性保障机制                                       ║
║    □ 异常场景和降级策略                                       ║
╚══════════════════════════════════════════════════════════════╝
```

### 0.3 关联 MRD（如有）

```
如果存在关联的 MRD 文件:
  1. 读取 mrd_final.lock.md
  2. 对比 PRD 与 MRD 的业务目标是否一致
  3. 检查 PRD 是否完整覆盖了 MRD 的所有 P0 场景
  4. 记录差异点，用于评审时重点关注
```

---

## Phase 1: 代码与知识库关联

在启动 subAgent 评审前，Agent 必须完成项目代码和知识库的关联分析。

### 1.1 项目代码扫描

```
扫描范围:
  □ 当前工作目录下的源代码文件
  □ 与 PRD 功能相关的现有模块（通过关键词匹配）
  □ 依赖的上下游服务接口定义

扫描目标:
  1. 识别与 PRD 功能相关的现有代码模块
  2. 提取现有接口定义，对比 PRD 中的新接口
  3. 识别数据模型冲突（字段名、类型、约束）
  4. 识别业务规则实现（现有逻辑 vs PRD 新要求）
  5. 标记需要修改的现有代码位置

输出: code_context.json
{
  "related_modules": [
    {
      "module": "order-service",
      "files": ["src/main/java/.../OrderService.java", ...],
      "relevance": "high",
      "conflict_points": ["PRD 要求修改订单状态机，与现有实现冲突"]
    }
  ],
  "api_conflicts": [...],
  "data_model_conflicts": [...],
  "business_logic_conflicts": [...]
}
```

### 1.2 知识库检索

```
检索范围:
  □ .aisdd/knowledges/business/ - 业务规则知识
  □ .aisdd/knowledges/api/ - 接口规范
  □ .aisdd/knowledges/architecture/ - 架构约束
  □ .aisdd/knowledges/data/ - 数据字典

检索策略:
  1. 使用 PRD 中的功能点名称、接口名、数据模型名作为关键词
  2. 检索相关的业务规则文档
  3. 识别知识库中与 PRD 冲突的定义
  4. 提取可复用的业务逻辑和接口

输出: knowledge_context.json
{
  "related_knowledge": [
    {
      "type": "business_rule",
      "file": "refund_rules.md",
      "relevance": "high",
      "content_summary": "退款业务规则定义"
    }
  ],
  "conflicts_with_prd": [...],
  "reusable_assets": [...]
}
```

### 1.3 构建评审上下文

整合代码扫描和知识库检索结果，构建传递给 subAgent 的评审上下文：

```
评审上下文结构:
{
  "prd_summary": { PRD 核心内容摘要 },
  "code_context": { 相关代码模块、冲突点 },
  "knowledge_context": { 知识库规则、约束 },
  "review_focus": ["重点评审项1", "重点评审项2", ...],
  "risk_indicators": ["潜在风险1", "潜在风险2", ...]
}
```

---

## Phase 2: 多角色技术评审（subAgent 并行）

启动三个 subAgent 并行评审。每个 subAgent 必须先加载 [review-roles-and-rubric.md](./review-roles-and-rubric.md) 中对应的 `System Prompt`,再基于统一评审上下文独立分析,最后汇总。

### 2.1 subAgent 启动配置

```yaml
subAgents:
  - name: architect-agent
    role: 架构师
    system_prompt: Architect System Prompt
    focus: 架构合理性、技术选型、扩展性、非功能风险

  - name: tester-agent
    role: 测试专家
    system_prompt: Tester System Prompt
    focus: 可测试性、边界覆盖、Mock/Stub 可行性、自动化测试

  - name: developer-agent
    role: 开发专家
    system_prompt: Developer System Prompt
    focus: 实现复杂度、工期评估、代码冲突、技术债务
```

### 2.2 角色上下文注入

| 执行单元 | 角色 | 必须注入的系统提示词 | 主审范围 |
|----------|------|----------------------|----------|
| architect-agent | 架构师 | `Architect System Prompt` | 架构合理性、技术选型、扩展性、集成风险、非功能风险 |
| tester-agent | 测试专家 | `Tester System Prompt` | 可测试性、边界覆盖、Mock/Stub、自动化测试、回归风险 |
| developer-agent | 开发专家 | `Developer System Prompt` | 实现复杂度、工期估算、代码冲突、技术债务、业务逻辑一致性 |

### 2.3 角色评审要求

1. 三个 subAgent 必须使用相同的评审上下文,但独立分析、独立评分、独立输出报告。
2. 每个角色必须使用 [review-roles-and-rubric.md](./review-roles-and-rubric.md) 中对应评分项打分。
3. 每个角色必须输出: 评分、依据、阻塞性问题、非阻塞建议、可执行修改建议。
4. 架构师必须重点检查 PRD 与现有架构、技术栈、上下游集成和非功能要求的适配性。
5. 测试专家必须重点检查验收标准、边界条件、Mock/Stub 可行性、自动化测试和回归范围。
6. 开发专家必须重点检查实现复杂度、影响模块、代码冲突、工期估算、技术债务和业务逻辑一致性。
7. 发现阻塞性问题时必须标记为 `blocking`,并在综合评分阶段执行一票否决。

## Phase 3: 评审汇总与冲突消解

### 3.1 三角色评审结果汇总

汇总三个 subAgent 的评审结果，识别冲突和一致意见：

```
╔══════════════════════════════════════════════════════════════╗
║  📊 评审结果汇总表                                            ║
╠══════════════════════════════════════════════════════════════╣
║                                                              ║
║  维度评分:                                                    ║
║  ├─ 架构合理性: {架构师评分} / 10 (权重 35%)                 ║
║  ├─ 可测试性: {测试专家评分} / 10 (权重 25%)                 ║
║  ├─ 实现可行性: {开发专家评分} / 10 (权重 25%)               ║
║  ├─ 业务逻辑一致性: {综合评分} / 10 (权重 10%)               ║
║  └─ 非功能风险: {架构师评分} / 10 (权重 5%)                  ║
║                                                              ║
║  总分: {计算后的总分} / 10                                    ║
║                                                              ║
║  角色间冲突识别:                                              ║
║  ├─ 冲突1: 架构师 vs 开发专家                                ║
║  │   架构师: {观点}                                          ║
║  │   开发专家: {观点}                                        ║
║  │   决议: {如何消解}                                        ║
║  └─ ...                                                      ║
║                                                              ║
║  一致意见:                                                    ║
║  ├─ 共识1: {三角色一致认可的点}                              ║
║  └─ ...                                                      ║
║                                                              ║
╚══════════════════════════════════════════════════════════════╝
```

### 3.2 冲突消解规则

当不同角色意见冲突时，按以下规则消解：

| 冲突类型 | 消解规则 | 说明 |
|---------|---------|------|
| 架构 vs 实现 | 架构优先，但需给出实现方案 | 架构合理性是根基 |
| 测试 vs 实现 | 平衡考虑，寻求折中方案 | 可测试性不能牺牲，但实现成本需考虑 |
| 工期 vs 质量 | 分期实现，核心功能优先 | P0 必须高质量，P1/P2 可适当妥协 |
| 技术债务 vs 进度 | 记录债务，后续偿还 | 不强制立即解决，但必须记录 |

### 3.3 生成讨论记录

将三角色的评审过程和冲突消解过程记录到讨论文件：

```markdown
# PRD 技术评审讨论记录

## 评审概览
- PRD: {prd_id}
- 评审时间: {timestamp}
- 参与角色: 架构师、测试专家、开发专家

## 各角色核心观点

### 架构师核心观点
{摘要}

### 测试专家核心观点
{摘要}

### 开发专家核心观点
{摘要}

## 关键讨论点

### 讨论点1: {主题}
**架构师**: {观点}
**开发专家**: {观点}
**测试专家**: {观点}
**最终决议**: {决议}

## 一致认可的优化建议
1. {建议1}
2. {建议2}

## 待用户确认的阻塞性问题
- [ ] {问题1}: {各角色意见}
```

---

## Phase 4: 评审报告生成

### 4.1 综合评分计算

```
总分 = 架构合理性×0.35 + 可测试性×0.25 + 实现可行性×0.25 + 
       业务逻辑一致性×0.10 + 非功能风险×0.05

示例:
架构合理性(35%):     8.0 × 0.35 = 2.80
可测试性(25%):       7.5 × 0.25 = 1.875
实现可行性(25%):     7.0 × 0.25 = 1.75
业务逻辑一致性(10%): 8.5 × 0.10 = 0.85
非功能风险(5%):      8.0 × 0.05 = 0.40
──────────────────────────────────────
总分:               7.675 ≈ 7.7 / 10
```

### 4.2 评分判断与处置

| 条件 | 操作 | 说明 |
|------|------|------|
| 总分 >= 8.0 且 无阻塞性问题 | ✅ 通过 | PRD 质量优秀，可直接进入 tech-generate |
| 7.5 <= 总分 < 8.0 且 无阻塞性问题 | ⚠️ 有条件通过 | 存在优化空间，建议采纳优化建议 |
| 6.0 <= 总分 < 7.5 | 🔧 需优化 | 问题较多，建议修改 PRD 后重新评审 |
| 总分 < 6.0 或 存在阻塞性问题 | ❌ 不通过 | 必须解决后再继续 |

### 4.3 阻塞性问题类别

| 类别 | 示例 | 处理建议 |
|------|------|---------|
| 架构冲突 | PRD 方案与现有架构严重冲突 | 必须修改 PRD 或先进行架构升级 |
| 技术不可行 | 功能在当前技术栈无法实现 | 修改功能需求或引入新技术 |
| 无法测试 | 功能无法通过自动化测试验证 | 修改设计，增加可测试性 |
| 代码冲突 | 与现有代码存在无法调和的冲突 | 重构现有代码或修改 PRD |
| 业务逻辑矛盾 | PRD 与知识库业务规则矛盾 | 澄清业务规则，修改 PRD |

---

## 输出产物

| 产物类型 | 路径 | 说明 |
|---------|------|------|
| **PRD 评审报告** | `.aisdd/workspaces/session_xxx/review_reports/prd_review.json` | 结构化评审数据，含评分和风险清单 |
| 多角色讨论记录 | `.aisdd/workspaces/session_xxx/review_reports/prd_review_discussion.md` | 三角色评审过程记录 |
| 架构师评审报告 | `.aisdd/workspaces/session_xxx/review_reports/prd_review_architect.md` | 架构师详细评审报告 |
| 测试专家报告 | `.aisdd/workspaces/session_xxx/review_reports/prd_review_tester.md` | 测试专家详细评审报告 |
| 开发专家报告 | `.aisdd/workspaces/session_xxx/review_reports/prd_review_developer.md` | 开发专家详细评审报告 |
| 优化建议清单 | `.aisdd/workspaces/session_xxx/review_reports/prd_improvement_suggestions.md` | 汇总的优化建议 |

### prd_review.json 结构

```json
{
  "review_id": "PRD-REV-20260419-001",
  "prd_id": "REQ-20260419143052012",
  "prd_version": "1.0.0",
  "status": "approved",
  "total_score": 7.7,
  "scores": {
    "architecture": { "score": 8.0, "weight": 0.35 },
    "testability": { "score": 7.5, "weight": 0.25 },
    "feasibility": { "score": 7.0, "weight": 0.25 },
    "business_consistency": { "score": 8.5, "weight": 0.10 },
    "non_functional": { "score": 8.0, "weight": 0.05 }
  },
  "role_reports": {
    "architect": {
      "score": 8.0,
      "summary": "...",
      "risks": [...],
      "suggestions": [...]
    },
    "tester": {
      "score": 7.5,
      "summary": "...",
      "test_coverage": [...],
      "suggestions": [...]
    },
    "developer": {
      "score": 7.0,
      "summary": "...",
      "complexity": [...],
      "estimation": {...},
      "suggestions": [...]
    }
  },
  "blocking_issues": [],
  "warnings": [...],
  "code_conflicts": [...],
  "knowledge_conflicts": [...],
  "improvement_suggestions": [...],
  "reviewed_at": "2026-04-19T16:00:00Z"
}
```

---

## 配置项

在 `.aisdd/config.md` 中可配置:

```markdown
## PRD 评审配置
- **通过阈值**: 8.0
- **有条件通过阈值**: 7.5
- **最低维度分**: 6.0
- **角色参与**: [Architect, Tester, Developer]
- **角色与评分细则**: skills/prd-review/review-roles-and-rubric.md
- **阻塞问题一票否决**: true
```

---

## 注意事项

1. **代码关联必须**: PRD 评审必须结合项目实际代码，不能脱离代码空谈技术方案。
2. **知识库对齐**: 必须对照知识库中的业务规则，确保 PRD 与既有业务逻辑一致。
3. **subAgent 独立性**: 三个 subAgent 必须独立运行，不能相互干扰，最后才汇总结果。
4. **量化评估**: 所有评分必须基于明确的检查项，避免主观臆断。
5. **阻塞性问题优先**: 发现阻塞性问题时，必须立即标记并通知用户。
6. **可操作建议**: 所有问题和建议都必须给出具体的、可操作的处理方案。
7. **工期评估务实**: 工期估算要基于实际开发经验，留有余量。

---

## 相关 Skill

- **前置 Skill**:
  - [prd-generate](../prd-generate/SKILL.md) - 生成 PRD 文档
  - [knowledge-init](../knowledge-init/SKILL.md) - 初始化项目知识库
- **后续 Skill**:
  - [tech-generate](../tech-generate/SKILL.md) - 基于评审后的 PRD 生成技术设计
  - [code-review](../code-review/SKILL.md) - 代码评审（开发阶段）
  - [delivery-archive](../delivery-archive/SKILL.md) - 交付时归档评审报告

---

## 评审后 PRD 版本升级流程 ⭐

### 触发 PRD 版本升级

当 PRD 评审产生以下结果时，需要触发 PRD 版本升级：

| 评审结果 | 处理方式 | 版本变化 |
|---------|---------|---------|
| **评审通过（无修改建议）** | 直接进入 tech-generate | 版本不变 |
| **评审通过（有非阻塞性建议）** | 可选：根据建议修改 PRD → 生成 V2 | v1 → v2（可选） |
| **评审有条件通过（需修改）** | 必须：根据评审意见修改 → 生成 V2 | v1 → v2（必须） |
| **评审不通过（阻塞性问题）** | 必须：解决问题后重新评审 → 生成 V2 | v1 → v2（必须） |

### 版本升级流程

```
PRD 评审完成
    │
    ▼
评审报告中有需要修改的内容？
    │
    ├── 是 ──▶ 整理修改意见
    │           │
    │           ▼
    │      通知用户确认修改方案
    │           │
    │           ▼
    │      触发 prd-generate 重新生成
    │           │
    │           ▼
    │      生成 prd_v2.md（标注变更）
    │           │
    │           ▼
    │      更新 prd_versions.json
    │           │
    │           ▼
    │      使用 prd_v2.md 继续后续流程
    │
    └── 否 ──▶ 使用当前版本继续后续流程
```

### 修改意见整理格式

```markdown
# PRD 评审修改意见汇总

## 来源
- 评审报告: prd_review.json
- 评审时间: 2024-01-20

## 修改意见分类

### 🔴 必须修改（阻塞性问题）
1. **问题**: 退款金额上限未定义边界条件
   **位置**: 二、3.2 节
   **建议**: 添加最大退款金额限制为 10000 元
   **原因**: 防止资金风险

2. **问题**: 缺少退款超时处理逻辑
   **位置**: 三、业务规则
   **建议**: 添加 72 小时自动关闭机制
   **原因**: 避免长期挂起的退款单占用资源

### 🟡 建议修改（优化建议）
1. **问题**: 退款原因枚举值过多
   **位置**: 附录 A
   **建议**: 将 15 个原因合并为 5 个主要类别
   **原因**: 简化用户选择，提高数据质量

## 修改确认
用户确认以上修改方案？ (y/n)
- 如确认，将生成 PRD V2
- 如不确认，请说明调整意见
```

### 触发 prd-generate 重新生成

```bash
# 使用评审报告作为输入，重新生成 PRD
# 自动检测当前版本为 V1，生成 V2

prd-generate --revision \
  --input-review-report .aisdd/workspaces/session_xxx/review_reports/prd_review.json \
  --previous-version prd_v1.md \
  --upgrade-reason "根据 prd-review 评审意见修订"

# 输出: prd_v2.md（自动标注变更内容）
```

### PRD V2 变更标注示例

```markdown
# 产品需求文档 (PRD) V2

> **版本信息**
> - 当前版本: V2
> - 上一版本: V1 (prd_v1.md)
> - 升级原因: 根据 prd-review 评审意见修订
> - 升级时间: 2024-01-20

## 版本变更摘要

### 🔴 必须修改项（已处理）
1. ✅ 【新增】二、3.2 节：添加了退款金额上限 10000 元
2. ✅ 【新增】三、5.4 节：添加了 72 小时超时自动关闭机制

### 🟡 建议修改项（已处理）
3. 🔄 【修改】附录 A：将退款原因从 15 个合并为 5 个

---

## 正文

### 二、功能范围

#### 2.3 退款金额限制 ✅【新增】

> **变更说明**: V2 新增，根据评审意见添加金额上限

- **规则**: 单笔退款金额不得超过 10000 元
- **原因**: 防止资金风险
- **异常处理**: 超过上限时提示用户联系客服

...
```

---

## 下一步引导

PRD 评审完成后，根据评审结果选择下一步：

### 情况 1: 评审通过（无需修改）

直接进入 **tech-generate**：

```bash
# 使用当前版本 PRD 生成技术设计
tech-generate --input prd_v1.md
```

### 情况 2: 评审后需要修改 PRD

1. **先执行 prd-generate 生成新版本**：

```bash
# 根据评审意见生成 PRD V2
prd-generate --revision \
  --review-report prd_review.json \
  --output prd_v2.md
```

2. **然后执行 tech-generate**（自动使用最新版本）：

```bash
# 自动检测并使用最新版本（prd_v2.md）
tech-generate
```

### 情况 3: 用户后续主动修改需求

任何时候用户说"我要修改需求"：

```bash
# 进入需求澄清 → 生成新版本
prd-generate --revision \
  --user-request "修改需求：添加 XXX 功能" \
  --output prd_v3.md
```

> ⚠️ **重要**: 所有后续流程自动使用最新版本 PRD，无需手动指定版本号。

```bash
# 执行技术设计生成
# 注意：确保已创建 design/ 分支
tech-generate
```

**tech-generate 将执行：**
- 加载 PRD 和项目知识库
- 创建 `design/{需求ID}-tech-design` 分支
- 生成技术调研报告（如有新技术）
- 生成三份技术设计文档：
  - `tech-design.md` - 整体架构、入口清单、数据流
  - `contracts/api-contract.yaml` - OpenAPI 3.1 接口契约
  - `data-model/data-model.md` - E-R 图、DDL、数据模型

**预期产出：**
- 完整的技术设计文档套件
- Git 提交到 design 分支

> ⚠️ **重要**: 技术设计生成后，建议执行 **tech-review** 进行技术评审，确保设计质量。
