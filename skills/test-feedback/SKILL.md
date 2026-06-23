---
skillId: test-feedback
name: 测试结果反馈与修复
version: 1.0.0
description: 结合当前进行中的需求会话，读取测试结果、用户反馈、错误日志和相关代码块，定位问题原因并给出修复建议；在用户明确确认修复，或 AI 已能基于证据确认修复方案无歧义时，执行代码修复并更新测试结果记录。
trigger:
  - 用户反馈测试失败
  - 用户提供错误日志、报错截图文字、异常堆栈或错误表现
  - 用户要求分析测试问题并给出修复建议
  - 用户要求根据测试反馈直接修复问题
  - 用户提到 "测试反馈"、"测试失败"、"错误日志"、"报错"、"修复建议"、"帮我修复"
commands:
  test-feedback-start: 读取当前需求上下文，分析测试反馈与错误日志
  test-feedback-fix: 在确认修复方案后执行代码修复，并更新反馈记录
  test-feedback-archive: 将本次分析与修复过程归档到 .aisdd/workspaces/session_xxx/feedback/
dependencies:
  - task-executor
  - task-verify
  - e2e-executor
  - cause-review
  - constitution
output:
  - .aisdd/workspaces/session_xxx/feedback/test_feedback.md
  - .aisdd/workspaces/session_xxx/feedback/test_feedback_state.json
  - 修复后的代码文件（如进入修复阶段）
  - 更新后的 .aisdd/workspaces/session_xxx/test_report.md（如修复后重新验证）
tags: [test, feedback, log-analysis, fix, bug, session, diagnosis]
---

# 测试结果反馈与修复 Skill

## 概述

本 Skill 用于承接“当前进行中的需求”在测试阶段暴露的问题。输入可以是：

- 用户口述的错误表现
- 测试失败结果
- 错误日志 / 异常堆栈
- `task-executor`、`task-verify`、`e2e-executor` 产出的测试报告

Skill 会把这些信息与**当前 session 下的需求文档、技术方案、任务定义、测试记录和相关代码块**关联起来，输出三类结果：

1. 问题原因分析
2. 修复建议
3. 在满足门禁条件时执行修复

> **核心原则**：先定位、再建议、后修复。没有足够证据时不盲修；需要人工确认的场景必须等待确认。

---

## 核心规则

### 1. 强绑定当前进行中的需求

默认优先分析**当前活跃的 session_xxx**，而不是脱离需求上下文单独看日志。

当前需求上下文按以下顺序识别：

1. 用户显式指定 session 目录
2. 用户显式指定需求 ID / 需求目录
3. 读取最近活跃的 `.aisdd/workspaces/session_xxx/` 作为当前进行中的需求

必须优先加载的上下文：

- `.aisdd/workspaces/session_xxx/task_manifest.json`
- `.aisdd/workspaces/session_xxx/task_state.json`
- `.aisdd/workspaces/session_xxx/test_report.md`
- `.aisdd/workspaces/session_xxx/task_verify_report.md`（如存在）
- `.aisdd/workspaces/session_xxx/e2e/` 下最近一次执行结果（如存在）
- `.aisdd/workspaces/session_xxx/tech_design_final.lock.md` 或 `quick-dev-plan.md`
- `.aisdd/workspaces/session_xxx/prd_final.lock.md` / `mrd_final.lock.md`（如存在）

### 2. 分析必须结合代码块证据

问题分析不能只重复日志文本，必须结合代码证据：

- 错误日志指向的文件 / 类 / 函数
- 当前需求相关代码块
- 直接调用链 / 依赖链
- 对应测试用例与断言

输出结论时，至少要回答：

- 错误发生在哪一层
- 为什么会发生
- 是否属于当前需求实现缺陷 / 测试数据问题 / 环境问题 / 设计缺口
- 最小修复面在哪里

### 3. 必须先确认根因，才能给修复建议

这是本 Skill 的强制前置规则：

- 未完成根因分析前，禁止输出修复建议
- 根因分析如果缺少关键证据，必须先向用户索取补充输入
- 禁止基于猜测、经验印象或模糊日志“先给一个可能的修法”
- 只有当“错误现象 → 触发条件 → 代码证据 → 根因归类”链路闭合后，才能进入修复建议阶段

若当前输入不足以完成根因分析，Agent 必须明确告诉用户“还缺什么”，例如：

- 更完整的错误日志或异常堆栈
- 对应失败测试名 / 用例 ID
- 复现步骤
- 相关请求参数 / 测试数据
- 触发问题的接口、页面、命令或模块路径

### 4. 修复建议必须具体可执行

每条建议至少包含：

- 建议修改的文件/模块
- 修复思路
- 需要补充或更新的测试点
- 风险与回归影响

禁止只输出“加判空”“优化下逻辑”这种空泛建议。

### 5. 修复执行门禁

分为两类场景：

#### 场景 A：必须等待用户确认

以下任一情况必须先给方案，再等待用户确认：

- 涉及多文件或跨模块改动
- 可能改变业务语义、接口契约、数据结构
- 存在两个及以上可行修复路径
- 日志与代码证据不足，仍有关键不确定性
- 需要修改需求/设计才能真正解决问题

#### 场景 B：AI 可直接执行修复

仅当同时满足以下条件，AI 可在分析后直接进入修复：

- 根因明确，证据链闭合
- 修复范围小且局部
- 不改变需求语义和接口契约
- 可以通过已有失败测试或明确回归测试验证
- 不会引入需要人工取舍的实现分支

> 即便允许 AI 直接修复，也必须先在反馈文档中记录“为什么可直接修复”。

### 6. 修复后必须重新验证

只要进入修复阶段，必须至少做以下一项验证：

- 重新运行对应单测
- 重新运行对应 E2E 用例
- 重新执行最小复现步骤

禁止修改后不验证就宣称“已修复”。

### 7. 通用或典型问题必须升级为复盘

当问题不只是当前一次性缺陷，而具备“可复用经验”或“容易重复出现”的特征时，必须升级为问题复盘，并调用项目中的 `cause-review` skill（用户口头称为 case-review 时，也按此 skill 处理）。

触发条件包括但不限于：

- 同类错误重复出现两次及以上
- 问题具有明显通用性，可推广为编码规范、测试规范或设计约束
- 问题影响多个任务、多个模块或多条调用链
- 问题根因涉及设计缺口、流程缺失、测试策略缺失，而不只是单点代码 bug
- 本次修复虽然完成，但后续仍存在较高复发风险

触发后要求：

- 在 `test-feedback` 中保留本次问题分析与修复记录
- 进一步调用 `cause-review` 生成复盘草稿或复盘记录
- 将本次问题沉淀为可追踪的复盘资产，而不是只停留在“代码修好了”

---

## 执行流程

```mermaid
flowchart TD
    A[接收测试反馈/错误日志] --> B[Step 0: 识别当前 session]
    B --> C[Step 1: 加载测试报告和需求上下文]
    C --> D[Step 2: 解析错误表现与日志]
    D --> E[Step 3: 结合代码块定位根因]
    E --> F[Step 4: 输出原因分析与修复建议]
    F --> G{是否满足直接修复条件}
    G -- 否 --> H[等待用户确认]
    G -- 是 --> I[Step 5: 执行修复]
    H -->|用户确认修复| I
    I --> J[Step 6: 重新验证]
    J --> K[Step 7: 更新反馈记录]
    K --> L{问题是否通用或典型}
    L -- 是 --> M[Step 8: 调用 cause-review 复盘记录]
    L -- 否 --> N[结束]
    M --> N
```

---

## Step 0：识别当前需求上下文

### 0.1 session 选择规则

```yaml
优先级:
  1. 用户显式提供 --session 或具体路径
  2. 用户消息中出现需求 ID / session 标识
  3. 从 .aisdd/workspaces/ 中选择最近修改的 session_xxx
```

### 0.2 上下文缺失处理

如果无法识别当前 session：

```text
⚠️ 未能识别当前进行中的需求 session。
请补充以下任一信息后再继续：
- session 路径
- 需求 ID
- 对应分支名 / PR / 任务编号
```

若用户已提供明确日志和文件路径，也可先进行局部分析，但必须标注“未绑定完整需求上下文”。

---

## Step 1：读取测试反馈输入

### 1.1 输入来源

支持以下输入源同时存在：

| 输入源 | 示例 |
|------|------|
| 用户描述 | “提交订单时报 500” |
| 错误日志 | `NullPointerException at OrderService:142` |
| 测试报告 | `test_report.md` / `task_verify_report.md` |
| E2E 结果 | `run.json` / `test-report.md` |
| 失败断言 | `expected 200, got 500` |

### 1.2 结构化提取

Agent 需要提取并记录：

```yaml
feedback_event:
  source: user | unit_test | task_verify | e2e | mixed
  symptom: 错误表现摘要
  error_type: exception | assertion_failure | business_error | timeout | unknown
  related_module: 推断模块
  related_test_case: 失败用例 ID 或测试函数名
  raw_evidence:
    - 日志片段
    - 断言失败片段
    - 用户原始描述
```

---

## Step 2：关联测试记录与代码块

### 2.1 测试记录关联

优先从当前 session 下关联：

```text
.aisdd/workspaces/session_xxx/test_report.md
.aisdd/workspaces/session_xxx/task_verify_report.md
.aisdd/workspaces/session_xxx/e2e/runs/*/*/run.json
.aisdd/workspaces/session_xxx/e2e/runs/*/*/test-report.md
```

需要确认：

- 哪个任务或测试用例失败
- 失败是首次出现还是修复后回归失败
- 对应功能属于当前需求的哪一部分

### 2.2 代码块定位策略

按以下优先级定位代码：

1. 从堆栈中的文件路径和行号直接定位
2. 从失败测试名反查被测模块
3. 从接口/功能名反查当前需求相关代码块
4. 从日志关键词搜索相关服务、handler、repository、配置项

定位后至少输出：

```markdown
## 代码定位结果
- 文件: src/order/service.py
- 符号: create_order()
- 关联测试: test_create_order_with_invalid_coupon
- 关联需求: session_xxx / FR-003 优惠券校验
- 关键证据: 空值分支未处理，导致访问 coupon.type 时触发异常
```

---

## Step 3：原因分析

### 3.0 根因充分性检查（强制）

在输出任何修复建议前，必须先检查当前输入是否足以支撑根因判断。

至少应满足以下条件中的大部分，且不能缺少关键证据：

- 有明确错误现象或失败表现
- 有可关联的日志、堆栈、失败断言或测试记录
- 能定位到相关代码块、模块、函数或调用链
- 能说明问题触发条件，而不是只知道“报错了”

如果以上条件不满足，必须停止在分析阶段，并向用户索取补充输入；禁止继续输出修复建议。

标准阻塞输出：

```text
⚠️ 当前输入不足以分析问题根因，暂时不能给出修复建议。
请继续补充以下信息中的必要项：
- 更完整的错误日志 / 异常堆栈
- 对应失败测试名、用例 ID 或断言失败信息
- 复现步骤
- 相关请求参数、测试数据或输入样例
- 涉及的接口、页面、命令或代码路径
```

### 3.1 原因分类

必须给出问题归类：

| 类型 | 定义 |
|------|------|
| 实现缺陷 | 当前代码逻辑错误、边界遗漏、异常处理缺失 |
| 测试问题 | 用例构造错误、断言不合理、测试前置不完整 |
| 环境问题 | 配置缺失、服务未启动、依赖不可达 |
| 设计缺口 | 需求/技术方案未覆盖该场景 |
| 数据问题 | 测试数据脏、初始化不符合约束 |

### 3.2 原因分析模板

```markdown
## 问题原因分析
- 错误现象: {一句话总结}
- 直接原因: {直接触发失败的代码行为}
- 根因归类: {实现缺陷 / 测试问题 / 环境问题 / 设计缺口 / 数据问题}
- 根因说明: {结合日志、测试和代码块的完整说明}
- 影响范围: {仅当前测试 / 当前需求某子功能 / 可能影响更多模块}
```

---

## Step 4：修复建议输出

> 只有在 Step 3 已完成根因确认后，才允许进入本步骤。

### 4.1 建议模板

```markdown
## 修复建议
### 建议 1（推荐）
- 修改位置: {文件路径 / 符号}
- 修复方式: {具体操作}
- 为什么这样修: {与根因对应}
- 回归验证: {需要跑哪些测试}
- 风险: {潜在影响}

### 建议 2（如有）
- 适用条件: {什么时候选方案 2}
```

### 4.2 直接修复判断记录

当 AI 判断可以直接修复时，必须写入：

```markdown
## 直接修复判定
- 结论: 可以直接修复
- 依据:
  - 根因明确且仅涉及局部逻辑
  - 不修改需求语义
  - 可由现有失败测试验证
```

如果不能直接修复，则写入：

```markdown
## 修复门禁
- 结论: 需要用户确认后再修复
- 原因:
  - {不确定项或取舍点}
```

---

## Step 5：执行修复

### 5.1 进入修复的条件

执行 `test-feedback-fix` 时，必须满足以下之一：

1. 用户明确回复“按这个方案修复 / 直接修 / 开始修复”
2. Agent 已记录“可以直接修复”，且无额外歧义

### 5.2 修复执行要求

修复时必须：

- 只修改与问题直接相关的最小代码面
- 补充或修正对应测试
- 保持日志与错误处理语义一致
- 在反馈文档中记录修复动作

### 5.3 修复动作记录模板

```markdown
## 修复执行记录
- 修复时间: 2026-05-22 14:30:00
- 修改文件:
  - src/order/service.py
  - tests/test_order_service.py
- 修复摘要:
  - 增加 coupon 为空时的分支保护
  - 补充无优惠券场景单测
```

---

## Step 6：修复后验证

### 6.1 最低验证要求

至少选择一个最小充分验证：

- 重新跑失败单测
- 重新跑失败 E2E case
- 重新执行明确复现步骤

### 6.2 验证结果模板

```markdown
## 修复后验证
- 验证方式: pytest tests/test_order_service.py -k invalid_coupon
- 结果: passed
- 覆盖场景:
  - 无优惠券下单
  - 非法优惠券参数
- 备注: 未执行全量回归，仅完成最小验证
```

如果验证失败：

- 不得标记为已修复
- 必须回到原因分析或修复建议阶段

---

## Step 7：反馈记录归档

### 7.1 输出文件

本 Skill 的主记录文件：

```text
.aisdd/workspaces/session_xxx/feedback/test_feedback.md
.aisdd/workspaces/session_xxx/feedback/test_feedback_state.json
```

### 7.2 Markdown 建议结构

```markdown
# 测试反馈处理记录

## 一、反馈输入
## 二、当前需求上下文
## 三、测试记录关联
## 四、代码定位结果
## 五、问题原因分析
## 六、修复建议
## 七、直接修复判定 / 用户确认状态
## 八、修复执行记录
## 九、修复后验证
## 十、后续建议
```

### 7.3 状态文件示例

```json
{
  "session": "session_20260522_143000",
  "status": "analyzed",
  "feedback_source": "mixed",
  "root_cause_type": "implementation_defect",
  "can_auto_fix": true,
  "user_confirmed_fix": false,
  "files_touched": [],
  "verification_status": "pending",
  "need_retro": false,
  "retro_skill": "cause-review"
}
```

---

## Step 8：通用/典型问题复盘升级

### 8.1 何时必须调用 cause-review

当 Agent 判断该问题属于“值得沉淀为复盘案例”的问题时，必须调用 `cause-review`：

- 有重复发生迹象
- 能抽象为通用错误模式
- 根因已经超出单点代码修补，涉及流程、设计、规范或测试策略
- 修复本身不能替代经验沉淀

### 8.2 传递给 cause-review 的最小上下文

调用 `cause-review` 时，至少传递：

- 当前 session 标识
- 问题现象摘要
- 根因分析结论
- 关键日志/失败断言
- 关键代码块定位结果
- 本次修复动作与验证结果（如已修复）

### 8.3 test-feedback 与 cause-review 的分工

- `test-feedback`：处理当前问题、推动修复、完成最小验证
- `cause-review`：沉淀复盘结论，记录可复用经验，必要时转为 Bug Fix / Feature 子任务

---

## 推荐交互模式

### 场景 1：先分析

```text
用户：这个需求测试没过，我给你错误日志，你帮我看原因
Agent：绑定当前 session → 读测试结果和日志 → 结合代码块分析 → 输出原因和修复建议
```

### 场景 2：分析后等待确认

```text
用户：看下这个报错怎么修
Agent：给出原因和修复建议 → 标记“需要确认后修复” → 等用户回复
```

### 场景 3：可直接修复

```text
用户：这个单测失败了，直接帮我修
Agent：若根因明确且范围小 → 直接修复 → 重新跑最小验证 → 更新反馈记录
```

### 场景 4：问题需要复盘

```text
用户：这个问题看起来很典型，后面可能还会再出现
Agent：完成当前问题分析与修复后 → 判断属于通用/典型问题 → 调用 cause-review 进行复盘记录
```

---

## 失败处理

### 无法定位代码

```text
⚠️ 已识别错误现象，但当前缺少足够代码证据，暂时无法锁定根因。
建议补充：
- 更完整的错误堆栈
- 对应失败测试名
- 复现步骤
```

### 输入不足时禁止给修复建议

```text
当前输入不足以完成根因分析，我不能直接给修复建议，更不能直接改代码。
请先补充必要信息，例如：完整错误日志、失败测试名、复现步骤、相关入参或触发路径。
```

### 修复后验证失败

```text
代码已调整，但最小验证仍未通过。
当前不能宣称问题已修复，需要继续分析失败原因。
```

---

## 与现有 Skill 的关系

- [task-executor](../task-executor/SKILL.md): 提供当前需求的实现代码与测试结果
- [task-verify](../task-verify/SKILL.md): 提供验收失败项与修复建议线索
- [e2e-executor](../e2e-executor/SKILL.md): 提供 E2E 失败结果与执行记录
- [cause-review](../cause-review/SKILL.md): 适合需要深度 5Why 复盘的复杂问题；当测试问题具备通用性、典型性或重复性时，`test-feedback` 应升级调用该 skill 做复盘记录

本 Skill 更偏向**当前进行中需求的测试反馈闭环处理**：从测试失败或日志输入出发，快速连接需求、测试、代码与修复动作；当问题需要沉淀经验时，再流转到 `cause-review`。
