---
skillId: github-pr-workflow
name: GitHub PR 创建与审核流转
version: 1.0.0
description: 基于 GitHub CLI 管理 PR 全流程，支持创建 GitHub PR、拉取 PR diff 生成审核建议，并将审核结论存档到 .ai_sdd/项目或需求目录/review/xx.md。仅在用户明确确认无问题或给出批准指令后才允许执行 PR approve，严禁自动通过。
trigger:
  - 用户请求创建 GitHub PR
  - 用户请求保存 PR 审核建议到本地文件
  - 用户请求对 GitHub PR 做 review 并归档建议
  - 用户请求批准/通过 GitHub PR
  - 用户提到 "创建PR"、"GitHub PR"、"PR 审核归档"、"保存 review 建议"、"approve PR"、"通过 PR"
commands:
  gh-pr-create: 创建 GitHub PR，并初始化本地 review 文档
  gh-pr-review-save: 拉取 GitHub PR 信息，生成并保存审核建议到 .ai_sdd/.../review/xx.md
  gh-pr-approve: 在用户明确指令下执行 PR approve，并回写本地 review 文档
dependencies:
  - gh CLI (GitHub CLI，需已登录：gh auth login)
  - constitution
  - git-diff-review
  - pr-review
output:
  - GitHub PR 链接
  - .ai_sdd/{project_or_requirement}/review/PR-{number}-{slug}.md
  - PR approve 执行记录（追加到本地 review 文档）
tags: [github, pr, review, approve, gh-cli, archive, workflow]
---

# GitHub PR 创建与审核流转 Skill

## 概述

本 Skill 面向 GitHub 仓库的 PR 生命周期管理，聚焦三个动作：

1. 创建 PR
2. 生成并保存 PR 审核建议到本地 `.ai_sdd/.../review/*.md`
3. 在**用户明确确认**后执行 `approve`

> **核心原则**：PR 审核建议必须先落本地，再决定是否在线提交；`approve` 永远是人工门禁动作，AI 不得因为“没发现问题”就自动执行。

---

## 核心规则

### 1. 审核建议必须本地留痕

每次创建 PR、执行审核、执行 approve，都要回写到本地 review 文档：

- 需求场景：`.ai_sdd/{requirement_id}/review/PR-{number}-{slug}.md`
- 项目场景：`.ai_sdd/{project_name}/review/PR-{number}-{slug}.md`

如果 PR 尚未创建成功，可先写草稿文件：

- `.ai_sdd/{context}/review/PR-DRAFT-{branch-slug}.md`

### 2. 项目目录与需求目录的判定规则

按以下顺序确定 `{project_or_requirement}`：

1. 用户显式提供需求 ID、需求目录或需求名时，使用该需求目录
2. 当前分支名、PR 标题、提交信息中能识别到需求 ID（如 `REQ-123`、`TASK-456`）时，使用该需求目录
3. 否则退化为仓库名目录，例如 `.ai_sdd/ai_sdd_tools/review/`

### 3. approve 必须等待用户明确指令

以下规则为**强制规则**：

- 仅生成审核结论时，**绝不自动执行** `gh pr review --approve`
- 即使本地审核结论为“无阻塞问题”，也只能输出“建议可通过”，然后等待用户明确回复
- 只有在用户明确说出“通过 PR / approve / 可以批准 / 执行通过”后，才能执行 approve
- 若存在阻塞问题，默认不允许 approve；除非用户再次明确要求忽略风险继续通过

### 4. 本 Skill 只做 approve，不自动 merge

`approve` 与 `merge` 是两个独立动作。本 Skill 默认只处理 PR 创建、审核归档、PR approve；**不自动合并 PR**。

---

## 执行流程

```mermaid
flowchart TD
    A[接收用户请求] --> B[Step 0: 前置检查]
    B --> C[Step 1: 解析 context 目录]
    C --> D{动作类型}
    D -->|创建 PR| E[Step 2A: gh pr create]
    D -->|审核归档| F[Step 2B: gh pr view + gh pr diff]
    D -->|批准 PR| G[Step 2C: 审核结论校验 + 用户确认]
    E --> H[Step 3: 写入本地 review 文档]
    F --> H
    G --> I[Step 4: 执行 gh pr review --approve]
    I --> J[Step 5: 追加 approve 记录]
```

---

## Step 0：前置检查

### 0.1 GitHub CLI 与登录状态

执行前检查：

```bash
gh --version | cat
gh auth status | cat
```

若未登录：

```bash
gh auth login
```

### 0.2 仓库与分支状态检查

```bash
git remote -v | cat
git branch --show-current | cat
git status | cat
```

检查目标：

- 当前目录必须是 Git 仓库
- 远程仓库应可映射到 GitHub
- 创建 PR 前应确认当前分支不是 `main/master`
- 如工作区有未提交修改，默认先提示用户处理，再创建 PR

### 0.3 Constitution 合规检查

若存在 `.aisdd/Constitution.md` 或其他项目宪法文件，需先读取并作为审核维度的一部分；若不存在，可继续，但必须在 review 文档中标记：

```markdown
- Constitution 状态: unavailable
- 影响: 宪法合规维度未纳入本次 PR 审核
```

---

## Step 1：解析 review 存储目录

### 1.1 目录规则

本 Skill 统一将 review 文档写入 `.ai_sdd/`：

```text
.ai_sdd/
  REQ-20260522-001/
    review/
      PR-123-payment-timeout-fix.md
  ai_sdd_tools/
    review/
      PR-124-refactor-task-runner.md
```

### 1.2 目录创建规则

若目录不存在，自动创建：

```bash
mkdir -p ".ai_sdd/{context}/review"
```

### 1.3 文件命名规则

| 场景 | 文件名 |
|------|--------|
| PR 已创建 | `PR-{number}-{slug}.md` |
| PR 创建前草稿 | `PR-DRAFT-{branch-slug}.md` |
| 同一 PR 二次审核 | 复用原文件，追加新章节 |

---

## Step 2A：创建 GitHub PR

### 2A.1 输入参数

| 参数 | 说明 | 默认值 |
|------|------|--------|
| `base` | 目标分支 | `main` |
| `head` | 当前分支 | 当前 Git 分支 |
| `title` | PR 标题 | 从分支名和 diff 自动生成 |
| `body` | PR 描述 | 自动生成草稿，用户可修改 |
| `draft` | 是否创建为草稿 PR | `false` |

### 2A.2 推荐命令

```bash
gh pr create --base <base> --head <head> --title "<title>" --body-file <body-file>
```

若用户明确要求草稿 PR：

```bash
gh pr create --draft --base <base> --head <head> --title "<title>" --body-file <body-file>
```

### 2A.3 创建后必须记录的信息

创建成功后，立即写入本地 review 文档：

```markdown
## PR Metadata
- PR Number: 123
- PR URL: https://github.com/org/repo/pull/123
- Base: main
- Head: feature/payment-timeout-fix
- Title: fix(payment): handle timeout retry
- Created At: 2026-05-22T10:00:00+08:00
```

---

## Step 2B：拉取 PR 信息并保存审核建议

### 2B.1 拉取命令

```bash
gh pr view <PR_NUMBER> --json number,title,body,author,baseRefName,headRefName,mergeable,isDraft,changedFiles,additions,deletions,createdAt,updatedAt | cat
gh pr diff <PR_NUMBER> | cat
gh pr checks <PR_NUMBER> | cat
gh api repos/<OWNER>/<REPO>/pulls/<PR_NUMBER>/reviews | cat
```

### 2B.2 审核维度

至少覆盖以下维度：

- 业务逻辑正确性
- 代码结构与可维护性
- 风险与回归影响
- 测试覆盖与 CI 状态
- 宪法/规范符合性
- 是否适合 approve / request-changes / comment

### 2B.3 本地 review 文档模板

```markdown
# PR Review Record

## 基本信息
- PR: #123
- 标题: fix(payment): handle timeout retry
- 仓库: org/repo
- 作者: alice
- 审核时间: 2026-05-22 10:30:00
- 审核人: CatPaw
- Context Dir: .ai_sdd/REQ-20260522-001/review/

## 变更摘要
- Base: main
- Head: feature/payment-timeout-fix
- Files: 8
- Additions: 120
- Deletions: 32
- CI: passing

## 审核建议
### Blocking
- [ ] service/payment_service.go: timeout fallback 缺少上限保护，可能导致重试风暴

### Major
- [ ] repository/order_repo.go: 查询条件缺少状态过滤，可能影响历史订单

### Minor
- [ ] tests/payment_service_test.go: 缺少 timeout=0 的边界测试

## 结论建议
- Recommendation: request-changes
- Reason: 存在 1 个阻塞问题，暂不建议 approve

## 后续动作
- [ ] 作者修复后重新审核
- [ ] 用户确认无问题后执行 approve

## 审计记录
- 2026-05-22 10:30:00: 初次审核完成，已生成本地归档
```

### 2B.4 存储规则

- 如文件不存在：创建新文件
- 如文件已存在：保留原内容并追加“第 N 轮审核”章节
- 每次重新审核，都要写明：审核时间、审核依据、结论变化、是否可 approve

---

## Step 2C：PR approve 门禁

### 2C.1 默认决策逻辑

| 条件 | 默认动作 |
|------|----------|
| 存在 Blocking 问题 | 不 approve，提示修复 |
| 无 Blocking，有 Major 问题 | 默认不 approve，等待用户决策 |
| 仅 Minor / Suggestion | 可建议 approve，但不自动执行 |
| 无问题 | 可建议 approve，但不自动执行 |

### 2C.2 强制等待用户指令

当审核结果达到可通过条件时，只能输出：

```text
本地审核结论：当前无阻塞问题，建议可以 approve。
如需我执行 GitHub approve，请明确回复：
- “通过这个 PR”
- “approve PR #123”
- “执行 PR 通过”
```

> 禁止直接执行 `gh pr review --approve`。

### 2C.3 存在风险时的处理

若仍有问题而用户要求通过，必须再次提醒：

```text
当前仍存在阻塞/重要问题：
- {问题列表}

如果你仍要继续通过，请再次明确回复：
“忽略风险并通过 PR #123”
```

只有用户二次明确指令后，才允许执行 approve。

---

## Step 3：执行 approve

### 3.1 执行命令

仅在满足以下任一条件时执行：

1. 用户明确确认“无问题，可以通过”
2. 用户明确下达 approve 指令
3. 用户在已知风险的情况下二次明确要求继续通过

执行命令：

```bash
gh pr review <PR_NUMBER> --approve --body-file <approve-body-file>
```

### 3.2 approve 备注模板

```markdown
Reviewed via local archive workflow.

- Review record: .ai_sdd/{context}/review/PR-{number}-{slug}.md
- Final decision: APPROVE
- Checked items: diff / checks / local review archive
```

### 3.3 approve 后本地回写

执行成功后，必须回写 review 文档：

```markdown
## Approve Record
- Approved At: 2026-05-22 11:10:00
- Approved By: CatPaw (on explicit user instruction)
- GitHub Action: gh pr review --approve
- Final Status: approved
- Note: 本次 approve 由用户明确授权执行，非自动通过
```

---

## 推荐交互模式

### 场景 1：创建 PR

```text
用户：帮我创建 GitHub PR
Agent：检查分支与 gh 登录状态 → 生成 title/body → 执行 gh pr create → 将 PR 元数据写入 .ai_sdd/{context}/review/PR-{number}-{slug}.md
```

### 场景 2：审核并归档

```text
用户：帮我 review 这个 GitHub PR，并把建议存起来
Agent：拉取 PR 信息与 diff → 输出审核结论 → 保存到 .ai_sdd/{context}/review/PR-{number}-{slug}.md → 等待是否需要 approve
```

### 场景 3：执行 approve

```text
用户：这个 PR 没问题，帮我通过
Agent：检查最新 review 文档与阻塞问题 → 再次确认这是显式 approve 指令 → 执行 gh pr review --approve → 回写本地审计记录
```

---

## 失败处理

### gh 未登录

输出：

```text
❌ 当前未检测到有效的 GitHub 登录态，请先执行 gh auth login。
```

### 本地 review 文件写入失败

输出：

```text
❌ 无法写入本地 review 归档文件。
目标路径: .ai_sdd/{context}/review/
请检查目录权限或路径是否合法。
```

### 用户未明确授权 approve

输出：

```text
当前只完成了审核结论生成，尚未获得 approve 授权。
我不会自动通过 PR；如需执行，请明确告诉我“approve PR #xxx”。
```

---

## 与现有 Skill 的关系

- [pr-review](../pr-review/SKILL.md): 适合直接对 GitHub PR 做线上 review 建议
- [git-diff-review](../git-diff-review/SKILL.md): 适合在本地分支对比分支差异时做代码评审
- [delivery-archive](../delivery-archive/SKILL.md): 适合交付阶段统一处理提交、PR、归档

本 Skill 更偏向**GitHub PR 生命周期编排 + 本地 review 留痕 + approve 门禁控制**。
