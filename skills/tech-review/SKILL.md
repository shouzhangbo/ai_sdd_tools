---
skillId: tech-review
name: 技术评审
version: 2.3.0
description: 对技术设计进行多维度深度评审。评审维度涵盖:架构一致性、设计合理性、业务适配与落地清晰度、非功能需求、可测试性/运维友好度、扩展性/演进性、成本评估等。采用React+CoT多角色内省式评审,直到综合评分>=8分
trigger:
  - tech_design_draft.md 生成后自动触发
  - 用户手动执行 tech-review
dependencies:
  - tech-generate
output:
  - .aisdd/workspaces/session_xxx/tech_design_final.lock.md
  - .aisdd/workspaces/session_xxx/review_reports/tech_review.json
  - .aisdd/workspaces/session_xxx/review_reports/tech_review_discussion.md (讨论记录)
  - .aisdd/workspaces/session_xxx/adr/ADR-{NNN}-*.md（架构决策记录草案，由 adr-generat2 生成）
  - .aisdd/workspaces/session_xxx/adr/adr_index.json
tags: [review, architecture, quality, reasonableness, business-fit, implementation-detail, scalability, cost, react, adr]
---

# 技术评审 Skill

## 概述

技术评审 Skill 是技术设计生成后的**质量把关环节**。它不只是检查"设计文档是否规范",更要从根本上审视**设计方案是否契合业务、是否最适合当前业务、是否过度工程化、边界是否清晰、成本是否可控、未来是否好扩展**。通过模拟多个角色(架构师、业务领域专家+技术专家、DBA、安全专家、SRE)的视角,对技术方案进行全方位打分和改进,直到设计质量达到可接受标准。

> **核心理念**: "好的技术设计不是最先进的,而是最适合的"。评审的目标是找到**当前阶段最优解**,而非理论上的完美解。

## 评审维度总览

```mermaid
mindmap
  root((技术评审))
    架构一致性 25%
      分层遵循
      技术栈规范
      依赖管理
    设计合理性 20%
      不过度工程化
      设计不过度简化
      方案选型论证充分
    业务适配与落地清晰度 10%
      业务需求吻合
      当前业务最适方案
      前后端交互契约
      后端节点实现细节
    非功能与可靠性 15%
      性能达标
      安全合规
      容错降级
    可测试性与运维 10%
      可测试性
      可观测性
      部署与回滚
    扩展性与演进性 15%
      水平扩展能力
      技术债务控制
      未来演进路径
    成本评估 5%
      开发成本合理
      运维成本可控
      资源利用率
```

## 评审机制

### React + CoT 循环流程

```mermaid
flowchart TD
    A["加载技术设计草稿<br/>tech_design_draft.md"] --> B["加载评分卡 + PRD锁定文件"]
    B --> C{"评审循环"}
    C --> D["🎭 多角色评估委员会<br/>架构师 + 业务领域专家+技术专家 + DBA + 安全专家 + SRE"]
    D --> E["📐 特殊检查<br/>循环依赖 / 索引分析 / 安全扫描"]
    E --> F["📊 逐项打分 + 讨论"]
    F --> G{"评分判断"}
    
    G -->|总分 >= 8.0<br/>且所有维度 >= 6.0<br/>且无阻塞性问题| H["✅ 通过评审"]
    G -->|总分 < 8.0<br/>或存在阻塞性问题| I{"循环次数 < 5?"}
    I --> 是 --> J["🔧 React修正Agent<br/>根据评审意见修订设计"]
    J --> C
    I --> 否 --> K["⏸️ 挂起通知用户介入"]
    
    H --> L["生成锁定文档 tech_design_final.lock.md"]
    H --> M["输出评审报告 + 讨论记录"]
```

### 核心原则

1. **适合 > 完美**: 选择当前阶段最适合的方案,而非理论上最好的方案
2. **量化评分**: 每个维度都有明确的评分标准和分值区间
3. **多角色视角**: 架构师(整体)、业务领域专家+技术专家(业务适配与落地细节)、DBA(数据)、安全(风险)、SRE(稳定)五个角色独立评判
4. **讨论留痕**: 角色间的分歧和讨论必须记录,不掩盖争议
5. **阻塞机制**: 发现阻塞性问题时,无论总分多少都必须先解决

---

## 角色、评审内容与评分标准

角色定义、角色系统提示词、详细评审内容、评分标准、阻塞性问题标准和角色报告模板已拆分到 [review-roles-and-rubric.md](./review-roles-and-rubric.md)。

执行 `tech-review` 时必须先读取该文档,并按其中的 `角色系统提示词` 依次创建 5 个独立评审上下文。`SKILL.md` 只保留流程编排、输入输出、特殊检查和版本升级规则。

## 特殊检查

### 🔍 循环依赖检测

解析模块间的 Import/依赖关系,检测是否存在循环依赖:

```python
# 依赖关系解析
dependencies = {
    "handler/refund.go": ["service/refund.go", "repo/order.go"],
    "service/refund.go": ["repo/refund.go", "repo/inventory.go"],
    "repo/refund.go": ["model/refund.go"]
}

# DFS检测环
def detect_cycle(deps):
    visited = set()
    path = set()
    for node in deps:
        if node not in visited:
            if dfs(node, deps, visited, path):
                return True, path
    return False, None

# 输出:
# ✅ 无循环依赖
# 或 ⚠️ 检测到循环依赖: handler -> service -> repo -> handler (路径详情...)
```

**循环依赖分级**:

| 级别 | 类型 | 影响 | 处置 |
|------|------|------|------|
| 🟢 直接循环 | A→B→A | 编译失败 | **阻塞问题,必须解决** |
| 🟡 间接循环 | A→B→C→A | 运行时风险 | 强烈建议解决 |
| 🔵 潜在循环 | 接口层循环 | 维护风险 | 建议重构 |

### 🔍 数据库索引命中率预估

对所有 SQL 进行 Explain 分析:

```sql
-- 分析核心查询
EXPLAIN SELECT * FROM refund_records 
WHERE order_id = 'ORD123456' AND status IN (0, 1);

-- 结果解读
+----+-------------+----------------+------+---------------+------+---------+------+--------+-------------+
| id | select_type | table          | type | possible_keys | key  | key_len | ref  | rows   | Extra       |
+----+-------------+----------------+------+---------------+------+---------+------+--------+-------------+
|  1 | SIMPLE      | refund_records | ref  | idx_order_id  | ...  | ...     | ...  | 5      | Using where |
+----+-------------+----------------+------+---------------+------+---------+------+--------+-------------+

-- type 列判断:
-- const > eq_ref > ref > range > index > ALL (ALL = 全表扫描,必须优化)
```

**索引检查清单**:
- [ ] WHERE 条件字段是否有索引?
- [ ] JOIN 字段是否有索引?
- [ ] ORDER BY/GROUP BY 字段是否有索引?
- [ ] 是否有联合索引的最左前缀问题?
- [ ] 大表是否有分区策略?

### 🔍 安全漏洞快速扫描

基于 OWASP Top 10 进行快速检查:

| 检查项 | 检查方法 | 危险等级 |
|--------|----------|---------|
| SQL注入 | 搜索字符串拼接SQL | 🔴 Critical |
| XSS | 检查前端输入是否转义输出 | 🔴 Critical |
| 越权访问 | 检查是否有资源归属校验 | 🟠 High |
| 敏感信息泄露 | 搜索密码/Key/Token硬编码 | 🟠 High |
| CSRF | 检查写操作是否有Token校验 | 🟡 Medium |
| 不安全的反序列化 | 搜索unserialize/deserialize | 🟠 High |

---

## 评审执行流程

### Step 0: Constitution 合规检查（前置强制步骤）

> ⚠️ **此步骤是强制前置步骤，不可跳过。** 技术评审的核心任务之一就是验证技术设计是否合于项目宪法，因此宪法文档必须先于评审阅读。

#### Step 0.1 检查 Constitution.md 是否存在

```yaml
检查路径: .aisdd/Constitution.md
如果不存在:
  - 停止执行
  - 输出错误: "❌ 未找到项目宪法文档 (.aisdd/Constitution.md)。请先执行 constitution skill 生成项目宪法后再继续。"
  - 终止当前 Skill
```

#### Step 0.2 宪法合规作为独立评审维度

宪法评审作为评审流程中的**独立强制维度**，不并入其他评审维度。宪法核查有**一票否决权**：

- 如果宪法检查不通过，即使其他评审维度全部满分，**整体评审也必须判定为不通过**
- 宪法冲突属于阻塞性问题，必须先解决宪法冲突才能进行其他修改

**宪法评审核查项（技术评审专用）**：

```
宪法合规检查（技术评审维度）:
□ 技术设计所选技术栈是否在宪法第二章锁定范围内？
□ 分层架构设计是否遵守宪法第二章的架构约束规则？
□ API 设计是否符合宪法第二章的通信规范？
□ 数据库设计是否符合宪法要求？
□ 外部依赖方式是否符合宪法第四章的外部交互宪法？
□ 业务逻辑实现是否遵守宪法第三章的业务规则宪法？
□ 是否使用了宪法第五章禁止技术清单中的技术？
□ 功能干地是否在宪法第一章应有的业务范围内？
```

**如发现宪法冲突，评审需明确输出：**

```
🚨 宪法冲突（阻塞性问题，优先级 P0）

冲突条款: Constitution.md 第 [X] 章 [X.X] 节 "[条款名]"
冲突内容: [详细描述冲突点]

技术设计必须将该冲突列入 P0 必修项。当前评审结果: 不通过。
评审建议:
A. 修改技术设计，使其符合宪法约束 → [具体修改建议]
B. 启动宪法修订程序（需人工确认）

⛔ 严禁对宪法冲突项直接打分通过。
```

---

### Step 1: 加载输入

1. 读取 `tech_design_draft.md` (技术设计草稿)
2. 读取 `prd_final.lock.md` (已锁定的PRD,用于对照)
3. 读取 `.aisdd/knowledges/INDEX.md` (了解项目技术现状)
4. 读取 `.aisdd/config.md` (了解项目配置和约束)
5. 读取 `.aisdd/Constitution.md` (项目宪法，已在 Step 0 完成宪法合规检查)

### Step 2: 多角色评估委员会 (CoT)

依次扮演 5 个角色,每个角色必须先加载 [review-roles-and-rubric.md](./review-roles-and-rubric.md) 中对应的 `System Prompt`,再独立评审并输出角色报告。

#### Step 2.1 角色上下文注入

| 执行顺序 | 角色 | 必须注入的系统提示词 | 主审范围 |
|----------|------|----------------------|----------|
| 1 | 架构师 | `Architect System Prompt` | 架构一致性、设计合理性、扩展性与演进性 |
| 2 | 业务领域专家+技术专家 | `BusinessDomainTechnicalExpert System Prompt` | 业务适配、当前最适方案、前后端契约、后端节点实现细节 |
| 3 | DBA | `DBA System Prompt` | 数据模型、索引、查询性能、数据一致性 |
| 4 | 安全专家 | `SecurityExpert System Prompt` | 认证、鉴权、输入校验、敏感数据、审计、合规 |
| 5 | SRE | `SRE System Prompt` | 可靠性、可观测性、可测试性、部署回滚、成本 |

#### Step 2.2 角色评审要求

1. 每个角色必须只在自己的主审范围内独立评审,不得提前参考其他角色结论。
2. 每个角色必须使用 [review-roles-and-rubric.md](./review-roles-and-rubric.md) 中对应评分项打分。
3. 每个角色必须输出: 评分、依据、阻塞性问题、非阻塞建议、可执行修改建议。
4. 业务领域专家+技术专家必须重点检查接口参数位置是否明确为 `path` / `query` / `body` / `header` / `cookie`,以及后端每个节点职责、输入输出、事务边界、异常分支和下游调用是否清晰。
5. 发现阻塞性问题时必须标记为 `blocking`,并在综合评分阶段执行一票否决。

### Step 3: 特殊检查

在角色评审的同时,执行以下自动化特殊检查:

1. **循环依赖检测** → 输出依赖图和检测结果
2. **SQL Explain 分析** → 输出索引优化建议
3. **安全漏洞扫描** → 输出风险清单

### Step 4: 交叉讨论与共识形成

同 prd-review 的讨论机制,详见 `prd-review/SKILL.md` 的 Step 3。

### Step 5: 综合评分计算

```
总分 = Σ(维度得分 × 维度权重)

示例:
架构一致性(25%):     8.5 × 0.25 = 2.125
设计合理性(20%):     8.0 × 0.20 = 1.600
业务适配与落地清晰度(10%): 8.0 × 0.10 = 0.800
非功能与可靠性(15%):  8.2 × 0.15 = 1.230
可测试性与运维(10%):  7.5 × 0.10 = 0.750
扩展性与演进性(15%):  8.0 × 0.15 = 1.200
成本评估(5%):        7.0 × 0.05 = 0.350
─────────────────────────────────────
总分:                 8.055 ≈ 8.1 / 10
```

### Step 6: 评分判断与处置

| 条件 | 操作 | 说明 |
|------|------|------|
| 总分 >= 8.0 且 无阻塞性问题 | ✅ 通过 | 生成锁定文档 |
| 总分 >= 8.0 但 存在阻塞性问题 | 🔧 先修阻塞性问题再通过 | 阻塞性问题一票否决 |
| 6.0 <= 总分 < 8.0 | 🔧 React修正 | 进入修正循环 |
| 总分 < 6.0 | ⏸️ 建议重新回到 tech-generate | 设计本身可能有根本性问题 |
| 循环 >= 5次仍未达标 | 📢 人工介入 | 挂起并通知用户 |

**什么是阻塞性问题?**

| 类别 | 示例 | 为什么阻塞 |
|------|------|-----------|
| 安全漏洞 | 存在SQL注入或越权访问 | 上线即产生安全风险 |
| 循环依赖 | 模块间存在编译级循环依赖 | 无法构建/运行 |
| 业务错配 | 技术方案无法覆盖 PRD/MRD 的核心业务流程 | 交付后无法解决业务问题 |
| 前后端契约缺失 | 核心接口未明确参数位于 query/body/header/path/cookie | 前后端无法并行开发和稳定联调 |
| 后端落地不清 | 核心节点职责、输入输出、事务边界或异常分支不明确 | 无法拆分为确定开发任务 |
| 数据丢失风险 | 缺少事务保护或幂等性 | 可能产生脏数据 |
| 单点故障 | 核心链路无任何容错 | 一个节点挂了全站不可用 |
| 合规违规 | 违反数据保护法规 | 法律风险 |

### Step 7: React 修正 Agent

当评分不通过时,React Agent 根据评审意见修订技术设计:

```markdown
## 🔧 React 修正执行

**当前循环**: 第 N 次 | **上次总分**: X.X / 10

### 修正指令来源

| 来源角色 | 问题ID | 问题描述 | 修正动作 |
|----------|--------|----------|----------|
| 架构师 | ARC-01 | 跨层调用 | 重构为标准三层 |
| 架构师 | DES-01 | 过度工程化 | 移除DDD聚合根,改为简单Service |
| 业务领域专家+技术专家 | BIZ-02 | 当前方案过重,不适合业务规模 | 简化为单体模块化方案并保留后续拆分点 |
| 业务领域专家+技术专家 | BIZ-03 | 接口参数位置不明确 | 补充 query/body/header/path 参数契约 |
| DBA | DQ-02 | 缺少联合索引 | 新增 idx_order_status |
| 安全专家 | NFR-02 | 越权风险 | 增加订单归属校验 |
| SRE | TST-02 | 缺少TraceId | 引入OpenTelemetry |

### 修正执行结果

✅ [ARC-01] 已重构Handler,移除直接Repo调用
✅ [DES-01] 已简化为三层架构,移除过度抽象
✅ [BIZ-02] 已调整为更匹配当前业务阶段的技术方案
✅ [BIZ-03] 已补充接口参数位置、请求/响应结构和错误码契约
✅ [DQ-02] 已在DDL中新增联合索引
✅ [NFR-02] 已增加订单归属校验 + 幂等性设计
✅ [TST-02] 已引入OpenTelemetry,核心链路TraceId贯穿

### 版本变更

V{x.y.z} → V{x.(y+1).0}
变更模块: (列出变更的章节)
```

### Step 8: 生成输出产物

#### 8.1 锁定文件 `tech_design_final.lock.md`

通过评审后,将草稿复制为锁定文件并添加评审元数据:

```markdown
> **✅ 技术设计评审通过**
> **评审ID**: TECH-REV-{timestamp}
> **评审总分**: X.X / 10
> **评审轮次**: N
> **评审时间**: {ISO timestamp}
> **状态**: LOCKED (后续修改需走变更流程)
```

#### 8.2 评审报告 `tech_review.json`

```json
{
  "review_id": "TECH-REV-20260419-001",
  "tech_design_id": "TD-20260419-001",
  "prd_id": "REQ-20260419-001",
  "status": "approved",
  "total_score": 8.3,
  "loop_count": 2,
  "blocking_issues": [],
  "dimensions": {
    "architecture_consistency": { "score": 8.5, "weight": 0.25 },
    "design_reasonableness": { "score": 8.2, "weight": 0.20 },
    "business_fit_delivery_clarity": { "score": 8.1, "weight": 0.10 },
    "non_functional_reliability": { "score": 8.3, "weight": 0.15 },
    "testability_ops": { "score": 7.8, "weight": 0.10 },
    "scalability_evolution": { "score": 8.5, "weight": 0.15 },
    "cost_assessment": { "score": 8.0, "weight": 0.05 }
  },
  "special_checks": {
    "circular_dependency": { "status": "passed", "details": "无循环依赖" },
    "index_analysis": { "status": "passed", "details": "所有核心查询有索引覆盖" },
    "security_scan": { "status": "passed", "details": "OWASP Top 10 全部通过" }
  },
  "role_reports": {
    "architect": { "summary": "...", "findings": [...] },
    "business_domain_technical_expert": { "summary": "...", "findings": [...] },
    "dba": { "summary": "...", "findings": [...] },
    "security_expert": { "summary": "...", "findings": [...] },
    "sre": { "summary": "...", "findings": [...] }
  },
  "discussions": [
    { "topic": "...", "positions": {...}, "resolution": "..." }
  ],
  "reviewed_at": "2026-04-19T17:00:00Z"
}
```

#### 8.3 讨论记录 `tech_review_discussion.md` (新增!)

保存完整的角色间讨论过程,格式同 prd-review 的 discussion 文件。

---

### Step 9: 触发 ADR 生成 ⭐

> **此步骤在 `tech_design_final.lock.md` 生成后自动触发**，无需用户手动执行。

技术设计通过评审意味着架构决策已达成共识，此时是生成 ADR 的**最佳时机**。

#### 9.1 触发 adr-generat2

在输出 `tech_design_final.lock.md` 后，立即调用 [adr-generat2](../adr-generat2/SKILL.md) Skill：

```yaml
触发条件: tech_design_final.lock.md 成功生成（评审状态 approved）
传入上下文:
  - tech_design_final.lock.md  # 已确认状态的技术设计文档
  - tech_review.json           # 评审报告（含多角色讨论）
  - prd_final.lock.md          # PRD（提供业务背景）
```

#### 9.2 ADR 生成结果提示

adr-generat2 完成后，向用户展示识别到的架构决策清单，并提示：

```
📋 ADR 生成完成！技术设计评审已通过，同时识别到以下架构决策：

  • ADR-{NNN}: {标题}（置信度: high）
  • ADR-{NNN}: {标题}（置信度: medium，建议补充背景）
  ...

📁 ADR 草案保存于: .aisdd/workspaces/session_xxx/adr/

⚠️  ADR 当前状态为 proposed（草案），请在执行 delivery-archive 前：
  1. 审阅并确认 ADR 内容的准确性
  2. 将已确认的 ADR 状态改为 accepted
  3. 补充 deciders（决策参与者）字段

  只有 accepted 状态的 ADR 才会归档进知识库。
```

---

## 配置项

在 `.aisdd/config.md` 中可配置:

```markdown
## 技术评审配置
- **通过阈值**: 8.0
- **最低维度分**: 6.0
- **最大循环次数**: 5
- **角色参与**: [Architect, BusinessDomainTechnicalExpert, DBA, SecurityExpert, SRE]
- **角色与评分细则**: skills/tech-review/review-roles-and-rubric.md
- **阻塞问题一票否决**: true
- **特殊检查**: [CircularDependency, IndexAnalysis, SecurityScan]
```

---

## 注意事项

1. **以PRD为准绳**: 技术评审必须对照已锁定的PRD,确保设计覆盖了所有需求
2. **适合优于完美**: 评审时应考虑项目阶段,不要用Google的标准要求初创项目
3. **讨论必须有记录**: 技术决策的过程比结论更重要,必须留痕
4. **尊重技术现实**: 不要提出超出团队能力范围的改进建议
5. **安全是一票否决项**: 无论总分多高,存在Critical级别安全问题都不通过

---

## 相关 Skill

- **前置 Skill**:
  - [tech-generate](../tech-generate/SKILL.md) - 生成技术设计草稿
  - [prd-review](../prd-review/SKILL.md) - PRD评审(提供需求基线)
  - [knowledge-init](../knowledge-init/SKILL.md) - 提供项目技术现状知识
- **后续 Skill**:
  - [task-planner](../task-planner/SKILL.md) - 基于锁定的技术设计拆分任务
  - [task-executor](../task-executor/SKILL.md) - 执行开发任务
  - [delivery-archive](../delivery-archive/SKILL.md) - 交付时归档技术设计及评审报告

---

## 评审后技术设计版本升级流程 ⭐

### 触发技术设计版本升级

当 tech-review 评审产生以下结果时，需要触发技术设计版本升级：

| 评审结果 | 处理方式 | 版本变化 |
|---------|---------|---------|
| **评审通过（无修改建议）** | 直接进入 task-planner | 版本不变 |
| **评审通过（有非阻塞性建议）** | 可选：根据建议修改 → 生成 V2 | v1 → v2（可选） |
| **评审有条件通过（需修改）** | 必须：根据评审意见修改 → 生成 V2 | v1 → v2（必须） |
| **评审不通过（阻塞性问题）** | 必须：解决问题后重新评审 → 生成 V2 | v1 → v2（必须） |

### 技术设计版本升级流程

```
tech-review 评审完成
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
    │      触发 tech-generate 重新生成
    │           │
    │           ▼
    │      生成 tech-design_v2.md（标注变更）
    │           │
    │           ▼
    │      更新 tech_design_versions.json
    │           │
    │           ▼
    │      使用 tech-design_v2.md 继续后续流程
    │
    └── 否 ──▶ 使用当前版本继续后续流程
```

### 修改意见整理格式

```markdown
# 技术设计评审修改意见汇总

## 来源
- 评审报告: tech_review.json
- 评审时间: 2024-01-22

## 修改意见分类

### 🔴 必须修改（阻塞性问题）
1. **问题**: 订单接口缺少幂等性设计
   **位置**: 5.1.2 节 POST /api/v1/orders
   **建议**: 添加幂等键 Idempotency-Key 处理
   **原因**: 防止重复提交导致重复订单

2. **问题**: 数据库事务范围过大
   **位置**: 6.2 数据库设计
   **建议**: 拆分大事务，使用 Saga 模式处理分布式事务
   **原因**: 当前设计可能导致长时间锁表

### 🟡 建议修改（优化建议）
1. **问题**: 缓存策略未定义过期时间
   **位置**: 8.3 缓存设计
   **建议**: 为不同数据类型设置合理的 TTL
   **原因**: 避免缓存雪崩

## 修改确认
用户确认以上修改方案？ (y/n)
- 如确认，将生成技术设计 V2
- 如不确认，请说明调整意见
```

### 触发 tech-generate 重新生成

```bash
# 使用评审报告作为输入，重新生成技术设计
# 自动检测当前版本为 V1，生成 V2

tech-generate --revision \
  --input-review-report .aisdd/workspaces/session_xxx/review_reports/tech_review.json \
  --previous-version tech-design_v1.md \
  --upgrade-reason "根据 tech-review 评审意见修订"

# 输出: tech-design_v2.md + api-contract_v2.yaml + data-model_v2.md
```

### 技术设计 V2 变更标注示例

```markdown
# 技术设计文档 V2

> **版本信息**
> - 当前版本: V2
> - 上一版本: V1 (tech-design_v1.md)
> - 升级原因: 根据 tech-review 评审意见修订
> - 升级时间: 2024-01-22

---

## 版本变更摘要

### 🔴 必须修改项（已处理）
1. ✅ 【新增】5.1.2 节：添加了幂等键 Idempotency-Key 处理
2. ✅ 【修改】6.2 节：拆分了数据库事务，改用 Saga 模式

### 🟡 建议修改项（已处理）
3. 🔄 【修改】8.3 节：为缓存设置了 TTL（订单数据 5 分钟，商品数据 1 小时）

---

## 正文

### 5.1 接口设计

#### 5.1.2 创建订单接口

##### 幂等性设计 ✅【新增】

> **变更说明**: V2 新增，根据评审意见添加幂等处理

- **请求头**: `Idempotency-Key: {uuid}`
- **幂等存储**: Redis，TTL 24 小时
- **处理逻辑**: 相同的幂等键 24 小时内返回相同结果

...
```

---

## 下一步引导

技术设计评审完成后，根据评审结果选择下一步：

### 情况 1: 评审通过（无需修改）

直接进入 **task-planner**：

```bash
# 使用当前版本技术设计
task-planner
```

### 情况 2: 评审后需要修改技术设计

1. **先执行 tech-generate 生成新版本**：

```bash
# 根据评审意见生成 V2
tech-generate --revision \
  --review-report tech_review.json \
  --output tech-design_v2.md
```

2. **然后执行 task-planner**（自动使用最新版本）：

```bash
# 自动检测并使用最新版本
task-planner
```

### 情况 3: 用户后续主动修改技术方案

任何时候用户说"我要修改技术方案"：

```bash
# 进入技术澄清 → 生成新版本
tech-generate --revision \
  --user-request "修改方案：使用消息队列替代同步调用" \
  --output tech-design_v3.md
```

### 自动版本检测

```python
def get_latest_tech_design(workspace_path: str) -> tuple[str, int]:
    """自动获取最新版本的技术设计文档路径和版本号"""
    versions_file = f"{workspace_path}/tech_design_versions.json"

    if os.path.exists(versions_file):
        with open(versions_file, 'r') as f:
            versions_info = json.load(f)
        latest = versions_info['latest_version']
        return f"{workspace_path}/tech-design_v{latest}.md", latest

    # 兼容旧版本
    if os.path.exists(f"{workspace_path}/tech-design.md"):
        return f"{workspace_path}/tech-design.md", 1

    return None, 0

# 后续流程自动使用最新版本
tech_file, tech_version = get_latest_tech_design(workspace)
print(f"使用技术设计 V{tech_version}: {tech_file}")
```

> ⚠️ **重要**: 所有后续流程自动使用最新版本技术设计，无需手动指定版本号。
