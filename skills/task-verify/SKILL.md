---
skillId: task-verify
name: 任务验收
version: 1.0.0
description: task-executor 的后置验收 Skill。读取 task-planner 产出的 task_manifest.json 与 task_state.json，以及 task-executor 产出的 tester_report.md，自动生成逐任务验收清单，并按清单逐项检查：任务是否执行完成、单元测试是否已运行、测试结果是否全部通过，最终输出结构化的验收报告（task_verify_report.md），并在发现问题时给出明确的修复建议。
trigger:
  - task-executor 执行完毕（tester_report.md 生成后）自动触发
  - 用户手动执行 task-verify
dependencies:
  - task-planner    # 提供 task_manifest.json / task_state.json
  - task-executor   # 提供 tester_report.md 及源代码产物
output:
  - .aisdd/workspaces/session_xxx/task_verify_report.md
  - .aisdd/workspaces/session_xxx/task_verify_state.json
tags: [verification, acceptance, tdd, unit-test, checklist, quality-gate]
---

# 任务验收 Skill

## 概述

任务验收 Skill 是整个 SDD/TDD 流程的**质量守门员**，作为 `task-executor` 的紧后步骤运行。它不执行任何代码，只做一件事：**严格检查 task-executor 的产出是否符合质量要求**，并给出量化的验收结论。

> **设计理念**：task-executor 是执行者，它尽力完成任务，但可能因为异常终止、单测跳过等原因留下不完整的产出。task-verify 是审计者，它从外部视角独立校验所有产出，发现执行阶段可能遗漏的问题。

## 核心原则

### 1. 独立性

task-verify 不信任 task-executor 报告的状态，只信任**可观测的事实**：
- 文件是否真实存在
- 测试文件是否真实存在且非空
- `tester_report.md` 中是否有对应任务的测试记录
- 测试结果是否实际为 ✅ 通过

### 2. 完整性

每一个 `task_manifest.json` 中的任务都必须被验收，**没有例外**：
- 编码任务 → 检查代码产出 + 单测执行 + 测试通过
- 非编码任务 → 检查产物是否存在 + 执行状态是否 `success`
- 跳过的任务 → 必须有明确的跳过理由记录

### 3. 可操作性

每个验收失败项必须附带**具体的修复建议**，直接指向需要重新执行的任务 ID 和原因，不输出模糊的"存在问题"。

---

## 执行流程

### Phase 0：输入加载与完整性检查

#### 0.1 加载必要文件

```yaml
必须加载:
  - .aisdd/workspaces/session_xxx/task_manifest.json   # 任务定义（来自 task-planner）
  - .aisdd/workspaces/session_xxx/task_state.json      # 执行状态（来自 task-executor）
  - .aisdd/workspaces/session_xxx/tester_report.md     # 单测报告（来自 task-executor）

如果以下文件不存在，立即终止并报错:
  task_manifest.json → "❌ 未找到 task_manifest.json，请先执行 task-planner"
  task_state.json    → "❌ 未找到 task_state.json，请先执行 task-executor"
  tester_report.md   → "⚠️ 未找到 tester_report.md，所有编码任务的单测状态将标记为 [未验证]"
```

#### 0.2 解析任务全集

从 `task_manifest.json` 中提取全部任务，建立验收基线：

```python
def build_verify_baseline(manifest: dict) -> dict:
    """
    从 manifest 中提取所有任务，分类建立验收基线
    返回: {
      "coding_tasks":     [],  # type in (coding, implementation, feature)
      "non_coding_tasks": [],  # 其他所有任务
      "total_count":      int,
    }
    """
    coding_types = {"coding", "implementation", "feature"}
    baseline = {"coding_tasks": [], "non_coding_tasks": [], "total_count": 0}

    for task in manifest["tasks"]:
        baseline["total_count"] += 1
        if task["type"] in coding_types:
            baseline["coding_tasks"].append(task)
        else:
            baseline["non_coding_tasks"].append(task)

    return baseline
```

#### 0.3 解析测试报告索引

从 `tester_report.md` 中提取每个任务的测试记录，建立快速索引：

```python
def parse_tester_report(report_path: str) -> dict:
    """
    解析 tester_report.md，返回 {task_id: TestRecord} 的索引
    TestRecord = {
      "has_record": bool,        # report 中是否有此任务记录
      "result": "passed"|"failed"|"unknown",
      "test_file": str,
      "total_cases": int,
      "passed_cases": int,
      "failed_cases": int,
      "coverage": str,           # 如 "87%"
      "failure_detail": str      # 仅 failed 时有值
    }
    """
    ...
```

---

### Phase 1：生成验收清单

#### 1.1 验收清单生成规则

验收清单的每一条目对应 `task_manifest.json` 中的一个任务，包含以下检查项：

| 检查项 | 适用任务类型 | 检查内容 | 通过标准 |
|--------|------------|---------|---------|
| **EX** 执行状态检查 | 所有任务 | `task_state.json` 中该任务状态是否为 `success` | `status == "success"` |
| **FE** 产物文件存在检查 | 所有任务 | `checkpoint.check_items` 中 `file_exists` 项是否满足 | 所有指定文件存在且非空 |
| **FN** 函数/接口存在检查 | 编码任务 | `checkpoint.check_items` 中 `function_exists` 项是否满足 | 所有指定函数/接口存在于对应文件中 |
| **TR** 测试记录存在检查 | 编码任务 | `tester_report.md` 中是否有该任务的测试记录 | `has_record == true` |
| **TP** 测试通过检查 | 编码任务 | 测试记录中结果是否为通过 | `result == "passed"` 且 `failed_cases == 0` |
| **CV** 覆盖率检查（可选） | 编码任务 | 覆盖率是否达到任务定义的 `coverage_target` | 实际覆盖率 ≥ `coverage_target`（若未定义则跳过）|
| **LC** ⭐ 日志配置检查 | 编码任务 | 项目是否配置日志输出到 `logs/info.log` | 存在日志配置文件或代码中初始化日志 |
| **LL** ⭐ 日志打印检查 | 编码任务 | 核心模块是否有日志打印，特别是外部交互处 | 核心函数入口/出口、API调用、DB操作等有日志 |
| **CM** ⭐ 代码注释检查 | 编码任务 | 核心模块是否有必要的注释 | 公共函数/接口有文档注释，复杂逻辑有行注释 |

**检查项代码说明**（用于报告中的简洁标记）：

```
✅ EX  执行完成
✅ FE  产物文件存在
✅ FN  函数/接口存在
✅ TR  测试记录存在
✅ TP  测试全部通过
✅ CV  覆盖率达标
✅ LC  日志配置正确 ⭐
✅ LL  日志打印完整 ⭐
✅ CM  代码注释充分 ⭐
❌ 对应表示各项未通过
⚠️ 表示不适用/跳过/需人工确认
```

#### 1.2 验收清单数据结构

```python
VerifyItem = {
    "task_id":    str,         # 如 "T07"
    "title":      str,         # 任务标题
    "type":       str,         # 任务类型
    "layer":      str,         # 任务层级

    # 9 个检查项的结果
    "checks": {
        "EX": {"status": "pass"|"fail"|"skip", "detail": str},
        "FE": {"status": "pass"|"fail"|"skip", "detail": str},
        "FN": {"status": "pass"|"fail"|"skip", "detail": str},
        "TR": {"status": "pass"|"fail"|"skip", "detail": str},
        "TP": {"status": "pass"|"fail"|"skip", "detail": str},
        "CV": {"status": "pass"|"fail"|"skip", "detail": str},
        "LC": {"status": "pass"|"fail"|"skip", "detail": str},  // ⭐ 日志配置
        "LL": {"status": "pass"|"fail"|"skip", "detail": str},  // ⭐ 日志打印
        "CM": {"status": "pass"|"fail"|"skip", "detail": str},  // ⭐ 代码注释
    },

    # 整体验收结论
    "verdict":   "PASS" | "FAIL" | "PARTIAL",  # PARTIAL = 部分通过（如仅测试覆盖率未达标）
    "blockers":  [str],   # 阻塞性问题（导致 FAIL）
    "warnings":  [str],   # 警告性问题（导致 PARTIAL）
    "fix_action": str,    # 推荐修复操作（FAIL/PARTIAL 时必填）
}
```

---

### Phase 2：逐任务验收执行

#### 2.1 编码任务完整验收流程

```mermaid
flowchart TD
    START["开始验收任务 Txx"] --> EX_CHECK["EX 检查: task_state 状态是否 success"]
    EX_CHECK -- 否 --> EX_FAIL["❌ EX 未通过\n记录 blocker: 任务未执行完成"]
    EX_CHECK -- 是 --> FE_CHECK["FE 检查: checkpoint 中 file_exists 项"]
    FE_CHECK -- 有文件不存在 --> FE_FAIL["❌ FE 未通过\n记录 blocker: 产物文件缺失"]
    FE_CHECK -- 全部存在 --> FN_CHECK["FN 检查: checkpoint 中 function_exists 项"]
    FN_CHECK -- 有函数不存在 --> FN_FAIL["❌ FN 未通过\n记录 blocker: 函数/接口缺失"]
    FN_CHECK -- 全部存在 --> LC_CHECK["LC 检查 ⭐: 日志配置是否正确\nlogs/info.log 配置存在"]
    LC_CHECK -- 未配置 --> LC_FAIL["❌ LC 未通过\n记录 blocker: 日志未配置"]
    LC_CHECK -- 已配置 --> LL_CHECK["LL 检查 ⭐: 日志打印是否完整\n核心模块/外部交互处有日志"]
    LL_CHECK -- 不完整 --> LL_FAIL["❌ LL 未通过\n记录 blocker: 缺少关键日志"]
    LL_CHECK -- 完整 --> CM_CHECK["CM 检查 ⭐: 代码注释是否充分\n公共函数/复杂逻辑有注释"]
    CM_CHECK -- 不充分 --> CM_WARN["⚠️ CM 警告\n记录 warning: 注释不足"]
    CM_CHECK -- 充分 --> TR_CHECK["TR 检查: tester_report.md 中是否有记录"]
    TR_CHECK -- 无记录 --> TR_FAIL["❌ TR 未通过\n记录 blocker: 单测未运行或未记录"]
    TR_CHECK -- 有记录 --> TP_CHECK["TP 检查: 测试是否全部通过"]
    TP_CHECK -- 存在失败 --> TP_FAIL["❌ TP 未通过\n记录 blocker: 单测存在失败用例"]
    TP_CHECK -- 全部通过 --> CV_CHECK{"任务定义了\ncoverage_target?"}
    CV_CHECK -- 否 --> PASS["✅ 全部通过\nverdict=PASS"]
    CV_CHECK -- 是 --> CV_VERIFY["CV 检查: 实际覆盖率 ≥ coverage_target?"]
    CV_VERIFY -- 达标 --> PASS
    CV_VERIFY -- 未达标 --> CV_WARN["⚠️ CV 警告\nverdict=PARTIAL\n记录 warning"]

    EX_FAIL --> VERDICT_FAIL
    FE_FAIL --> VERDICT_FAIL
    FN_FAIL --> VERDICT_FAIL
    LC_FAIL --> VERDICT_FAIL
    LL_FAIL --> VERDICT_FAIL
    TR_FAIL --> VERDICT_FAIL
    TP_FAIL --> VERDICT_FAIL["verdict=FAIL\n生成 fix_action"]
    CM_WARN --> TR_CHECK
    CV_WARN --> VERDICT_PARTIAL["verdict=PARTIAL\n生成 warning"]
```

#### 2.2 日志与注释检查细则 ⭐ **新增**

**LC — 日志配置检查：**

| 检查点 | 检查方式 | 通过标准 |
|--------|---------|---------|
| 日志目录存在 | 检查 `logs/` 目录是否存在 | 目录存在或可自动创建 |
| 日志配置文件 | 检查语言特定配置文件 | Go: zap/logrus 配置; Java: logback/log4j; Python: logging 配置; Node: winston/pino 配置 |
| 日志输出路径 | 检查配置中是否指定 `logs/info.log` | 配置中包含 `./logs/info.log` 或 `logs/info.log` |

**LL — 日志打印检查：**

| 检查位置 | 日志级别 | 检查方式 |
|----------|---------|---------|
| 核心模块入口/出口 | INFO | 函数开始和结束处有日志记录 |
| 外部 API 调用 | INFO | 调用前记录请求参数和目标 |
| 外部 API 响应 | INFO | 调用后记录响应状态和耗时 |
| 数据库操作 | INFO | 记录 SQL/表名/操作类型 |
| 文件 I/O 操作 | INFO | 记录文件路径和操作类型 |
| 异常捕获处 | ERROR | 记录错误详情和堆栈 |
| 关键业务逻辑 | INFO | 记录状态变更和关键决策 |

**CM — 代码注释检查：**

| 注释类型 | 要求 | 检查方式 |
|----------|------|---------|
| 公共函数/接口文档 | 必须有 | 函数前有文档注释（如 GoDoc/JSDoc/Javadoc） |
| 复杂逻辑注释 | 建议有 | 复杂算法或业务逻辑有行注释说明 |
| 常量/配置说明 | 建议有 | 关键常量和配置项有注释说明用途 |

#### 2.3 非编码任务验收流程

非编码任务（`definition` / `database` / `config` / `test_execution` 等类型）只执行以下检查：

| 检查项 | 说明 |
|--------|------|
| **EX** | 执行状态必须为 `success` |
| **FE** | `checkpoint.check_items` 中所有 `file_exists` 项必须满足 |

TR / TP / CV / LC / LL / CM 六项标记为 `skip`（不适用）。

#### 2.4 Fix Action 生成规则

每个 `FAIL` 结论的任务必须自动生成 `fix_action`，内容包括：

```
建议操作：重新执行任务 [task_id]
原因：[对应 blocker 的具体说明]
重新执行命令（如有）：[从 task 的 test_generation.test_command 中提取]
预计影响任务（依赖本任务的下游任务）：[从 manifest DAG 中计算]
```

**日志与注释相关修复建议：**

| 失败项 | 修复建议模板 |
|--------|-------------|
| LC 失败 | 在项目中添加日志配置，确保输出到 `logs/info.log`。参考：Go 使用 zap/logrus，Java 使用 logback/log4j，Python 使用 logging，Node 使用 winston/pino |
| LL 失败 | 在核心函数入口/出口、外部 API 调用、数据库操作、文件 I/O、异常捕获处添加日志打印 |
| CM 警告 | 为公共函数/接口添加文档注释，为复杂逻辑添加行注释说明 |

---

### Phase 3：汇总统计

#### 3.1 统计维度

```python
VerifySummary = {
    "total_tasks":        int,   # 总任务数
    "pass_count":         int,   # PASS 数
    "fail_count":         int,   # FAIL 数
    "partial_count":      int,   # PARTIAL 数

    "coding_tasks_total": int,
    "coding_pass":        int,
    "coding_fail":        int,

    "test_coverage": {
        "tasks_with_tests": int,   # 有测试记录的编码任务数
        "tasks_tested":     int,   # 实际运行了测试的编码任务数
        "tasks_all_pass":   int,   # 测试全部通过的编码任务数
        "avg_coverage":     str,   # 平均覆盖率（有数据时）
    },
    "log_compliance": {
        "tasks_log_configured": int,   # 日志配置达标的编码任务数 ⭐
        "tasks_log_printed":    int,   # 日志打印完整的编码任务数 ⭐
    },
    "comment_compliance": {
        "tasks_commented": int,   # 代码注释充分的编码任务数 ⭐
    },

    "blocker_count":      int,   # 阻塞性问题总数
    "warning_count":      int,   # 警告性问题总数

    # 整体质量门禁结论
    "quality_gate": "PASSED" | "FAILED" | "PASSED_WITH_WARNINGS",
    "quality_gate_reason": str,
}
```

#### 3.2 质量门禁判定规则

| 条件 | 质量门禁结论 |
|------|------------|
| `fail_count == 0` 且 `partial_count == 0` | ✅ **PASSED** — 所有任务验收通过，可进入下一阶段 |
| `fail_count == 0` 且 `partial_count > 0` | ⚠️ **PASSED_WITH_WARNINGS** — 存在覆盖率未达标等警告，需关注但可继续 |
| `fail_count > 0` | ❌ **FAILED** — 存在阻塞性问题，必须修复后重新验收 |

---

### Phase 4：生成验收报告

#### 4.1 task_verify_report.md 格式规范

输出路径：`.aisdd/workspaces/session_xxx/task_verify_report.md`

```markdown
# 任务验收报告

**计划 ID**: {{plan_id}}
**验收时间**: {{verified_at}}
**关联执行报告**: tester_report.md

---

## 验收结论

> {{quality_gate_badge}}  **{{quality_gate}}**
>
> {{quality_gate_reason}}

### 汇总数据

| 指标 | 数值 |
|------|------|
| 任务总数 | {{total_tasks}} |
| ✅ 全部通过 | {{pass_count}} |
| ⚠️ 部分通过（覆盖率警告） | {{partial_count}} |
| ❌ 验收失败 | {{fail_count}} |
| 编码任务总数 | {{coding_tasks_total}} |
| 编码任务有测试记录 | {{tasks_with_tests}} |
| 编码任务测试全部通过 | {{tasks_all_pass}} |
| 平均测试覆盖率 | {{avg_coverage}} |
| **日志配置达标** ⭐ | {{log_config_pass}}/{{coding_tasks_total}} |
| **日志打印完整** ⭐ | {{log_print_pass}}/{{coding_tasks_total}} |
| **代码注释充分** ⭐ | {{comment_pass}}/{{coding_tasks_total}} |
| 阻塞性问题数 | {{blocker_count}} |
| 警告性问题数 | {{warning_count}} |

---

## 逐任务验收清单

| 任务ID | 标题 | 类型 | EX | FE | FN | LC ⭐ | LL ⭐ | CM ⭐ | TR | TP | CV | 结论 |
|-------|------|------|----|----|----|------|------|------|----|----|----|------|
| T01 | [标题] | definition | ✅ | ✅ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ✅ PASS |
| T07 | [标题] | implementation | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ PASS |
| T13 | [标题] | implementation | ✅ | ✅ | ✅ | ❌ | ⚠️ | ⚠️ | ✅ | ✅ | ⚠️ | ❌ FAIL |

> 检查项说明: EX=执行完成 FE=产物存在 FN=函数/接口存在 **LC=日志配置** **LL=日志打印** **CM=代码注释** TR=测试记录存在 TP=测试通过 CV=覆盖率达标 ⚠️=不适用/跳过 ⭐=新增检查项

---

## 失败任务详情与修复建议

{{#each fail_items}}
### ❌ {{task_id}} — {{title}}

**失败原因（阻塞项）**:
{{#each blockers}}
- {{this}}
{{/each}}

**推荐修复操作**:
```
{{fix_action}}
```

**影响的下游任务**: {{downstream_tasks}}

---
{{/each}}

## 警告任务详情

{{#each partial_items}}
### ⚠️ {{task_id}} — {{title}}

**警告内容**:
{{#each warnings}}
- {{this}}
{{/each}}

---
{{/each}}

## 验收通过任务列表

<details>
<summary>展开查看全部通过任务（{{pass_count}} 个）</summary>

| 任务ID | 标题 | 类型 | 测试覆盖率 |
|-------|------|------|----------|
{{#each pass_items}}
| {{task_id}} | {{title}} | {{type}} | {{coverage}} |
{{/each}}

</details>

---

## 下一步行动

{{#if quality_gate_is_failed}}
> ❌ 当前质量门禁未通过，请按以下顺序修复失败任务后重新运行 `task-verify`：

{{#each ordered_fix_actions}}
{{idx}}. 重新执行 **{{task_id}}**（{{title}}）— 原因：{{reason}}
{{/each}}
{{/if}}

{{#if quality_gate_is_warnings}}
> ⚠️ 质量门禁通过（含警告），建议关注覆盖率不足的任务，可继续执行后续 Skill：
> → [e2e-generate](../e2e-generate/SKILL.md) — 生成 E2E 测试用例
> → [delivery-archive](../delivery-archive/SKILL.md) — 交付与归档
{{/if}}

{{#if quality_gate_is_passed}}
> ✅ 质量门禁通过，可继续执行后续 Skill：
> → [e2e-generate](../e2e-generate/SKILL.md) — 生成 E2E 测试用例
> → [delivery-archive](../delivery-archive/SKILL.md) — 交付与归档
{{/if}}
```

#### 4.2 task_verify_state.json 格式规范

输出路径：`.aisdd/workspaces/session_xxx/task_verify_state.json`

```json
{
  "plan_id": "refund-20260419",
  "verified_at": "2026-04-19T19:00:00Z",
  "quality_gate": "FAILED",
  "quality_gate_reason": "3 个编码任务单测存在失败用例",

  "summary": {
    "total_tasks": 27,
    "pass_count": 24,
    "fail_count": 3,
    "partial_count": 0,
    "coding_tasks_total": 18,
    "tasks_with_tests": 18,
    "tasks_all_pass": 15,
    "avg_coverage": "84%",
    "log_config_pass": 18,
    "log_print_pass": 17,
    "comment_pass": 16,
    "blocker_count": 4,
    "warning_count": 0
  },

  "verify_items": [
    {
      "task_id": "T07",
      "title": "实现发起退款业务逻辑",
      "type": "implementation",
      "layer": "business",
      "checks": {
        "EX": {"status": "pass", "detail": "status=success"},
        "FE": {"status": "pass", "detail": "internal/refund/service/refund_service.go 存在"},
        "FN": {"status": "pass", "detail": "CreateRefund 函数签名存在"},
        "LC": {"status": "pass", "detail": "日志配置正确，输出到 logs/info.log"},
        "LL": {"status": "pass", "detail": "核心函数和外部交互处有日志打印"},
        "CM": {"status": "pass", "detail": "公共函数有文档注释"},
        "TR": {"status": "pass", "detail": "tester_report.md 中有 T07 记录"},
        "TP": {"status": "fail", "detail": "TestCreateRefund_Timeout 失败: Expected PROCESSING got TIMEOUT"},
        "CV": {"status": "skip", "detail": "未定义 coverage_target"}
      },
      "verdict": "FAIL",
      "blockers": ["单测 TestCreateRefund_Timeout 失败"],
      "warnings": [],
      "fix_action": "重新执行任务 T07，修复超时场景的业务逻辑后重跑测试"
    }
  ],

  "fail_task_ids": ["T07", "T13", "T16"],
  "partial_task_ids": [],
  "ordered_fix_sequence": ["T07", "T13", "T16"]
}
```

---

## 质量检查

Agent 在生成验收报告前，必须执行以下自检：

| # | 检查项 | 通过标准 |
|---|-------|---------|
| 1 | 任务全集覆盖 | `verify_items` 数量 == `manifest.total_tasks`，无遗漏任务 |
| 2 | 编码任务均有 TR/TP 检查 | 所有 `coding_types` 任务都执行了 TR 和 TP 检查 |
| 3 | 失败任务均有 fix_action | 每个 `verdict=FAIL` 的条目必须有非空的 `fix_action` |
| 4 | 质量门禁与明细一致 | `fail_count > 0` ↔ `quality_gate=FAILED`，不得矛盾 |
| 5 | 下游影响分析完整 | 每个 FAIL 任务必须标注影响的下游任务 ID（可为空列表） |
| 6 | 修复顺序合理 | `ordered_fix_sequence` 按 DAG 依赖拓扑排序，依赖先修复 |
| 7 ⭐ | 编码任务均有 LC/LL/CM 检查 | 所有 `coding_types` 任务都执行了 LC、LL 和 CM 检查 |
| 8 ⭐ | 日志检查有详细说明 | LC/LL 检查失败时，detail 中需指明具体缺失点 |

---

## 禁止行为

- ❌ **跳过任意任务的验收** — `task_manifest.json` 中的每个任务必须出现在验收清单中
- ❌ **将 task_state.json 中的 success 状态直接视为验收通过** — 必须独立核查 checkpoint 和测试记录
- ❌ **在 tester_report.md 缺失时仍将编码任务判为 PASS** — 缺少测试报告的编码任务必须标记 TR=fail
- ❌ **生成没有 fix_action 的 FAIL 条目** — 每个失败必须给出可操作的修复建议
- ❌ **忽略下游影响分析** — 失败任务若有下游依赖任务，必须在报告中明确列出
- ❌ **在质量门禁 FAILED 时建议进入后续流程** — 必须先修复所有 FAIL 任务，通过验收后才可继续
- ❌ **跳过日志配置检查 (LC)** — 编码任务必须检查日志是否配置正确
- ❌ **跳过日志打印检查 (LL)** — 编码任务必须检查核心模块和外部交互处是否有日志
- ❌ **跳过代码注释检查 (CM)** — 编码任务必须检查核心模块是否有必要注释

---

## 输出产物

| 产物类型 | 输出路径 | 核心内容 |
|---------|---------|---------|
| **📋 验收报告** | `.aisdd/workspaces/session_xxx/task_verify_report.md` | 逐任务验收清单、失败详情、修复建议、下一步行动 |
| **🗂️ 验收状态** | `.aisdd/workspaces/session_xxx/task_verify_state.json` | 结构化验收结果，供后续 Skill 读取质量门禁状态 |

---

## 相关 Skill

- **前置 Skill**:
  - [task-planner](../task-planner/SKILL.md) — 提供 `task_manifest.json` 和 `task_state.json`
  - [task-executor](../task-executor/SKILL.md) — 提供代码产物和 `tester_report.md`
- **后续 Skill**（质量门禁通过后）:
  - [e2e-generate](../e2e-generate/SKILL.md) — 生成 E2E 测试用例
  - [delivery-archive](../delivery-archive/SKILL.md) — 交付与归档

---

## 下一步引导

任务验收通过后（质量门禁 PASSED），请继续执行 **e2e-generate** skill 生成端到端测试：

```bash
# 执行 E2E 测试生成
e2e-generate
```

**e2e-generate 将执行：**
- 基于 PRD 业务场景生成 E2E 测试用例
- 覆盖核心业务流程和关键路径
- 生成 Playwright/Cypress/Selenium 测试脚本
- 包含测试数据和 Mock 配置

**预期产出：**
- `e2e-tests/` 目录下的测试脚本
- `e2e-test-data.json` 测试数据
- `e2e-run-book.md` 测试执行手册

**质量门禁状态检查：**
- 如果 task-verify 返回 **PASSED** → 继续执行 e2e-generate
- 如果 task-verify 返回 **FAILED** → 必须先修复失败任务，重新验收

> ⚠️ **重要**: e2e-generate 完成后，执行 **e2e-executor** 运行端到端测试。
> 如需跳过 E2E 测试，可直接执行 **delivery-archive** 进行交付归档。
