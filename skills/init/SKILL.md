---
skillId: init
name: 项目初始化
version: 1.2.0
description: 在项目根目录建立 `.aisdd` 环境，初始化 SDD/TDD AI 编程规范所需的目录结构、全局索引文件与配置文件；执行时需要将 `specification/` 下的全部规范文档复制到 `.aisdd/rules/`，并生成供后续 Skill 按需加载的 `.aisdd/INDEX.md`。支持 `init <agent>` 按 agent 名仅安装 skill 集合（如 `init codex` 只生成 `.codex/skills/`），不创建 `.aisdd` 脚手架。
trigger:
  - 首次在项目中启用 AI 编程助手
  - 用户手动执行 `init` 命令
  - 用户手动执行 `init <agent>` 按 agent 名安装 skill 集合
dependencies: []
output:
  - 完整的 `.aisdd/` 目录骨架
  - `.aisdd/rules/` 下的规范模板文件
  - `.aisdd/INDEX.md` 全局文档索引
  - `.aisdd/knowledges/INDEX.md` 知识库子索引
  - 默认配置文件
tags: [initialization, setup, infrastructure, constitution]
---

# 项目初始化 Skill

## 概述

项目初始化 Skill 是整个 SDD/TDD AI 编程流程的起点。它负责在项目根目录下创建标准的 `.aisdd/` 目录结构，将 `specification/` 目录下的全部规范文档复制到 `.aisdd/rules/`，并生成 `.aisdd/INDEX.md` 作为全局文档索引入口，供后续 Skill 按需发现和加载所需文档。

## 执行步骤

### 0. 按 Agent 初始化 Skill 集合（可选）

`ai-sdd init` 支持位置参数直接写 agent 名（`claude|cursor|catpaw|codex`，逗号分隔），**仅生成该 agent 的 skills 目录，不创建 `.aisdd/` 脚手架**：

```bash
ai-sdd init codex           # 仅生成 .codex/skills/
ai-sdd init codex,cursor    # 仅生成 .codex/skills/ 与 .cursor/skills/
ai-sdd init codex ./myproj  # 在指定项目中仅生成 .codex/skills/
```

- **适用场景**：项目已完成完整初始化，只需为新增 agent 补充 skill 集合；或只想安装某个 agent 的 skills。
- **与 `--targets` 的区别**：`init --targets codex` 仍会创建 `.aisdd/` 脚手架；`init codex` 只安装 skill 集合。
- **依赖提示**：执行此模式后若项目缺少 `.aisdd/`，knowledge-init、constitution 等 Skill 不可用；需要完整初始化时再执行 `ai-sdd init`。
- 执行此模式后，跳过下方步骤 1-8。

### 1. 环境检测

首先检测当前项目根目录是否已存在 `.aisdd/` 文件夹：

- **如果存在**：输出提示 "✅ 环境已存在，跳过初始化"，并终止流程。
- **如果不存在**：继续执行初始化步骤。

### 2. 创建目录结构

创建以下标准目录结构：

```
.aisdd/
├── INDEX.md                    # 全局文档索引入口，后续 Skill 先读这里决定加载哪些文档
├── rules/                      # 从 specification/ 复制过来的规范文档（共 26 个）
│   ├── prd_specification.md        # AI Agent PRD 文档生成规范
│   ├── tech_specification.md       # 面向 AI Agent 的技术设计文档规范
│   ├── java_basic_specification.md    # Java 基础规范：命名/集合/异常/类型/变量/方法/类/注释
│   ├── java_logging_specification.md  # Java 日志打印规范：级别/核心模块/敏感操作/格式
│   ├── java_spring_specification.md   # Spring/MVC 规范：DI/事务/控制器/拦截器/配置
│   ├── java_springboot_specification.md # Spring Boot 工程规范：配置/Bean/数据层/Actuator/停机/容错/测试
│   ├── java_webflux_specification.md    # WebFlux 响应式规范：禁阻塞/背压/错误/Context/R2DBC/测试
│   ├── java_concurrency_specification.md # Java 并发规范：线程池/队列/拒绝策略/CompletableFuture/虚拟线程
│   ├── java_middleware_specification.md # Spring 集成中间件：Redis/MyBatis/Kafka/HTTP
│   ├── java_ai_constraints.md         # AI Agent 代码生成核心约束：TODO/不过度编程/清洁
│   ├── python_specification.md     # Python 编码、日志、注释、.venv、运行与测试规范
│   ├── langgraph_specification.md  # LangGraph Agent 规范：StateGraph/ToolNode/Checkpoint/人工反馈
│   ├── flask_specification.md      # Flask 规范：应用工厂/Blueprint/配置分层/鉴权/部署
│   ├── fastapi_specification.md    # FastAPI 异步规范：依赖注入/Pydantic v2/异步 SQLAlchemy
│   ├── http_restful_specification.md # HTTP RESTful API 设计规范：方法语义/状态码/分页/幂等/CORS
│   ├── python_mysql_specification.md   # Python MySQL：驱动/连接池/SQLAlchemy 2.0/事务/N+1/Alembic
│   ├── python_redis_specification.md   # Python Redis：redis-py/Key 命名/Cache Aside/分布式锁/Lua
│   ├── python_mq_specification.md      # Python MQ：confluent-kafka/Producer 幂等/Consumer offset/死信
│   ├── js_specification.md         # 前端开发规范
│   ├── node_specification.md       # Node.js 后端规范：清晰架构/异步错误处理/敏感日志
│   ├── mysql_specification.md      # MySQL / Redis 开发规范
│   ├── redis_specification.md      # Redis 规范：缓存一致性/Key 设计/分布式锁/落地表
│   ├── mq_specification.md         # MQ 规范：Topic 设计/幂等重试死信/落地表 SQL/事务消息
│   ├── logging_specification.md    # 代码日志规范
│   ├── ui_specification.md         # AI Agent UI 文档生成规范
│   └── research_specification.md   # 调研文档规范
├── knowledges/                 # 知识库（持久化索引与内容）
│   ├── INDEX.md                  # 知识库子索引，聚焦业务/技术知识内容
│   ├── business/
│   │   ├── requirements/
│   │   └── domain/
│   └── tech/
│       ├── architecture/
│       ├── code_blocks/
│       ├── contracts/
│       └── tests/
├── workspaces/                 # 临时工作区（单次 Pipeline 产物）
├── config.md                   # 项目级配置
└── Constitution.md             # 项目宪法（由 constitution skill 生成）
```

### 3. 写入规范模板

将项目仓库 `specification/` 目录下的全部规范文档复制到 `.aisdd/rules/` 目录。这些规范文件是整个 SDD/TDD 流程的核心参考依据，后续所有 Skill（PRD 生成、技术设计、代码实现、评审、测试反馈等）都应通过 `.aisdd/INDEX.md` 按需加载对应规范，而不是无差别全量读取。

#### 3.1 规范文件清单

从 `<项目根目录>/specification/` 复制以下文件到 `.aisdd/rules/`：

| 文件名 | 描述 | 推荐加载 Skill |
|--------|------|----------------|
| `prd_specification.md` | 产品需求文档（PRD）生成与评审规范 | `prd-generate`, `prd-review` |
| `tech_specification.md` | 技术方案设计与评审规范 | `tech-generate`, `tech-review`, `task-planner` |
| `java_basic_specification.md` | Java 基础规范：命名/集合/异常/类型/变量/方法/类/注释（并发细则见 `java_concurrency_specification.md`） | `task-executor`, `quick-dev`, `test-feedback` |
| `java_logging_specification.md` | Java 日志打印规范：日志级别/核心模块/敏感操作/格式 | `task-executor`, `quick-dev`, `test-feedback`, `tech-review` |
| `java_spring_specification.md` | Spring/Spring MVC 规范：DI/事务/控制器/拦截器/配置 | `task-executor`, `quick-dev`, `tech-generate`, `tech-review` |
| `java_springboot_specification.md` | Spring Boot 工程规范：依赖治理/配置与密钥/Bean 与循环依赖/Web 层 Controller 精简与统一响应/数据层与事务/Actuator 与探针/优雅停机/超时与熔断/测试与安全/容器化 | `task-executor`, `quick-dev`, `tech-generate`, `tech-review` |
| `java_webflux_specification.md` | Spring WebFlux 响应式规范：选型判定/禁止阻塞事件循环/Scheduler/背压/错误处理/Context/R2DBC/StepVerifier | `task-executor`, `quick-dev`, `tech-generate`, `tech-review` |
| `java_concurrency_specification.md` | Java 并发规范：线程池参数与提交顺序/有界队列与选型/拒绝策略/优雅停机/CompletableFuture/锁与并发容器/ThreadLocal 与 MDC/虚拟线程 | `task-executor`, `quick-dev`, `tech-generate`, `tech-review`, `test-feedback` |
| `java_middleware_specification.md` | Spring 集成中间件规范：Redis/MyBatis/Kafka/HTTP | `task-executor`, `quick-dev`, `tech-generate` |
| `java_ai_constraints.md` | AI Agent 代码生成核心约束：TODO伪代码/禁止过度编程/代码清洁 | `task-executor`, `quick-dev`, `task-planner`, `prd-generate` |
| `python_specification.md` | Python 项目编码、日志、注释、`.venv`、运行与测试规范 | `task-executor`, `quick-dev`, `test-feedback` |
| `langgraph_specification.md` | LangGraph Agent 规范：StateGraph/State Schema/ToolNode/Checkpoint/人工反馈/Subgraph/观测性 | `tech-generate`, `task-executor`, `quick-dev` |
| `flask_specification.md` | Flask 规范：应用工厂/Blueprint/扩展/配置分层/请求响应/错误处理/鉴权/部署 | `task-executor`, `quick-dev` |
| `fastapi_specification.md` | FastAPI 异步规范：项目结构/依赖注入/Pydantic v2/异步 SQLAlchemy/中间件/OpenAPI/部署 | `task-executor`, `quick-dev` |
| `http_restful_specification.md` | HTTP RESTful API 设计规范：资源命名/方法语义/状态码/统一响应/分页/幂等/限流/CORS | `tech-generate`, `task-executor`, `quick-dev` |
| `python_mysql_specification.md` | Python MySQL 规范：驱动选型/连接池/参数化查询/SQLAlchemy 2.0/事务边界/N+1/Alembic | `task-executor`, `quick-dev`, `tech-generate` |
| `python_redis_specification.md` | Python Redis 规范：redis-py/连接池/Key 命名/数据结构选型/Cache Aside/分布式锁/Pipeline/Lua | `task-executor`, `quick-dev`, `tech-generate` |
| `python_mq_specification.md` | Python MQ 规范：confluent-kafka/aiokafka/Producer 幂等/Consumer 手动 offset/重试与死信/落地表 | `task-executor`, `quick-dev`, `tech-generate` |
| `js_specification.md` | 前端 / JavaScript 开发规范 | `task-executor`, `quick-dev` |
| `node_specification.md` | Node.js 后端规范：清晰架构/不过度编程与抽象/中文注释/敏感操作日志/异步错误处理 | `task-executor`, `quick-dev`, `test-feedback` |
| `mysql_specification.md` | MySQL / Redis 数据访问与存储规范 | `tech-generate`, `task-executor` |
| `redis_specification.md` | Redis 开发规范：缓存与 DB 一致性/Key 与数据结构设计/分布式锁/落地表 SQL 与索引 | `task-executor`, `quick-dev`, `test-feedback`, `tech-generate` |
| `mq_specification.md` | MQ 消息队列规范：Topic 与消息设计/Producer 与 Consumer/幂等重试死信/落地表 SQL/事务消息 | `task-executor`, `quick-dev`, `test-feedback`, `tech-generate` |
| `logging_specification.md` | Java / Python / JavaScript 通用日志规范 | `task-executor`, `test-feedback`, `tech-review` |
| `ui_specification.md` | UI 文档生成与界面约束规范 | `prd-generate`, `tech-generate` |
| `research_specification.md` | 调研类文档产出规范 | `tech-research`, `prd-generate` |

> 本清单必须与 `specification/` 目录及 `sdd-install.js` 的 `SPECIFICATION_META` 保持一一对应（当前共 26 个规范文件）；新增规范文件时三处同步更新。

#### 3.2 复制执行逻辑

```
# 执行步骤:
1. 扫描 <项目根目录>/specification/ 目录下的所有 .md 文件
2. 逐个复制到 <项目根目录>/.aisdd/rules/ 目录
3. 校验复制后的文件数量与源目录一致
4. 为每个文档生成索引元数据（路径、描述、适用 Skill、加载时机）
5. 将这些条目写入 .aisdd/INDEX.md
6. 输出已复制的文件列表
```

**示例输出**：
```
📋 正在初始化规范文件...
   ✅ prd_specification.md → .aisdd/rules/
   ✅ tech_specification.md → .aisdd/rules/
   ✅ java_basic_specification.md → .aisdd/rules/
   ✅ java_logging_specification.md → .aisdd/rules/
   ✅ java_spring_specification.md → .aisdd/rules/
   ✅ java_springboot_specification.md → .aisdd/rules/
   ✅ java_webflux_specification.md → .aisdd/rules/
   ✅ java_concurrency_specification.md → .aisdd/rules/
   ✅ java_middleware_specification.md → .aisdd/rules/
   ✅ java_ai_constraints.md → .aisdd/rules/
   ✅ python_specification.md → .aisdd/rules/
   ✅ langgraph_specification.md → .aisdd/rules/
   ✅ flask_specification.md → .aisdd/rules/
   ✅ fastapi_specification.md → .aisdd/rules/
   ✅ http_restful_specification.md → .aisdd/rules/
   ✅ python_mysql_specification.md → .aisdd/rules/
   ✅ python_redis_specification.md → .aisdd/rules/
   ✅ python_mq_specification.md → .aisdd/rules/
   ✅ js_specification.md → .aisdd/rules/
   ✅ node_specification.md → .aisdd/rules/
   ✅ mysql_specification.md → .aisdd/rules/
   ✅ redis_specification.md → .aisdd/rules/
   ✅ mq_specification.md → .aisdd/rules/
   ✅ logging_specification.md → .aisdd/rules/
   ✅ ui_specification.md → .aisdd/rules/
   ✅ research_specification.md → .aisdd/rules/
📦 共计 26 个规范文件已写入 .aisdd/rules/
🗂️ 已同步生成 .aisdd/INDEX.md 文档索引条目
```

### 4. 初始化全局索引

创建初始的 `.aisdd/INDEX.md` 文件。该文件是后续 Skill 的**统一文档路由入口**，必须包含每个可加载文档的路径、用途描述、推荐加载 Skill、加载时机等信息。

#### 4.1 索引生成规则

- 后续 Skill 必须优先读取 `.aisdd/INDEX.md`，再决定按需加载哪些文档
- `.aisdd/INDEX.md` 负责全局文档路由；`.aisdd/knowledges/INDEX.md` 仅负责知识库内容索引
- 每个索引条目必须至少包含：`doc_id`、`path`、`category`、`description`、`recommended_skills`、`load_when`
- `description` 优先取源文档 YAML Frontmatter 中的 `description`；若源文档缺失，则在索引中补写一句用途说明
- 禁止只记录文件名不写描述，否则后续 Skill 无法按需判断是否加载

#### 4.2 `.aisdd/INDEX.md` 示例

> 下表为**节选**示例：实际生成的索引必须覆盖 3.1 清单中的全部 26 个规范文件，每个文件一条记录，且 `description` / `load_when` 不可留空。

```markdown
# .aisdd 全局文档索引

## 使用说明
- 本文件是后续 Skill 的首选加载入口
- 先查索引，再按需读取目标文档，避免一次性加载全部规则文档
- `.aisdd/knowledges/INDEX.md` 是知识库子索引，聚焦业务与技术知识，不替代本文件

## 文档索引
| doc_id | path | category | description | recommended_skills | load_when |
|--------|------|----------|-------------|--------------------|-----------|
| rule-prd | `.aisdd/rules/prd_specification.md` | rule | PRD 结构、字段、版本与评审规范 | `prd-generate`, `prd-review` | 生成或评审需求文档时 |
| rule-tech | `.aisdd/rules/tech_specification.md` | rule | 技术设计文档结构与内容规范 | `tech-generate`, `tech-review`, `task-planner` | 编写或评审技术方案时 |
| rule-java-basic | `.aisdd/rules/java_basic_specification.md` | rule | Java 基础规范：命名/集合/异常/类型/变量/方法/类/注释（并发细则见 rule-java-concurrency） | `task-executor`, `quick-dev`, `test-feedback` | 编写 Java 代码时（基础语法与编码规范） |
| rule-java-logging | `.aisdd/rules/java_logging_specification.md` | rule | Java 日志打印规范：日志级别/核心模块/敏感操作/格式与脱敏 | `task-executor`, `quick-dev`, `test-feedback`, `tech-review` | 编写 Java 代码涉及日志打印时 |
| rule-java-spring | `.aisdd/rules/java_spring_specification.md` | rule | Spring/Spring MVC 规范：DI/事务/控制器/拦截器/配置 | `task-executor`, `quick-dev`, `tech-generate`, `tech-review` | 编写 Spring/Spring MVC 代码时 |
| rule-java-springboot | `.aisdd/rules/java_springboot_specification.md` | rule | Spring Boot 工程规范：依赖治理/配置与密钥/Bean 与循环依赖/Web 层 Controller 精简与统一响应/数据层与事务/Actuator 与探针/优雅停机/超时与熔断重试/测试分层/安全/容器化 | `task-executor`, `quick-dev`, `tech-generate`, `tech-review` | 项目为 Spring Boot 或编写 Boot 配置与运行时治理代码时 |
| rule-java-webflux | `.aisdd/rules/java_webflux_specification.md` | rule | Spring WebFlux 响应式规范：选型判定/禁止阻塞事件循环/Scheduler 与 boundedElastic/背压/错误处理/Reactor Context/R2DBC/StepVerifier | `task-executor`, `quick-dev`, `tech-generate`, `tech-review` | 使用 Spring WebFlux / Reactor 编写响应式代码时 |
| rule-java-concurrency | `.aisdd/rules/java_concurrency_specification.md` | rule | Java 并发与线程池规范：线程池七参数与提交顺序/有界队列与选型表/拒绝策略/优雅停机/CompletableFuture/锁与并发容器/ThreadLocal 与 MDC 传播/虚拟线程 | `task-executor`, `quick-dev`, `tech-generate`, `tech-review`, `test-feedback` | 编写 Java 并发、线程池、队列或异步任务代码时 |
| rule-java-middleware | `.aisdd/rules/java_middleware_specification.md` | rule | Spring 集成中间件规范：Redis/MyBatis/Kafka/HTTP | `task-executor`, `quick-dev`, `tech-generate` | 编写 Java 代码涉及 Redis/MyBatis/Kafka/HTTP 调用时 |
| rule-java-ai | `.aisdd/rules/java_ai_constraints.md` | rule | AI Agent 代码生成核心约束：TODO伪代码/禁止过度编程/代码清洁/通用性 | `task-executor`, `quick-dev`, `task-planner`, `prd-generate` | AI 生成 Java 代码时（最高优先级约束） |
| rule-python | `.aisdd/rules/python_specification.md` | rule | Python 代码实现、`.venv`、日志、运行与测试规范 | `task-executor`, `quick-dev`, `test-feedback` | 项目语言为 Python 或修改 Python 代码时 |
| rule-logging | `.aisdd/rules/logging_specification.md` | rule | 通用日志设计、日志级别与敏感信息约束 | `task-executor`, `test-feedback`, `tech-review` | 涉及日志实现或问题排查时 |
| constitution | `.aisdd/Constitution.md` | governance | 项目最高约束文档 | `all` | 任何设计、开发、评审任务开始前 |
| project-config | `.aisdd/config.md` | config | 项目基础配置与 Pipeline 参数 | `all` | 需要读取项目配置时 |
| knowledge-index | `.aisdd/knowledges/INDEX.md` | knowledge-index | 知识库子索引，定位业务/技术知识文档 | `knowledge-init`, `tech-research`, `cause-review` | 需要追溯业务背景或技术知识时 |
```

### 5. 生成默认配置文件

创建 `config.md` 文件，内容如下：

```markdown
# 项目配置

## 基本信息
- **项目名称**: （待用户填写）
- **编程语言**: Go / Java / Python / TypeScript 等（待用户填写）
- **开发框架**: Gin / Spring Boot / FastAPI / React 等（待用户填写）

## 评审配置
- **评审通过阈值**: 8.0
- **React 最大循环次数**: 5
- **子 Agent 模式**: isolated / mock

## Pipeline 配置
- **跳过的 Skill**: []
```

### 6. 初始化知识库子索引

创建初始的 `.aisdd/knowledges/INDEX.md` 文件：

```markdown
# 知识库索引

## 版本信息
- **版本**: 1.0
- **创建时间**: （自动填充）
- **最后更新**: （自动填充）

## 全局上下文
- **语言**: null
- **框架**: null
- **领域术语**: []

## 文档列表
[]

## 代码块列表
[]
```

### 7. 触发 Constitution 生成

初始化完成后，**立即自动触发 constitution skill**，为项目生成宪法文档。

- 如果是**新项目**（无代码库），进入新项目模式，通过多轮提问收集项目信息。
- 如果是**已有项目**（代码库存在），进入已有项目模式，自动分析代码库生成宪法草案。

> **注意**：若用户希望跳过宪法生成，可在 `config.md` 中设置 `skip_constitution: true`。
> 但强烈建议不要跳过——没有宪法的项目，AI Agent 将缺乏方向约束。

### 8. 完成提示

输出提示信息：
```
✅ 初始化完成！

请完成以下配置：
1. 检查 `.aisdd/INDEX.md` 中的文档索引、描述和推荐加载 Skill 是否完整
2. 编辑 `.aisdd/config.md` 填写项目基本信息
3. 确认或完善 `.aisdd/Constitution.md` 项目宪法
4. 将现有的业务文档放入 `.aisdd/knowledges/business/` 目录
5. 运行 knowledge-init skill 构建知识库

目录结构：
.aisdd/
├── INDEX.md           # 全局文档索引入口 ⭐
├── rules/             # 从 specification/ 复制的规范模板
├── knowledges/        # 知识库与知识子索引
├── workspaces/        # 工作区
├── config.md          # 配置文件
└── Constitution.md    # 项目宪法
```

## 输出产物

| 产物类型 | 路径 | 说明 |
|---------|------|------|
| 目录结构 | `.aisdd/` | 完整的 SDD/TDD 工作目录 |
| 全局索引 | `.aisdd/INDEX.md` | 后续 Skill 选择加载文档的统一入口 |
| 规范模板 | `.aisdd/rules/*.md` | 从 `specification/` 复制的 26 个规范文件 |
| 配置文件 | `.aisdd/config.md` | 项目级配置（待填写） |
| 知识库子索引 | `.aisdd/knowledges/INDEX.md` | 知识库内容索引 |
| 项目宪法 | `.aisdd/Constitution.md` | 项目最高约束文档（由 constitution skill 生成） |

## 注意事项

1. **幂等性**：重复执行 `init` 命令不会覆盖已有配置，保护用户已修改的内容。
2. **索引优先**：后续 Skill 必须先读取 `.aisdd/INDEX.md`，再按需加载目标文档，避免无差别读取全部文档。
3. **路径规范**：所有路径均相对于项目根目录，确保跨平台兼容性。
4. **规范来源**：规范文件来自项目根目录 `specification/`，复制后统一沉淀在 `.aisdd/rules/`。
5. **描述必填**：`.aisdd/INDEX.md` 中每个文档条目都必须包含用途描述，确保后续 Skill 能正确路由。
6. **Git 忽略**：建议在 `.gitignore` 中添加 `.aisdd/workspaces/` 以排除临时工作区。
7. **按 Agent 初始化**：`init <agent>`（位置参数）只安装 skill 集合，不创建 `.aisdd/` 脚手架；完整初始化需执行 `ai-sdd init`（不带 agent 名）。

## 相关 Skill

- **自动触发**：[constitution](../constitution/SKILL.md) - 初始化后立即触发，生成项目宪法
- **后续 Skill**：[knowledge-init](../knowledge-init/SKILL.md) - 初始化后应立即执行知识库构建并维护 `.aisdd/knowledges/INDEX.md`
- **索引依赖**：所有后续 Skill 均应优先参考 `.aisdd/INDEX.md` 判断需要加载的文档，再结合 `config.md` 与 `Constitution.md` 执行任务
