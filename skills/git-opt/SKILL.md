---
skillId: git-operations
name: Git操作
version: 1.0.0
description: 执行Git工作流操作,包括从master切出新分支、提交代码并推送到远程仓库。适用于需要创建新分支、提交代码、推送代码到远程的场景。
trigger:
  - 用户请求创建新分支
  - 用户请求提交代码
  - 用户请求推送代码到远程
  - 开发任务开始时自动触发
dependencies: []
output:
  - 新分支名称
  - 提交记录
  - 远程仓库推送结果
tags: [git, branch, commit, push, workflow]
---

# Git操作 Skill

## 概述

Git操作 Skill 负责执行标准化的Git工作流操作,确保代码管理过程规范、可追溯。核心功能包括:
- 从master分支创建符合需求命名的新分支
- 将当前需求和改动提交到远程仓库(当前分支非master)

## 核心原则

### 1. 分支命名规范

分支名称应清晰反映需求内容:
- 格式: `{type}/{requirement-id}-{brief-description}`
- type: `feature` | `bugfix` | `hotfix` | `refactor` | `test`
- requirement-id: 需求ID或任务编号
- brief-description: 简短描述(小写字母,单词间用连字符连接)

**示例:**
```
feature/REQ-20260412143052012-refund-feature
bugfix/BUG-20260415001-fix-refund-amount
hotfix/HOTFIX-20260416001-payment-timeout
refactor/REF-20260417001-optimize-db-query
```

### 2. 提交信息规范

遵循 Conventional Commits 规范:

```
<type>(<scope>): <subject>

<body>

Refs: <requirement-id>
```

**type 类型:**
- `feat`: 新功能
- `fix`: 修复bug
- `docs`: 文档变更
- `style`: 代码格式(不影响代码运行的变动)
- `refactor`: 重构(既不是新增功能,也不是修改bug)
- `test`: 增加测试
- `chore`: 构建过程或辅助工具的变动

### 3. 安全检查

执行Git操作前进行必要的安全检查:
- 确保不在master/main分支上直接提交
- 检查是否有未提交的变更
- 确认远程分支状态

## 执行流程

### 场景一: 从master创建新分支

#### 1. 确认当前状态

```bash
# 检查当前分支
git branch --show-current

# 检查工作区状态
git status

# 拉取最新远程代码
git fetch origin
```

#### 2. 创建新分支

**输入参数:**
- `requirementId`: 需求ID (必需)
- `description`: 简短描述 (必需)
- `type`: 分支类型 (可选,默认为 `feature`)

**执行步骤:**

```bash
# 1. 确保在master分支
git checkout master

# 2. 拉取最新代码
git pull origin master

# 3. 创建并切换到新分支
git checkout -b {type}/{requirementId}-{description}
```

**示例:**

```bash
# 需求: 实现退款功能,需求ID为 REQ-20260412143052012
git checkout master
git pull origin master
git checkout -b feature/REQ-20260412143052012-refund-feature
```

#### 3. 推送到远程

```bash
# 推送新分支到远程并设置上游追踪
git push -u origin {branch-name}
```

### 场景二: 提交并推送代码到远程

#### 1. 安全检查

**必须满足以下条件才能继续:**
- 当前分支 **不是** `master` 或 `main`
- 如有未跟踪文件,已添加到暂存区
- 如有未暂存的修改,已处理完毕

**检查脚本:**

```bash
# 获取当前分支名
CURRENT_BRANCH=$(git branch --show-current)

# 检查是否在master/main分支
if [ "$CURRENT_BRANCH" = "master" ] || [ "$CURRENT_BRANCH" = "main" ]; then
  echo "❌ 错误: 不能在 master/main 分支上直接提交"
  echo "请先创建新分支: git checkout -b <branch-name>"
  exit 1
fi

# 检查工作区状态
git status
```

#### 2. 查看变更

```bash
# 查看所有变更
git status

# 查看详细diff
git diff

# 查看已暂存的变更
git diff --cached
```

#### 3. 添加变更到暂存区

```bash
# 添加所有变更
git add .

# 或选择性添加文件
git add <file-path>
```

#### 4. 生成提交信息

**输入参数:**
- `requirementId`: 需求ID (可选,从分支名解析)
- `changeDescription`: 变更描述 (可选,自动生成)

**自动生成提交信息:**

根据变更内容自动分析并生成符合规范的提交信息:

```bash
# 提交信息模板
<type>(<scope>): <subject>

[optional body]

Refs: <requirement-id>
```

**示例:**

```
feat(refund): implement refund feature

- Add RefundStatus enum and error codes
- Implement RefundRepo with GORM
- Implement RefundService with business logic
- Add RefundHandler with REST API
- Add unit tests with 85% coverage

Refs: REQ-20260412143052012
```

#### 5. 执行提交

```bash
git commit -m "{commit-message}"
```

#### 6. 推送到远程

```bash
# 推送到已追踪的远程分支
git push

# 如果是首次推送,设置上游追踪
git push -u origin {branch-name}
```

## 完整工作流示例

### 示例1: 新需求开发流程

**场景:** 开始开发退款功能,需求ID为 REQ-20260412143052012

```bash
# 步骤1: 确认当前在master分支
git branch --show-current
# 输出: master

# 步骤2: 拉取最新代码
git pull origin master

# 步骤3: 创建新分支
git checkout -b feature/REQ-20260412143052012-refund-feature

# 步骤4: 推送到远程
git push -u origin feature/REQ-20260412143052012-refund-feature
# 输出: ✓ 分支已创建并推送到远程

# ... 进行开发工作 ...

# 步骤5: 查看变更
git status
git diff

# 步骤6: 添加变更
git add .

# 步骤7: 提交
git commit -m "feat(refund): implement refund feature

- Add RefundStatus enum and error codes
- Implement RefundService with business logic

Refs: REQ-20260412143052012"

# 步骤8: 推送
git push
# 输出: ✓ 代码已推送到远程分支 feature/REQ-20260412143052012-refund-feature
```

### 示例2: 提交已完成的改动

**场景:** 当前已在功能分支,需要提交所有改动

```bash
# 步骤1: 确认当前分支
git branch --show-current
# 输出: feature/REQ-20260412143052012-refund-feature
# ✓ 当前不在master分支,可以提交

# 步骤2: 查看变更
git status
# 输出:
# Changes not staged for commit:
#   modified:   src/service/refund_service.go
#   modified:   src/handler/refund_handler.go
# Untracked files:
#   src/model/refund.go

# 步骤3: 添加变更
git add .

# 步骤4: 查看暂存的变更
git diff --cached

# 步骤5: 提交
git commit -m "feat(refund): add refund model and update service

- Add Refund model with status tracking
- Update RefundService with refund creation logic
- Update RefundHandler with new endpoints

Refs: REQ-20260412143052012"

# 步骤6: 推送
git push
# 输出: ✓ 代码已推送到远程
```

## 错误处理

### 1. 当前在master分支

```
❌ 错误: 不能在 master/main 分支上直接提交

解决方案:
1. 创建新分支: git checkout -b <type>/<requirement-id>-<description>
2. 或切换到已有分支: git checkout <branch-name>
```

### 2. 远程分支不存在

```bash
# 错误信息
fatal: The current branch feature/xxx has no upstream branch.

# 解决方案
git push -u origin feature/xxx
```

### 3. 远程有新提交

```bash
# 错误信息
! [rejected]        feature/xxx -> feature/xxx (fetch first)

# 解决方案
git pull --rebase origin feature/xxx
git push
```

### 4. 合并冲突

```bash
# 错误信息
CONFLICT (content): Merge conflict in <file>

# 解决方案
# 1. 手动解决冲突
# 2. 标记为已解决
git add <conflicted-file>
# 3. 继续rebase
git rebase --continue
# 4. 推送
git push
```

## 输出产物

执行完成后,输出以下信息:

```markdown
✅ Git操作完成

**分支信息:**
- 分支名称: {branch-name}
- 基于分支: master
- 远程状态: 已推送

**提交信息:**
- 提交ID: {commit-sha}
- 提交类型: {type}
- 关联需求: {requirement-id}

**下一步操作:**
- 继续开发并推送更多提交
- 或创建Pull Request: gh pr create --title "{title}" --body "{body}"
```

## 注意事项

1. **永远不要在master/main分支上直接提交** - 这是最重要的安全规则
2. **确保分支名称语义化** - 从分支名就能看出是什么需求
3. **提交信息要清晰** - 描述清楚本次提交做了什么
4. **频繁小提交优于大提交** - 便于代码审查和问题定位
5. **推送前先拉取** - 避免不必要的冲突

## 相关 Skill

- **后续 Skill**: 
  - [pr-review](../pr-review/SKILL.md) - 创建PR并审核
  - [delivery-and-archive](../delivery-and-archive/SKILL.md) - 交付与归档
