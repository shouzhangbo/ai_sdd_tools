---
skillId: delivery-archive
name: 交付与知识库归档
version: 1.0.0
description: 规范提交、创建PR,并将本次所有有效产出回写知识库,完成闭环
trigger:
  - e2e-generate 完成后自动触发
  - 用户手动执行 delivery
dependencies:
  - task-executor
  - e2e-generate
  - constitution
  - adr-generate
output:
  - Git PR 链接
  - 更新后的知识库
  - .aisdd/knowledges/manual/adr/ADR-{NNN}-*.md（已归档的架构决策记录）
tags: [delivery, git, pr, archive, knowledge-base, adr]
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

### 0. Constitution 最终守门检查（前置强制步骤）

> ⚠️ **此步骤是强制前置步骤，不可跳过。** 交付是整个流程的最后出口，宪法在此充当**最终守门人**，确保即将合并到主干的代码不包含任何宪法违规内容。

#### 0.1 检查 Constitution.md 是否存在

```yaml
检查路径: .aisdd/Constitution.md
如果不存在:
  - 停止执行
  - 输出错误: "❌ 未找到项目宪法文档 (.aisdd/Constitution.md)。请先执行 constitution skill 生成项目宪法后再继续。"
  - 终止当前 Skill
```

#### 0.2 宪法最终合规审计

在提交代码和创建 PR 之前，执行宪法最终合规审计。**这是宪法约束的最后防线**：

```
宪法最终合规审计（交付前）:
□ 本次所有代码变更是否经过宪法合规确认（task-executor 阶段已通过）？
□ 最终代码中是否存在宪法第二章技术栈锁定之外的技术引入？
□ 最终代码的架构结构是否遵守宪法第二章的架构约束规则？
□ PR 包含的功能是否在宪法第一章 IN SCOPE 范围内？
□ 是否有任何功能悄悄实现了宪法第一章 OUT OF SCOPE 中的禁止项？
□ E2E 测试覆盖的场景是否在宪法业务边界内？
□ 知识库归档内容是否反映宪法约束（不归档违规设计方案）？
```

**如发现宪法违规，阻止交付并报告：**

```
🚨 宪法违规（交付阻塞）

违规条款: Constitution.md 第 [X] 章 [X.X] 节 "[条款名]"
违规文件: [文件路径]
违规内容: [详细描述违规内容]

当前状态: 交付流程已暂停。
必须先修复上述宪法违规，才能继续提交代码和创建 PR。

处理选项:
A. 修复代码，消除违规内容
B. 启动宪法修订程序（需人工确认修改 Constitution.md）
```

> **只有通过宪法最终合规审计，才可继续执行步骤 1 及后续交付操作。**

---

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

调用 **Knowledge Curator** Agent：

1. 复制 `prd_final.lock.md` 到 `knowledges/business/requirements/`
2. 复制 `tech_design_final.lock.md` 到 `knowledges/tech/architecture/`
3. 扫描新增代码,更新 `INDEX.md` 中的 `code_blocks` 指针
4. 归档 ADR（架构决策记录）到知识库
5. 清理临时工作区 `session_xxx/`

#### 4.1 ~ 4.3 原有归档步骤（保持不变）

按原有逻辑执行 PRD、技术设计归档和代码索引更新。

#### 4.4 ADR 归档（新增）

```yaml
ADR 归档流程:

  1. 扫描 ADR 工作区:
     读取路径: .aisdd/workspaces/session_xxx/adr/adr_index.json
     条件: 只归档 status == "accepted" 的 ADR

  2. 检查是否有待归档的 ADR:
     - 如果没有任何 accepted ADR → 输出提示并继续（不阻塞交付）
     - 如果有 proposed 状态的未确认 ADR → 输出警告：
       "⚠️ 发现 {N} 个 ADR 未确认（proposed 状态），将不归档。如需归档，请先将其状态改为 accepted。"

  3. 对每个 accepted ADR 执行归档:
     a. 检查目标路径: .aisdd/knowledges/manual/adr/
        - 如目录不存在 → 创建目录
     b. 检查是否已有同编号 ADR ：
        - 如已存在相同编号 → 匹加 (v2) 后缀并警告用户
        - 如不存在 → 直接复制
     c. 复制文件:
        源: .aisdd/workspaces/session_xxx/adr/ADR-{NNN}-*.md
        目标: .aisdd/knowledges/manual/adr/ADR-{NNN}-*.md

  4. 更新知识库索引:
     在 .aisdd/knowledges/INDEX.md 的 manual 节 下更新 adr 子项，
     添加新归档的 ADR 条目和指针。
```

**ADR 归档结果输出**：

```
📚 ADR 归档完成

  归档成功: {N} 个
  {归档列表}:
  • ADR-{NNN}: {标题} → .aisdd/knowledges/manual/adr/ADR-{NNN}-*.md
  ...

  跳过: {M} 个（proposed 状态未确认）
  {跳过列表}:
  • ADR-{NNN}: {标题} — 尚未确认
```

#### 4.5 经验沉淀归档（新增）

将本次交付涉及的复盘经验汇入知识库 FAQ，形成"经验→复盘"闭环。

```yaml
经验沉淀归档流程:

  1. 扫描本次交付涉及的复盘文档:
     路径: .aisdd/review/RETRO-*.md
     条件: 只提取「八、经验沉淀 → 8.4 知识沉淀段」

  2. 检查是否有待归档的知识沉淀段:
     - 如果没有 → 输出提示并继续（不阻塞交付）

  3. 对每条知识沉淀段执行归档:
     a. 检查目标位置: .aisdd/knowledges/manual/faq.md
        - 如不存在「🧠 经验沉淀」区 → 在末尾创建
     b. 同类经验合并:
        - 已有同标题条目 → 更新该条目并追加来源链接
        - 不存在 → 追加新条目（保留四要素格式）
     c. 每条附来源回溯链接: [RETRO-{id}](../review/RETRO-{id}.md)

  4. 更新知识库索引:
     在 .aisdd/knowledges/INDEX.md 的变更日志追加一行（操作者: delivery-archive）
```

**经验沉淀归档结果输出**：

```
🧠 经验沉淀归档完成

  汇入: {N} 条
  {列表}:
  • 🧠 {标题} → manual/faq.md「🧠 经验沉淀」区（来源: RETRO-xxx）
  ...

  合并: {M} 条（同标题已有条目）
  跳过: {K} 条（无知识沉淀段）
```

## 输出产物

| 产物类型 | 路径 | 说明 |
|---------|------|------|
| Git PR | GitHub/GitLab | PR 链接 |
| 归档文档 | `.aisdd/knowledges/` | 归档的 PRD 和技术设计 |
| 更新索引 | `.aisdd/knowledges/INDEX.md` | 更新后的知识库索引 |
| ADR 归档 | `.aisdd/knowledges/manual/adr/ADR-{NNN}-*.md` | 已确认的架构决策记录（仅 accepted 状态） |
| 经验沉淀 | `.aisdd/knowledges/manual/faq.md` | 复盘知识沉淀段自动汇入「🧠 经验沉淀」区 |

## 相关 Skill

- **前置 Skill**: 
  - [task-executor](../task-executor/SKILL.md) - 功能实现
  - [e2e-generate](../e2e-generate/SKILL.md) - E2E 测试生成
  - [adr-generate](../adr-generate/SKILL.md) - 架构决策记录生成（tech-review 后自动触发）
