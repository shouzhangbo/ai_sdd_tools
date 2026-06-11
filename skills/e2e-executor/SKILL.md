---
skillId: e2e-executor
name: 端到端测试用例执行
version: 2.1.0
description: 执行 e2e-generator 生成的 E2E 测试用例，通过 curl 或代码驱动方式按用例逐一调用接口，使用 JaCoCo（Java）或 coverage.py（Python）采集测试覆盖率，将 E2E 执行结果追加上报到 .aisdd/workspaces/session_xxx/test_report.md（与单测报告汇总），最终生成包含需求标记、git branch 的完整测试报告。同一需求（session）支持在不同 git branch 上多次执行，每次执行按 branch+timestamp 独立存档，并支持跨 branch 版本对比。
trigger:
  - e2e-generator 生成测试用例后手动触发
  - 用户手动执行 e2e-execute（可在同一需求下多次执行）
commands:
  e2e-execute: 执行当前 branch 的全部 E2E 测试用例并生成报告
  e2e-execute --session: 指定 session 目录执行
  e2e-execute --case: 执行指定单个用例（如 TC-001）
  e2e-compare: 对比同一 session 内不同 branch 的测试报告
  e2e-summary: 汇总 test_report.md 生成最终测试报告（含需求标记 + git branch）
dependencies:
  - e2e-generator
output:
  - .aisdd/workspaces/session_xxx/e2e/runs/{branch_slug}/{timestamp}/run.json（执行结果）
  - .aisdd/workspaces/session_xxx/e2e/runs/{branch_slug}/{timestamp}/coverage/（覆盖率数据）
  - .aisdd/workspaces/session_xxx/e2e/runs/{branch_slug}/{timestamp}/test-report.md（E2E 独立报告）
  - .aisdd/workspaces/session_xxx/e2e/runs_index.json（所有历史执行索引）
  - .aisdd/workspaces/session_xxx/test_report.md（⭐ 与单测结果汇总的统一测试报告）
  - .aisdd/workspaces/session_xxx/final-test-report.md（最终完整测试报告，含需求标记+git branch）
templates:
  - skills/e2e-executor/templates/test-report-template.md
tags: [e2e, testing, executor, coverage, jacoco, report, curl, multi-run, branch-compare, test-report, summary]
---

# 端到端测试用例执行 Skill

## 概述

E2E 测试用例执行 Skill 负责读取 `e2e-generator` 生成的标准化测试用例（`.testcase.md`），按照用例定义逐一执行 HTTP API / RPC 接口调用，并通过覆盖率工具采集代码覆盖数据，最终汇总生成完整的测试报告。

> **核心约束**：
> - 只能执行由 `e2e-generator` 生成的测试用例（通过签名校验）
> - 执行前必须校验测试用例的 `git_commit` 与当前代码版本一致
> - 测试报告必须记录每个用例的执行结果、耗时和断言详情
> - **同一需求下支持多次执行**：每次执行按 `{branch_slug}/{timestamp}` 独立存档，不覆盖历史记录
> - ⭐ **E2E 结果必须追加写入 `.aisdd/workspaces/session_xxx/test_report.md`**（统一汇总，不可跳过）
> - ⭐ **最终报告必须包含需求标记（requirement_id）和 git branch 信息**

### 多次执行模型

同一需求（session）在研发过程中通常需要多次执行 E2E 测试，例如：
- 开发分支上的第一轮冒烟测试（`feature/xxx`）
- 修复问题后的回归测试（同一 `feature/xxx`，新 commit）
- PR 合并前的验收测试（`release/xxx`）

所有执行记录按 **git branch + 时间戳** 独立存档，通过 `runs_index.json` 索引管理：

```
.aisdd/workspaces/session_xxx/e2e/
├── {feature}.testcase.md             # 测试用例（e2e-generator 生成，不变）
├── e2e_index.json                    # 用例索引
└── runs/                             # 所有历史执行记录
    ├── runs_index.json               # 全量执行历史索引（按 branch 聚合）
    ├── feature-order-refund/         # branch slug（/ 替换为 -）
    │   ├── 20260424_143000/          # 第 1 次执行
    │   │   ├── run.json
    │   │   ├── test-report.md
    │   │   └── coverage/
    │   └── 20260424_180000/          # 第 2 次执行（修复后回归）
    │       ├── run.json
    │       ├── test-report.md
    │       └── coverage/
    └── release-v1-2-0/               # 另一个 branch 的执行记录
        └── 20260425_090000/
            ├── run.json
            ├── test-report.md
            └── coverage/
```

> **关键规则**：每次 `e2e-execute` 都生成新的时间戳目录，绝不覆盖已有记录。`runs_index.json` 追加写入，保留完整历史。

---

## 执行流程

### Phase 0：前置约束校验

> ⚠️ **所有检查均为强制前置步骤，任何一项失败都必须阻塞执行。**

#### 0.0 确定本次执行的存档路径

```yaml
执行步骤:
  1. 读取当前 git branch:  $(git rev-parse --abbrev-ref HEAD)
  2. 生成 branch_slug（将 / 替换为 -，去除特殊字符）
     示例: feature/order-refund → feature-order-refund
  3. 生成时间戳: $(date +%Y%m%d_%H%M%S)
  4. 确定本次执行的存档目录:
     .aisdd/workspaces/session_xxx/e2e/runs/{branch_slug}/{timestamp}/
  5. 创建存档目录（如不存在）

输出:
  ℹ️  本次执行存档路径: runs/{branch_slug}/{timestamp}/
      Git 分支: {git_branch}
```

#### 0.1 测试用例来源校验

```yaml
检查目标: 确认测试用例由 e2e-generator 生成，非手动创建或篡改

执行步骤:
  1. 读取 .aisdd/workspaces/session_xxx/e2e/e2e_index.json
     - 检查文件是否存在
     - 检查 version 字段是否为 "2.0"
     - 检查 generated_by 字段是否为 "e2e-generator"（来自 testcase frontmatter）

  2. 对每个 .testcase.md 文件，验证 YAML frontmatter：
     - type 必须为 "e2e.testcase"
     - generated_by 必须为 "e2e-generator"
     - git_commit 字段必须存在且非空

如果不存在 e2e_index.json:
  阻塞输出:
    ❌ 未找到 E2E 测试用例索引文件。
       请先执行 e2e-generate 生成测试用例后再运行 e2e-execute。

如果 frontmatter 校验失败:
  阻塞输出:
    ❌ 测试用例文件 {filename} 来源非法，或已被手动修改。
       E2E 测试只能执行由 e2e-generator 生成的用例文件。
       请重新执行 e2e-generate 以生成合法的用例文件。
```

#### 0.2 git commit 版本一致性校验

```yaml
检查目标: 确认测试用例与当前代码版本的关系

执行步骤:
  1. 读取 e2e_index.json 中的 git_commit 字段（用例生成时的 commit hash）
  2. 执行 git rev-parse HEAD 获取当前 commit hash
  3. 执行 git rev-parse --abbrev-ref HEAD 获取当前 branch
  4. 对比 commit hash 和 branch

场景一：branch 相同 + commit 相同
  → ✅ 版本完全一致，正常执行

场景二：branch 相同 + commit 不同（同分支有新提交）
  → ⚠️ 警告（不阻塞）:
    ⚠️  同分支有新提交，测试用例与当前代码存在版本差异
        用例绑定 commit: {testcase_commit}
        当前 commit:     {current_commit}（同一分支，{N} 个新提交）
        建议操作: 继续执行，报告中将标注"版本存在差异（同分支新 commit）"

场景三：branch 不同（在新分支上执行同一套用例）
  → ℹ️ 提示（不阻塞，正常场景）:
    ℹ️  当前分支与用例生成时的分支不同，这是跨 branch 执行。
        用例生成时分支: {testcase_branch}（commit: {testcase_commit}）
        当前分支:       {current_branch}（commit: {current_commit}）
        说明: 测试用例在新分支上执行，结果将按新分支独立存档。
              可通过 e2e-compare 对比两个分支的测试结果。

无论哪种场景，本次执行结果均存入 runs/{current_branch_slug}/{timestamp}/ 目录。
```

#### 0.3 服务可达性检查

```yaml
检查目标: 确认测试目标服务正在运行

执行步骤:
  1. 读取 testcase 中的 base_url（默认 http://localhost:8080）
  2. 发送 HEAD 或 GET 请求到 base_url/health（或 base_url）
  3. 等待响应，超时 5 秒

如果服务不可达:
  阻塞输出:
    ❌ 测试目标服务不可达: {base_url}
       请确认服务已启动，或设置环境变量 E2E_BASE_URL 指向正确的服务地址。
       
       环境变量配置示例:
       export E2E_BASE_URL=http://your-server:8080

如果服务可达:
  ✅ 服务可达检查通过: {base_url}
```

---

### Phase 1：覆盖率采集前置准备

根据 `e2e_index.json` 中的 `coverage_tool` 字段，进行覆盖率采集准备：

#### 1.1 Java / JaCoCo

```yaml
覆盖率工具: jacoco

前置步骤:
  1. 检查 JaCoCo Agent 是否已附加到目标 JVM：
     - 检测服务启动参数是否包含 -javaagent:jacoco-agent.jar
     - 如未附加，提示配置方式（不阻塞，但无法采集覆盖率）

  2. 记录 JaCoCo 执行数据文件路径:
     - 默认: ./jacoco.exec 或 target/jacoco.exec
     - 可通过 E2E_JACOCO_EXEC 环境变量覆盖

  3. 触发 JaCoCo dump（清空历史数据）:
     - curl -X POST http://{jacoco_host}:{jacoco_port}/dump
     - 或通过 JaCoCo TCP Server 协议发送 reset 命令

覆盖率报告生成方式（测试执行完成后）:
  mvn jacoco:report   # Maven 项目
  或
  ./gradlew jacocoTestReport   # Gradle 项目
  或
  java -jar jacococli.jar report jacoco.exec \
       --classfiles target/classes \
       --html coverage-report/
```

#### 1.2 Python / coverage.py

```yaml
覆盖率工具: coverage.py

前置步骤:
  1. 检查 coverage 包是否已安装:
     pip show coverage

  2. 如果服务支持，设置覆盖率数据文件:
     export COVERAGE_FILE=.aisdd/workspaces/session_xxx/e2e/results/coverage/.coverage

  3. 如服务以 coverage run 方式启动:
     coverage run --source={app_module} -m uvicorn main:app
     # 执行测试后采集数据

覆盖率报告生成方式（测试执行完成后）:
  coverage html -d coverage-report/
  coverage report --show-missing
```

#### 1.3 无覆盖率工具（curl 模式）

```yaml
覆盖率工具: none

说明:
  - 仅执行接口调用和断言
  - 不采集代码覆盖率
  - 测试报告中覆盖率部分标注 "N/A（未配置覆盖率工具）"
```

---

### Phase 2：执行测试用例

#### 2.1 执行顺序

```yaml
执行顺序:
  1. 执行 setup（获取 Token、准备测试数据）
  2. 按 priority 排序执行用例（P0 → P1 → P2）
  3. 执行 teardown（清理测试数据）

单个用例执行流程:
  1. 解析 given（前置条件），执行 setup 步骤
  2. 构造 when 中的 HTTP 请求
  3. 发送请求（curl 或代码）
  4. 对比 then 中的 assertions
  5. 记录执行结果（pass / fail / error / skip）
  6. 记录耗时（ms）
```

#### 2.2 HTTP 用例执行（curl）

对每个 HTTP 用例，生成并执行 curl 命令：

```bash
# TC-001 执行示例
curl -s -o /tmp/e2e_response.json -w "%{http_code}" \
  -X POST \
  -H "Authorization: Bearer ${AUTH_TOKEN}" \
  -H "Content-Type: application/json" \
  -d '{"amount": 100.00, "reason": "测试退款"}' \
  "http://localhost:8080/api/v1/orders/${ORDER_ID}/refund"

# 断言 HTTP 状态码
HTTP_CODE=$(cat /tmp/e2e_http_code)
[ "$HTTP_CODE" == "200" ] || echo "FAIL: 期望 200，实际 $HTTP_CODE"

# 断言响应体（使用 jq）
jq -e '.success == true' /tmp/e2e_response.json || echo "FAIL: $.success 期望 true"
jq -e '.data.status == "PROCESSING"' /tmp/e2e_response.json || echo "FAIL: $.data.status 期望 PROCESSING"
```

#### 2.3 RPC 用例执行

```yaml
gRPC 执行（使用 grpcurl）:
  grpcurl -plaintext \
    -H "Authorization: Bearer ${AUTH_TOKEN}" \
    -d '{"field1": "value1"}' \
    ${RPC_ENDPOINT} \
    {ServiceName}/{MethodName}

普通 RPC（HTTP/JSON）:
  同 HTTP 用例执行方式
```

#### 2.4 断言引擎

```yaml
对每个 assertion，执行以下逻辑:
  1. 使用 jq 从响应 JSON 中提取 path 对应的值
  2. 根据 op 执行比较操作
  3. 记录断言结果（pass / fail）和详情

断言结果示例:
  ✅ [TC-001] $.success == true → PASS
  ✅ [TC-001] $.data.status == "PROCESSING" → PASS  
  ❌ [TC-001] $.data.id is not_null → FAIL（实际值: null）
```

---

### Phase 3：采集覆盖率数据

测试执行完成后，触发覆盖率数据采集：

```yaml
Java / JaCoCo:
  1. 发送 dump 命令到 JaCoCo TCP Server，触发数据刷新
  2. 生成 HTML 覆盖率报告:
     输出目录: .aisdd/workspaces/session_xxx/e2e/results/coverage/html/
  3. 生成 XML 覆盖率报告（供解析）:
     输出文件: .aisdd/workspaces/session_xxx/e2e/results/coverage/jacoco.xml
  4. 从 jacoco.xml 解析覆盖率数值:
     - 行覆盖率 (line coverage)
     - 分支覆盖率 (branch coverage)
     - 方法覆盖率 (method coverage)
     - 类覆盖率 (class coverage)

Python / coverage.py:
  1. coverage html 生成 HTML 报告
  2. coverage report --show-missing > coverage_summary.txt
  3. 从 coverage report 解析整体覆盖率百分比

无覆盖率工具:
  跳过覆盖率采集，报告中标注 N/A
```

---

### Phase 4：生成测试报告

#### 4.1 采集报告元数据

在生成报告前，统一采集以下核心数据，填入报告的 YAML frontmatter 和「零、版本与需求追溯」章节：

```yaml
Git 信息采集:
  git_branch:          $(git rev-parse --abbrev-ref HEAD)
  git_commit:          $(git rev-parse HEAD)
  git_commit_short:    $(git rev-parse --short HEAD)
  git_commit_message:  $(git log -1 --format="%s")
  git_commit_author:   $(git log -1 --format="%an <%ae>")
  git_commit_time:     $(git log -1 --format="%aI")

需求 ID 采集（从 prd_final.lock.md frontmatter 中读取）:
  - 读取 .aisdd/workspaces/session_xxx/prd_final.lock.md
  - 提取 YAML frontmatter 中的 requirement_id 或 req_id 字段
  - 若不存在，标注 "N/A（PRD 未记录需求 ID）"

任务 ID 采集（可选）:
  - 读取 .aisdd/workspaces/session_xxx/ 下的 task_plan.json（如存在）
  - 提取与本次功能相关的 task_id 列表
  - 若不存在，留空

用例 → 需求映射:
  - 从每个 .testcase.md 的用例追溯表（第七章）中提取 prd_ref 字段
  - 建立 需求 ID → [TC-xxx, ...] 的映射关系，写入报告「0.2 需求追溯」
```

#### 4.2 生成 E2E 独立报告文件

读取模板文件 `templates/test-report-template.md`，填充所有采集数据，生成 E2E 独立测试报告：

```yaml
报告路径: .aisdd/workspaces/session_xxx/e2e/runs/{branch_slug}/{timestamp}/test-report.md

报告内容（见模板文件）:
  零. 版本与需求追溯（git branch、commit、需求 ID、任务 ID）
  一. 执行摘要（总用例数、通过率、耗时）
  二. 覆盖率摘要（行/分支/方法/类覆盖率）
  三. 用例执行明细（每个用例的 pass/fail + 断言详情）
  四. 接口覆盖率（api-contract.yaml 中哪些接口已/未覆盖）
  五. 性能指标（平均/P95/最大耗时）
  六. 测试建议（失败分析、覆盖率提升）
  七. 执行环境信息（完整 git 信息、需求 ID、服务地址）
```

#### 4.3 ⭐ 追加写入统一 test_report.md

> **强制步骤，不可跳过**：每次 E2E 执行完成后，必须将 E2E 结果追加写入 `.aisdd/workspaces/session_xxx/test_report.md`，与单测（unit test）结果汇总在同一文件，形成完整的测试全景。

```markdown
## E2E 测试结果（{timestamp}）

| 字段       | 值                                    |
|-----------|--------------------------------------|
| 需求 ID    | {requirement_id}                    |
| Git 分支   | {git_branch}                        |
| Git Commit | {git_commit_short} {git_commit_message} |
| 执行时间   | {executed_at}                       |
| 用例总数   | {total}                             |
| ✅ 通过    | {passed}                            |
| ❌ 失败    | {failed}                            |
| ⚠️ 错误    | {error}                             |
| 通过率     | {pass_rate}%                        |
| 行覆盖率   | {line_cov}%                         |
| 分支覆盖率 | {branch_cov}%                       |
| 详细报告   | e2e/runs/{branch_slug}/{timestamp}/test-report.md |

### 失败用例

| 用例 ID | 用例名称 | 失败断言 |
|--------|---------|--------|
| TC-xxx | {name}  | {assert_detail} |
```

> **写入规则**：
> - 若 `test_report.md` 不存在，创建文件并写入文件头（见 Phase 5.1）
> - 若已存在，在文件末尾**追加**本次 E2E 结果章节（不覆盖已有内容）
> - 文件头必须包含 `requirement_id` 和当前 `git_branch`

#### 4.4 输出最终执行结果

```
📊 E2E 测试执行完成

  Session:      session_YYYYMMDD_HHMMSS
  Git 分支:     {git_branch}
  Git Commit:   {git_commit_short} - {git_commit_message}
  需求 ID:      {REQ-xxx, ...}
  执行时间:     {duration}s

📋 执行摘要:
  ┌─────────────────────────────────────┐
  │  总用例数:   {total}               │
  │  ✅ 通过:    {passed}              │
  │  ❌ 失败:    {failed}              │
  │  ⚠️  错误:   {error}               │
  │  ⏭️  跳过:   {skipped}             │
  │  通过率:    {pass_rate}%           │
  └─────────────────────────────────────┘

📈 代码覆盖率:
  行覆盖率:   {line_cov}%
  分支覆盖率: {branch_cov}%
  方法覆盖率: {method_cov}%

📁 报告位置:
  E2E 独立报告: .aisdd/workspaces/session_xxx/e2e/runs/{branch_slug}/{timestamp}/test-report.md
  覆盖率报告:   .aisdd/workspaces/session_xxx/e2e/runs/{branch_slug}/{timestamp}/coverage/html/index.html
  ⭐ 统一报告:  .aisdd/workspaces/session_xxx/test_report.md（已追加 E2E 结果）

{如有失败用例}
❌ 失败用例列表:
  - [TC-002] {用例名称} → {失败断言描述}
  - [TC-005] {用例名称} → HTTP 500 服务内部错误
```

---

### Phase 5：更新执行历史索引

每次执行完成后，将本次执行记录追加写入 `runs_index.json`：

```json
// .aisdd/workspaces/session_xxx/e2e/runs/runs_index.json
{
  "session": "session_YYYYMMDD_HHMMSS",
  "requirement_ids": ["{REQ-YYYYMMDDHHMMSS-NNN}"],
  "prd_ref": "prd_final.lock.md",
  "total_runs": 3,
  "branches": {
    "feature-order-refund": {
      "run_count": 2,
      "latest_run": "20260424_180000",
      "latest_pass_rate": "90%",
      "runs": [
        {
          "timestamp": "20260424_143000",
          "git_commit": "{commit_hash_1}",
          "git_commit_short": "{short_1}",
          "git_commit_message": "feat: 退款接口初版",
          "pass_rate": "75%",
          "passed": 9,
          "failed": 3,
          "total": 12,
          "line_coverage": "68%",
          "report_path": "runs/feature-order-refund/20260424_143000/test-report.md",
          "executed_at": "2026-04-24T14:30:00+08:00"
        },
        {
          "timestamp": "20260424_180000",
          "git_commit": "{commit_hash_2}",
          "git_commit_short": "{short_2}",
          "git_commit_message": "fix: 修复退款金额校验逻辑",
          "pass_rate": "90%",
          "passed": 11,
          "failed": 1,
          "total": 12,
          "line_coverage": "82%",
          "report_path": "runs/feature-order-refund/20260424_180000/test-report.md",
          "executed_at": "2026-04-24T18:00:00+08:00"
        }
      ]
    },
    "release-v1-2-0": {
      "run_count": 1,
      "latest_run": "20260425_090000",
      "latest_pass_rate": "100%",
      "runs": [
        {
          "timestamp": "20260425_090000",
          "git_commit": "{commit_hash_3}",
          "git_commit_short": "{short_3}",
          "git_commit_message": "release: v1.2.0",
          "pass_rate": "100%",
          "passed": 12,
          "failed": 0,
          "total": 12,
          "line_coverage": "85%",
          "report_path": "runs/release-v1-2-0/20260425_090000/test-report.md",
          "executed_at": "2026-04-25T09:00:00+08:00"
        }
      ]
    }
  }
}
```

> **写入规则**：每次执行完成后，向对应 branch 节点下的 `runs` 数组**追加**新记录，更新 `run_count`、`latest_run`、`latest_pass_rate`，并递增 `total_runs`。

---

### Phase 5.1：test_report.md 文件头规范

当 `test_report.md` 首次创建时，必须写入以下文件头：

```markdown
---
session: session_YYYYMMDD_HHMMSS
requirement_id: {REQ-xxx}        # ⭐ 必填，从 prd_final.lock.md 中读取
git_branch: {git_branch}         # ⭐ 必填，当前执行时的 git branch
created_at: {ISO-8601 时间}
---

# 测试报告汇总

> **需求**: {requirement_id} | **分支**: `{git_branch}` | **Session**: {session_id}

本文件汇总当前 session 下所有单测（Unit Test）和端到端测试（E2E Test）的执行结果。
单测结果由 `task-executor` 追加写入，E2E 结果由 `e2e-executor` 追加写入。
```

> ⚠️ **规则**：`requirement_id` 和 `git_branch` 必须写入文件头，缺失则视为无效报告文件。

---

### Phase 5.2：e2e-summary 生成最终测试报告

执行 `e2e-summary` 命令时，读取 `test_report.md` 全文进行汇总，生成最终完整测试报告。

#### 5.2.1 汇总数据采集

```yaml
读取 test_report.md 全文:
  1. 从文件头 YAML frontmatter 提取:
     - requirement_id  # 需求标记（⭐ 必须出现在最终报告标题）
     - git_branch      # Git 分支（⭐ 必须出现在最终报告标题）
     - session         # Session ID

  2. 扫描所有「单测结果」章节（task-executor 追加的）:
     - 汇总 unit_total / unit_passed / unit_failed
     - 汇总 unit_coverage（取各章节最低值/平均值）

  3. 扫描所有「E2E 测试结果」章节（e2e-executor 追加的）:
     - 汇总 e2e_total / e2e_passed / e2e_failed
     - 汇总 e2e_line_coverage / e2e_branch_coverage
     - 汇总各次 E2E 执行的通过率趋势

  4. 读取当前 git 状态:
     git_branch:         $(git rev-parse --abbrev-ref HEAD)
     git_commit_short:   $(git rev-parse --short HEAD)
     git_commit_message: $(git log -1 --format="%s")
     git_commit_author:  $(git log -1 --format="%an <%ae>")
     git_commit_time:    $(git log -1 --format="%aI")
```

#### 5.2.2 最终测试报告格式

生成文件：`.aisdd/workspaces/session_xxx/final-test-report.md`

```markdown
---
title: 测试报告 - {requirement_id}
requirement_id: {requirement_id}
git_branch: {git_branch}
git_commit: {git_commit_short}
generated_at: {ISO-8601 时间}
---

# 测试报告：{requirement_id}

> 📌 **需求标记**: `{requirement_id}`  
> 🌿 **Git 分支**: `{git_branch}` (`{git_commit_short}` - {git_commit_message})  
> 🕐 **生成时间**: {generated_at}  
> 📁 **Session**: `{session_id}`

---

## 一、测试全景摘要

| 测试类型 | 总用例 | ✅ 通过 | ❌ 失败 | 通过率 | 覆盖率 |
|---------|-------|--------|--------|-------|-------|
| 单测（Unit Test）   | {unit_total} | {unit_passed} | {unit_failed} | {unit_pass_rate}% | {unit_coverage}% |
| 端到端（E2E Test）  | {e2e_total}  | {e2e_passed}  | {e2e_failed}  | {e2e_pass_rate}%  | 行: {line_cov}% / 分支: {branch_cov}% |
| **合计**           | **{total}**  | **{total_passed}** | **{total_failed}** | **{overall_rate}%** | — |

> **整体质量结论**: {PASS ✅ / WARN ⚠️ / FAIL ❌}  
> 判断标准：单测通过率 = 100%，E2E 通过率 ≥ 95%，行覆盖率 ≥ 80% 则为 PASS

---

## 二、需求覆盖情况

| 需求 ID | 需求标题 | 关联 E2E 用例 | 覆盖状态 |
|--------|---------|-------------|--------|
| {REQ-xxx} | {title} | TC-001, TC-002 | ✅ 已覆盖 |

---

## 三、单测明细（来源：task-executor）

{从 test_report.md 中聚合的所有单测章节内容}

---

## 四、E2E 测试明细（来源：e2e-executor）

{从 test_report.md 中聚合的所有 E2E 测试章节内容}

---

## 五、失败用例汇总

### 5.1 单测失败

| 任务 ID | 测试文件 | 失败用例 | 错误信息 |
|--------|---------|---------|--------|
| T-xxx  | {file}  | {test}  | {error} |

### 5.2 E2E 失败

| 用例 ID | 用例名称 | 失败断言 | 建议修复 |
|--------|---------|---------|--------|
| TC-xxx | {name}  | {assert} | {suggestion} |

---

## 六、覆盖率趋势（E2E 多次执行）

{若存在多次 E2E 执行记录，展示通过率和覆盖率趋势}

| 执行时间 | Git Commit | 通过率 | 行覆盖率 |
|---------|-----------|-------|--------|
| {ts1}   | {short1}  | 75%   | 68%    |
| {ts2}   | {short2}  | 90%   | 82%    |

---

## 七、执行环境

| 项目 | 值 |
|-----|---|
| 需求 ID    | `{requirement_id}` |
| Git 分支   | `{git_branch}` |
| Git Commit | `{git_commit_short}` - {git_commit_message} |
| Commit 作者 | {git_commit_author} |
| Commit 时间 | {git_commit_time} |
| 测试服务地址 | {base_url} |
| Session    | `{session_id}` |
| 报告生成时间 | {generated_at} |
```

#### 5.2.3 质量门禁判断

```yaml
质量门禁（全部满足则为 PASS）:
  - 单测通过率 = 100%
  - E2E 通过率 ≥ 95%（允许 1 个 skip，不允许 fail）
  - 行覆盖率 ≥ 80%
  - 无 P0 失败用例

门禁未通过时输出:
  ❌ 质量门禁未通过，最终报告标记为 FAIL
  请修复失败用例后重新执行 e2e-execute 并运行 e2e-summary
```

---

### Phase 6：e2e-compare 跨 branch 对比

当用户执行 `e2e-compare` 时，读取 `runs_index.json`，对比两个 branch 最新（或指定）执行的测试结果：

```yaml
命令示例:
  e2e-compare                                   # 对比所有 branch 的最新执行
  e2e-compare --branch feature-order-refund     # 展示指定 branch 的历史趋势
  e2e-compare --branch-a A --branch-b B         # 对比两个指定 branch

输出示例:
  📊 E2E 跨 Branch 对比报告

  需求 ID: {REQ-xxx}   Session: session_xxx

  ┌────────────────────────────────┬──────────────────────────┬──────────────────────────┐
  │ 指标                           │ feature-order-refund     │ release-v1-2-0           │
  │                                │ 20260424_180000          │ 20260425_090000          │
  ├────────────────────────────────┼──────────────────────────┼──────────────────────────┤
  │ Commit                         │ {short_2} fix: 校验逻辑  │ {short_3} release: v1.2.0│
  │ 通过率                         │ 90% (11/12)              │ 100% (12/12)  ✅          │
  │ 行覆盖率                       │ 82%                      │ 85%           ↑           │
  │ 分支覆盖率                     │ 74%                      │ 79%           ↑           │
  │ 失败用例                       │ TC-007（幂等性）          │ 无            ✅          │
  │ 平均响应时间                   │ 245ms                    │ 198ms         ↓           │
  └────────────────────────────────┴──────────────────────────┴──────────────────────────┘

  📈 feature-order-refund 历史趋势（本需求内）:
    20260424_143000  75% ████████░░░░  (commit: feat: 退款接口初版)
    20260424_180000  90% ███████████░  (commit: fix: 修复退款金额校验逻辑)
```

---

## 输出产物

| 产物类型 | 路径 | 说明 |
|---------|------|------|
| **执行结果 JSON** | `.aisdd/workspaces/session_xxx/e2e/runs/{branch_slug}/{timestamp}/run.json` | 每次执行独立存档 |
| **E2E 独立报告** | `.aisdd/workspaces/session_xxx/e2e/runs/{branch_slug}/{timestamp}/test-report.md` | 使用 `templates/test-report-template.md` |
| **覆盖率 HTML** | `.aisdd/workspaces/session_xxx/e2e/runs/{branch_slug}/{timestamp}/coverage/html/` | — |
| **覆盖率 XML** | `.aisdd/workspaces/session_xxx/e2e/runs/{branch_slug}/{timestamp}/coverage/jacoco.xml` | JaCoCo |
| **覆盖率文本** | `.aisdd/workspaces/session_xxx/e2e/runs/{branch_slug}/{timestamp}/coverage/coverage_summary.txt` | coverage.py |
| **执行历史索引** | `.aisdd/workspaces/session_xxx/e2e/runs/runs_index.json` | 全量历史，按 branch 聚合 |
| **⭐ 统一测试报告** | `.aisdd/workspaces/session_xxx/test_report.md` | E2E 结果与单测结果汇总，追加写入 |
| **⭐ 最终测试报告** | `.aisdd/workspaces/session_xxx/final-test-report.md` | `e2e-summary` 生成，含需求标记 + git branch |

---

## 环境变量配置

| 变量名 | 默认值 | 说明 |
|--------|--------|------|
| `E2E_BASE_URL` | `http://localhost:8080` | 测试目标服务地址 |
| `E2E_TEST_USER` | — | 测试用户名 |
| `E2E_TEST_PASSWORD` | — | 测试用户密码 |
| `E2E_TIMEOUT_MS` | `30000` | 请求超时（毫秒） |
| `E2E_JACOCO_HOST` | `localhost` | JaCoCo TCP Server 地址 |
| `E2E_JACOCO_PORT` | `6300` | JaCoCo TCP Server 端口 |
| `E2E_JACOCO_EXEC` | `./jacoco.exec` | JaCoCo 执行数据文件路径 |
| `COVERAGE_FILE` | `.coverage` | coverage.py 数据文件路径 |
| `RPC_ENDPOINT` | `localhost:9090` | RPC 服务地址 |

---

## 相关 Skill

- **前置 Skill**:
  - [e2e-generator](../e2e-generator/SKILL.md) - 生成合法的测试用例文件（强制依赖）
- **后续 Skill**:
  - [delivery-archive](../delivery-archive/SKILL.md) - 将测试报告归档
- **关联 Skill**:
  - [tech-generate](../tech-generate/SKILL.md) - 提供 API 接口契约
  - [constitution](../constitution/SKILL.md) - 测试范围约束

---

## 下一步引导

E2E 测试执行完成后，请继续执行 **delivery-archive** skill 进行交付归档：

```bash
# 执行交付归档
delivery-archive
```

**delivery-archive 将执行：**
- 整理所有产物（PRD、技术设计、代码、测试报告）
- 归档到知识库
- 创建 Pull Request（如需要）
- 生成交付报告

**归档内容：**
- 需求文档（MRD、PRD）
- 技术设计文档（架构、接口、数据模型）
- 源代码及单元测试
- E2E 测试用例及报告
- 代码评审记录

**最终交付：**
- 合并代码到主分支
- 更新项目知识库
- 发送交付通知

> 🎉 **至此，完整的开发流程结束！**
> 
> 回顾流程：
> ```
> prd-generate → prd-review → tech-generate → tech-review → 
> task-planner → task-executor → task-verify → 
> e2e-generator → e2e-executor → delivery-archive
> ```
