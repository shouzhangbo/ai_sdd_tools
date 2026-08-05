---
skillId: change-request
name: 需求/任务变更管理
version: 1.0.0
description: 处理需求（PRD/MRD/技术设计）或任务（task_manifest）的变更。核心机制：① 版本化——修改生成新版本文档（prd_v{N+1}.md），原文档保留不覆盖，通过 prd_versions.json 记录版本链；② 修改点标记——文档头部"变更记录"区块 + 正文 [CHG-{N}] 内联标记 + 结构化变更记录 CR JSON（before/after），支持 cr-diff 对比；③ 级联询问——需求变更后如已生成任务，必须询问用户是否级联修改任务规划与对应代码；任务变更后必须询问是否级联修改对应代码。全程人工确认后才执行级联修改。
trigger:
  - 用户要求修改需求（"需求改了" / "把退款时效改成3天" / "加一个功能"）
  - 用户要求修改任务（"改一下任务 T07" / "新增一个任务" / "删除任务"）
  - 用户执行 change-request
  - 需求已锁定（prd_final.lock.md / prd_v{N}.md）之后发生的任何需求调整
commands:
  - change-request     # 启动变更管理流程
  - cr-diff            # 对比某变更点或新旧版本
dependencies:
  - prd-generate
  - tech-generate
  - task-planner
  - task-executor
  - knowledge-init
output:
  - .aisdd/workspaces/session_xxx/prd_v{N+1}.md（需求新版本，原版保留）
  - .aisdd/workspaces/session_xxx/prd_versions.json（更新版本链）
  - .aisdd/workspaces/session_xxx/change_requests/CR-{NNN}.json（结构化变更记录）
  - .aisdd/workspaces/session_xxx/change_requests/CR-{NNN}.diff.md（人读变更点对比）
  - .aisdd/workspaces/session_xxx/task_manifest.json（任务变更时修订，含 revision 字段）
  - .aisdd/workspaces/session_xxx/task_state.json（受影响任务状态重置）
tags: [change, change-management, requirement, task, versioning, impact-analysis, human-in-the-loop, cr, diff]
---

# 需求 / 任务变更管理 Skill（change-request）

## 概述

`change-request` 负责处理**需求已锁定后**发生的变更。核心回答三个问题：

1. **修改后的需求文档和原文档怎么区分？** → 版本化：新文档 `prd_v{N+1}.md`，原文档保留不覆盖，`prd_versions.json` 维护版本链（superseded/current + previous_version）
2. **怎么区分修改点？** → 三层标记：文档头部"变更记录"区块 + 正文 `[CHG-{N}]` 内联标记 + 结构化 CR JSON（含 before/after），并可执行 `cr-diff` 对比
3. **改需求/改任务后，代码怎么办？** → **级联询问**：一律先做影响分析，再**询问用户**是否级联修改任务规划与对应代码，用户确认后才执行

> **核心原则**：变更可追溯（原版不丢、变更点可查）、级联需确认（不擅自改动任务与代码）、影响可评估（先分析后动手）。

---

## 触发与命令

| 命令 | 场景 |
|------|------|
| `change-request` | 修改需求或修改任务 |
| `change-request diff [CR-编号/版本号]` | 对比某变更点或某版本差异 |

**触发示例**：
- "需求变了：退款时效从 7 天改成 3 天"
- "帮我改一下任务 T07 的范围"
- "在订单模块加一个'部分退款'功能"
- "删除任务 T09"

---

## 核心流程

```
用户提出变更
    │
    ▼
Phase 0: 变更澄清 ⭐
    │  ① 变更类型: 需求变更 / 任务变更
    │  ② 变更内容逐条记录（改什么 → 为什么 → 期望结果）
    │  ③ 变更目标: 定位到 PRD 条目(FR-xxx) / 任务(Txx)
    ▼
Phase 1: 影响分析 ⭐
    │  ① 需求变更 → 影响哪些 FR/技术设计入口(EP)/任务(Txx)/代码文件
    │  ② 任务变更 → 影响哪些依赖任务/已产出代码文件
    │  ③ 输出影响清单（供用户决策）
    ▼
Phase 2: 变更执行（按类型）
    │  ├─ 需求变更 → 文档版本升级 + 修改点标记（详见第三章）
    │  └─ 任务变更 → task_manifest 修订（详见第四章）
    ▼
Phase 3: 级联询问 ⭐（人工确认后才执行）
    │  ├─ 需求变更 && 已生成任务?
    │  │     → 询问: ① 是否级联修改任务规划? ② 是否级联修改对应代码?
    │  └─ 任务变更
    │        → 询问: 是否级联修改对应代码?
    │  未确认 → 只更新文档/任务清单，不碰代码
    │  确认   → 标记受影响任务 pending，重走 task-executor → task-verify
    ▼
Phase 4: 变更归档
    │  ① 生成 CR JSON + CR diff（结构化+人读双份）
    │  ② 更新 prd_versions.json（如涉及）
    │  ③ 提示更新知识库（knowledge-init 增量更新）
    ▼
完成（变更可追溯、可回滚）
```

---

## 一、变更澄清（Phase 0）

### 1.1 变更类型识别

| 类型 | 判断特征 | 目标对象 |
|------|---------|---------|
| **需求变更** | 改功能规则/参数/范围、增删需求条目 | PRD 条目（FR-xxx）、MRD、技术设计 |
| **任务变更** | 改任务范围/依赖、增删任务 | `task_manifest.json` 中的任务（Txx） |

### 1.2 变更内容逐条记录

将用户变更整理为结构化变更清单（这是后续一切的基础）：

```yaml
变更请求:
  - 条目1: { 目标: "FR-003 退款时效", 类型: 修改, 变更前: "7天", 变更后: "3天", 原因: "业务策略调整" }
  - 条目2: { 目标: "新增 FR-008 部分退款", 类型: 新增, 变更后: "支持按明细退款", 原因: "运营新需求" }
  - 条目3: { 目标: "FR-005 人工审核", 类型: 删除, 变更前: "保留人工审核", 原因: "流程简化" }
```

**强制规则**：
- 变更前值（before）必须从**当前锁定文档**原文摘录，禁止凭记忆
- 变更内容含糊 → 多轮澄清，与用户确认后再执行
- 用户描述与文档现状冲突 → 以文档现状为准，向用户指出差异

---

## 二、影响分析（Phase 1）

### 2.1 影响范围计算

变更点沿"需求 → 设计 → 任务 → 代码"链路向下传播：

```
变更点（FR-003 退款时效: 7天→3天）
    │
    ├─ 技术设计: tech_design 中 EP-002 退款流程（时效判断逻辑）
    ├─ 任务: task_manifest 中 T07(退款校验)、T12(退款状态机) 受影响
    └─ 代码: refund_service.go / refund_validator.go 中 7 天判断逻辑
```

### 2.2 影响清单输出（供用户决策）

```markdown
## 影响分析（CR-{NNN}）
| 影响层 | 对象 | 是否受影响 | 说明 |
|--------|------|-----------|------|
| 需求文档 | prd_v1.md → prd_v2.md | ✅ | 升级版本 |
| 技术设计 | tech_design 第 3 章 EP-002 | ✅ | 需同步修订 |
| 任务规划 | T07, T12 | ✅ | 需重新规划/执行 |
| 代码 | refund_service.go, refund_validator.go | ✅ | 需修改时效逻辑 |
| 测试 | TestCreateRefund_Expired | ✅ | 用例需更新 |
```

> **强制**：影响清单必须先展示给用户，用户对级联范围无异议后才进入 Phase 2/3。

---

## 三、需求变更：版本与修改点区分（Phase 2a）

### 3.1 版本化规则（回答"新旧文档怎么区分"）

1. **新文档不覆盖原文档**：修改生成 `prd_v{N+1}.md`，原 `prd_v{N}.md` 保留（文件级区分）
2. **版本链记录**：更新 `prd_versions.json`，旧版 `status=superseded`，新版 `status=current`，`previous_version` 指向上一版

```json
{
  "requirement_id": "REQ-20240115143052012",
  "versions": [
    { "version": 1, "file": "prd_v1.md", "status": "superseded", "reason": "初始版本" },
    { "version": 2, "file": "prd_v2.md", "status": "current",
      "reason": "CR-001 需求变更：退款时效 7天→3天、新增部分退款",
      "changes": {
        "added": ["FR-008 部分退款"],
        "modified": ["FR-003 退款时效 7天→3天"],
        "removed": ["FR-005 人工审核"]
      },
      "previous_version": "prd_v1.md",
      "cr_id": "CR-001"
    }
  ],
  "latest_version": 2
}
```

### 3.2 修改点标记规则（回答"怎么区分修改点"）

新版文档内使用**四层标记**，任何修改都可被精确追溯：

**① 文档头部"变更记录"区块**（新建/追加在文档开头）：

```markdown
---
## 变更记录（v2 · CR-001）
| 变更点 | 类型 | 章节/条目 | 变更前 | 变更后 | 原因 |
|--------|------|-----------|--------|--------|------|
| CHG-001 | 修改 | FR-003 退款时效 | 7 天 | 3 天 | 业务策略调整 |
| CHG-002 | 新增 | FR-008 部分退款 | — | 支持按明细部分退款 | 运营新需求 |
| CHG-003 | 删除 | FR-005 人工审核 | 保留人工审核 | — | 流程简化 |
>
> 变更前全文见 prd_v1.md；逐点差异可用 `cr-diff CR-001` 查看。
```

**② 正文双层次标记（文本 + 视觉，组合使用）**：在被修改的条目/段落处标注

- **文本标记（机读/检索/LLM 可解析，全环境通用）**：用 `【CHG-{N}·类型】` 包裹/前置改动内容
- **视觉标记（人读，渲染后醒目）**：修改/新增用 `<mark>` 高亮，删除/旧值用 `~~删除线~~`

```markdown
### FR-003 退款时效
- 退款申请时限：【CHG-001·修改】<mark>3 天</mark>（变更前：~~7 天~~）
  > 变更于 v2（原值见 prd_v1.md）
```

**③ 结构化变更记录**（权威数据，供程序读取）：见第五章 CR JSON 格式。

### 3.3 变更点标记规范（双层次：文本标记 + 视觉高亮）

| 类型 | 文本标记（机读，必须） | 视觉标记（人读，建议） | 颜色建议（可选） |
|------|----------------------|----------------------|----------------|
| 新增 | `【CHG-{N}·新增】` 置于新增内容前 | `<mark>新增内容</mark>` | 绿色/黄色高亮 |
| 修改 | `【CHG-{N}·修改】` 置于新值前 | 新值 `<mark>新值</mark>` + 旧值 `~~旧值~~` | 橙色/黄色高亮 |
| 删除 | `【CHG-{N}·删除】` 置于删除位置 | `~~删除内容~~` | 红色删除线 |

**标记层级约定（优先级从高到低）**：
1. **文本标记 `【CHG-{N}·类型】`（必须）**：机读、可 grep、LLM 可解析，任何环境下都保留
2. **视觉标记 `<mark>` / `~~删除线~~`（建议）**：GitHub 与主流 Markdown 渲染器可见，不依赖自定义样式
3. **颜色（可选）**：Markdown 无原生颜色；仅当渲染器支持内联 HTML 时使用（Typora / 内部 Wiki），GitHub 不支持 `style` 建议用 `<mark>` 替代

**颜色增强写法（可选，支持 HTML 的渲染器）**：

```markdown
<!-- 新增 → 绿色 -->
新增内容：<span style="color:green">部分退款</span>

<!-- 修改 → 橙色 -->
退款时限：<span style="color:orange">3 天</span>（原为 <span style="color:red;text-decoration:line-through">7 天</span>）

<!-- 删除 → 红色删除线 -->
删除：<span style="color:red;text-decoration:line-through">人工审核</span>
```

> **注意**：颜色属于"锦上添花"。无论渲染器是否显示颜色，`【CHG-{N}·类型】` 文本标记和 `<mark>`/`~~~~` 都必须在，保证纯文本/LLM 阅读时改动点依然可辨。

**强制规则**：
- 每个变更点必须有唯一 ID（CHG-{N}），跨版本连续编号（v2 的 CHG-001 之后 v3 从 CHG-004 继续）
- 文本标记 `【CHG-{N}·类型】` 为**必选**，视觉标记与颜色可选但推荐
- 修改处必须写 `变更前/变更后` 对照（旧值用 `~~~~` 删除线），不能只写"已修改"
- 删除的内容必须在变更记录中保留"变更前"值（不丢历史）
- 允许用 `[CHG-{N}]` 简化标记，但同一文档内必须统一使用 `【】` 或 `[]` 其中一种，禁止混用

### 3.4 技术设计同步修订

需求变更波及技术设计时，同样版本化：生成 `tech_design_rev{N}.lock.md`（原 `tech_design_final.lock.md` 保留），文档内按 3.2 四层标记标注修改点，并在 CR JSON 中关联。

---

## 四、任务变更（Phase 2b）

### 4.1 task_manifest 修订规则

任务变更修改 `task_manifest.json`，必须遵守：

| 操作 | 规则 |
|------|------|
| 修改任务 | 只改受影响任务的字段，`task_id` 不变，追加 `revised_at` / `revision_reason` |
| 新增任务 | 分配新 `task_id`（延续 T 编号），正确声明 `dependency_ids` |
| 删除任务 | 不物理删除（保审计），置 `status: "cancelled"` + `cancel_reason` |
| 依赖变更 | 更新受影响任务的 `dependency_ids`，重新做环检测 |

### 4.2 受影响任务状态重置

在 `task_state.json` 中，将受影响任务及其下游依赖任务状态重置：

```
受影响任务:  T07, T12（含其依赖的下游）
状态重置:  T07: success/executed → pending（重新执行）
           T12: pending → pending（等待 T07 完成后自动衔接）
说明:  重置时保留原执行记录在 task_state.json 的 history 字段，不删除
```

### 4.3 manifest 版本管理

```json
{
  "plan_id": "refund-20260701",
  "revision": 2,
  "revision_history": [
    { "revision": 1, "cr_id": null, "changed_at": "2026-07-01T10:00:00Z", "desc": "初始计划" },
    { "revision": 2, "cr_id": "CR-002", "changed_at": "2026-07-03T14:00:00Z", "desc": "任务变更：T07 范围调整、新增 T28" }
  ],
  "tasks": [/* 修订后的任务定义 */]
}
```

---

## 五、级联询问（Phase 3，人工确认门禁）⭐

### 5.1 需求变更后的级联询问

如果**已生成任务规划**（`task_manifest.json` 存在）或**已生成代码**，需求变更落地**前必须询问用户**：

```yaml
检测到需求变更 CR-001 会影响以下已产出内容:
  任务规划: task_manifest.json（受影响 T07, T12）
  已生成代码: refund_service.go, refund_validator.go

请选择级联修改范围:
  A. 只更新需求文档（prd_v2.md），不修改任务与代码  ← 默认最保守
  B. 同时级联修改任务规划（重新规划受影响任务 + 标记重新执行）
  C. 同时级联修改任务规划 + 对应代码（重走 task-executor → task-verify）
  D. 自定义范围（用户指定改哪些）

⛔ 未获得用户确认前，禁止修改任务清单或代码。
```

**执行规则**：
- 选 A → 只更新文档 + 归档 CR，后续流程提示用户"任务与代码尚未同步，需变更时重新执行 change-request"
- 选 B → 更新 `task_manifest.json`（revision+1）+ 重置受影响任务状态，**不碰代码**
- 选 C → 更新任务清单 + 受影响任务标记 pending → 触发 `task-executor` 重新执行（TDD）→ `task-verify` 验收
- 选 D → 严格按用户指定范围执行

### 5.2 任务变更后的级联询问

任务变更同样必须询问用户是否级联修改代码：

```yaml
检测到任务变更 CR-002:
  变更: T07 范围调整（退款校验增加"部分退款"分支）、新增 T28

T07 已有产出代码: refund_validator.go（已实现）
是否级联修改对应代码?
  A. 只更新任务清单（不碰代码）
  B. 级联修改受影响任务对应代码（重走 TDD + 验收）← 推荐

⛔ 未获得用户确认前，禁止修改代码。
```

### 5.3 级联执行流程（用户确认后）

```
用户确认级联修改
    │
    ▼
受影响任务 → task_state.json 重置为 pending
    │
    ▼
task-executor（按新任务定义重新执行，TDD 红灯→绿灯）
    │
    ▼
task-verify（6 项检查 + 语义复核）
    │
    ▼
更新 test_report.md → 归档 CR（标记级联执行完成）
```

---

## 六、变更记录归档（Phase 4）

### 6.1 CR JSON 格式（权威结构化记录）

```json
// .aisdd/workspaces/session_xxx/change_requests/CR-001.json
{
  "cr_id": "CR-001",
  "type": "requirement",                    // requirement | task | both
  "created_at": "2026-07-03T14:00:00Z",
  "user_request": "退款时效从 7 天改为 3 天，新增部分退款，删除人工审核",
  "status": "approved",                     // draft | pending_confirm | approved | executed
  "changes": [
    { "id": "CHG-001", "type": "modified", "scope": "FR-003 退款时效",
      "before": "7 天", "after": "3 天", "reason": "业务策略调整" },
    { "id": "CHG-002", "type": "added", "scope": "FR-008 部分退款",
      "before": null, "after": "支持按明细部分退款", "reason": "运营新需求" },
    { "id": "CHG-003", "type": "removed", "scope": "FR-005 人工审核",
      "before": "保留人工审核", "after": null, "reason": "流程简化" }
  ],
  "versioning": {
    "prd_from": "prd_v1.md", "prd_to": "prd_v2.md",
    "tech_design_from": "tech_design_final.lock.md",
    "tech_design_to": "tech_design_rev1.lock.md"
  },
  "impact_analysis": {
    "tasks": ["T07", "T12"],
    "code_files": ["internal/refund/service/refund_service.go",
                   "internal/refund/service/refund_validator.go"],
    "tests": ["TestCreateRefund_Expired"]
  },
  "cascade_decision": {                      // 用户确认的级联范围
    "modify_task_plan": true,
    "modify_code": true,
    "user_choice": "C",
    "confirmed_at": "2026-07-03T14:05:00Z"
  },
  "execution": {
    "executed": true,
    "executed_at": "2026-07-03T15:00:00Z",
    "rerun_tasks": ["T07", "T12"],
    "task_verify_result": "PASSED"
  },
  "next_actions": ["knowledge-init 增量更新"]
}
```

### 6.2 CR Diff 文件（人读对比）

生成 `CR-{NNN}.diff.md`，用表格逐点呈现 before/after，支持 `cr-diff CR-001` 查看：

```markdown
# CR-001 变更点对比

## 需求文档 prd_v1.md → prd_v2.md
### CHG-001 修改 FR-003 退款时效
| 项目 | 内容 |
|------|------|
| 变更前 | 退款申请时限：7 天 |
| 变更后 | 退款申请时限：3 天 |
| 原因 | 业务策略调整 |

### CHG-002 新增 FR-008 部分退款
| 项目 | 内容 |
|------|------|
| 变更前 | （无此条目） |
| 变更后 | 支持按明细部分退款，退款金额 ≤ 实付金额 |
| 原因 | 运营新需求 |
```

---

## 七、变更质量门禁

Agent 在归档变更前必须通过以下自检：

| # | 检查项 | 通过标准 |
|---|--------|---------|
| 1 | 原文档保留 | 原版本文件未被覆盖删除 |
| 2 | 版本链完整 | `prd_versions.json` 新旧版本状态正确（superseded/current） |
| 3 | 变更点可追溯 | 每个变更点有 CHG ID + before/after 对照 + 原因 |
| 4 | 正文有标记 | 修改处存在 `【CHG-{N}·类型】` 文本标记（必选），推荐叠加 `<mark>`/`~~~~` 视觉标记 |
| 5 | 影响分析完成 | CR JSON 中 impact_analysis 已填任务/代码/测试 |
| 6 | 级联已确认 | `cascade_decision.user_choice` 已由用户确认 |
| 7 | 级联已执行 | 用户选择 B/C 时，受影响任务已重置并重新执行/验收 |
| 8 | 无擅自修改 | 未确认级联时，任务清单与代码未被改动 |

---

## 八、与相关 Skill 的衔接

- **需求变更后**：
  - `prd-generate --revision` — 也可用于 PRD 重生成（评审驱动）；`change-request` 用于用户主动变更
  - `tech-generate --revision` — 技术设计同步修订
- **任务/代码级联**：
  - `task-executor` — 重新执行受影响任务（TDD）
  - `task-verify` — 重新验收
  - `test-feedback` — 测试失败修复
- **归档后**：
  - `knowledge-init` — 增量更新知识库（提示执行）
  - `delivery-archive` — 交付归档时关联 CR 记录

---

## 下一步引导

变更归档后：
1. 若级联修改了任务/代码 → 执行 `task-verify` 确认质量门禁通过
2. 执行 `knowledge-init` 增量更新知识库（新需求/新实现入库）
3. 变更记录建议纳入 `delivery-archive` 的 PR 描述（关联 CR-{NNN}）
