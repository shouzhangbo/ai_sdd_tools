---
skillId: pr-review
name: GitHub PR 评审建议
version: 1.0.0
description: 通过 GitHub gh CLI 拉取 PR 的 diff、元信息和已有评论，结合 codebase 语义理解能力，自动生成结构化评审建议并以 Review Comment 的形式提交到 PR
trigger:
  - 用户需要对一个 GitHub PR 进行代码评审
  - 用户想给 PR 提交评审意见/建议
  - 用户提到 "PR 评审"、"review PR"、"帮我 review 这个 PR"、"给 PR 提建议"、"check PR"
dependencies:
  - gh CLI (GitHub CLI，需已登录：gh auth login)
  - constitution
output:
  - 结构化评审建议报告（本地 Markdown）
  - 提交到 GitHub PR 的 Review Comments（可选）
  - PR 整体 Review（approve / request-changes / comment）
tags: [git, github, pr, code-review, gh-cli, codebase]
---

# GitHub PR 评审建议 Skill

## 概述

本 Skill 通过 **GitHub CLI (`gh`)** 拉取指定 PR 的完整信息（元数据、diff、已有评论、CI 状态），结合 **codebase 语义理解能力**深度分析变更意图与影响，最终生成结构化评审建议，并支持一键将建议以 **Review Comment** 形式提交回 GitHub PR。

> **核心理念**: "每条 Review Comment 都要有依据、有建议，让作者一眼看懂改什么、为什么改"

---

## 前置要求

```bash
# 检查 gh CLI 是否安装
gh --version

# 检查是否已登录
gh auth status

# 若未登录，执行以下命令并按提示操作
gh auth login
```

---

## 整体流程

```mermaid
flowchart TD
    A["🎯 接收 PR 编号或 URL"] --> A0["Step 0: Constitution 合规检查\n加载宪法并提取评审维度"]
    A0 --> B["Step 1: 通过 gh CLI 拉取 PR 信息\n元数据 + diff + 评论 + CI"]
    B --> C["Step 2: 变更解析\n文件分类 + hunk 索引"]
    C --> D["Step 3: Codebase 上下文加载\n语义搜索周边代码"]
    D --> E["Step 4: 生成评审建议\n按文件 + 行号定位\n⭐ 包含宪法合规维度"]
    E --> F["Step 5: 确认 & 提交\n用户确认后推送 Review Comments"]
    F --> G["Step 6: 提交整体 Review\napprove / request-changes / comment"]
```

---

## Step 0: Constitution 合规检查（前置强制步骤）

> ⚠️ **此步骤是强制前置步骤，不可跳过。** PR 评审的核心职责之一就是检测代码变更是否违反项目宪法约束。

### 0.1 检查 Constitution.md 是否存在

```yaml
检查路径: .aisdd/Constitution.md
如果不存在:
  - 发出警告: "⚠️ 未找到项目宪法文档 (.aisdd/Constitution.md)。宪法合规维度将被跳过，建议先执行 constitution skill 生成项目宪法。"
  - 继续执行后续步骤（宪法检查不为阵止性错误，但宪法合规维度将被标记为不可用）
```

> 注： pr-review 允许在无宪法时继续执行（即考虑外部项目或初期项目的 PR review 场景），但宪法合规维度将被跳过。

### 0.2 加载宪法内容，提取 PR 评审维度

读取 `.aisdd/Constitution.md`，提取以下内容作为**宪法合规**评审维度的检查基准：

| 宪法章节 | 对应的 PR 评审检查点 |
|----------|--------------------|
| 第一章 IN SCOPE | PR 实现的功能是否在项目业务范围内 |
| 第一章 OUT OF SCOPE | PR 是否实现了宪法明确禁止的功能 |
| 第二章 技术栈锁定 | PR 中是否引入了宪法禁止的第三方库/语言/框架 |
| 第二章 架构约束规则 | PR 中的代码分层调用是否符合宪法规定 |
| 第二章 通信规范 | PR 中新增接口是否符合宪法的 API 风格和认证要求 |
| 第三章 业务规则宪法 | PR 的业务逻辑实现是否遵守不可违背的业务规则 |
| 第四章 外部交互宪法 | PR 中外部系统调用方式是否符合宪法规定 |
| 第五章 安全规范 | PR 中是否存在宪法禁止的安全实践（如敏感信息泳露） |
| 第五章 禁止技术清单 | PR 中是否引入了宪法禁止使用的技术或实践 |

---

## Step 1: 参数收集 & 拉取 PR 信息

### 1.1 参数获取

| 参数 | 说明 | 默认值 | 示例 |
|------|------|--------|------|
| `pr_number` 或 `pr_url` | PR 编号或完整 URL | 无，必填 | `42` 或 `https://github.com/org/repo/pull/42` |
| `repo` | `owner/repo` 格式，URL 可自动解析 | 当前目录关联仓库 | `myorg/myapp` |
| `review_level` | 评审深度 | `standard` | `quick` / `standard` / `deep` |
| `auto_submit` | 是否自动提交评论（false = 仅生成本地报告） | `false` | `true` / `false` |

**若用户未提供 PR 编号**，Agent 主动询问：

```
Agent: 请提供要评审的 PR 编号或 URL，例如：
       - PR 编号: 42
       - PR URL: https://github.com/org/repo/pull/42
```

### 1.2 gh CLI 拉取命令集合

```bash
# ① 获取 PR 基本元信息（标题、描述、作者、状态、标签、reviewers）
gh pr view <PR_NUMBER> --repo <OWNER/REPO> --json \
  number,title,body,author,state,labels,reviewRequests,\
  baseRefName,headRefName,additions,deletions,changedFiles,\
  mergeable,isDraft,createdAt,updatedAt \
  | cat

# ② 获取 PR 的完整 diff
gh pr diff <PR_NUMBER> --repo <OWNER/REPO> | cat

# ③ 获取 PR 的变更文件列表
gh pr view <PR_NUMBER> --repo <OWNER/REPO> --json files \
  --jq '.files[].path' | cat

# ④ 获取 PR 已有的 Review Comments（避免重复提建议）
gh api repos/<OWNER>/<REPO>/pulls/<PR_NUMBER>/comments \
  --jq '[.[] | {path: .path, line: .line, body: .body, user: .user.login}]' \
  | cat

# ⑤ 获取 PR 整体 Reviews（已有 approve/request-changes 记录）
gh api repos/<OWNER>/<REPO>/pulls/<PR_NUMBER>/reviews \
  --jq '[.[] | {state: .state, user: .user.login, body: .body}]' \
  | cat

# ⑥ 获取 CI/Checks 状态
gh pr checks <PR_NUMBER> --repo <OWNER/REPO> | cat

# ⑦ 获取 PR 关联的 Commits（理解变更意图）
gh pr view <PR_NUMBER> --repo <OWNER/REPO> --json commits \
  --jq '.commits[].messageHeadline' | cat
```

### 1.3 PR 信息摘要展示

拉取完成后，先向用户展示 PR 概况：

```markdown
## 📋 PR 基本信息

| 属性 | 内容 |
|------|------|
| PR 编号 | #42 |
| 标题 | feat: add payment gateway adapter |
| 作者 | @alice |
| 状态 | Open（可合并 ✅） |
| 基线分支 | `main` ← `feature/payment-v2` |
| 变更规模 | +347 / -89，共 23 个文件 |
| CI 状态 | ✅ 全部通过（4/4） |
| 已有 Reviews | 1个（@bob: COMMENTED） |
| 草稿 | 否 |

### PR 描述摘要
> feat: 新增支付网关适配层，支持支付宝和微信支付。
> 通过 PaymentGateway 接口统一抽象，后续可插件化扩展。
```

---

## Step 2: 变更解析与文件分类

解析 `gh pr diff` 输出，提取每个文件的变更 hunk，建立 **文件 → 行号 → 变更内容** 的索引，以便后续精确定位 Review Comment。

### 2.1 Diff Hunk 解析格式

```
@@ -45,7 +45,12 @@ func (s *PaymentService) Process(ctx context.Context, req *PaymentReq) error {
-    timeout := 3000
+    timeout := s.cfg.Timeout
+    if timeout <= 0 {
+        timeout = DefaultPaymentTimeout
+    }
```

Agent 记录：
- 文件路径：`service/payment_service.go`
- 变更起始行（新文件行号）：45
- 变更类型：修改（非新增/删除文件）

### 2.2 文件优先级分类

与 git-diff-review Skill 保持一致的分类策略：

| 类别 | 文件特征 | 评审优先级 |
|------|----------|----------|
| **核心业务逻辑** | `service/`, `domain/`, `handler/`, `controller/` | 🔴 最高 |
| **数据层** | `repository/`, `dao/`, `mapper/`, `*.sql`, `migration/` | 🔴 最高 |
| **API 契约** | `*.proto`, `api/`, `router/`, `openapi.yaml` | 🟠 高 |
| **配置与基础设施** | `config/`, `*.yaml`, `Dockerfile`, `*.tf` | 🟠 高 |
| **依赖声明** | `go.mod`, `package.json`, `pom.xml` | 🟠 高（安全） |
| **中间件/工具** | `middleware/`, `util/`, `interceptor/` | 🟡 中 |
| **测试代码** | `*_test.go`, `*.test.ts`, `*Test.java` | 🟡 中 |
| **文档** | `*.md`, `docs/` | 🟢 低 |

---

## Step 3: Codebase 上下文加载

对每个 🔴🟠 优先级文件，利用 codebase 语义搜索能力加载上下文：

### 3.1 四类上下文加载

#### A. 调用方分析 — 改动了谁在用的代码？

```
codebase_search: "哪些地方调用了 PaymentService.Process 方法？"
→ 目的: 判断修改是否影响所有调用方，接口是否向后兼容
```

#### B. 接口/契约一致性 — 实现是否符合接口定义？

```
codebase_search: "PaymentGateway 接口定义在哪里？有哪些方法签名？"
→ 目的: 校验新增实现类是否完整实现了接口，方法签名是否匹配
```

#### C. 数据模型关联 — 改了字段，其他地方用了吗？

```
codebase_search: "哪些代码读取了 Payment 结构体的 Status 字段？"
→ 目的: 确认字段变更（重命名/类型变更）是否在所有使用处同步更新
```

#### D. 配置项追踪 — 新配置有没有文档/默认值？

```
codebase_search: "代码中哪些地方读取了 payment.timeout 配置项？"
→ 目的: 确认新配置项有默认值，且文档中有说明
```

### 3.2 上下文加载后的去重

将上下文与已有 Review Comments 对比，**跳过已被他人指出的问题**，避免重复评论：

```bash
# 查看已有评论内容，用于去重
gh api repos/<OWNER>/<REPO>/pulls/<PR_NUMBER>/comments \
  --jq '.[].body' | cat
```

---

## Step 4: 生成评审建议

### 4.1 评审维度

| 维度 | 权重 | 关注点 |
|------|------|--------|
| **⚖️ 宪法合规（一票否决）** | **🚨 最高（阻塞性）** | **技术栈合规、架构约束合规、业务范围合规、API规范合规、外部集成合规、禁止技术合规** |
| 潜在风险（安全/稳定性） | 🔴 最高 | SQL注入、权限越权、未设超时、并发安全、资金精度 |
| 业务逻辑正确性 | 🔴 最高 | 状态流转、边界条件、幂等性、事务完整性 |
| 架构一致性 | 🟠 高 | 分层约定、命名规范、设计模式一致性 |
| 代码质量 | 🟠 高 | 可读性、错误处理、资源释放、DRY原则 |
| 测试覆盖 | 🟡 中 | 是否有对应单测、异常路径覆盖 |
| API 兼容性 | 🟡 中 | 是否有破坏性变更 |
| 配置/部署影响 | 🟡 中 | 新配置项、迁移脚本、Feature Flag |

> ⚠️ **宪法合规维度说明**：此维度具有**一票否决权**。如 PR 存在宪法违规（需 Step 0 成功加载 Constitution.md），无论其他维度评分多高，整体 Review 结论必须为 **request-changes**，且宪法违规须列为 P0 必须修改项。宪法合规问题对应的 Review Comment 格式：
>
> ```
> 🚨 宪法违规（P0 必须修改）
>
> 违规条款: Constitution.md 第 [X] 章 [X.X] 节 "[条款名]"
> 违规内容: [具体描述违规点]
> 修改建议: [具体修改方向]
>
> ⛔ 此 PR 在解决上述宪法违规之前不可合并。
> ```

### 4.2 建议格式规范

每条建议必须遵循以下格式，以便精确定位到 PR 的具体行：

```markdown
## [严重度] 问题标题

**文件**: `path/to/file.go`
**行号**: L45（或 L45-L52）
**类型**: 🔴 安全风险 / 🟠 代码质量 / 🟡 建议优化

**问题描述**:
（清晰描述具体问题，结合代码上下文解释为什么有问题）

**建议改法**:
```language
// 修改前（摘自 diff）
timeout := 3000

// 修改后（建议）
const DefaultPaymentTimeout = 5000 // ms
timeout := s.cfg.Timeout
if timeout <= 0 {
    timeout = DefaultPaymentTimeout
}
```

**理由**: （说明为什么这样改更好，可引用最佳实践或安全规范）
```

### 4.3 建议优先级（P0/P1/P2）

| 级别 | 含义 | 示例 |
|------|------|------|
| **P0 必须修改**（阻塞合并） | 安全漏洞、逻辑错误、会导致生产故障 | SQL注入、权限越权、资金精度用float |
| **P1 建议修改**（不阻塞，但应改） | 稳定性隐患、架构违规、性能问题 | 未设超时、N+1查询、跨层调用 |
| **P2 可选优化** | 代码整洁、命名优化、补充注释 | 魔法数字未提取、函数名不够清晰 |

---

## Step 5: 确认 & 提交 Review Comments

### 5.1 提交前预览

生成所有建议后，**先展示完整列表**，等待用户确认再提交：

```markdown
## 📝 待提交的 Review Comments 预览

共 N 条建议（P0: X条 / P1: Y条 / P2: Z条）

### P0 必须修改
1. `service/payment.go:L78` — ⚠️ 未校验订单归属，存在越权风险
2. `repository/payment.go:L34` — ⚠️ 使用 float64 计算金额，有精度丢失风险

### P1 建议修改
3. `service/payment.go:L102` — 外部 HTTP 调用未设置超时时间
...

是否提交以上 Review Comments 到 PR #42？
○ 全部提交  ○ 只提交 P0  ○ 只提交 P0+P1  ○ 不提交（仅保留本地报告）
```

### 5.2 逐条提交 Review Comment

用户确认后，使用 `gh api` 提交 Review Comments：

```bash
# 方式一：提交单条行内评论（需先创建 Review，再 submit）
# 第一步：创建 pending review，批量添加 comments
gh api repos/<OWNER>/<REPO>/pulls/<PR_NUMBER>/reviews \
  --method POST \
  --field commit_id="<HEAD_SHA>" \
  --field body="" \
  --field event="COMMENT" \
  --field "comments[][path]"="service/payment.go" \
  --field "comments[][line]"=78 \
  --field "comments[][body]"="⚠️ **[P0 安全风险]** 缺少订单归属校验，任意用户可操作他人订单。\n\n建议在处理前验证 \`order.UserID == currentUserID\`。" \
  | cat

# 获取 PR 最新的 HEAD commit SHA（提交评论时需要）
gh pr view <PR_NUMBER> --repo <OWNER>/<REPO> --json headRefOid \
  --jq '.headRefOid' | cat
```

**批量提交（推荐）**：将所有建议合并为一次 Review 提交，减少通知噪音：

```bash
# 构建 JSON payload 后提交（适合多条评论）
gh api repos/<OWNER>/<REPO>/pulls/<PR_NUMBER>/reviews \
  --method POST \
  --input review_payload.json \
  | cat
```

`review_payload.json` 结构：
```json
{
  "commit_id": "<HEAD_SHA>",
  "body": "自动评审建议，共发现 N 个问题（P0: X / P1: Y / P2: Z）。",
  "event": "REQUEST_CHANGES",
  "comments": [
    {
      "path": "service/payment.go",
      "line": 78,
      "body": "⚠️ **[P0 安全风险]** 缺少订单归属校验...",
      "side": "RIGHT"
    },
    {
      "path": "repository/payment.go",
      "line": 34,
      "body": "⚠️ **[P0]** 使用 float64 计算金额..."
    }
  ]
}
```

### 5.3 Review 整体动作选择规则

| 条件 | 整体 Review 动作 | `event` 参数 |
|------|----------------|-------------|
| 有 P0 问题 | REQUEST_CHANGES（要求修改） | `REQUEST_CHANGES` |
| 无 P0，有 P1 | COMMENT（评论，不阻塞合并） | `COMMENT` |
| 无 P0/P1，仅 P2 | APPROVE（批准，附 P2 建议） | `APPROVE` |
| 无任何问题 | APPROVE（直接批准） | `APPROVE` |

---

## Step 6: 输出本地评审报告

无论是否提交到 GitHub，都生成本地 Markdown 报告：

```markdown
# 🔍 PR #42 评审报告

**生成时间**: 2026-04-20 15:30
**PR 标题**: feat: add payment gateway adapter
**作者**: @alice
**评审深度**: standard
**整体结论**: 🔧 REQUEST_CHANGES（存在 2 个 P0 问题）

---

## 📊 PR 概况

| 指标 | 数值 |
|------|------|
| 变更文件数 | 23 |
| 新增/删除行 | +347 / -89 |
| CI 状态 | ✅ 全部通过 |
| 评审建议总数 | 8 条 |
| P0（必须修改）| 2 条 |
| P1（建议修改）| 4 条 |
| P2（可选优化）| 2 条 |

---

## 🔴 P0 必须修改

### 1. 越权风险：缺少订单归属校验

**文件**: `service/payment.go:L78`

**问题**: `ProcessRefund` 方法未校验 `order.UserID == currentUserID`，
任意登录用户可通过猜测 orderID 操作他人订单。

**建议**:
```go
// 在 L78 之前添加归属校验
if order.UserID != currentUserID {
    return nil, ErrForbidden
}
```

---

### 2. 金额精度风险：float64 用于金额计算

**文件**: `repository/payment.go:L34`

**问题**: `amount` 字段使用 `float64` 存储，浮点运算存在精度丢失，
可能导致多退/少退款（例如：0.1 + 0.2 ≠ 0.3）。

**建议**: 使用 `int64`（存分为单位）或 `decimal.Decimal` 库。

---

## 🟠 P1 建议修改

### 3. 外部调用未设超时

**文件**: `service/payment.go:L102`
...

---

## ✅ 值得肯定的地方

- `payment_gateway.go`: 接口抽象清晰，易于扩展新支付渠道
- `payment_validator.go`: 独立的校验器职责单一，便于单测
- `payment_test.go`: 覆盖了主流程和 mock gateway 场景

---

## 📌 部署注意事项

- 新增配置项 `payment.gateway.timeout`，需在各环境 ConfigMap 中补充
- 无数据库 Schema 变更，无需提前跑迁移脚本
```

---

## 常用 gh 命令速查

```bash
# 查看当前目录关联的 PR 列表
gh pr list | cat

# 查看 PR 详情
gh pr view <PR_NUMBER> | cat

# 查看 PR diff（完整）
gh pr diff <PR_NUMBER> | cat

# 查看 PR diff（指定文件）
gh pr diff <PR_NUMBER> -- path/to/file.go | cat

# 查看 PR 的 CI 状态
gh pr checks <PR_NUMBER> | cat

# 查看已有 Review Comments
gh api repos/<OWNER>/<REPO>/pulls/<PR_NUMBER>/comments | cat

# 提交 Review（approve）
gh pr review <PR_NUMBER> --approve --body "LGTM!"

# 提交 Review（request changes）
gh pr review <PR_NUMBER> --request-changes --body "请修复以下问题..."

# 提交 Review（仅评论，不影响合并）
gh pr review <PR_NUMBER> --comment --body "有几点建议..."

# 在 PR 上发表普通评论（不是 Review Comment）
gh pr comment <PR_NUMBER> --body "整体看了下，..."

# 查看仓库所有 open PR
gh pr list --state open --json number,title,author,headRefName | cat
```

---

## 注意事项

1. **必须有行号**: 所有建议必须精确关联到具体文件的具体行，模糊的"整体建议"放在 Review 整体 body 中而非 Comment
2. **去重已有评论**: 提交前检查已有 Review Comments，跳过已被他人指出的问题
3. **建设性表达**: 每条问题必须附带具体修改建议，格式为"建议改为 XXX，理由是 YYY"
4. **尊重用户决策**: 生成建议后**必须等待用户确认**再提交，`auto_submit=false` 为默认值
5. **批量提交**: 将所有 Comments 合并为一次 Review 提交（而非逐条 API 调用），减少 PR 通知噪音
6. **HEAD SHA 准确性**: 提交 Review Comments 必须使用 PR 最新的 `headRefOid`，否则 GitHub API 会报错

---

## 相关 Skill

- **关联 Skill**:
  - [git-diff-review](../git-diff-review/SKILL.md) - 本地分支 diff 评审（不依赖 GitHub，适用于任意 Git 仓库）
  - [delivery-and-archive](../delivery-and-archive/SKILL.md) - 交付时可触发本 Skill 做最后 PR 检查
