# 知识库文档规范与模板

> 本文件是 `knowledge-init` Skill 的文档规范子模块，包含所有知识库文档的类型定义、元数据规范、各类型模板和 INDEX.md 规范。

---

## 文档类型总览

### 📚 业务知识库 (Business)

| 类型标识 | 类型名称 | 存放目录 | 数据来源 | 适用阶段 |
|----------|----------|----------|----------|----------|
| `business.glossary` | 业务术语表 | `business/` | 代码注释+用户确认 | 新项目/旧项目 |
| `business.capabilities` | 业务能力清单 | `business/` | API路由逆向 | 旧项目 |
| `business.domain.model` | 领域模型 | `business/` | 数据库模型逆向 | 新项目/旧项目 |
| `business.rules.config` | 业务规则配置 | `business/` | 配置文件提取 | 旧项目 |
| `business.requirement` | 需求文档 | `business/requirements/` | 用户输入/PRD | 新项目 |

### 🔧 技术知识库 (Tech)

| 类型标识 | 类型名称 | 存放目录 | 数据来源 | 适用阶段 |
|----------|----------|----------|----------|----------|
| `tech.fingerprint` | 技术指纹 | `tech/` | 依赖文件分析 | 旧项目 |
| `tech.architecture.overview` | 架构概览 | `tech/architecture/` | 目录结构分析 | 旧项目 |
| `tech.dependency.graph` | 依赖关系图 | `tech/` | import分析 | 旧项目 |
| `tech.module.catalog` | 模块功能清单 | `tech/code_blocks/` | Service分析 | 旧项目 |
| `tech.module.aggregate` | 模块聚合文档 🆕 | `tech/modules/` | 按模块聚合功能+API+类+流程 | 旧项目 |
| `tech.entrypoint.catalog` | 项目入口全景 🆕 | `tech/` | 注解+proto+监听器+定时任务扫描 | 旧项目 |
| `tech.api.contract` | API契约文档 | `tech/contracts/` | Controller分析 | 旧项目 |
| `tech.code.patterns` | 代码模式与规范 | `tech/` | 全局代码分析 | 旧项目 |
| `tech.test.coverage` | 测试覆盖报告 | `tech/tests/` | 测试文件分析 | 旧项目 |
| `tech.stack.decision` | 技术选型决策 | `tech/architecture/` | 用户输入 | 新项目 |

### 🎨 可视化图谱 (Diagrams) 🆕

| 类型标识 | 类型名称 | 存放目录 | 数据来源 | 适用阶段 |
|----------|----------|----------|----------|----------|
| `tech.diagram.component` | 系统组件图 | `tech/diagrams/` | 包结构+注解分析 | 旧项目 |
| `tech.diagram.sequence` | 核心流程时序图 | `tech/diagrams/` | 复杂方法调用链分析 | 旧项目 |
| `tech.diagram.class` | 核心类图 | `tech/diagrams/` | Entity+Service分析 | 旧项目 |
| `tech.diagram.reference` | 宏观引用关系图 | `tech/diagrams/` | import统计分析 | 旧项目 |
| `tech.diagram.er` | 实体关系图（ER） 🆕 | `tech/diagrams/` | domain-model 派生 | 旧项目 |

### 📖 工程使用手册 (Engineering Manual) 🆕

| 类型标识 | 类型名称 | 存放目录 | 数据来源 | 适用阶段 |
|----------|----------|----------|----------|----------|
| `manual.project.overview` | 项目概述 | `manual/` | 聚合多文档生成 | 新项目/旧项目 |
| `manual.quickstart` | 快速开始 | `manual/` | 构建文件+配置文件 | 旧项目 |
| `manual.contribution.guide` | 贡献指南 | `manual/` | Git配置+规范文件 | 旧项目 |
| `manual.faq` | FAQ & 最佳实践 | `manual/` | 技术债务+用户输入 | 旧项目 |
| `manual.external.integrations` | 外部集成视图 | `manual/` | HTTP客户端+配置文件 | 旧项目 |
| `manual.adr` | 架构决策记录 | `manual/adr/` | 代码推断+用户输入 | 新项目/旧项目 |

---

## 通用元数据规范

所有知识库文档**必须**包含 YAML Frontmatter 元数据头部:

```yaml
---
# === 必填字段 ===
uuid: kb-{type}-{domain}-{name}-{seq}   # 全局唯一标识
type: {类型标识}                           # 见上方类型总览表
title: "{文档标题}"                       # 人可读标题
source_files: ["相对路径/文件"]            # 关联源文件(可为空)
last_updated: YYYY-MM-DD                  # 最后更新日期
status: active                            # active / stale / deprecated

# === 可选字段 ===
language: {编程语言}                       # 技术文档建议填写
module: {所属模块}                         # 模块归属
confidence: high/medium/low                # 置信度(逆向工程时)
extraction_source: [code_comments, api_routes, ...]  # 数据来源
tags: [{标签}]                            # 便于检索
manual_edited: true/false                  # 🆕 是否存在人工维护段(KB-HUMAN-*)，自动更新须保留
kb_card: "{200字内单行摘要}"                # 🆕 模块聚合文档必填：下游 AI 快速加载摘要
```

---

## 各类型文档详细规范

### 1. 业务术语表 (`business.glossary`)

**用途**: 定义项目中所有业务术语，统一团队语言

**必须包含的内容**:
- 术语名称、英文对照、定义
- 出现位置(代码中的哪里使用了该术语)
- 同义词/别名
- 所属业务领域

**模板**:

````markdown
---
uuid: kb-biz-glossary-{project}-{seq}
type: business.glossary
title: {项目名}业务术语表
extraction_source: [code_comments, user_input, docs]
last_updated: YYYY-MM-DD
status: active
---

# 业务术语表

## 核心术语

| 术语 | 英文 | 定义 | 出现位置 | 同义词 | 所属领域 |
|------|------|------|----------|--------|----------|
| ... | ... | ... | ... | ... | ... |

## 业务角色

| 角色 | 英文 | 职责描述 | 代码体现 | 权限范围 |
|------|------|----------|----------|----------|
| ... | ... | ... | ... | ... |
````

---

### 2. 业务能力清单 (`business.capabilities`)

**用途**: 从 API 视角列出系统提供的所有业务能力

**必须包含的内容**:
- 按领域分组的 API 清单
- 每个 API 的 HTTP 方法、路径、对应方法、业务描述
- 与用户角色的权限映射关系

**模板**:

````markdown
---
uuid: kb-biz-capabilities-{project}-{seq}
type: business.capabilities
title: 业务能力清单
extraction_source: [api_routes, user_input]
last_updated: YYYY-MM-DD
status: active
---

# 业务能力清单

## {领域A} Domain

| 能力名称 | HTTP方法 | 路径 | 对应方法 | 业务描述 | 所需角色 |
|----------|----------|------|----------|----------|----------|
| ... | ... | ... | ... | ... | ... |
````

---

### 3. 领域模型 (`business.domain.model`)

**用途**: 描述系统的核心业务实体及其关系

**必须包含的内容**:
- ER 图(Mermaid 格式)
- 每个实体的字段表(字段名、类型、约束、业务含义)
- 关键业务的状态机图
- 实体间的关联关系说明

**模板**:

````markdown
---
uuid: kb-biz-domain-model-{project}-{seq}
type: business.domain.model
title: 领域模型
extraction_source: [entity_classes, db_schema, user_input]
last_updated: YYYY-MM-DD
status: active
---

# 领域模型

## 实体关系图

```mermaid
erDiagram
  ...
```

## 实体详情

### {EntityName}

| 字段 | 类型 | 约束 | 业务含义 | 备注 |
|------|------|------|----------|------|
| ... | ... | ... | ... | ... |

## 关键状态机

```mermaid
stateDiagram-v2
  ...
```
````

---

### 4. 业务规则配置 (`business.rules.config`)

**用途**: 记录系统中可配置的业务规则及其默认值

**必须包含的内容**:
- 规则名称、当前配置值、默认值
- 规则的业务说明
- 配置文件中的位置(便于查找修改)

**模板**:

````markdown
---
uuid: kb-biz-rules-config-{project}-{seq}
type: business.rules.config
title: 可配置业务规则
extraction_source: [application_config, constants, enums]
last_updated: YYYY-MM-DD
status: active
---

# 业务规则配置

## {规则分类}

| 规则名称 | 配置值 | 默认值 | 说明 | 配置位置 | 影响范围 |
|----------|--------|--------|------|----------|----------|
| ... | ... | ... | ... | ... | ... |
````

---

### 5. 需求文档 (`business.requirement`)

**用途**: 记录业务需求，可能来自用户口述、PRD 文档等

**必须包含的内容**:
- 需求背景和目标
- 功能描述和验收标准
- 利益相关者(stakeholders)
- 优先级和状态

**模板**:

````markdown
---
uuid: kb-biz-req-{feature}-{seq}
type: business.requirement
title: {需求标题}
stakeholders: ["角色1", "角色2"]
priority: P0/P1/P2/P3
status: drafting/approved/in_progress/done
source_files: []
last_updated: YYYY-MM-DD
---

# {需求标题}

## 背景
{为什么需要这个需求}

## 功能描述
{详细的 functional requirements}

## 验收标准
{Acceptance Criteria}
- AC-1: ...
- AC-2: ...
````

---

### 6. 技术指纹 (`tech.fingerprint`)

**用途**: 记录项目的技术栈全景

**必须包含的内容**:
- 语言、框架、中间件及其版本
- 构建工具和环境要求
- 关键依赖及版本

**模板**:

````markdown
---
uuid: kb-tech-fingerprint-{project}-001
type: tech.fingerprint
title: 项目技术指纹
scan_time: YYYY-MM-DDTHH:mm:ssZ
---

# 技术指纹

## 语言与框架
| 类别 | 检测值 | 置信度 | 依据文件 |
|------|--------|--------|----------|

## 构建工具
| 工具 | 版本 | 配置文件 |

## 关键依赖版本
| 依赖 | 版本 | 用途 |
````

---

### 7. 架构概览 (`tech.architecture.overview`)

**用途**: 描述项目的整体架构设计和目录结构

**必须包含的内容**:
- 识别出的架构模式
- 目录结构树
- 分层说明和职责
- 架构特征表(分层、DDD、API风格等)

**模板**:

````markdown
---
uuid: kb-tech-arch-overview-{project}-001
type: tech.architecture.overview
title: 项目架构概览
analysis_depth: full
source_files: ["..."]
---

# 架构概览

## 架构模式识别
{检测结果}

## 目录结构映射
```
{目录树}
```

## 架构特征
| 特征 | 值 | 说明 |
````

---

### 8. 模块功能清单 (`tech.module.catalog`)

**用途**: 每个核心模块的功能索引

**必须包含的内容**:
- 模块基本信息(名称、主类、职责)
- 依赖关系(依赖谁、被谁依赖)
- 所有公开方法的签名和描述
- 关键业务流程的伪代码

**模板**:

````markdown
---
uuid: kb-tech-module-{module}-{seq}
type: tech.module.catalog
title: {模块名}功能清单
module: {module-name}
source_files: ["..."]
---

# {模块名} 功能清单

## 模块概要
| 属性 | 值 |

## 公开方法清单
| 方法名 | 签名 | 功能描述 | 复杂度 | 测试覆盖 |

## 关键业务流程
### {流程名}
```
{伪代码}
```
````

---

### 8.5 模块聚合文档 (`tech.module.aggregate`) 🆕

**用途**: 按模块聚合该模块的全部知识（功能 + API + 关键类 + 流程 + 关联），对齐 Qoder Repo Wiki 的"每模块一份文档"，作为 AI 检索该模块时的**首选入口**。

**必须包含的内容**:
- 模块职责一句话 + 依赖关系
- 对外 API 列表（引用 `tech/contracts/`，不重复拷贝）
- 核心类/组件清单
- 关键业务流程（引用 `tech/diagrams/`）
- 关联知识链接（业务域、测试、ADR）

**模板**:

````markdown
---
uuid: kb-tech-module-agg-{module}-{seq}
type: tech.module.aggregate
title: {模块名}模块
module: {module-name}
source_files: ["..."]
generated_from: [tech.module.catalog.{module}, tech.api.contract, tech.diagram.class]
kb_card: "{一句话职责} + {对外入口} + {关键依赖} + {主要风险}"
last_updated: YYYY-MM-DD
status: active
---

# {模块名} 模块

## 🧠 KB Card（AI 快速加载摘要）🆕

> 下游 Skill（如 task-planner）先加载本段完成规划决策，不足再读正文。单段不超过 200 字。

| 维度 | 摘要 |
|------|------|
| 职责 | {一句话职责} |
| 对外入口 | {API/RPC/MQ 入口列表} |
| 关键依赖 | {模块/外部服务} |
| 主要风险 | {技术债/高风险点} |

## 职责与定位
{一段话描述模块职责、在系统中的位置}

## 依赖关系
- 依赖: {模块A、外部服务}
- 被依赖: {模块B}

## 对外 API
> 契约详见 [tech/contracts/xxx.md](../../tech/contracts/xxx.md)（SSOT，此处不重复）
| 方法/端点 | 功能 | 契约位置 |
|----------|------|---------|
| POST /orders | 创建订单 | contracts/order-api.yaml |

## 核心类/组件
| 类/组件 | 职责 | 位置 |
|---------|------|------|
| OrderService | 订单业务编排 | ... |

## 关键流程
> 时序图见 [tech/diagrams/sequence-diagrams.md](../../tech/diagrams/sequence-diagrams.md)
- 下单流程: 创建 → 支付 → 发货

## 关联知识
- 业务域: [领域模型](../../business/domain-model.md)
- 测试覆盖: [tests](../../tech/tests/xxx.md)
- 架构决策: [ADR-xxx](../../manual/adr/ADR-xxx.md)
````

---

### 9. API 契约文档 (`tech.api.contract`)

**用途**: 所有 API 接口的详细契约

**必须包含的内容**:
- API 统计概览
- 每个接口的: 认证方式、请求参数、响应格式、错误码

**模板**:

````markdown
---
uuid: kb-tech-api-contract-{project}-{seq}
type: tech.api.contract
title: API 契约文档
source_files: ["..."]
---

# API 契约

## API 总览
| 统计项 | 数值 |

## 详细接口定义

### {METHOD} {path} - {标题}
**认证**: ...
**请求体**: ...
**响应**: ...
**错误码**: ...
````

---

### 10. 代码模式与规范 (`tech.code.patterns`)

**用途**: 记录项目中的设计模式使用、编码规范遵循度和技术债务

**必须包含的内容**:
- 设计模式使用表(模式名、位置、评价)
- 编码规范遵循度表
- 技术债务清单(ID、严重度、描述、建议)

**模板**:

````markdown
---
uuid: kb-tech-patterns-{project}-{seq}
type: tech.code.patterns
title: 代码模式与规范识别
source_files: ["..."]
---

# 代码模式与规范

## 设计模式使用情况
| 模式 | 使用位置 | 评价 |

## 编码规范约定
| 规范类别 | 约定内容 | 遵循度 |

## 技术债务警告
| ID | 严重度 | 描述 | 位置 | 建议 |
````

---

### 11. 测试覆盖报告 (`tech.test.coverage`)

**用途**: 项目测试情况的全面分析

**必须包含的内容**:
- 测试统计数据(文件数、用例数、覆盖率)
- 各模块覆盖情况表
- 缺失的关键测试
- 改进建议

**模板**:

````markdown
---
uuid: kb-tech-test-coverage-{project}-{seq}
type: tech.test.coverage
title: 测试覆盖分析报告
---

# 测试覆盖分析

## 测试统计
| 指标 | 数值 |

## 各模块覆盖情况
| 模块 | 测试文件数 | 用例数 | 覆盖评估 | 缺失的关键测试 |

## 建议
1. ...
2. ...
````

---

### 12. 项目入口全景 (`tech.entrypoint.catalog`) 🆕

**用途**: 数据进入系统的全部入口一览，补齐 HTTP 之外的 RPC/MQ/定时器/事件等入口。SKILL.md Phase 3.7 扫描生成。

**必须包含的内容**:
- 入口总览表（7 类入口的数量统计）
- 各入口详情：协议/方法/消费方/触发规则/关键风险
- HTTP 类只写汇总并引用 `tech/contracts/`（SSOT，不重复）

**模板**:

````markdown
---
uuid: kb-tech-entrypoint-{project}-{seq}
type: tech.entrypoint.catalog
title: 项目入口全景
generated_from: [tech.api.contract, tech.module.catalog, tech.diagram.component]
last_updated: YYYY-MM-DD
status: active
---

# 项目入口全景

> 数据进入系统的全部入口一览。变更任何入口协议时，必须同步更新本文档。

## 入口总览
| 类型 | 数量 | 备注 |
|------|------|------|
| HTTP API | N | 详见 tech/contracts/ |
| RPC 服务 | N | 协议/暴露方法 |
| MQ 生产者 | N | 发送 Topic |
| MQ 消费者 | N | 消费组与处理逻辑 |
| 定时任务 | N | cron 表达式 |
| 事件监听 | N | 应用内事件 |
| 其他 | N | Webhook/CLI/WebSocket |

## 入口详情
### 🌐 HTTP API
> 详见 tech/contracts/（SSOT），此处仅汇总。

### 🔌 RPC 服务
| 服务 | 协议 | 暴露方法 | 消费方 |

### 📨 MQ 生产者 / 📥 MQ 消费者
| 组件 | Topic/Queue | 消费组 | 处理逻辑 | 关键风险 |

### ⏰ 定时任务
| 任务 | 触发规则 | 职责 | 互斥/分布式锁 |

### 🎪 事件监听 / 📂 其他
| 组件 | 事件类型 | 处理逻辑 |
````

---

### 13. 经验沉淀条目 (`kb.experience.entry`) 🆕

**用途**: cause-review / test-feedback 输出的结构化经验，由 delivery-archive 归档时自动汇入 `manual/faq.md` 的「🧠 经验沉淀」区。

**标准格式（四要素）**:

````markdown
### 🧠 {一句话问题标题}
| 维度 | 内容 |
|------|------|
| 问题现象 | {可复现的症状描述} |
| 根因分析 | {5Why 结论 / 真正原因} |
| 修复模式 | {可复用的修复方法} |
| 适用边界 | {什么场景适用 / 不适用} |

> 来源: [RETRO-{id}](../review/RETRO-{id}.md)
````

**规则**：
- 汇入时追加到 `manual/faq.md` 末尾「🧠 经验沉淀」区，不覆盖已有内容
- 每条带来源回溯链接，保证"经验→复盘"可追溯
- 同类经验合并：已有同标题条目时，更新该条目并追加来源

---

## INDEX.md 规范

INDEX.md 是知识库的**核心索引文件**，是 AI Agent 快速了解项目全貌的入口。

### 完整模板

````markdown
---
index_version: 3.1
project_name: "{项目名称}"
generated_by: knowledge-init
created_at: YYYY-MM-DDTHH:mm:ssZ
last_updated: YYYY-MM-DDTHH:mm:ssZ
generation_mode: fresh_init | codebase_full | incremental_update
total_documents: {数字}
---

# 知识库索引 - {项目名称}

> **最后更新**: {日期} | **文档总数**: {数字} | **模式**: {生成模式}

## 📋 快速导航

| 分类 | 文档数 | 最后更新 | 说明 |
|------|--------|----------|------|
| **📚 业务知识库** | | | |
| [业务术语](#业务术语) | N | date | 核心业务概念定义 |
| [业务能力](#业务能力) | N | date | API视角的功能清单 |
| [领域模型](#领域模型) | N | date | 实体与关系 |
| [业务规则](#业务规则) | N | date | 可配置的业务约束 |
| [需求文档](#需求文档) | N | date | 业务需求记录 |
| **🔧 技术知识库** | | | |
| [技术指纹](#技术指纹) | 1 | date | 技术栈全景 |
| [架构概览](#架构概览) | 1 | date | 架构设计与分层 |
| [模块索引](#模块索引) | N | date | 核心模块功能清单 |
| [模块聚合文档](#模块聚合文档) | N | date | 🆕 按模块聚合知识 |
| [API契约](#api契约) | 1 | date | 接口定义汇总 |
| [代码规范](#代码规范) | 1 | date | 模式与技术债务 |
| [测试覆盖](#测试覆盖) | 1 | date | 测试分析报告 |
| [入口全景](#入口全景) | 1 | date | 🆕 HTTP/RPC/MQ/定时器入口 |
| **🧩 模块维度** | | | |
| [模块维度索引](#模块维度索引按模块检索入口) | 1 | date | 🆕 按模块定位知识切片 |
| **🎨 可视化图谱** | | | |
| [组件图](#组件图) | 1 | date | 系统组件与通信关系 |
| [时序图](#时序图) | 1 | date | 核心流程时序 |
| [类图](#类图) | 1 | date | 核心类继承与依赖 |
| [ER 图](#er-图) | 1 | date | 🆕 实体关系图 |
| [引用关系图](#引用关系图) | 1 | date | 宏观模块引用热度 |
| **📖 工程使用手册** | | | |
| [项目概述](#项目概述) | 1 | date | 项目一页纸摘要 |
| [快速开始](#快速开始) | 1 | date | 环境搭建与启动指南 |
| [贡献指南](#贡献指南) | 1 | date | 分支规范与PR流程 |
| [FAQ & 最佳实践](#faq--最佳实践) | 1 | date | 常见问题与踩坑经验 |
| [外部集成视图](#外部集成视图) | 1 | date | 第三方系统集成 |
| [架构决策记录](#架构决策记录) | N | date | ADR隐性知识沉淀 |

---

## 📖 全局上下文

### 技术概要

| 属性 | 值 |
|------|-----|
| 主语言 | {Java/Go/Python/TypeScript} |
| 核心框架 | {Spring Boot/Gin/FastAPI/Next.js} |
| 架构模式 | {分层/DDD/微服务/单体} |
| 数据库 | {MySQL/PostgreSQL/MongoDB} |
| 缓存 | {Redis/None} |
| 消息队列 | {Kafka/RabbitMQ/None} |

### 业务概要

| 属性 | 值 |
|------|-----|
| 核心领域 | [{领域1}, {领域2}, ...] |
| 主要角色 | [{角色1}, {角色2}, ...] |
| API 总数 | {N} 个 |
| 核心模块数 | {N} 个 |

### 领域术语速查

| 术语 | 简要定义 |
|------|----------|
| {术语1} | {一句话定义} |
| {术语2} | {一句话定义} |
| {术语3} | {一句话定义} |

---

## 🧩 模块维度索引（按模块检索入口）⭐

> **用途**: 回答"某个模块涉及哪些知识文档/条目"。AI 按模块加载时，先查此表定位切片，避免整库读取。

| 模块 | 模块聚合文档 | 功能清单 | API 契约 | 时序图 | 领域模型 | 相关 ADR | 测试覆盖 |
|------|-------------|---------|---------|--------|---------|---------|---------|
| {模块A} | `tech/modules/a.md` | `code_blocks/a.md` | `contracts/a-api.md` | `diagrams/sequence.md` | `domain-model.md` | `ADR-001` | `tests/a.md` |
| {模块B} | ... | ... | ... | ... | ... | ... | ... |

**生成规则**：
- 每个核心模块一行，聚合该模块涉及的所有知识文档路径
- 无对应文档的列留空或写 `—`，不得虚构
- 与"类型维度"表互为补充：类型维度回答"某类知识有哪些"，模块维度回答"某模块有哪些知识"

---

## 📚 业务知识库

### 业务术语

| UUID | 标题 | 术语数 | 来源 | 状态 | 路径 |
|------|------|--------|------|------|------|
| uuid | 业务术语表 | 24 | code+user | ✅ active | business/glossary.md |

### 业务能力

| UUID | 标题 | API数 | 覆盖领域 | 状态 | 路径 |
|------|------|-------|----------|------|------|
| uuid | 业务能力清单 | 28 | 订单/用户/商品 | ✅ active | business/capabilities.md |

### 领域模型

| UUID | 标题 | 实体数 | 关系数 | 状态 | 路径 |
|------|------|--------|--------|------|------|
| uuid | 领域模型 | 6 | 8 | ✅ active | business/domain-model.md |

### 业务规则

| UUID | 标题 | 规则数 | 分类 | 状态 | 路径 |
|------|------|--------|------|------|------|
| uuid | 可配置业务规则 | 12 | 订单/退款/金额 | ✅ active | business/rules-config.md |

### 需求文档

| UUID | 标题 | 优先级 | 状态 | 利益相关人 | 路径 |
|------|------|--------|------|-----------|------|
| uuid | 初始需求记录 | - | drafting | 产品 | business/requirements/initial.md |

---

## 🔧 技术知识库

### 技术指纹

| UUID | 标题 | 语言 | 框架 | 扫描时间 | 路径 |
|------|------|------|------|----------|------|
| uuid | 项目技术指纹 | Java | Spring Boot | 2026-04-19 | tech/fingerprint.md |

### 架构概览

| UUID | 标题 | 架构模式 | 分层数 | 路径 |
|------|------|----------|--------|------|
| uuid | 项目架构概览 | 分层架构 | 5层 | tech/architecture/overview.md |

### 模块索引

| UUID | 模块名 | 方法数 | 依赖数 | 测试覆盖 | 路径 |
|------|--------|--------|--------|----------|------|
| uuid | order-service | 7 | 4 | 72% | tech/code_blocks/order-service.md |
| uuid | user-service | 6 | 2 | 85% | tech/code_blocks/user-service.md |
| uuid | payment-service | 5 | 3 | 45% ⚠️ | tech/code_blocks/payment-service.md |

### 模块聚合文档

| UUID | 模块名 | 聚合内容数 | 路径 |
|------|--------|-----------|------|
| uuid | order-service | 功能+API+类+流程 | tech/modules/order-service.md |
| uuid | user-service | 功能+API+类+流程 | tech/modules/user-service.md |

### API 契约

| UUID | 标题 | API总数 | 认证比例 | 路径 |
|------|------|---------|----------|------|
| uuid | API 契约文档 | 28 | 89% | tech/contracts/api-contract.md |

### 代码规范

| UUID | 标题 | 模式数 | 技术债务 | 规范遵循度 | 路径 |
|------|------|--------|----------|-----------|------|
| uuid | 代码模式与规范 | 5 | 4项 | 92% | tech/patterns.md |

### 测试覆盖

| UUID | 标题 | 行覆盖率 | 分支覆盖率 | 目标差距 | 路径 |
|------|------|----------|------------|----------|------|
| uuid | 测试覆盖报告 | 67% | 54% | -13% | tech/tests/test-coverage.md |

### 入口全景

| UUID | 标题 | HTTP | RPC | MQ | 定时任务 | 路径 |
|------|------|------|-----|-----|----------|------|
| uuid | 项目入口全景 | 28 | 3 | 6 | 2 | tech/entrypoints.md |

---

## 🎨 可视化图谱

### 组件图

| UUID | 标题 | 组件数 | 外部依赖 | 路径 |
|------|------|--------|----------|------|
| uuid | 系统组件图 | 8 | 3 | tech/diagrams/component-diagram.md |

### 时序图

| UUID | 标题 | 覆盖流程数 | 路径 |
|------|------|-----------|------|
| uuid | 核心流程时序图 | 5 | tech/diagrams/sequence-diagrams.md |

### 类图

| UUID | 标题 | 覆盖类数 | 路径 |
|------|------|---------|------|
| uuid | 核心类图 | 12 | tech/diagrams/class-diagram.md |

### ER 图

| UUID | 标题 | 实体数 | 关系数 | 路径 |
|------|------|--------|--------|------|
| uuid | 实体关系图 | 6 | 8 | tech/diagrams/er-diagram.md |

### 引用关系图

| UUID | 标题 | 模块数 | 高风险模块 | 路径 |
|------|------|--------|-----------|------|
| uuid | 宏观模块引用关系图 | 6 | 2 | tech/diagrams/reference-graph.md |

---

## 📖 工程使用手册

### 项目概述

| UUID | 标题 | 生成时间 | 路径 |
|------|------|----------|------|
| uuid | 项目概述 | 2026-04-19 | manual/project-overview.md |

### 快速开始

| UUID | 标题 | 适用系统 | 路径 |
|------|------|---------|------|
| uuid | 快速开始 | macOS/Linux | manual/quickstart.md |

### 贡献指南

| UUID | 标题 | 分支策略 | 路径 |
|------|------|---------|------|
| uuid | 贡献指南 | Git Flow | manual/contribution-guide.md |

### FAQ & 最佳实践

| UUID | 标题 | FAQ数 | 最佳实践数 | 路径 |
|------|------|-------|-----------|------|
| uuid | FAQ & 最佳实践 | 5 | 5 | manual/faq.md |

### 外部集成视图

| UUID | 标题 | 外部系统数 | 路径 |
|------|------|-----------|------|
| uuid | 外部系统集成视图 | 4 | manual/external-integrations.md |

### 架构决策记录

| UUID | ADR ID | 标题 | 状态 | 置信度 | 路径 |
|------|--------|------|------|--------|------|
| uuid | ADR-001 | 选择 Kafka 作为消息队列 | accepted | ⚠️ low | manual/adr/ADR-001-kafka.md |
| uuid | ADR-002 | 选择 MySQL 作为主数据库 | accepted | ⚠️ low | manual/adr/ADR-002-mysql.md |

---

## ⚠️ 技术债务追踪

| ID | 严重度 | 模块 | 描述 | 建议 | 状态 |
|----|--------|------|------|------|------|
| TD-001 | 🔴 高 | OrderService | create方法过长 | 拆分方法 | open |
| TD-002 | 🟡 中 | Service层 | 循环依赖 | 引入事件 | open |
| TD-003 | 🟡 中 | RefundService | 魔法数字 | 提取常量 | open |
| TD-004 | 🟢 低 | 多处 | 缺少测试 | 补充测试 | open |

---

## 📊 变更日志

| 日期 | 操作 | 变更内容 | 操作者 |
|------|------|----------|--------|
| 2026-04-19 | INIT | 全量构建(旧项目codebase模式) | knowledge-init |
| ... | UPDATE | 增量更新: OrderService | knowledge-init |
| ... | KB-EDIT | 人工修改: business/rules-config.md | user |

---

## 🔗 相关文件

| 用途 | 路径 |
|------|------|
| 项目配置 | ../config.md |
| 规范文档 | ../rules/ |
| 工作区 | ../workspaces/ |
| 工程手册 | manual/ |
| 可视化图谱 | tech/diagrams/ |
````
