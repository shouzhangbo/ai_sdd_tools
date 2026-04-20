---
skillId: delivery-and-archive
name: 交付与知识库归档
version: 1.0.0
description: 规范提交、创建PR,并将本次所有有效产出回写知识库,完成闭环
trigger:
  - e2e-generator 完成后自动触发
  - 用户手动执行 delivery
dependencies:
  - task-executor
  - e2e-generator
output:
  - Git PR 链接
  - 更新后的知识库
tags: [delivery, git, pr, archive, knowledge-base]
---

# 交付与知识库归档 Skill

## 概述

交付与知识库归档 Skill 是整个 SDD/TDD 流程的终点。它负责规范提交代码、创建 PR,并将本次所有有效产出回写知识库,完成从需求到交付的完整闭环,确保知识资产的持续积累。

## 核心原则

### 1. 规范化提交

使用 Conventional Commits 规范:
- 统一的提交信息格式
- 关联需求 ID 和 PRD 版本
- 自动生成变更日志

### 2. 知识闭环

将本次产出的有效资产归档到知识库:
- PRD 文档归档
- 技术设计文档归档
- 代码块索引更新
- 测试用例索引更新

### 3. 可追溯性

确保每个 PR 都能追溯到:
- 关联的 PRD 文档
- 关联的技术设计文档
- E2E 测试运行结果

## 执行流程

### 1. 本地预检

运行 Linter、Secret Scan,自动修复格式问题:

```bash
# 运行 Linter
npm run lint --fix

# Secret Scan
trufflehog scan file://. --fail
```

### 2. 生成 Commit

根据 Diff 生成 Conventional Commits 格式的提交信息:

```bash
feat(refund): implement refund feature

- Add RefundStatus enum and error codes
- Implement RefundRepo with GORM
- Implement RefundService with business logic
- Add RefundHandler with REST API
- Add unit tests with 85% coverage

Refs: REQ-20260412143052012
```

### 3. 创建 PR

调用 GitHub CLI 创建 PR:

```bash
gh pr create --title "feat(refund): implement refund feature" --body-file pr_body.md
```

PR Body 包含:
- 关联的 PRD 摘要链接
- 变更影响的技术文档列表
- E2E 测试运行截图

### 4. 知识库归档

调用 **Knowledge Curator** Agent:

1. 复制 `prd_final.lock.md` 到 `knowledges/business/requirements/`
2. 复制 `tech_design_final.lock.md` 到 `knowledges/tech/architecture/`
3. 扫描新增代码,更新 `INDEX.md` 中的 `code_blocks` 指针
4. 清理临时工作区 `session_xxx/`

## 输出产物

| 产物类型 | 路径 | 说明 |
|---------|------|------|
| Git PR | GitHub/GitLab | PR 链接 |
| 归档文档 | `.aisdd/knowledges/` | 归档的 PRD 和技术设计 |
| 更新索引 | `.aisdd/knowledges/INDEX.md` | 更新后的知识库索引 |

## 相关 Skill

- **前置 Skill**: 
  - [task-executor](../task-executor/SKILL.md) - 功能实现
  - [e2e-generator](../e2e-generator/SKILL.md) - E2E 测试生成
