---
skillId: quick-dev
name: 工具类/快速研发
version: 1.1.0
description: 场景 C 快速研发 Skill。适用于工具脚本、CLI 工具、小功能模块、实验性功能。输入一句话需求，自动串联 tech-generate → task-planner → task-executor（TDD）→ task-verify，20~50 分钟内完成"技术文档 + 代码 + 单测 + 验收"的完整交付，无需 MRD/PRD/评审等正式流程。
trigger:
  - 用户输入"帮我快速开发 xxx"
  - 用户输入"快速实现 xxx"
  - 用户执行 quick-dev
  - 需求明确、无需澄清、追求快速交付时
dependencies:
  - tech-generate
  - task-planner
  - task-executor
  - task-verify
  - constitution
output:
  - .aisdd/workspaces/session_xxx/quick-dev-plan.md           # 技术方案文档（精简版）
  - .aisdd/workspaces/session_xxx/task_manifest.json          # 任务 DAG（含单测定义）
  - .aisdd/workspaces/session_xxx/test_report.md              # 单测执行结果汇总
  - .aisdd/workspaces/session_xxx/task_verify_report.md       # 验收报告
  - 实现代码文件（已暂存）
  - 单测文件（已暂存，覆盖率 ≥ 80%）
tags: [quick, fast, tool, tdd, no-prd, no-review, lightweight, scenario-c]
---

# 工具类 / 快速研发 Skill（quick-dev）

## 概述

`quick-dev` 是**场景 C 快速研发模式**的一键执行入口。它将 `tech-generate`、`task-planner`、`task-executor`、`task-verify` 串联为一个连贯流程，让开发者**只需输入一句话需求**，即可在 20~50 分钟内获得：

- ✅ 技术方案文档（接口/函数签名 + 数据结构 + 实现计划）
- ✅ 原子化任务清单（含 TDD 单测定义）
- ✅ 实现代码（并行生成，已暂存）
- ✅ 单元测试（TDD 强制执行，覆盖率 ≥ 80%）
- ✅ 验收报告（6 项质量检查）

> **适用原则**：需求清晰、目标明确、不需要 MRD/PRD/技术评审等正式流程。典型场景：工具脚本、CLI 工具、SDK 小功能、实验性功能、内部辅助工具。

---

## 核心流程

```
用户需求（一句话）
        │
        ▼
  Phase 0: 需求澄清 ⭐
        │  ① 识别需求模糊点
        │  ② 与用户多轮沟通确认
        │  ③ 需求明确后继续
        │
        ▼
  Phase 1: 技术方案生成（tech-generate 精简模式）
        │  ① 技术方案概要
        │  ② 接口/函数签名设计
        │  ③ 数据结构定义
        │  ④ 实现 Plan
        │
        ▼  ⚠️ 人工确认（可跳过直接确认）
        │
  Phase 2: 任务拆分（task-planner）
        │  每个任务强制含 test_generation 定义
        │  覆盖率目标 ≥ 80%
        │
        ▼
  Phase 3: 并行执行 + TDD（task-executor）
        │  Step 1 → 代码生成
        │  Step 2 → 单测生成（红灯 ❌）
        │  Step 3 → 执行单测，循环修复（绿灯 ✅）
        │           写入 test_report.md
        │
        ▼
  Phase 4: 质量验收（task-verify）
        │  6 项检查：执行状态/文件/函数/测试记录/测试结果/覆盖率
        │
        ▼
  🎉 完成（代码 + 单测已暂存，可直接使用或提交）
```

---

## 执行流程详解

### Phase 0：需求接收与会话初始化

#### 0.1 识别快速研发触发

当用户输入满足以下特征时，自动进入快速研发模式：

```yaml
触发特征（满足任意一条）:
  - 明确说明要"快速开发/快速实现/quick-dev"
  - 需求描述清晰，无模糊业务术语
  - 不涉及跨系统改造、数据库大规模变更等高风险操作
  - 预期产出是独立可运行的工具/函数/模块
```

#### 0.1.5 需求澄清 ⭐ **强制步骤**

> **⚠️ 重要**: 即使是快速研发模式，如果需求存在**任何不明确、模糊或可能产生歧义**的地方，**必须进行需求澄清**。严禁在需求不清晰的情况下直接开始编码。

---

### 0.1.6 强制日志规范 ⭐ **强制性要求**

所有生成的代码必须在**核心模块和与外部交互的地方**添加日志输出，日志必须写入文件。

#### 日志输出路径规范（强制）

| 项目类型 | 日志文件路径 |
|----------|--------------|
| 纯后端项目 | `{project_root}/logs/info.log` |
| 前后端分离项目 | `{backend_project_root}/logs/info.log` |

#### 必须添加日志的位置（强制检查）

| 位置类型 | 日志级别 | 日志内容要求 |
|----------|----------|--------------|
| 核心模块入口 | INFO | 模块初始化、启动信息 |
| 外部 API 调用 | INFO | 请求参数、目标地址 |
| 外部 API 响应 | INFO | 响应状态、耗时 |
| 数据库操作 | INFO | SQL/操作类型、表名、耗时 |
| 文件 I/O 操作 | INFO | 文件路径、操作类型 |
| 异常捕获 | ERROR | 错误详情、堆栈信息 |
| 关键业务逻辑 | INFO | 业务状态变更、关键决策点 |

#### 日志格式规范

```
[时间] [级别] [模块/类名] [TraceID] - 消息内容
```

示例：
```
[2026-01-15 10:30:45.123] [INFO] [CSVParser] [trace-abc123] - 开始解析文件，路径: /data/input.csv, 大小: 2.5MB
[2026-01-15 10:30:45.234] [INFO] [CSVParser] [trace-abc123] - 检测到编码: UTF-8, 分隔符: ,
[2026-01-15 10:30:45.456] [INFO] [CSVParser] [trace-abc123] - 解析完成，总行数: 10000, 耗时: 222ms
[2026-01-15 10:30:45.567] [ERROR] [CSVParser] [trace-abc123] - 第 5234 行解析失败，原因: 字段数不匹配
```

#### 各语言日志配置示例

**Go：**
```go
// 日志必须写入 ./logs/info.log
config.OutputPaths = []string{"stdout", "./logs/info.log"}
logger.Info("操作开始", zap.String("module", "Main"), zap.String("action", "parse"))
```

**Java：**
```java
// logback.xml
<file>logs/info.log</file>
logger.info("操作开始, module={}, action={}", "Main", "parse");
```

**Python：**
```python
# 强制创建 logs 目录
os.makedirs('logs', exist_ok=True)
logging.basicConfig(filename='logs/info.log', level=logging.INFO)
logger.info("操作开始, module=%s, action=%s", "Main", "parse")
```

**Node.js：**
```javascript
// 强制写入 logs/info.log
new winston.transports.File({ filename: 'logs/info.log' })
logger.info('操作开始', { module: 'Main', action: 'parse' });
```

#### 编码任务日志检查清单

```yaml
日志规范检查（子 Agent 必须确认）:
  □ 核心模块入口有 INFO 级别日志
  □ 所有外部调用（API/DB/文件）有 INFO 级别日志
  □ 所有异常捕获有 ERROR 级别日志
  □ 日志配置写入指定路径: logs/info.log
  □ 日志格式符合规范
```

⚠️ **强制性**: 以上检查项为强制性要求，必须在代码中实现。如未实现，任务不得标记为 `success`。

---

**快速研发模式下的需求澄清原则：**

1. **轻量级但不可省略**: 快速研发不意味着跳过需求澄清，而是采用更轻量级的澄清方式
2. **聚焦核心**: 重点关注功能目标、输入输出、边界条件
3. **快速确认**: 通过提问快速确认理解是否正确，而非长篇讨论

**需求模糊点快速检查清单：**

```yaml
必须澄清项（阻塞性问题）:
  □ 功能目标: 这个工具/功能要解决什么问题？
  □ 输入输出: 输入是什么格式？输出是什么格式？
  □ 使用场景: 在什么场景下使用？命令行/API/库函数？
  □ 边界条件: 异常情况如何处理？（空输入/超大文件/网络失败）

建议澄清项（有助于设计）:
  □ 技术栈: 有指定的编程语言或框架吗？
  □ 依赖限制: 能使用第三方库吗？有版本要求吗？
  □ 性能要求: 有响应时间或并发要求吗？
```

**澄清对话示例：**

```
用户: 帮我快速开发一个 CSV 解析工具

Agent: 收到，在开始前快速确认几个点：

1. 输入输出格式
   - CSV 文件最大可能多大？（几百行/几十万行）
   - 输出需要支持哪些格式？（JSON/对象数组/数据库插入）

2. 使用方式
   - 命令行工具(CLI)还是代码库(import使用)？
   - 如果是CLI，需要什么参数？（文件路径/编码/分隔符）

3. 特殊需求
   - 需要支持哪些特殊功能？（自动类型推断/空值处理/编码自动识别）
   - 有性能要求吗？（普通/需要流式处理大文件）

请简要回答，我们就可以开始开发了。
```

**澄清后确认：**

```markdown
## 需求确认

经过快速澄清，我们确认：
- **功能目标**: {明确的功能目标}
- **输入**: {明确的输入格式}
- **输出**: {明确的输出格式}
- **使用方式**: {CLI/API/库}
- **特殊需求**: {边界条件/性能要求}

**确认开始开发？** (y/n)
```

只有在用户确认需求明确后，才能进入 Git 检查和分支创建阶段。

#### 0.2 Git 前置检查与分支创建 ⭐

> **本阶段为硬性门禁**：必须满足"存在 .git 目录 + 已配置远程仓库 origin"，否则**停止执行**。校验规则统一参考 [git-opt](../git-opt/SKILL.md) 的"Git 强制前置校验"。

在开始快速研发之前，必须执行以下 Git 操作：

```bash
# ========== Git 强制前置校验（不通过立即停止） ==========
# 校验 1: 必须是 Git 仓库
if ! git rev-parse --git-dir > /dev/null 2>&1; then
  echo "❌ 停止: 当前目录不是 Git 仓库（缺少 .git）"
  echo "   解决: 在项目根目录执行 git init 并配置远程仓库后，重新执行本流程"
  exit 1
fi

# 校验 2: 必须有远程仓库地址（origin）
if ! git remote -v | grep -qE '^origin[[:space:]]+.*\(push\)'; then
  echo "❌ 停止: 未配置远程仓库地址"
  echo "   解决: 执行 git remote add origin <仓库地址> 后，重新执行本流程"
  exit 1
fi
echo "✅ Git 强制校验通过"

# 从 master 创建新分支
FEATURE_DESC=$(echo "$USER_REQUIREMENT" | tr ' ' '-' | tr '[:upper:]' '[:lower:]' | cut -c1-30)
BRANCH_NAME="feature/quick-dev-$(date +%Y%m%d)-$FEATURE_DESC"

git checkout master
git pull origin master
git checkout -b "$BRANCH_NAME"
git push -u origin "$BRANCH_NAME"

echo "✅ 已创建并切换到分支: $BRANCH_NAME"
```

#### 0.3 会话目录初始化

```
.aisdd/workspaces/session_{timestamp}/
├── quick-dev-plan.md        ← Phase 1 产出
├── task_manifest.json       ← Phase 2 产出
├── task_state.json          ← Phase 3 运行时状态
├── test_report.md           ← Phase 3 单测汇总
└── task_verify_report.md    ← Phase 4 产出
```

> 如果 `.aisdd/` 目录不存在，先提示用户执行 `init` skill，或自动创建最小化工作目录。

#### 0.4 需求确认（可跳过）

直接向用户展示解析后的需求摘要，等待确认：

```
📋 快速研发模式启动
━━━━━━━━━━━━━━━━━━━━━━━━━━━
需求：{用户输入的需求描述}
模式：场景 C — 工具类/快速研发（跳过 MRD/PRD/评审）
流程：tech-generate → task-planner → task-executor(TDD) → task-verify
预计耗时：20~50 分钟

确认开始？(y/直接按 Enter 继续 / n 退出)
```

---

### Phase 1：技术方案生成（委托 tech-generate）

#### 1.1 以精简模式调用 tech-generate

调用 `tech-generate` skill，传入以下精简模式参数：

```yaml
mode: quick          # 精简模式，跳过完整 PRD 依赖检查
input:
  requirement: "{用户原始需求描述}"
  skip_prd_check: true      # 无 PRD 文件，跳过 PRD 锁定检查
  skip_tech_review: true    # 不进入 tech-review 评审流程
output_scope:
  - tech_overview           # 技术方案概要（≤500字）
  - interface_design        # 接口/函数签名设计
  - data_structure          # 数据结构定义
  - implementation_plan     # 简要实现步骤
output_file: .aisdd/workspaces/session_xxx/quick-dev-plan.md
```

#### 1.2 技术方案文档结构（quick-dev-plan.md）

```markdown
# 快速研发技术方案：{功能名称}

## 一、需求概述
{一句话需求 + 核心目标 + 关键约束}

## 二、接口/函数设计
{主要函数签名 / API 接口定义，含入参/出参/异常}

## 三、数据结构定义
{核心数据结构 / 类型定义}

## 四、实现计划
{模块拆分 + 依赖关系 + 关键实现步骤}

## 五、测试策略
{需要覆盖的核心场景 + 边界条件 + 异常路径}
```

#### 1.3 人工确认技术方案

展示生成的技术方案，等待用户反馈：

```
✅ 技术方案已生成 → quick-dev-plan.md

[主要函数/接口摘要展示]

是否满意？
  y / Enter → 继续 Phase 2 任务拆分
  n         → 请说明需要调整的部分，AI 将修订后重新生成
```

> **若用户直接按 Enter**：立即进入 Phase 2，无需等待。

---

### Phase 2：任务拆分（委托 task-planner）

#### 2.1 调用 task-planner

以 `quick-dev-plan.md` 替代 `tech_design_final.lock.md` 作为输入，调用 `task-planner` skill：

```yaml
input_doc: .aisdd/workspaces/session_xxx/quick-dev-plan.md
mode: quick          # 精简模式：跳过 lock 文件检查
max_task_count: 12   # 快速研发模式下任务数量上限，避免过度拆分
```

#### 2.2 task_manifest.json 快速验证

Phase 2 结束后，自动检查以下内容：

```yaml
检查项:
  - 每个 type 为 implementation/definition/feature 的任务必须含 test_generation 字段
  - test_generation.coverage_target >= 0.80
  - 任务总数 ≤ 12（超出时警告，提示是否继续）
  - 无循环依赖（DAG 验证）
```

若检查不通过，重新调用 task-planner 修正。

---

### Phase 3：并行执行 + TDD（委托 task-executor）

#### 3.1 调用 task-executor

```yaml
input: .aisdd/workspaces/session_xxx/task_manifest.json
tdd_mode: enforced      # 强制 TDD，不可跳过
parallel: true          # 同层任务并行执行
test_report_path: .aisdd/workspaces/session_xxx/test_report.md
```

> ⚠️ **编码前必须强制参考代码编程规范**（硬性要求，参考 [git-opt](../git-opt/SKILL.md) 前先执行 Git 强制校验）：
> - 每个编码任务**必须从 `.aisdd/rules/` 全文加载对应语言的编程模板**（Java → `java_basic_specification.md` + `java_ai_constraints.md` + `java_logging_specification.md`；Python → `python_specification.md`；Node.js → `node_specification.md`；JS/前端 → `js_specification.md`）
> - Java 任务按技术栈**追加加载专项规范**：Spring Boot 项目 → `java_springboot_specification.md`；涉及线程池/队列/异步编排 → `java_concurrency_specification.md`；响应式（WebFlux/Reactor/R2DBC） → `java_webflux_specification.md`；Spring 核心/MVC → `java_spring_specification.md`；Redis/MyBatis/Kafka/HTTP → `java_middleware_specification.md`
> - 逐条执行模板【强制】约束：**清晰架构、不过度编程、不过度抽象、每个函数中文注释、敏感操作（写库/Redis/Kafka/外部调用）日志**
> - 编码完成后对照模板"提交前自查"逐条核验，不通过视为任务失败
> - 禁止在未加载编程模板的情况下直接编码

#### 3.2 TDD 三步流程 + 日志规范（每个编码任务强制执行）

```
Step 0 — 加载并遵循语言编程模板（强制）
  从 .aisdd/rules/ 全文加载对应语言编程模板，形成编码红线清单

Step 1 — 代码生成
  依据任务的 precise_context 和 output_constraints 生成实现代码
  ⚠️ 核心模块和外部交互处必须添加日志输出
  ⚠️ 必须遵循 Step 0 模板的全部强制约束

Step 2 — 单测生成
  依据 test_generation.test_cases 生成单测文件（路径：test_generation.test_file）
  必须覆盖所有 must_handle_scenarios 场景
  先写测试骨架（红灯 ❌，实现尚未完整）

Step 3 — 执行单测 + 上报结果
  实际运行测试命令（禁止声称"已通过"而不执行）
  循环修复代码直至所有测试通过（绿灯 ✅）
  追加写入 test_report.md

Step 4 — 日志规范检查 ⭐ **强制性**
  确认以下检查项：
  □ 核心模块入口有 INFO 级别日志
  □ 所有外部调用（API/DB/文件）有 INFO 级别日志
  □ 所有异常捕获有 ERROR 级别日志
  □ 日志配置写入指定路径: logs/info.log
  □ 日志格式符合: [时间] [级别] [模块] [TraceID] - 消息
```

> ⚠️ **强制规则**：
> - 测试未通过 → 任务不得标记为 `success`，必须修复后重试
> - 未实际执行测试命令的任务 → 视为执行失败
> - 单测覆盖率 < 80% → 任务不得标记为 `success`
> - **日志规范未实现 → 任务不得标记为 `success`**

#### 3.3 test_report.md 格式

```markdown
# 快速研发单测报告（{session_id}）

> 生成时间：{timestamp}  
> 需求描述：{requirement}

## 汇总

| 任务数 | 通过 | 失败 | 跳过 | 覆盖率均值 |
|--------|------|------|------|-----------|
| N      | N    | N    | N    | XX%       |

## 逐任务详情

### ✅ {task_id} — {task_name}
- 实现文件：`{impl_file}`
- 测试文件：`{test_file}`
- 测试命令：`{test_command}`
- 测试结果：通过 {pass}/{total}
- 覆盖率：{coverage}%
- 执行耗时：{duration}ms

### ❌ {task_id} — {task_name}（失败）
- 失败原因：{error_message}
- 修复状态：{pending/fixed}
```

---

### Phase 4：质量验收（委托 task-verify）

#### 4.1 调用 task-verify

```yaml
input:
  task_manifest: .aisdd/workspaces/session_xxx/task_manifest.json
  task_state: .aisdd/workspaces/session_xxx/task_state.json
  test_report: .aisdd/workspaces/session_xxx/test_report.md
output: .aisdd/workspaces/session_xxx/task_verify_report.md
```

#### 4.2 验收 7 项检查

| # | 检查项 | 标准 |
|---|--------|------|
| ① | 任务执行状态 | 所有任务 `status == success` |
| ② | 实现文件存在 | 每个任务的 `output_files` 均已创建 |
| ③ | 关键函数/接口存在 | 函数签名与任务定义一致 |
| ④ | 单测文件有测试记录 | `test_report.md` 中有对应任务的条目 |
| ⑤ | 单测结果全部通过 | 无 ❌ 失败记录 |
| ⑥ | 覆盖率达标 | 实际覆盖率 ≥ `coverage_target`（最低 80%） |
| ⑦ | **日志规范达标** ⭐ | 日志写入 `logs/info.log`，核心模块和外部交互处有日志 |

#### 4.3 验收结论

```
🔴 FAILED → 输出每项 FAILED 的修复建议，自动重试相关任务后重新验收
🟢 PASSED → 输出完成总结，提示可直接使用或提交代码
```

---

### Phase 5：完成总结

所有阶段通过后，输出以下摘要：

```
🎉 快速研发完成！
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
需求：{requirement}
耗时：{total_duration}

📄 产物清单：
  ├── 技术方案：.aisdd/workspaces/{session}/quick-dev-plan.md
  ├── 任务清单：.aisdd/workspaces/{session}/task_manifest.json
  ├── 单测报告：.aisdd/workspaces/{session}/test_report.md
  └── 验收报告：.aisdd/workspaces/{session}/task_verify_report.md

💻 代码文件：
  {列出所有生成的实现文件路径}

🧪 测试文件：
  {列出所有生成的单测文件路径}

📊 质量指标：
  任务通过率：{pass}/{total}（100%）
  单测覆盖率：{avg_coverage}%（目标 ≥ 80%）
  日志规范：✅ 已配置（输出到 logs/info.log）
  验收结论：✅ PASSED

下一步：
  → 直接使用生成的代码
  → 或执行 delivery-archive 创建 PR 并归档
  → 或执行 git-diff-review 做一次代码评审
```

#### 5.1 Git 提交 ⭐

快速研发完成后，必须执行 Git 提交（参考 git-opt skill）：

```bash
# 1. 检查当前分支（非 master）
CURRENT_BRANCH=$(git branch --show-current)
if [ "$CURRENT_BRANCH" = "master" ] || [ "$CURRENT_BRANCH" = "main" ]; then
  echo "❌ 错误: 不能在 master/main 分支上提交"
  exit 1
fi

# 2. 查看变更
git status

# 3. 添加所有代码文件和文档
git add .

# 4. 生成提交信息（遵循 Conventional Commits）
git commit -m "feat: implement quick-dev feature

- Add implementation files with unit tests
- Coverage: $(grep '覆盖率' .aisdd/workspaces/session_xxx/test_report.md | tail -1)
- All tests passed
- Add logging to logs/info.log

Refs: quick-dev-$(date +%Y%m%d)"

# 5. 推送到远程
git push

echo "✅ 代码已提交到远程分支: $CURRENT_BRANCH"
```

**提交信息规范**（参考 git-opt skill）：
- **type**: `feat`（新功能）
- **scope**: 可选（如 `feat(refund):`）
- **subject**: 简短描述
- **body**: 列出主要变更和测试覆盖情况
- **Refs**: 可选的关联标识

---

## 触发示例

### 示例 1：Python 工具脚本

```
用户：帮我快速开发一个 CSV 解析工具，支持自动类型推断（int/float/string/bool/date），
      空值处理（NULL 默认为 None），支持自定义分隔符，提供 Python API 和 CLI 两种调用方式

AI：进入 quick-dev 模式
    Phase 1 → tech-generate（精简模式）生成技术方案...
    Phase 2 → task-planner 拆分为 6 个原子任务...
    Phase 3 → task-executor 并行执行 + TDD...
    Phase 4 → task-verify 验收...
    🎉 完成！
```

### 示例 2：Node.js CLI 工具

```
用户：快速实现一个批量重命名文件的 CLI 工具，
      支持正则匹配、预览模式（不实际执行）、递归子目录、undo 功能

AI：进入 quick-dev 模式...
```

### 示例 3：Java 工具类

```
用户：帮我快速开发一个 JSON 与 Map 互转的工具类，
      要求支持泛型、嵌套结构、null 安全、单元测试覆盖率 ≥ 90%

AI：进入 quick-dev 模式...
    覆盖率目标自动更新为 90%（用户显式指定）
```

---

## 与其他 Skill 的关系

```
quick-dev（编排器）
  ├── 委托 → tech-generate（精简模式，跳过 PRD 锁定检查）
  ├── 委托 → task-planner（以 quick-dev-plan.md 替代 lock 文件）
  ├── 委托 → task-executor（强制 TDD 模式）
  └── 委托 → task-verify（6 项验收检查）

后续可选接入：
  → delivery-archive（创建 PR + 知识库归档）
  → git-diff-review（代码 diff 评审）
```

## 与场景 A / B 的边界

| 判断条件 | 选择 |
|---------|------|
| 需求来自业务方，需要多轮澄清 | 场景 A（full）或 场景 B |
| 需要 MRD / PRD / 技术评审报告等正式文档 | 场景 A 或 场景 B |
| 涉及数据库 schema 大规模变更 | 场景 A 或 场景 B（需 tech-review 评审） |
| 跨多个微服务的接口改造 | 场景 A 或 场景 B |
| **需求明确 + 独立模块 + 快速交付** | ✅ **quick-dev（场景 C）** |

> 当判断不确定时，优先选择更完整的流程（场景 A 或 B），以避免遗漏设计评审带来的隐患。

---

## 约束与注意事项

1. **不替代正式评审**：quick-dev 跳过了 tech-review，对于影响面广的功能，评审仍然重要。
2. **TDD 不可跳过**：即使是快速研发，单测也是强制的，这是质量底线。
3. **覆盖率默认 ≥ 80%**：用户可显式指定更高目标（如 90%），但不得低于 80%。
4. **任务数量上限 12**：超出时会给出警告，防止快速研发演变为大型项目。
5. **产物路径一致性**：所有产物统一写入 `.aisdd/workspaces/session_{timestamp}/`，便于后续归档。
6. **日志规范是强制要求** ⭐: 所有生成的代码必须在核心模块和外部交互处添加日志，写入 `logs/info.log`。未实现日志规范的任务不得标记为 `success`。
