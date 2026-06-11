---
skillId: e2e-generator
name: 端到端测试用例生成
version: 2.0.0
description: 在 git push 完成后，根据技术文档（api-contract.yaml、tech-design.md）和 PRD 验收标准（Gherkin），生成标准化的 E2E API/RPC 接口测试用例文件。测试用例以独立的 YAML 格式存储，供 e2e-executor 执行。
trigger:
  - task-executor 完成后代码 git push 后自动触发
  - 用户手动执行 e2e-generate（需先确认 git push 已完成）
commands:
  e2e-generate: 生成 E2E 测试用例，输出到 .aisdd/workspaces/session_xxx/e2e/
dependencies:
  - task-executor
  - prd-review
  - tech-review
  - constitution
output:
  - .aisdd/workspaces/session_xxx/e2e/{feature}.testcase.md（测试用例文件）
  - .aisdd/workspaces/session_xxx/e2e/e2e_index.json（用例索引）
templates:
  - skills/e2e-generator/templates/e2e-testcase-template.md
tags: [e2e, testing, api, rpc, testcase, coverage, gherkin]
---

# 端到端测试用例生成 Skill

## 概述

E2E 测试用例生成 Skill 负责在代码 **git push 完成后**，从技术文档（API 接口契约、技术设计文档）和 PRD 验收标准中提取信息，生成标准化的 E2E 接口测试用例。

> **核心理念**：测试用例必须严格对应 API 接口契约（`api-contract.yaml`）中的每个 `operationId`，并能追溯到 PRD 中的 Gherkin 验收场景。生成的测试用例由 `e2e-executor` 执行，两者通过签名绑定，防止用例篡改或绕过生成直接执行。

### 两阶段工作流

```
e2e-generate                          e2e-executor
──────────────                        ─────────────────────────
git push 确认                          读取测试用例
↓                                      ↓
API 契约 + PRD → 生成用例文件          校验签名 → curl/代码执行
↓                                      ↓
{feature}.testcase.md                  采集覆盖率 → 生成报告
```

---

## 执行流程

### Phase 0：前置强制检查

> ⚠️ **此阶段的所有检查均为强制前置步骤，任何一项失败都必须阻塞执行。**

#### 0.1 git push 状态校验

```yaml
检查目标: 确认本次开发代码已推送到远端分支

执行步骤:
  1. 执行: git status
     - 检查工作区是否干净（无未提交修改）
     - 如有未提交文件 → 阻塞，输出错误

  2. 执行: git log origin/{branch}..HEAD --oneline
     - 检查是否存在未 push 的本地提交
     - 如有未 push 提交 → 阻塞，输出错误

  3. 执行: git rev-parse HEAD
     - 记录当前 commit hash，写入测试用例文件的 git_commit 字段

阻塞输出（未提交修改）:
  ❌ Git 工作区不干净，存在未提交的修改：
     [修改文件列表]
  请先执行 git add && git commit，然后重新执行 e2e-generate。

阻塞输出（未 push 提交）:
  ❌ 存在 {N} 个本地提交尚未 push 到远端：
     [commit 列表]
  请先执行 git push，然后重新执行 e2e-generate。
  
  原因：E2E 测试用例与代码版本绑定，必须基于已推送的代码生成，
        以确保测试用例与远端代码状态一致。

通过输出:
  ✅ Git 状态检查通过
     当前 commit: {commit_hash}
     远端分支: origin/{branch}
```

#### 0.2 Task 完成状态校验

```yaml
检查路径: .aisdd/workspaces/session_xxx/task_manifest.json

执行步骤:
  1. 读取 task_manifest.json，遍历所有 task 条目
  2. 检查每个 task 的 status 字段是否为 "completed"
  3. 收集所有 status != "completed" 的 task

阻塞输出（存在未完成 Task）:
  ❌ 存在未完成的 Task，无法生成 E2E 测试用例：
     - [TASK-001] 状态: {status} — {task 名称}
     - [TASK-003] 状态: {status} — {task 名称}
  请确保所有 task-planner 生成的 Task 均已完成，再执行 e2e-generate。

通过输出:
  ✅ Task 状态检查通过，共 {N} 个 Task 全部已完成
```

#### 0.3 Constitution 合规检查

```yaml
检查路径: .aisdd/Constitution.md
如果不存在:
  - 停止执行
  - 输出错误: "❌ 未找到项目宪法文档 (.aisdd/Constitution.md)。"

如果存在，核查以下内容:
  □ 测试覆盖的功能是否在宪法第一章 IN SCOPE 范围内？
  □ 是否试图测试宪法第一章 OUT OF SCOPE 中明确排除的功能？
  □ 测试用例中涉及的 API 调用方式是否符合宪法第二章通信规范？
  □ 测试用例触发的业务流程是否遵守宪法第三章的业务规则宪法？
  □ 如测试涉及外部系统 Mock，Mock 方式是否符合宪法第四章外部交互宪法？
  □ 测试环境配置中是否有宪法第五章禁止的做法？

如发现违规，阻塞执行:
  ⚠️ 宪法冲突检测（E2E 测试生成阶段）
  冲突条款: Constitution.md 第 [X] 章 [X.X] 节 "[条款名]"
  冲突内容: [描述冲突点]
  
  选项:
  A. 调整测试用例范围，使其符合宪法约束
  B. 启动宪法修订程序（需人工确认）
```

#### 0.4 技术文档完整性校验

```yaml
必须存在:
  - .aisdd/workspaces/session_xxx/contracts/api-contract.yaml   # API 接口契约
  - .aisdd/workspaces/session_xxx/tech-design.md                # 技术设计文档

如果缺少 api-contract.yaml:
  阻塞执行:
    ❌ 未找到 API 接口契约文件 (contracts/api-contract.yaml)。
       请先执行 tech-generate 生成技术文档后再运行 e2e-generate。

可选加载:
  - .aisdd/workspaces/session_xxx/prd_final.lock.md             # PRD Gherkin 场景
  - .aisdd/workspaces/session_xxx/data-model/data-model.md      # 数据模型（用于数据准备）
```

---

### Phase 1：读取输入文档

#### 1.1 解析 API 接口契约

读取 `.aisdd/workspaces/session_xxx/contracts/api-contract.yaml`，提取所有接口定义：

```yaml
提取内容:
  - 所有 paths 下的每个接口（method + path）
  - 每个接口的 operationId（作为用例 ID 前缀）
  - 请求体 Schema（requestBody）
  - 响应 Schema（responses，含 200/400/401/404/500）
  - 路径参数、查询参数（parameters）
  - 安全认证方案（security）
  - 枚举类型（components/schemas 中的 enum）

提取 RPC 接口（如 tech-design.md 中有定义）:
  - Service 名称
  - Method 名称
  - 请求/响应结构
  - endpoint 配置
```

#### 1.2 读取 PRD Gherkin 场景（如存在）

从 `prd_final.lock.md` 中提取验收标准，建立 **Gherkin 场景 → API 接口** 的映射：

```
Gherkin 场景 → Given/When/Then
Given  → 测试前置条件（setup）
When   → 请求构造（request）
Then   → 断言（assertions）
And    → 额外断言或副作用验证
```

#### 1.3 识别项目主语言

```yaml
检测规则:
  - 存在 pom.xml / build.gradle → Java（执行工具: jacoco）
  - 存在 setup.py / pyproject.toml / requirements.txt → Python（执行工具: coverage.py）
  - 存在 package.json → Node.js（执行工具: istanbul/c8）
  - 其他 → 默认使用 curl 执行，不采集覆盖率

写入测试用例文件:
  language: java | python | nodejs | unknown
  coverage_tool: jacoco | coverage.py | istanbul | none
```

---

### Phase 2：生成测试用例

#### 2.1 用例生成规则

针对 `api-contract.yaml` 中的每个接口，**必须**生成以下类型的测试用例：

| 用例类型 | 触发条件 | 优先级 |
|---------|---------|--------|
| **正向用例 (happy_path)** | 每个接口都必须生成 | P0 |
| **参数校验异常 (validation_error)** | 接口有 `required` 参数或格式约束时 | P1 |
| **业务异常 (business_error)** | 接口有 4xx 业务错误码时 | P1 |
| **认证异常 (auth)** | 接口有 security 定义时 | P0 |
| **权限异常 (permission)** | 接口有角色/权限限制时 | P0 |
| **幂等性 (idempotency)** | POST/PUT 接口，且有幂等性要求时 | P1 |
| **边界值 (boundary)** | 有数值范围或字符串长度约束时 | P2 |

> **最低要求**：每个接口至少生成 3 个用例（1 个正向 + 1 个认证异常 + 1 个业务异常）。

#### 2.2 用例文件结构

每个功能模块（对应 `api-contract.yaml` 中的一个 `tag`）生成一个独立的测试用例文件：

```
.aisdd/workspaces/session_xxx/e2e/
├── {feature-slug}.testcase.md     # 按 API tag 分文件
├── e2e_index.json                 # 用例索引
└── fixtures/                     # 测试数据（可选）
    └── {feature}-data.json
```

#### 2.3 测试用例文件生成规范

> **模板文件**：[templates/e2e-testcase-template.md](./templates/e2e-testcase-template.md)

生成每个测试用例文件时，严格遵循模板格式：

| 章节 | 内容职责 |
|------|---------|
| **YAML frontmatter** | `uuid`、`feature`、`git_commit`、`language`、`coverage_tool`、文档来源引用 |
| **一、用例概览** | 用例统计、类型分布 |
| **二、测试环境** | `base_url`、认证方式、超时配置 |
| **三、前置条件（Setup）** | 认证 Token 获取、测试数据准备 |
| **四、测试用例列表** | HTTP API 用例（TC-xxx），含 given/when/then |
| **五、RPC 用例（如有）** | RPC 接口用例（RPC-xxx） |
| **六、数据清理（Teardown）** | 清理步骤，保证测试幂等 |
| **七、用例与需求追溯** | TC-xxx ↔ Gherkin 场景 ↔ FR-xxx ↔ operationId |

**YAML frontmatter 中的 `git_commit` 字段**：
- 填入 Phase 0.1 检查到的当前 commit hash
- `e2e-executor` 执行前会校验此 hash，防止用例与代码版本不匹配

#### 2.4 用例断言规范

```yaml
断言操作符（op）:
  eq: 完全相等
  ne: 不等于
  gt: 大于
  gte: 大于等于
  lt: 小于
  lte: 小于等于
  contains: 字符串包含
  starts_with: 字符串开头
  regex: 正则匹配
  not_null: 不为空
  is_null: 为空
  array_length: 数组长度相等
  array_contains: 数组包含某元素

JSON Path 示例:
  "$.success"              → 顶层字段
  "$.data.id"              → 嵌套字段
  "$.data.items[0].name"   → 数组元素
  "$.error.code"           → 错误码
```

---

### Phase 3：生成用例索引文件

```json
// .aisdd/workspaces/session_xxx/e2e/e2e_index.json
{
  "version": "2.0",
  "generated_at": "{ISO timestamp}",
  "git_commit": "{commit_hash}",
  "sources": {
    "api_contract": "contracts/api-contract.yaml",
    "tech_design": "tech-design.md",
    "prd": "prd_final.lock.md"
  },
  "language": "java",
  "coverage_tool": "jacoco",
  "summary": {
    "total_cases": 12,
    "happy_path": 4,
    "error_cases": 5,
    "auth_cases": 2,
    "idempotency": 1
  },
  "testcases": [
    {
      "id": "TC-001",
      "feature": "refund",
      "file": "refund.testcase.md",
      "name": "正常退款流程",
      "type": "happy_path",
      "priority": "P0",
      "operationId": "ep001-create-refund",
      "prd_ref": "FR-001"
    }
  ]
}
```

---

### Phase 4：生成确认提示

```
✅ E2E 测试用例生成完成

📋 生成摘要:
  - Git commit: {commit_hash}
  - 扫描接口数: {N} 个（来自 api-contract.yaml）
  - 生成用例数: {N} 个
    - 正向用例: {N}
    - 异常用例: {N}
    - 认证用例: {N}
    - 幂等性用例: {N}
  - 覆盖率工具: {jacoco | coverage.py | none}
  - 语言: {java | python | nodejs}

📁 输出位置: .aisdd/workspaces/session_xxx/e2e/

⚠️  测试用例已与 commit {commit_hash} 绑定。
    执行测试时请使用 e2e-executor 命令：
    
    e2e-execute --session session_xxx
```

---

## 约束条件

### 1. 前置任务状态约束

**所有 task-planner 生成的 Task 必须全部更新为已完成状态**，才允许触发 e2e-generate。

```yaml
检查规则:
  - 读取当前 session 的 task_manifest.json
  - 遍历所有 task，检查 status 字段
  - 存在任何 status != "completed" 的 task → 阻塞执行

阻塞输出:
  ❌ 存在未完成的 Task，无法生成 E2E 测试用例：
     - [TASK-001] 未完成: {task 名称}
     - [TASK-003] 未完成: {task 名称}
  请确保所有 task-planner 生成的 Task 均已完成，再执行 e2e-generate。
```

> **原因**：E2E 测试用例基于完整的功能实现生成，任何未完成的 Task 都意味着功能尚未就绪，此时生成的测试用例无法真实反映系统状态。

---

### 2. 端到端测试范围约束

**E2E 测试只关心最终交付端的验收测试，不覆盖单元测试和集成测试。**

测试目标是从用户/调用方视角验证系统的对外行为是否符合预期，测试方式由交付形态决定：

| 交付形态 | 测试方式 | 说明 |
|---------|---------|------|
| **Web 前端** | Playwright 浏览器自动化 | 通过操控真实浏览器观察页面功能，验证 UI 交互、页面跳转、数据展示等最终用户可见的行为 |
| **CLI 工具** | 命令行参数调用 + 输出断言 | 以真实命令行方式传入参数，断言 stdout/stderr/退出码符合预期 |
| **HTTP 后端接口** | HTTP 接口调用 + 响应断言 | 直接调用 API 接口，断言响应状态码、响应体结构及业务数据符合预期 |
| **RPC 接口** | RPC 方法调用 + 响应断言 | 通过 RPC 客户端调用接口，断言返回结果符合协议约定 |

> ⚠️ **明确不覆盖**：
> - 单元测试（方法/函数级别的内部逻辑验证）
> - 集成测试（模块间内部调用链的验证）
> - 数据库直接读写验证（测试应通过接口观察数据变化，而非直连数据库断言）

**生成测试用例时，必须根据项目的交付形态选择对应的测试方式**，禁止将内部实现细节（如私有方法调用、数据库状态检查）作为断言依据。

---

## 输出产物

| 产物类型 | 路径 | 模板文件 |
|---------|------|---------|
| **测试用例文件** | `.aisdd/workspaces/session_xxx/e2e/{feature}.testcase.md` | `templates/e2e-testcase-template.md` |
| **用例索引** | `.aisdd/workspaces/session_xxx/e2e/e2e_index.json` | — |
| **测试数据（可选）** | `.aisdd/workspaces/session_xxx/e2e/fixtures/` | — |

---

## 相关 Skill

- **前置 Skill**:
  - [task-executor](../task-executor/SKILL.md) - 功能实现完成（代码已 git push）
  - [tech-generate](../tech-generate/SKILL.md) - 提供 api-contract.yaml
  - [tech-review](../tech-review/SKILL.md) - 已锁定的技术设计
  - [prd-review](../prd-review/SKILL.md) - 提供 Gherkin 验收标准
- **下游 Skill**:
  - [e2e-executor](../e2e-executor/SKILL.md) - 执行测试用例、采集覆盖率、生成测试报告
- **关联 Skill**:
  - [constitution](../constitution/SKILL.md) - 测试范围约束

---

## 下一步引导

E2E 测试用例生成完成后，请继续执行 **e2e-executor** skill 运行端到端测试：

```bash
# 执行 E2E 测试
e2e-executor
```

**e2e-executor 将执行：**
- 部署被测系统（如有需要）
- 执行所有 E2E 测试用例
- 采集测试覆盖率
- 生成测试报告

**预期产出：**
- `e2e-test-report.md` - 测试执行报告
- `e2e-coverage-report.html` - 覆盖率报告（HTML 格式）
- 测试截图和视频（失败时）

**E2E 测试通过后**，可选择：
1. 执行 **delivery-archive** 进行交付归档
2. 创建 Pull Request 合并代码

> ⚠️ **注意**: 如果 E2E 测试失败，需要修复代码或更新测试用例后重新执行。
