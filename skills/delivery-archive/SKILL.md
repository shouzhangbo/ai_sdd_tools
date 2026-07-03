---
skillId: delivery-archive
name: 交付与知识库归档
version: 1.1.0
description: 规范提交、创建PR,归档 API 文档、维护项目 README,并将本次所有有效产出回写知识库,完成闭环
trigger:
  - e2e-generate 完成后自动触发
  - 用户手动执行 delivery
dependencies:
  - task-executor
  - e2e-generate
  - constitution
  - adr-generat2
output:
  - Git PR 链接
  - 更新后的知识库
  - .ai-sdd/api_docs/（合并后的需求 API 文档）
  - README.md（项目介绍、能力、技术配置、测试状态、启动部署说明）
  - .aisdd/knowledges/manual/adr/ADR-{NNN}-*.md（已归档的架构决策记录）
tags: [delivery, git, pr, archive, knowledge-base, api-docs, readme, adr]
---

# 交付与知识库归档 Skill

## 概述

交付与知识库归档 Skill 是整个 SDD/TDD 流程的终点。它负责规范提交代码、创建 PR,归档需求产出的 API 文档,生成或更新项目 README,并将本次所有有效产出回写知识库,完成从需求到交付的完整闭环,确保知识资产的持续积累。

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
- API 文档归档与接口级去重合并
- 代码块索引更新
- 测试用例索引更新
- 项目 README 生成或更新

### 3. API 文档单一事实源

需求中产出的 API 文档必须落到 `.ai-sdd/api_docs/` 下。若目标目录中已经存在 API 文档,必须按接口粒度检查是否存在相同接口:

- 相同接口存在: 用本次需求产出的最新定义更新覆盖该接口,保留其他无关接口。
- 相同接口不存在: 将该接口新增到目标 API 文档中。
- 不允许因为追加整份文档而制造重复接口。
- 更新后必须同步维护 API 文档索引或目录说明,确保后续需求可检索已有接口。

### 4. README 可交付性

交付时必须生成或更新项目根目录 `README.md`,让代码仓库具备独立可读的项目说明。README 必须包含:

- 项目介绍
- 项目能力描述
- 适用场景和业务
- 当前系统 SDK 或技术配置,以及是否通过测试
- 项目启动方式和部署方式

### 5. 可追溯性

确保每个 PR 都能追溯到:
- 关联的 PRD 文档
- 关联的技术设计文档
- 关联的 API 文档变更
- E2E 测试运行结果
- README 中记录的测试状态和启动/部署方式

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
4. 合并需求产出的 API 文档到 `.ai-sdd/api_docs/`
5. 生成或更新项目根目录 `README.md`
6. 归档 ADR（架构决策记录）到知识库
7. 清理临时工作区 `session_xxx/`

#### 4.1 ~ 4.3 原有归档步骤（保持不变）

按原有逻辑执行 PRD、技术设计归档和代码索引更新。

#### 4.4 API 文档归档与接口合并（强制）

```yaml
API 文档归档流程:

  1. 定位本次需求产出的 API 文档:
     优先读取:
       - .aisdd/workspaces/session_xxx/contracts/api-contract.yaml
       - .aisdd/workspaces/session_xxx/contracts/api-contract_v*.yaml
       - .aisdd/workspaces/session_xxx/api*.md
       - .aisdd/workspaces/session_xxx/tech_design_final.lock.md 中明确标注的 API 契约章节
     如果没有任何 API 产出:
       - 输出提示: "本次需求未产出 API 文档,跳过 API 文档归档。"
       - 继续后续归档步骤

  2. 准备目标目录:
     目标路径: .ai-sdd/api_docs/
     如果目录不存在:
       - 创建 .ai-sdd/api_docs/
       - 创建或初始化 .ai-sdd/api_docs/INDEX.md

  3. 提取接口唯一标识:
     HTTP API:
       - key = "{METHOD} {normalized_path}"
       - METHOD 统一大写
       - path 去除尾部斜杠,保留路径参数语义
     RPC / SDK API:
       - key = "{service_or_class}.{method_or_function}({signature})"
     MQ / Event API:
       - key = "{topic_or_channel}:{event_name}:{version}"

  4. 查找已有接口:
     扫描 .ai-sdd/api_docs/**/*.{yaml,yml,json,md}
     对每个本次产出的接口:
       - 如果找到相同 key:
           更新覆盖该接口定义
           保留同一文档中的其他接口、说明和历史内容
       - 如果找不到相同 key:
           新增该接口定义到合适的领域文档或 api-contract.yaml

  5. 合并规则:
     OpenAPI YAML/JSON:
       - 以 paths.{path}.{method} 为接口粒度替换或新增
       - 同步 components.schemas 中本接口引用到的 schema
       - 不删除未被本次接口引用的既有 schema,除非确认已废弃
     Markdown:
       - 优先使用接口标题或稳定标记定位:
         "### {METHOD} {path}" 或 "<!-- API: {key} START -->"
       - 找到相同接口章节时整体替换该章节
       - 未找到时按业务模块追加新章节
     其他格式:
       - 先抽取接口 key,再按接口粒度更新;无法安全合并时生成冲突说明并暂停交付确认

  6. 更新 API 文档索引:
     更新 .ai-sdd/api_docs/INDEX.md:
       - 接口 key
       - 接口名称/说明
       - 所在文档路径
       - 来源需求 ID / PRD 版本
       - 最后更新时间
       - 状态: 新增 / 更新 / 废弃
```

**API 文档归档结果输出**：

```
📘 API 文档归档完成

  目标目录: .ai-sdd/api_docs/
  新增接口: {N} 个
  更新接口: {M} 个
  跳过接口: {K} 个（无变更或非本次需求范围）

  更新明细:
  • {METHOD} {path} — 更新 → .ai-sdd/api_docs/{file}
  • {METHOD} {path} — 新增 → .ai-sdd/api_docs/{file}
```

#### 4.5 README 生成或更新（强制）

交付时必须生成或更新项目根目录 `README.md`。如果 `README.md` 已存在,只更新同名章节或缺失章节,保留与本次交付无关的人工内容;如果不存在,创建新的 `README.md`。

```yaml
README 更新流程:

  1. 收集项目事实:
     - 读取 package.json / pyproject.toml / pom.xml / build.gradle / go.mod 等技术配置
     - 读取 .aisdd/Constitution.md、PRD、技术设计、测试报告和 E2E 报告
     - 从代码入口、启动脚本、Dockerfile、compose、部署脚本中提取启动与部署方式
     - 不得编造未验证的 SDK、版本、测试结果或部署方式

  2. 更新 README.md 必填章节:
     - 项目介绍
     - 项目能力描述
     - 适用场景和业务
     - 当前系统 SDK 或技术配置
     - 测试状态
     - 项目启动方式
     - 项目部署方式

  3. 测试状态写法:
     必须列出实际执行过的测试命令和结果:
       - 通过: 写明命令、时间、关键结果
       - 未通过: 写明失败命令、失败原因摘要、阻塞项
       - 未执行: 写明未执行原因,不得写成已通过

  4. 技术配置写法:
     必须覆盖当前系统实际使用的:
       - 语言与版本
       - 框架与核心 SDK
       - 数据库 / 缓存 / MQ / 外部服务
       - 包管理器与构建工具
       - 必要环境变量名称（只写名称和用途,不写密钥值）

  5. 启动与部署写法:
     - 本地启动: 给出依赖安装、配置准备、启动命令
     - 测试验证: 给出推荐测试命令
     - 部署方式: 给出 Docker / CI / 云平台 / 服务器部署步骤中项目实际支持的方式
```

README 推荐结构:

```markdown
# {项目名称}

## 项目介绍

## 项目能力描述

## 适用场景和业务

## 当前系统 SDK 或技术配置

## 测试状态

## 项目启动方式

## 项目部署方式
```

#### 4.6 ADR 归档（新增）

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

## 输出产物

| 产物类型 | 路径 | 说明 |
|---------|------|------|
| Git PR | GitHub/GitLab | PR 链接 |
| 归档文档 | `.aisdd/knowledges/` | 归档的 PRD 和技术设计 |
| API 文档 | `.ai-sdd/api_docs/` | 合并后的 API 文档；相同接口更新覆盖，不同接口新增 |
| 项目说明 | `README.md` | 项目介绍、能力、适用场景、技术配置、测试状态、启动部署方式 |
| 更新索引 | `.aisdd/knowledges/INDEX.md` | 更新后的知识库索引 |
| ADR 归档 | `.aisdd/knowledges/manual/adr/ADR-{NNN}-*.md` | 已确认的架构决策记录（仅 accepted 状态） |

## 相关 Skill

- **前置 Skill**: 
  - [task-executor](../task-executor/SKILL.md) - 功能实现
  - [e2e-generate](../e2e-generate/SKILL.md) - E2E 测试生成
  - [adr-generat2](../adr-generat2/SKILL.md) - 架构决策记录生成（tech-review 后自动触发）
