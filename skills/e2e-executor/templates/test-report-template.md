---
type: e2e.test-report
version: 2.0.0
session: {session_id}
generated_at: {YYYY-MM-DD HH:mm:ss}
generated_by: e2e-executor
# Git 版本信息
git_branch: {执行时的 git 分支名，如 feature/order-refund}
branch_slug: {分支 slug，/ 替换为 -，如 feature-order-refund}
git_commit: {执行时的 git commit hash（完整 40 位）}
git_commit_short: {7 位短 hash}
git_commit_message: {commit message 标题}
git_commit_author: {提交者}
git_commit_time: {commit 提交时间，ISO 格式}
testcase_git_commit: {测试用例绑定的 git commit hash}
version_consistency: {identical | same_branch_new_commit | cross_branch}
# 多次执行记录
run_timestamp: {YYYYMMDD_HHMMSS}
run_sequence: {N}          # 本分支第几次执行
run_index_path: {runs_index.json 路径}
# 需求溯源
requirement_ids:         # 本次测试覆盖的需求 ID 列表（来自 prd_final.lock.md frontmatter）
  - {REQ-YYYYMMDDHHMMSS-NNN}
prd_ref: {prd_final.lock.md 路径}
task_ids:                # 关联的研发任务 ID（来自 task-planner 产出，如有）
  - {TASK-NNN}
# 来源文档
sources:
  testcase_index: {e2e_index.json 路径}
  api_contract: {api-contract.yaml 路径}
  tech_design: {tech-design.md 路径}
coverage_tool: {jacoco | coverage.py | none}
language: {java | python | nodejs | unknown}
---

# E2E 测试报告：{功能模块名称}

> 📋 **生成方式**：由 `e2e-executor` 自动生成
> 🔗 **测试用例来源**：`{e2e_index.json 路径}`
> 🌿 **Git 分支**：`{git_branch}`  |  **Commit**：`{git_commit_short}` - {git_commit_message}
> 📌 **需求 ID**：{REQ-YYYYMMDDHHMMSS-NNN, ...}
> ⏱️ **执行时间**：{YYYY-MM-DD HH:mm:ss}

---

## 零、版本与需求追溯

### 0.1 Git 版本信息

| 字段 | 值 |
|------|-----|
| **分支（Branch）** | `{git_branch}` |
| **Commit Hash** | `{git_commit}`（短：`{git_commit_short}`）|
| **Commit Message** | {git_commit_message} |
| **提交者** | {git_commit_author} |
| **提交时间** | {git_commit_time} |
| **测试用例绑定 commit** | `{testcase_git_commit}` |
| **版本一致性** | {✅ 一致 / ⚠️ 不一致（用例生成后有新提交）} |

### 0.2 需求追溯

| 需求 ID | 需求标题 | PRD 章节 | 对应用例 |
|---------|---------|---------|--------|
| {REQ-YYYYMMDDHHMMSS-001} | {需求标题} | {章节名} | TC-001, TC-002 |
| {REQ-YYYYMMDDHHMMSS-002} | {需求标题} | {章节名} | TC-003 |

> 📄 **PRD 来源**：`{prd_final.lock.md 路径}`

### 0.3 任务追溯（如有）

| 任务 ID | 任务标题 | 完成时间 | 对应用例 |
|---------|---------|---------|--------|
| {TASK-001} | {任务标题} | {YYYY-MM-DD} | TC-001, TC-002 |

### 0.4 本需求历史执行记录

> 本节展示当前需求（session）内**全部历史执行**，按 git branch 分组，便于对比不同版本的测试结果。

| 分支 | 执行时间 | Commit | 通过率 | 行覆盖率 | 失败用例 | 报告 |
|------|---------|--------|---------|---------|---------|------|
| `{git_branch}` | {YYYYMMDD_HHMMSS}（**本次**） | `{short}` {msg} | **{pass_rate}%** | **{line_cov}%** | {N} | 本文件 |
| `{git_branch}` | {YYYYMMDD_HHMMSS} | `{short}` {msg} | {pass_rate}% | {line_cov}% | {N} | [查看](../{prev_timestamp}/test-report.md) |
| `{other_branch}` | {YYYYMMDD_HHMMSS} | `{short}` {msg} | {pass_rate}% | {line_cov}% | {N} | [查看](../../{other_slug}/{timestamp}/test-report.md) |

> 📊 全量历史索引：`{runs_index.json 路径}`（可执行 `e2e-compare` 生成对比报告）

---

## 一、执行摘要

| 指标 | 值 |
|------|-----|
| **总用例数** | {total} |
| **✅ 通过** | {passed} |
| **❌ 失败** | {failed} |
| **⚠️ 错误（执行异常）** | {error} |
| **⏭️ 跳过** | {skipped} |
| **通过率** | {pass_rate}% |
| **总耗时** | {duration}s |
| **最慢用例** | {slowest_case}（{slowest_ms}ms）|
| **平均响应时间** | {avg_ms}ms |

```
执行结果分布:
  ████████████░░░░  {passed}/{total} 通过 ({pass_rate}%)
```

---

## 二、代码覆盖率摘要

> **覆盖率工具**：{jacoco | coverage.py | N/A（未配置覆盖率工具）}

### 2.1 整体覆盖率

| 维度 | 覆盖数 | 总数 | 覆盖率 | 状态 |
|------|--------|------|--------|------|
| **行覆盖率（Line）** | {covered_lines} | {total_lines} | {line_cov}% | {✅ 达标 / ⚠️ 偏低 / ❌ 不达标} |
| **分支覆盖率（Branch）** | {covered_branches} | {total_branches} | {branch_cov}% | {✅ / ⚠️ / ❌} |
| **方法覆盖率（Method）** | {covered_methods} | {total_methods} | {method_cov}% | {✅ / ⚠️ / ❌} |
| **类覆盖率（Class）** | {covered_classes} | {total_classes} | {class_cov}% | {✅ / ⚠️ / ❌} |

> 📁 详细覆盖率报告：`{coverage_html_path}`

### 2.2 按模块覆盖率

| 模块 | 行覆盖率 | 分支覆盖率 | 关键未覆盖代码 |
|------|---------|-----------|--------------|
| {module-1} | {cov}% | {cov}% | {描述未覆盖的关键路径} |
| {module-2} | {cov}% | {cov}% | — |

### 2.3 覆盖率缺口（未覆盖的关键路径）

> 此章节列出覆盖率报告中未被 E2E 用例覆盖的关键代码路径，供后续补充用例参考。

| 文件/类 | 未覆盖行号 | 代码描述 | 建议补充的用例 |
|---------|-----------|---------|--------------|
| {ClassName.java} | L{N}-L{N} | {方法名/逻辑描述} | {建议的测试场景} |
| {module/file.py} | L{N} | {函数名} | {建议的测试场景} |

---

## 三、用例执行明细

### 3.1 通过用例

| 用例 ID | 用例名称 | 类型 | HTTP 状态 | 耗时(ms) | 结论 |
|---------|---------|------|----------|---------|------|
| TC-001 | {用例名称} | happy_path | 200 | {ms} | ✅ PASS |
| TC-003 | {用例名称} | auth | 401 | {ms} | ✅ PASS |

### 3.2 失败用例（详情）

> 此章节仅当存在失败用例时生成。

---

#### ❌ {TC-XXX}：{用例名称}

**类型**：{error_case}  
**失败原因**：{断言失败 / 连接超时 / 服务异常}  
**耗时**：{ms}ms  

**失败的断言**：

```
期望: $.data.status == "PROCESSING"
实际: $.data.status == "PENDING"
  → FAIL: 响应状态与预期不符
```

**执行的 curl 命令**：

```bash
curl -s -X POST \
  -H "Authorization: Bearer ${AUTH_TOKEN}" \
  -H "Content-Type: application/json" \
  -d '{"amount": 100.00, "reason": "测试退款"}' \
  "http://localhost:8080/api/v1/orders/ORDER_001/refund"
```

**实际响应**：

```json
{
  "success": true,
  "data": {
    "refundId": "REF_20260424_001",
    "status": "PENDING"
  }
}
```

**分析**：{描述可能的失败原因，如业务逻辑未实现、状态机流转有误等}

---

### 3.3 错误用例（执行异常）

> 此章节列出执行过程中发生异常（非断言失败，而是无法完成调用）的用例。

| 用例 ID | 用例名称 | 异常类型 | 异常描述 |
|---------|---------|---------|---------|
| {TC-XXX} | {名称} | ConnectionTimeout | 服务在 30s 内无响应 |
| {TC-XXX} | {名称} | ParseError | 响应体非合法 JSON |

---

## 四、接口覆盖率

> 统计 `api-contract.yaml` 中的接口被测试用例覆盖的比例。

| 接口 | operationId | 是否覆盖 | 覆盖用例 |
|------|------------|---------|---------|
| `POST /api/v1/orders/{id}/refund` | ep001-create-refund | ✅ 已覆盖 | TC-001, TC-002, TC-003, TC-004 |
| `GET /api/v1/orders/{id}` | ep002-get-order | ✅ 已覆盖 | TC-005 |
| `DELETE /api/v1/orders/{id}` | ep003-delete-order | ❌ 未覆盖 | — |

**接口覆盖率**：{N}/{total} = {rate}%

---

## 五、性能指标

| 接口 | 平均耗时(ms) | P95 耗时(ms) | 最大耗时(ms) | 状态 |
|------|------------|-------------|------------|------|
| `POST /api/v1/orders/{id}/refund` | {avg} | {p95} | {max} | {✅ 正常 / ⚠️ 偏慢 / ❌ 超时} |
| `GET /api/v1/orders/{id}` | {avg} | {p95} | {max} | {✅} |

> 性能阈值参考：`Constitution.md` 第二章通信规范（如有定义）。

---

## 六、测试建议

### 6.1 需要关注的问题

{如无问题则显示 "✅ 本次执行未发现明显问题"}

1. **{问题标题}**
   - 问题描述：{描述}
   - 影响范围：{描述受影响的功能}
   - 建议操作：{修复建议}

### 6.2 覆盖率提升建议

{如覆盖率达标则显示 "✅ 代码覆盖率已达标"}

1. **补充 {ClassName} 的异常分支测试**
   - 当前覆盖率：{N}%，建议目标：80%+
   - 未覆盖代码：{描述}
   - 建议新增用例：{用例场景描述}

### 6.3 下一步行动

- [ ] {如有失败用例}修复失败用例对应的接口实现
- [ ] {如有未覆盖接口}补充未覆盖接口的测试用例
- [ ] 执行 `delivery-and-archive` 归档本次测试报告

---

## 七、执行环境信息

| 配置项 | 值 |
|--------|-----|
| **服务地址** | `{E2E_BASE_URL}` |
| **执行方式** | curl {+ jacoco / + coverage.py / 仅 curl} |
| **操作系统** | {os_info} |
| **执行时间（开始）** | {YYYY-MM-DD HH:mm:ss} |
| **执行时间（结束）** | {YYYY-MM-DD HH:mm:ss} |
| **总耗时** | {duration}s |
| **Git 分支** | `{git_branch}` |
| **Git Commit** | `{git_commit}` |
| **Commit Message** | {git_commit_message} |
| **提交者** | {git_commit_author} |
| **提交时间** | {git_commit_time} |
| **测试用例绑定 commit** | `{testcase_git_commit}` |
| **版本一致性** | {✅ identical / ⚠️ same_branch_new_commit / ℹ️ cross_branch} |
| **本次执行序号** | 本分支第 {N} 次 / 本需求共 {M} 次 |
| **存档路径** | `runs/{branch_slug}/{run_timestamp}/` |
| **需求 ID** | {REQ-YYYYMMDDHHMMSS-NNN, ...} |
| **PRD 文档** | `{prd_final.lock.md 路径}` |
