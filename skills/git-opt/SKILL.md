---
skillId: git-opt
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

### 1. Git 强制前置校验（硬性门禁）⭐⭐

**任何生成需求文档、技术文档、任务、代码的 Skill 在开始前，都必须先执行本校验；校验不通过立即停止，禁止继续运行。**

```bash
# ========== Git 强制前置校验（不可跳过、不可自动修复后继续） ==========
# 校验 1: 必须是 Git 仓库（必须有 .git 目录）
if ! git rev-parse --git-dir > /dev/null 2>&1; then
  echo "❌ 停止: 当前目录不是 Git 仓库（缺少 .git）"
  echo "   解决: 在项目根目录执行 git init，并配置远程仓库后，重新执行本流程"
  exit 1
fi

# 校验 2: 必须有远程仓库地址（origin）
if ! git remote -v | grep -qE '^origin[[:space:]]+.*\(push\)'; then
  echo "❌ 停止: 未配置远程仓库地址"
  echo "   解决: 执行 git remote add origin <仓库地址>，推送后再重新执行本流程"
  exit 1
fi

echo "✅ Git 强制校验通过: 存在 .git 目录 + 已配置远程仓库 origin"
```

> **规则**：
> - 校验 1 或校验 2 任一不通过 → **立即停止**，输出解决指引，不得继续后续任何阶段
> - 禁止用 `git init` 后"直接继续"绕开校验（无远程仓库时无法保证可推送/可协作）
> - 本校验为**统一入口**，`tech-generate`、`task-planner`、`task-executor`、`quick-dev`、`module-dev`、`e2e-generate` 等 Skill 均须调用本校验后放行

### 2. 远程仓库配置 ⭐

根据是否有远程仓库地址，执行不同的配置：

**场景 A: 用户提供了远程仓库地址**
```bash
REMOTE_URL="${用户提供的仓库地址}"

# 检查是否已有远程仓库
if git remote get-url origin > /dev/null 2>&1; then
  # 更新远程仓库地址
  git remote set-url origin "$REMOTE_URL"
  echo "✅ 已更新远程仓库地址: $REMOTE_URL"
else
  # 添加远程仓库
  git remote add origin "$REMOTE_URL"
  echo "✅ 已添加远程仓库: $REMOTE_URL"
fi

# 设置默认分支
 git branch -M main
```

**场景 B: 没有远程仓库地址**
```bash
# 仅提交到本地，不配置远程仓库
echo "ℹ️ 未配置远程仓库，仅提交到本地"
```

### 3. 分支命名规范 ⭐ 更新

分支名称必须跟当前需求或分配任务相关：

**新规范格式**: `${需求id}_${任务描述}`
- 需求id: PRD/MRD 中的 REQ-xxx 或用户指定的需求ID
- 任务描述: 简短描述当前任务，如 add_task / fix_bug / refactor
- 使用下划线 `_` 连接，不使用斜杠 `/`

**旧规范格式（不推荐）**: `{type}/{requirement-id}-{brief-description}`

**示例:**
```
# ✅ 新规范（推荐）
REQ-20260412143052012_add_order_feature
REQ-20260412143052012_fix_refund_amount
BUG-20260415001_fix_payment_timeout

# ❌ 旧规范（不推荐）
feature/REQ-20260412143052012-refund-feature
bugfix/BUG-20260415001-fix-refund-amount
```

### 4. 提交信息规范 ⭐ 更新

**新规范格式**（强制要求）：
```
${需求id} ${当前任务简要} ${本次修改代码逻辑摘要}
```

**格式说明：**
- `${需求id}`: 关联的需求编号，如 REQ-20260412143052012
- `${当前任务简要}`: 当前任务的简短描述，如 添加订单功能
- `${本次修改代码逻辑摘要}`: 本次代码修改的核心逻辑，如 实现订单创建接口并添加单元测试

**示例:**
```bash
# ✅ 正确的提交信息
REQ-20260412143052012 添加订单功能 实现订单创建接口并添加单元测试
REQ-20260412143052012 修复退款金额 修正浮点数精度问题并增加金额校验
BUG-20260415001 修复支付超时 优化支付超时处理逻辑并增加重试机制

# ❌ 错误的提交信息（不要这样写）
feat(refund): implement refund feature
fix: fix bug
update code
```

**旧规范（Conventional Commits，可选）**：
```
<type>(<scope>): <subject>

<body>

Refs: <requirement-id>
```

### 5. 安全检查

执行Git操作前进行必要的安全检查:
- 确保不在master/main分支上直接提交
- 检查是否有未提交的变更
- 确认远程分支状态
- 确认 Git 已初始化（如未初始化则自动初始化）

## 执行流程

### Phase 0: Git 初始化与远程仓库配置 ⭐

在执行任何 Git 操作前，必须先完成以下步骤：

#### 0.1 检查并初始化 Git 仓库

```bash
# 检查当前目录是否是 Git 仓库
if ! git rev-parse --git-dir > /dev/null 2>&1; then
  echo "⚠️ 当前目录未初始化 Git 仓库，正在初始化..."
  
  # 初始化 Git 仓库
  git init
  
  # 配置默认用户信息（如未配置）
  if ! git config user.name > /dev/null 2>&1; then
    git config user.name "AI Developer"
    git config user.email "ai-dev@example.com"
  fi
  
  echo "✅ Git 仓库初始化完成"
else
  echo "✅ Git 仓库已存在"
fi
```

#### 0.2 配置远程仓库（如有）

```bash
# 检查是否有远程仓库地址参数
REMOTE_URL="${REMOTE_URL:-}"

if [ -n "$REMOTE_URL" ]; then
  # 用户提供了远程仓库地址
  if git remote get-url origin > /dev/null 2>&1; then
    # 更新现有远程仓库地址
    git remote set-url origin "$REMOTE_URL"
    echo "✅ 已更新远程仓库地址: $REMOTE_URL"
  else
    # 添加远程仓库
    git remote add origin "$REMOTE_URL"
    echo "✅ 已添加远程仓库: $REMOTE_URL"
  fi
  
  # 设置默认分支名称
  git branch -M main 2>/dev/null || git branch -M master 2>/dev/null
  
  HAS_REMOTE=true
else
  # 没有远程仓库地址
  echo "ℹ️ 未配置远程仓库，将仅提交到本地"
  HAS_REMOTE=false
fi
```

---

### 场景一: 从master创建新分支

#### 1. 确认当前状态

```bash
# 检查当前分支
git branch --show-current

# 检查工作区状态
git status

# 如有远程仓库，拉取最新代码
if [ "$HAS_REMOTE" = true ]; then
  git fetch origin
fi
```

#### 2. 创建新分支

**输入参数:**
- `requirementId`: 需求ID (必需) - 如 REQ-20260412143052012
- `taskDescription`: 任务描述 (必需) - 如 add_order_feature
- `remoteUrl`: 远程仓库地址 (可选)

**执行步骤:**

```bash
# 1. 确保在master/main分支
git checkout main 2>/dev/null || git checkout master 2>/dev/null || echo "在默认分支上"

# 2. 拉取最新代码（如有远程仓库）
if [ "$HAS_REMOTE" = true ]; then
  git pull origin main 2>/dev/null || git pull origin master 2>/dev/null
fi

# 3. 创建并切换到新分支（使用新规范命名）
# 新规范: ${需求id}_${任务描述}
# 示例: REQ-20260412143052012_add_order_feature
BRANCH_NAME="${requirementId}_${taskDescription}"
git checkout -b "$BRANCH_NAME"
```

**示例:**

```bash
# 需求: 实现订单功能,需求ID为 REQ-20260412143052012
# 任务描述: add_order_feature
BRANCH_NAME="REQ-20260412143052012_add_order_feature"
git checkout -b "$BRANCH_NAME"

# 其他示例:
# REQ-20260412143052012_fix_refund_amount
# REQ-20260412143052012_refactor_order_service
# BUG-20260415001_fix_payment_timeout
```

#### 3. 推送到远程（如有远程仓库）

```bash
if [ "$HAS_REMOTE" = true ]; then
  # 推送新分支到远程并设置上游追踪
  git push -u origin "$BRANCH_NAME"
  echo "✅ 分支已推送到远程: $BRANCH_NAME"
else
  echo "ℹ️ 无远程仓库，分支仅存在于本地: $BRANCH_NAME"
fi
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

#### 4. 生成提交信息 ⭐ 新规范

**输入参数:**
- `requirementId`: 需求ID (必需) - 从分支名解析或用户提供
- `taskBrief`: 当前任务简要描述 (必需) - 如 "添加订单功能"
- `changeSummary`: 代码逻辑摘要 (必需) - 本次修改的核心逻辑

**自动生成提交信息（新规范）:**

```bash
# 从分支名解析需求ID（新规范分支名: REQ-xxx_task_description）
CURRENT_BRANCH=$(git branch --show-current)
REQUIREMENT_ID=$(echo "$CURRENT_BRANCH" | grep -oE '^[A-Z]+-[0-9]+' || echo "UNKNOWN")

# 提交信息格式: ${需求id} ${当前任务简要} ${本次修改代码逻辑摘要}
# 示例: REQ-20260412143052012 添加订单功能 实现订单创建接口并添加单元测试

COMMIT_MESSAGE="${REQUIREMENT_ID} ${taskBrief} ${changeSummary}"
```

**示例:**

```bash
# ✅ 正确的提交信息（新规范）
REQ-20260412143052012 添加订单功能 实现订单创建接口并添加单元测试
REQ-20260412143052012 修复退款金额 修正浮点数精度问题并增加金额校验
REQ-20260412143052012 重构订单服务 提取公共逻辑并优化数据库查询

# 如未提供参数，从分支名和变更内容自动生成
if [ -z "$taskBrief" ] || [ -z "$changeSummary" ]; then
  # 从 git diff 统计变更文件类型
  JS_FILES=$(git diff --cached --name-only | grep -c '\.js$' || echo 0)
  TEST_FILES=$(git diff --cached --name-only | grep -c 'test' || echo 0)
  
  # 自动生成简要描述
  if [ "$TEST_FILES" -gt 0 ]; then
    taskBrief="更新功能及测试"
    changeSummary="修改代码逻辑并添加对应单元测试"
  else
    taskBrief="更新功能代码"
    changeSummary="实现业务逻辑处理"
  fi
fi
```

#### 5. 执行提交

```bash
# 使用新规范提交信息
git commit -m "${REQUIREMENT_ID} ${taskBrief} ${changeSummary}"

echo "✅ 已提交: ${REQUIREMENT_ID} ${taskBrief} ${changeSummary}"
```

#### 6. 推送到远程（如有远程仓库）

```bash
if [ "$HAS_REMOTE" = true ]; then
  # 推送到已追踪的远程分支
  git push
  echo "✅ 代码已推送到远程分支"
else
  echo "ℹ️ 无远程仓库，代码仅提交到本地"
fi
```

## 完整工作流示例 ⭐ 新规范

### 示例1: 新需求开发流程（有远程仓库）

**场景:** 开始开发订单功能,需求ID为 REQ-20260412143052012, 远程仓库: https://github.com/example/project.git

```bash
# === Phase 0: Git 初始化与远程仓库配置 ===

# 步骤1: 检查 Git 初始化状态
if ! git rev-parse --git-dir > /dev/null 2>&1; then
  git init
  git config user.name "AI Developer"
  git config user.email "ai-dev@example.com"
fi

# 步骤2: 配置远程仓库
REMOTE_URL="https://github.com/example/project.git"
git remote add origin "$REMOTE_URL" 2>/dev/null || git remote set-url origin "$REMOTE_URL"

# === 场景一: 创建新分支 ===

# 步骤3: 切换到 main/master 分支
git checkout main 2>/dev/null || git checkout master 2>/dev/null

# 步骤4: 拉取最新代码
git pull origin main 2>/dev/null || git pull origin master 2>/dev/null

# 步骤5: 创建新分支（新规范命名）
# 格式: ${需求id}_${任务描述}
git checkout -b REQ-20260412143052012_add_order_feature

# 步骤6: 推送到远程
git push -u origin REQ-20260412143052012_add_order_feature
# 输出: ✓ 分支已创建并推送到远程

# ... 进行开发工作 ...

# === 场景二: 提交代码 ===

# 步骤7: 查看变更
git status
git diff

# 步骤8: 添加变更
git add .

# 步骤9: 提交（新规范提交信息）
# 格式: ${需求id} ${当前任务简要} ${本次修改代码逻辑摘要}
git commit -m "REQ-20260412143052012 添加订单功能 实现订单创建接口并添加单元测试"

# 步骤10: 推送到远程
git push
# 输出: ✓ 代码已推送到远程分支 REQ-20260412143052012_add_order_feature
```

### 示例2: 无远程仓库，仅本地提交

**场景:** 本地工具开发，无远程仓库

```bash
# === Phase 0: Git 初始化（无远程仓库）===

# 步骤1: 初始化 Git（如未初始化）
if ! git rev-parse --git-dir > /dev/null 2>&1; then
  git init
  git config user.name "AI Developer"
  git config user.email "ai-dev@example.com"
  echo "✅ Git 初始化完成（无远程仓库）"
fi

# === 创建分支并开发 ===

# 步骤2: 创建分支（新规范命名）
git checkout -b TOOL-001_add_csv_parser

# ... 进行开发工作 ...

# 步骤3: 提交代码
git add .
git commit -m "TOOL-001 添加CSV解析工具 实现自动类型推断和空值处理"

# 步骤4: 查看提交历史
git log --oneline -3
# 输出:
# abc1234 TOOL-001 添加CSV解析工具 实现自动类型推断和空值处理
# ...

# ℹ️ 无远程仓库，代码仅保存在本地
```

### 示例3: 提交已完成的改动（有远程仓库）

**场景:** 当前已在功能分支,需要提交所有改动

```bash
# 步骤1: 确认当前分支
git branch --show-current
# 输出: REQ-20260412143052012_add_order_feature
# ✓ 当前不在master分支,可以提交

# 步骤2: 查看变更
git status
# 输出:
# Changes not staged for commit:
#   modified:   src/service/order_service.go
#   modified:   src/handler/order_handler.go
# Untracked files:
#   src/model/order.go

# 步骤3: 添加变更
git add .

# 步骤4: 提交（新规范）
# 格式: ${需求id} ${当前任务简要} ${本次修改代码逻辑摘要}
git commit -m "REQ-20260412143052012 添加订单模型 新增Order实体和数据库映射"

# 步骤5: 推送到远程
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

**Git 初始化状态:**
- 初始化状态: ✅ 已初始化（新仓库/已有仓库）
- 远程仓库: ${REMOTE_URL:-未配置（仅本地提交）}

**分支信息:**
- 分支名称: ${branch-name}（新规范: ${需求id}_${任务描述}）
- 基于分支: main/master
- 远程状态: ${HAS_REMOTE ? "已推送" : "仅本地"}

**提交信息:**
- 提交ID: {commit-sha}
- 提交信息: ${需求id} ${任务简要} ${代码逻辑摘要}
- 关联需求: {requirement-id}

**下一步操作:**
- 继续开发并推送更多提交
- 或创建Pull Request: gh pr create --title "{title}" --body "{body}"
```

## 注意事项 ⭐ 更新

1. **Git 初始化检查** - 执行任何操作前自动检查并初始化 Git 仓库
2. **远程仓库配置** - 根据用户是否提供远程地址决定本地提交或推送到远程
3. **分支命名规范（新）** - 必须使用 `${需求id}_${任务描述}` 格式，如 `REQ-001_add_feature`
4. **提交信息规范（新）** - 必须使用 `${需求id} ${任务简要} ${代码逻辑摘要}` 格式
5. **永远不要在master/main分支上直接提交** - 这是最重要的安全规则
6. **确保分支名称语义化** - 从分支名就能看出是什么需求
7. **提交信息要清晰** - 描述清楚本次提交做了什么
8. **频繁小提交优于大提交** - 便于代码审查和问题定位
9. **推送前先拉取** - 避免不必要的冲突

## 新规范快速参考

| 项目 | 新规范 | 示例 |
|-----|-------|------|
| 分支命名 | `${需求id}_${任务描述}` | `REQ-20260412143052012_add_order_feature` |
| 提交信息 | `${需求id} ${任务简要} ${代码逻辑摘要}` | `REQ-20260412143052012 添加订单功能 实现订单创建接口并添加单元测试` |
| Git 初始化 | 自动检查并初始化 | `git init`（如需要） |
| 远程仓库 | 可选配置 | `git remote add origin ${url}`（如有） |

## 相关 Skill

- **后续 Skill":
  - [pr-review](../pr-review/SKILL.md) - 创建PR并审核
  - [delivery-archive](../delivery-archive/SKILL.md) - 交付与归档

- **后续 Skill**: 
  - [pr-review](../pr-review/SKILL.md) - 创建PR并审核
  - [delivery-archive](../delivery-archive/SKILL.md) - 交付与归档
