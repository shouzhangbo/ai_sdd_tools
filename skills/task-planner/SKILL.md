---
skillId: task-planner
name: 任务拆分与执行计划
version: 3.2.0
description: 使用实现映射文档将锁定设计拆分为极细粒度、低依赖、可并行、可断点续跑的任务清单。每个任务精确关联 IM-xxx、文档切片和代码证据，支持测试驱动开发。
trigger:
  - implementation-map.md 校验通过后自动触发
dependencies:
  - tech-review
  - implementation-map
  - knowledge-init
  - constitution
output:
  - .aisdd/workspaces/session_xxx/task_manifest.json
  - .aisdd/workspaces/session_xxx/task_state.json (运行时状态,支持断点续跑)
  - .aisdd/workspaces/session_xxx/test_results_summary.json (单测执行结果汇总)
tags: [task-planning, decomposition, dag, parallel, checkpoint, context-minimization, test-driven, sota-model]
---

# 任务拆分与执行计划 Skill

## 概述

任务拆分与执行计划 Skill 是 **V3.2 架构的核心**。它以已通过校验的 `implementation-map.md` 为主输入，将锁定设计拆分为**极细粒度的、低依赖的、可并行执行的、可断点续跑的**任务清单。

> 技术设计回答“系统如何设计”；实现映射回答“本次具体改哪些代码、规则如何落地”；任务规划只负责把 `IM-xxx` 变成可执行任务。不得在任务规划阶段凭空新增文件、外部依赖或业务分支。

> **v3.0 核心升级**:
> 1. **高级SOTA模型强制使用**: 任务拆分和Plan生成阶段必须使用Claude Opus/GPT-4o等高级模型,确保拆分质量
> 2. **超细粒度拆分**: 将任务拆分到函数级别,最大化并行度,单个任务预期执行时间≤10分钟
> 3. **测试驱动开发(TDD)**: 代码生成任务必须同步生成单元测试,并在生成后立即执行测试,将结果汇总
> 4. **断点续跑(Checkpoint & Resume)**: 任务中断后可从断点恢复,无需重跑已完成任务
> 5. **精准上下文(Precise Context)**: 每个任务只关联自己需要的文档切片,而非整个文档
> 6. **幂等性保证**: 每个任务可安全重复执行

## 核心原则

### 1. 原子化任务 ⭐ v3.0 增强

每个任务仅做**一件事**,粒度控制在函数级别:
- 创建一个枚举定义
- 定义一个DTO结构体
- 实现一个 Repo 接口的单个方法
- 实现一个 Service 方法的单个场景分支
- 写一个单测用例
- 添加一个配置项

**粒度标准**:
- 预估执行时间: ≤10分钟
- 代码行数: ≤50行(不含测试)
- 单元测试: 每个实现任务必须配套生成单测 ⭐ **强制约束，不可跳过**

> **单测强制约束**：任务拆分阶段，每个 `type` 为 `implementation` / `definition` / `feature` 的任务，**必须**在其 `test_generation` 字段中定义配套单测文件路径和测试用例列表。
> - 单测文件路径（`test_file`）与实现文件同目录，命名规则：`{impl_file}_test.{ext}` 或 `{impl_file}.test.{ext}`
> - 测试用例列表（`test_cases`）必须覆盖所有 `must_handle_scenarios` 中列出的场景
> - `coverage_target` 最低不得低于 0.80
> - 单测执行完成后，结果必须上报到 `.aisdd/workspaces/session_xxx/test_report.md`
> - **任何缺少 `test_generation` 定义的实现类任务，视为不合格任务，Phase 4 检查时将报错阻塞**

### 2. 低依赖设计

任务之间尽量无直接依赖,或仅依赖**稳定的接口定义**:
- 优先拆分接口定义任务(常量、Proto 文件)
- 依赖稳定的抽象,而非不稳定的具体实现

### 3. 并行友好 ⭐ v3.0 增强

最大化可并行执行的任务数量:
- 独立任务可同时执行
- 通过依赖拓扑排序构建执行 DAG
- **粒度细化**: 将中等复杂度任务拆分为多个可并行的子任务
- **无锁设计**: 任务间避免共享可变状态,依赖只读接口

**并行度目标**: L0和L1层至少60%的任务可并行执行

### 4. 断点可恢复 ⭐ v2.0 核心

每个任务执行后立即持久化状态,确保中断后可以恢复:

```mermaid
stateDiagram-v2
    [*] --> pending: 任务创建
    pending --> in_progress: 开始执行
    in_progress --> success: 验证通过 → 写入checkpoint
    in_progress --> failed: 验证失败
    failed --> retry_pending: 未达最大重试次数
    retry_pending --> in_progress: 从断点恢复
    failed --> [*]: 达到最大重试次数 → 需人工介入
    success --> skipped: 恢复时发现已完成
    skipped --> [*]
    
    note right of success
        checkpoint 已写入
        中断后可直接跳过
    end note
    
    note right of retry_pending
        保留上次失败信息
        下次执行时可参考
    end note
```

### 5. 上下文最小化 ⭐ v2.0 核心

每个任务的上下文必须是**最小必要集合**,通过以下策略控制 Token 消耗:

| 策略 | 说明 | 效果 |
|------|------|------|
| 文档切片 | 不加载整个文档,只加载相关章节 | 减少60-80%的无效上下文 |
| 入口级关联 | 按 EP-ID 关联技术设计的入口章节 | T07只看EP-001的内容 |
| PRD 精准映射 | 只加载任务直接关联的 PRD 需求条目 | T01不需要FR-003~FR-010 |
| 代码块按需 | 只加载被修改/参考的具体文件 | 不加载整个项目 |
| 实现映射优先 | 每个编码任务引用 IM-xxx 的代码目标、规则与测试 | 不再从宏观设计猜代码落点 |

## 执行流程

### Phase 0: Constitution 合规检查（前置强制步骤）

> ⚠️ **此步骤是强制前置步骤，不可跳过。** 任务拆分直接决定了编码实现的方向，如果任务方向违反宪法约束，所有后续编码工作都将无效。

#### 0.1 检查 Constitution.md 是否存在

```yaml
检查路径: .aisdd/Constitution.md
如果不存在:
  - 停止执行
  - 输出错误: "❌ 未找到项目宪法文档 (.aisdd/Constitution.md)。请先执行 constitution skill 生成项目宪法后再继续。"
  - 终止当前 Skill
```

#### 0.2 加载宪法并进行任务边界核查

读取 `.aisdd/Constitution.md`，在拆分任务之前，对技术设计文档的实现范围进行宪法边界核查：

```
宪法合规核查（任务拆分前）:
□ 待拆分的技术设计文档是否经过宪法合规确认（tech-review 已通过）？
□ 技术实现中涉及的技术选型是否在宪法第二章技术栈锁定范围内？
□ 拆分出的任务是否会触及宪法第一章 OUT OF SCOPE 中的禁止功能？
□ 任务实现路径是否遵守宪法第二章的架构约束规则（如分层禁止跨层调用）？
□ 涉及外部系统的任务是否符合宪法第四章的外部交互规范？
□ 代码实现要求是否符合宪法第五章的工程规范宪法？
□ 是否有任务隐含了宪法第三章业务规则宪法中禁止的业务逻辑？
```

**如发现任何违规，停止任务拆分并报告：**

```
⚠️ 宪法冲突检测（任务拆分阶段）

【冲突描述】
当前任务: 任务拆分
冲突条款: Constitution.md 第 [X] 章 [X.X] 节 "[条款名]"
冲突内容: [详细描述技术设计中的哪个部分违反了宪法哪条约束]

【影响范围】
受影响的技术设计条目: [列出]
如继续拆分任务将导致: [描述后果]

【选项】
A. 回退到 tech-generate，调整技术设计方案
B. 启动宪法修订程序（修改 Constitution.md，需人工确认）
C. 确认此为已知豁免项（需提供充分理由）

⛔ 等待人工决策后继续。严禁绕过宪法约束进行任务拆分。
```

> **只有通过全部核查项（或人工明确豁免），才可进入 Phase 0.3。**

#### 0.3 Git 前置检查与分支创建 ⭐

> **本阶段为硬性门禁**：必须满足"存在 .git 目录 + 已配置远程仓库 origin"，否则**停止执行**。校验规则统一参考 [git-opt](../git-opt/SKILL.md) 的"Git 强制前置校验"。

在开始任务拆分之前，必须执行以下 Git 操作：

```bash
# ========== Git 强制前置校验（不通过立即停止） ==========
# 校验 1: 必须是 Git 仓库
if ! git rev-parse --git-dir > /dev/null 2>&1; then
  echo "❌ 停止: 当前目录不是 Git 仓库（缺少 .git）"
  echo "   解决: 在项目根目录执行 git init 并配置远程仓库后，重新执行本流程"
  exit 1
fi

# 校验 2: 必须有远程仓库地址（origin）
if ! git remote -v | grep -qE '^origin[[:space:]]+.*\(push\)'; then
  echo "❌ 停止: 未配置远程仓库地址"
  echo "   解决: 执行 git remote add origin <仓库地址> 后，重新执行本流程"
  exit 1
fi
echo "✅ Git 强制校验通过"

# 检查当前分支状态
CURRENT_BRANCH=$(git branch --show-current)
if [ "$CURRENT_BRANCH" = "master" ] || [ "$CURRENT_BRANCH" = "main" ]; then
  echo "⚠️ 警告: 当前在 master/main 分支，需要创建开发分支"
  
  # 从 tech_design_final.lock.md 提取需求ID
  REQUIREMENT_ID=$(grep -o 'REQ-[0-9]*' .aisdd/workspaces/session_xxx/tech_design_final.lock.md | head -1)
  if [ -z "$REQUIREMENT_ID" ]; then
    REQUIREMENT_ID=$(date +%Y%m%d)
  fi
  
  BRANCH_NAME="feature/$REQUIREMENT_ID-implementation"
  git checkout -b "$BRANCH_NAME"
  git push -u origin "$BRANCH_NAME"
  echo "✅ 已创建并切换到开发分支: $BRANCH_NAME"
else
  echo "✅ 当前已在开发分支: $CURRENT_BRANCH"
fi

# 确保分支已推送到远程
git push -u origin $(git branch --show-current) 2>/dev/null || true
```

> **注意**: 任务拆分和执行必须在非 master/main 分支上进行。

---

### Phase 1: 输入分析与预处理

#### 1.1 加载必要输入(最小集) ⭐ 自动检测最新版本

**文档版本自动检测机制：**

```python
def load_latest_documents(workspace: str):
    """
    自动检测并加载最新版本的文档
    """
    # 1. 检测最新版本的技术设计文档
    tech_versions_file = f"{workspace}/tech_design_versions.json"
    if os.path.exists(tech_versions_file):
        with open(tech_versions_file, 'r') as f:
            tech_info = json.load(f)
        latest_tech_ver = tech_info['latest_version']
        tech_design_file = f"{workspace}/tech-design_v{latest_tech_ver}.md"
        print(f"✅ 检测到技术设计 V{latest_tech_ver}: tech-design_v{latest_tech_ver}.md")
    else:
        # 兼容旧版本
        tech_design_file = f"{workspace}/tech-design.md"
        print(f"ℹ️ 使用默认技术设计: tech-design.md")

    # 2. 检测最新版本的 PRD
    prd_versions_file = f"{workspace}/prd_versions.json"
    if os.path.exists(prd_versions_file):
        with open(prd_versions_file, 'r') as f:
            prd_info = json.load(f)
        latest_prd_ver = prd_info['latest_version']
        prd_file = f"{workspace}/prd_v{latest_prd_ver}.md"
        print(f"✅ 检测到 PRD V{latest_prd_ver}: prd_v{latest_prd_ver}.md")
    else:
        prd_file = f"{workspace}/prd.md"
        print(f"ℹ️ 使用默认 PRD: prd.md")

    return tech_design_file, prd_file

# 使用示例
tech_file, prd_file = load_latest_documents(".aisdd/workspaces/session_xxx")
```

**主 Agent 加载列表 (Phase 1 仅加载这些)：**

```yaml
主 Agent 加载列表 (Phase 1 仅加载这些):
  必须加载:
    - .aisdd/workspaces/session_xxx/implementation-map.md（必须已由 implementation-map-check 校验为 implementation_ready）
    - 自动检测最新版本的技术设计文档:
        - 检查 tech_design_versions.json 获取最新版本
        - 如存在 V2/V3，加载 tech-design_v{N}.md
        - 如不存在，回退到 tech-design.md
    - .aisdd/knowledges/INDEX.md (全局上下文)
    - .aisdd/Constitution.md (宪法约束，已在 Phase 0 完成合规核查，拆分时持续参考)
  可选加载:
    - 自动检测最新版本的 PRD:
        - 检查 prd_versions.json 获取最新版本
        - 如存在 V2/V3，加载 prd_v{N}.md
        - 如不存在，回退到 prd.md
        - 仅在需要追溯需求来源时按需读取特定章节
  
  明确不加载:
    - 具体源代码文件 (由子Agent按需加载)
    - 完整的知识库文档 (只读INDEX)
```

**版本不匹配警告：**

```python
# 检查 PRD 和技术设计版本是否匹配
def check_version_compatibility(prd_version: int, tech_version: int):
    if prd_version != tech_version:
        print(f"⚠️ 警告: PRD V{prd_version} 与技术设计 V{tech_version} 版本不匹配")
        print(f"   建议: 同步升级到相同版本以避免不一致")
        print(f"   选项:")
        print(f"     1. 重新生成技术设计 V{prd_version} 以匹配 PRD")
        print(f"     2. 继续使用当前版本（可能存在不一致风险）")
```

#### 1.2 解析技术设计的入口和章节结构

从 `tech_design_final.lock.md` 中提取:

```markdown
## 从技术设计中解析出的结构

### 入口清单 (来自第N章)
EP-001: POST /api/v1/orders/{orderId}/refund (HTTP)
EP-002: GET /api/v1/refunds/{refundId} (HTTP)  
EP-003: Consumer: order.refund.result.notification (MQ)
EP-004: Job: RefundTimeoutAutoCloseJob (Cron)

### 数据模型 (来自DDL章节)
- refund_records 表 (字段: id, order_id, user_id, amount, status, ...)
- evidence_images 表 (如有)

### 业务实体映射 (来自M章)
- "退款单" ↔ RefundRecord ↔ refund_records
- "订单" ↔ Order ↔ orders
```

### Phase 2: 任务拆分 ⭐ 必须使用高级SOTA模型

> **重要**: 此阶段必须使用Claude Opus、GPT-4o或同等级别的高级模型进行任务拆分和Plan生成。禁止使用快速/轻量级模型。

#### 2.0 SOTA模型调用规范

```yaml
模型要求:
  任务拆分阶段:
    模型: claude-opus-4 | gpt-4o | gemini-2.0-flash-thinking-exp
    温度: 0.3  # 较低温度保证一致性
    最大Token: 16000  # 允许深度推理
    必须启用: 思维链(Chain-of-Thought)
    
  Plan生成阶段:
    模型: claude-opus-4 | gpt-4o
    温度: 0.2  # 更低温度保证JSON格式正确
    最大Token: 32000  # 大型项目可能需要更多输出
    输出格式: JSON (强制验证)

调用时机:
  - 解析技术设计文档结构
  - 识别入口点和数据模型
  - 拆分任务并确定依赖关系
  - 生成精准上下文定义
  - 创建checkpoint检查项
```

#### 2.1 按层次 + 入口 + 函数 三维拆分 ⭐ v3.0 增强

```mermaid
flowchart TD
    subgraph "L0: 基础设施 (无依赖,全并行)"
        T01["T01: 定义退款状态枚举"]
        T02["T02: 定义错误码常量"]
        T03["T03: 定义退款请求DTO"]
        T04["T04: 定义退款响应DTO"]
        T05["T05: 定义退款查询请求DTO"]
        T06["T06: 定义退款查询响应DTO"]
    end
    
    subgraph "L1: 数据层 (依赖L0)"
        T07["T07: 执行DDL - 创建refund_records表"]
        T08["T08: 定义RefundRecord Model"]
        T09["T09: 实现RefundRepo.Create方法"]
        T10["T10: 实现RefundRepo.GetByID方法"]
        T11["T11: 实现RefundRepo.UpdateStatus方法"]
        T12["T12: 实现RefundRepo.FindByOrderID方法"]
    end
    
    subgraph "L2: 业务层 - 按入口+场景拆分 ⭐ v3.0"
        T13["T13: 实现CreateRefund-正常流程<br/>关联: EP-001"]
        T14["T14: 实现CreateRefund-异常校验<br/>关联: EP-001"]
        T15["T15: 实现GetRefundByID<br/>关联: EP-002"]
        T16["T16: 实现HandleRefundResult<br/>关联: EP-003"]
        T17["T17: 实现TimeoutClose<br/>关联: EP-004"]
    end
    
    subgraph "L3: 接口层 - 按入口拆分 ⭐"
        T18["T18: 实现RefundHandler.POST<br/>关联: EP-001"]
        T19["T19: 实现RefundQueryHandler.GET<br/>关联: EP-002"]
        T20["T20: 实现RefundResultConsumer<br/>关联: EP-003"]
        T21["T21: 实现TimeoutCloseJob<br/>关联: EP-004"]
    end
    
    subgraph "L4: 测试生成与执行 ⭐ v3.0 核心"
        T22["T22: 生成T01-T06单元测试"]
        T23["T23: 生成T09-T12单元测试"]
        T24["T24: 生成T13-T14单元测试"]
        T25["T25: 生成T15-T17单元测试"]
        T26["T26: 生成T18-T21单元测试"]
        T27["T27: 执行所有单测并汇总结果"]
    end
    
    T01 --> T04
    T03 --> T05
    T04 --> T05
    T05 --> T06
    T02 --> T07
    T02 --> T08
    T02 --> T09
    T02 --> T10
    T03 --> T11
    T03 --> T12
    T03 --> T13
    T03 --> T14
    T06 --> T07
    T06 --> T08
    T06 --> T09
    T06 --> T10
    T07 --> T11
    T08 --> T12
    T09 --> T13
    T10 --> T14
    T07 --> T15
    T08 --> T15
    T11 --> T16
    T12 --> T16
    T13 --> T16
    T14 --> T16
```

> **关键变化**:
> - v1.0: 按功能模块拆分(一个Service包含所有入口的逻辑)
> - v2.0: 按入口拆分业务层和接口层,每个入口对应独立的Task
> - v3.0: **按入口+场景拆分到函数级别**,每个实现任务粒度≤50行代码,最大化并行度

#### 2.2.5 规范依赖自动检测 ⭐

在生成任务时，根据任务类型和语言自动检测并附加所需的规范文档：

```python
def detect_required_specifications(task_type: str, language: str, task_description: str) -> list:
    """
    根据任务特征自动检测需要的规范文档
    """
    specs = []

    # 1. 语言规范（所有实现类任务都需要）
    language_spec_map = {
        "java": ["specification/java_basic_specification.md", "specification/java_ai_constraints.md"],
        "python": ["specification/python_specification.md"],
        "node": ["specification/node_specification.md"],
        "javascript": ["specification/js_specification.md"]
    }

    if language in language_spec_map and task_type in ["implementation", "definition", "feature"]:
        for spec_path in language_spec_map[language]:
            specs.append({
                "name": f"{language.upper()} 开发规范",
                "path": spec_path,
                "reason": f"{task_type} 类型任务需要遵循 {language} 编码规范"
            })

    # Java 额外规范：日志、Spring/Spring Boot、并发、WebFlux 与中间件（Redis/Kafka/MyBatis）
    if language == "java" and task_type in ["implementation", "definition", "feature"]:
        specs.append({"name": "Java 日志打印规范", "path": "specification/java_logging_specification.md", "reason": "Java 实现类任务需要遵循日志打印规范"})
        specs.append({"name": "Spring 开发规范", "path": "specification/java_spring_specification.md", "reason": "Java 实现类任务需要遵循 Spring 框架规范"})
        specs.append({"name": "Spring Boot 工程规范", "path": "specification/java_springboot_specification.md", "reason": "Spring Boot 项目需要遵循配置绑定、数据层事务、Actuator、优雅停机与外部调用容错规范"})
        specs.append({"name": "Java 中间件集成规范", "path": "specification/java_middleware_specification.md", "reason": "Java 实现类任务涉及 Redis/Kafka/MyBatis 时遵循中间件集成规范"})
        # 按任务特征追加：并发/异步 → 并发规范；响应式 → WebFlux 规范
        if any(kw in task_description for kw in ["线程池", "并发", "异步", "队列", "BlockingQueue", "CompletableFuture", "虚拟线程", "并行"]):
            specs.append({"name": "Java 并发与线程池规范", "path": "specification/java_concurrency_specification.md", "reason": "任务涉及线程池/队列/异步编排，必须遵循并发专项规范"})
        if any(kw in task_description for kw in ["WebFlux", "Reactor", "响应式", "Mono", "Flux", "R2DBC", "背压"]):
            specs.append({"name": "Spring WebFlux 响应式规范", "path": "specification/java_webflux_specification.md", "reason": "任务为响应式实现，必须遵循非阻塞与背压/错误处理规范"})

    # 2. 数据库规范
    if task_type == "database" or "数据库" in task_description or "DDL" in task_description:
        specs.append({
            "name": "MySQL 开发规范",
            "path": "specification/mysql_specification.md",
            "sections": ["二、表设计规范", "三、索引设计", "四、SQL 编写规范"],
            "reason": "数据库相关任务需要遵循表设计和索引规范"
        })

    # 2.1 Redis 规范（任务涉及缓存/Redis/分布式锁时）
    if any(kw in task_description.lower() for kw in ["redis", "缓存", "cache", "分布式锁", "排行榜", "zset", "限流"]):
        specs.append({
            "name": "Redis 开发规范",
            "path": "specification/redis_specification.md",
            "reason": "任务涉及 Redis/缓存/分布式锁，需要遵循 Redis 开发、一致性、索引设计与落地表 SQL 规范"
        })

    # 2.2 MQ 规范（任务涉及消息队列/Kafka/RocketMQ/RabbitMQ 时）
    if any(kw in task_description.lower() for kw in ["kafka", "rocketmq", "rabbitmq", "消息", "mq", "producer", "consumer", "topic", "死信", "幂等消费"]):
        specs.append({
            "name": "MQ 开发规范",
            "path": "specification/mq_specification.md",
            "reason": "任务涉及消息队列，需要遵循 MQ 开发、幂等重试死信、落地表 SQL 与索引设计规范"
        })

    # 3. 日志规范（涉及业务逻辑的都需要）
    if task_type in ["implementation", "feature", "service"]:
        specs.append({
            "name": "日志规范",
            "path": "specification/logging_specification.md",
            "sections": ["二、日志内容规范", "三、异常日志规范"],
            "reason": "业务逻辑需要记录日志和异常"
        })

    # 4. API/接口规范
    if "api" in task_description.lower() or "接口" in task_description or "handler" in task_description.lower():
        specs.append({
            "name": "技术设计规范",
            "path": "specification/tech_specification.md",
            "sections": ["API 设计规范", "接口契约规范"],
            "reason": "API 实现需要遵循接口设计规范"
        })

    return specs
```

#### 2.3 每个任务的精准上下文定义 ⭐ v2.0 核心

这是 v2.0 最核心的创新——**不再给整个文档,而是给精确的文档切片**:

```json
{
  "task_id": "T07",
  "title": "实现发起退款业务逻辑",
  "type": "implementation",
  "layer": "business",
  "entry_point_id": "EP-001",
  "dependency_ids": ["T02", "T03", "T06"],
  
  "precise_context": {
    "description": "实现 RefundService.CreateRefund() 方法,处理用户发起退款的完整业务逻辑",
    
    "doc_slices": [
      {
        "source": "implementation-map.md",
        "sections": ["IM-REFUND-001"],
        "reason": "代码落点、规则控制流、技术约束与测试边界是该任务的直接实现规格"
      },
      {
        "source": "tech_design_final.lock.md",
        "sections": ["N.2.1 (EP-001详细定义)", "M.2 (数据变换追踪)", "M.3 (状态机)", "5.3 时序图(EP-001部分)"],
        "reason": "T07只需关注EP-001入口相关的技术细节,不需要EP-002~EP-004的内容"
      },
      {
        "source": "prd_final.lock.md",
        "sections": ["FR-001 (发起退款)", "FR-002 (填写原因金额)", "FR-007 (时效规则)"],
        "reason": "T07只需要这3个需求条目,不需要FR-003~FR-010(通知/审核/回调等)"
      }
    ],
    
    "code_references": [
      {
        "path": "internal/order/service/order_service.go",
        "focus": "CreateOrder方法签名和调用模式",
        "reason": "参考现有Service的实现风格"
      },
      {
        "path": "internal/order/model/order.go",
        "focus": "Order结构体定义",
        "reason": "了解订单模型以便查询"
      }
    ],
    
    "knowledge_snippets": [
      {
        "uuid": "kb-tech-code-order-refund-001",
        "reason": "现有的退款相关代码块(如果有)"
      }
    ],
    
    "rules": ["coding-standards", "service-pattern", "error-handling"],
    
    "output_constraints": {
      "files": ["internal/refund/service/refund_service.go"],
      "must_implement": ["CreateRefund(ctx, req) (*RefundRecord, error)"],
      "must_handle_scenarios": [
        "正常退款流程",
        "订单不存在",
        "非订单所有者",
        "订单状态不允许退款",
        "超过退款时效",
        "退款金额超过实付金额",
        "已有进行中的退款(幂等)"
      ]
    }
  },
  
  "test_generation": {
    "enabled": true,                                    // ⭐ 实现类任务必须为 true，禁止设为 false
    "test_file": "internal/refund/service/refund_service_test.go",
    "test_cases": [
      "TestCreateRefund_Normal",
      "TestCreateRefund_OrderNotFound",
      "TestCreateRefund_NotOwner",
      "TestCreateRefund_InvalidStatus",
      "TestCreateRefund_Timeout",
      "TestCreateRefund_AmountExceeded",
      "TestCreateRefund_Idempotent"
    ],
    "coverage_target": 0.85,                            // 最低不得低于 0.80
    "report_path": ".aisdd/workspaces/session_xxx/test_report.md"  // ⭐ 单测结果必须上报到此文件
  },

  "specifications": {
    "language": "java",
    "required_specs": [
      {
"name": "Java 基础规范",
"path": "specification/java_basic_specification.md",
"reason": "Service 层需要遵循 Java 编码规范和异常处理"
      },
      {
        "name": "日志规范",
        "path": "specification/logging_specification.md",
        "sections": ["二、日志内容规范", "三、异常日志规范"],
        "reason": "Service 层需要记录业务操作日志和异常日志"
      }
    ]
  },

  "checkpoint": {
    "enabled": true,
    "check_items": [
      {"type": "file_exists", "path": "internal/refund/service/refund_service.go"},
      {"type": "function_exists", "signature": "func (*RefundService) CreateRefund(context.Context, *RefundRequest) (*RefundRecord, error)"},
      {"type": "file_exists", "path": "internal/refund/service/refund_service_test.go"},
      {"type": "test_passes", "path": "internal/refund/service/refund_service_test.go"},
      {"type": "coverage_threshold", "path": "internal/refund/service/refund_service.go", "threshold": 0.85}
    ]
  }
}
```

**对比:v1.0 vs v2.0 的上下文加载差异**

| 维度 | v1.0 (粗粒度) | v2.0 (精准切片) |
|------|---------------|------------------|
| 技术设计文档 | 加载整个 `tech_design_final.lock.md` (~1000行) | 只加载 EP-001 相关的 ~150 行切片 |
| PRD 文档 | 加载整个 `prd_final.lock.md` 或不加载 | 只加载 FR-001/FR-002/FR-007 共 ~80 行 |
| 参考代码 | 加载整个文件 | 只关注特定函数/结构体 |
| Token 消耗估算 | ~15K tokens/task | ~3-5K tokens/task (**节省70%+**) |
| 上下文噪声 | 高(大量无关内容干扰) | 低(全部是强相关信息) |

#### 2.3 文档切片规范

`doc_slices` 字段的标准格式:

```markdown
## 文档切片 (Doc Slice) 规范

### 格式
```json
{
  "source": "文档路径或ID",
  "sections": ["章节编号/标题列表"],
  "reason": "为什么需要这个切片"
}
```

### 切片粒度原则
1. **按入口切片**: 技术设计文档按 EP-ID 切片(最常用)
2. **按需求条目切片**: PRD 文档按 FR-ID 切片
3. **按数据表切片**: DDL 和 Model 设计按表名切片
4. **禁止**: 加载整个文档作为单个切片

### 切片示例
```json
// ✅ 好的切片: 精确到具体章节
{"source": "tech_design_final.lock.md", "sections": ["N.2.1 EP-001详细定义", "6.2.1 EP-001时序图"]}

// ❌ 差的切片: 加载整个文档
{"source": "tech_design_final.lock.md", "sections": ["全文"]}

// ✅ 好的切片: 精确到需求条目
{"source": "prd_final.lock.md", "sections": ["FR-001", "FR-002"]}

// ❌ 差的切片: 范围过大
{"source": "prd_final.lock.md", "sections": ["第3章 功能需求"]}
```
```

### Phase 3: 依赖分析与 DAG 构建

构建任务依赖图(DAG):

```mermaid
graph TD
    T01[T01: 枚举] --> T07[T07: DDL]
    T02[T02: 错误码] --> T13[T13: CreateRefund正常]
    T02 --> T14[T14: CreateRefund异常]
    T03[T03: 退款请求DTO] --> T09[T09: Repo.Create]
    T03 --> T18[T18: Handler.POST]
    T04[T04: 退款响应DTO] --> T18
    T05[T05: 查询请求DTO] --> T10[T10: Repo.GetByID]
    T05 --> T19[T19: Handler.GET]
    T06[T06: 查询响应DTO] --> T19
    T07 --> T08[T08: Model]
    T08 --> T09
    T08 --> T10
    T08 --> T11[T11: Repo.UpdateStatus]
    T08 --> T12[T12: Repo.FindByOrderID]
    T09 --> T13
    T09 --> T14
    T10 --> T15[T15: GetRefundByID]
    T11 --> T16[T16: HandleRefundResult]
    T12 --> T13
    T12 --> T14
    T13 --> T18
    T14 --> T18
    T15 --> T19
    T16 --> T20[T20: Consumer]
    T17[T17: TimeoutClose] --> T21[T21: Job]
    T01 --> T22[T22: 单测-基础设施]
    T02 --> T22
    T03 --> T22
    T04 --> T22
    T05 --> T22
    T06 --> T22
    T09 --> T23[T23: 单测-Repo]
    T10 --> T23
    T11 --> T23
    T12 --> T23
    T13 --> T24[T24: 单测-CreateRefund]
    T14 --> T24
    T15 --> T25[T25: 单测-查询]
    T16 --> T25
    T17 --> T25
    T18 --> T26[T26: 单测-Handler]
    T19 --> T26
    T20 --> T26
    T21 --> T26
    T22 --> T27[T27: 执行单测汇总]
    T23 --> T27
    T24 --> T27
    T25 --> T27
    T26 --> T27
```

### Phase 4: 生成任务清单与状态文件

输出三个文件:

#### 4.1 `task_manifest.json` — 任务定义(不变的部分)

```json
{
  "plan_id": "refund-20260419",
  "created_at": "2026-04-19T17:00:00Z",
  "version": "3.0.0",
  "total_tasks": 27,
  "max_parallelism": 6,
  
  "model_config": {
    "planning_model": "claude-opus-4",
    "planning_temperature": 0.3,
    "execution_model": "claude-sonnet-4",
    "execution_temperature": 0.7
  },
  
  "tasks": [/* 所有任务定义,见上面的示例 */],
  
  "execution_order": [
    ["T01", "T02", "T03", "T04", "T05", "T06"],
    ["T07"],
    ["T08"],
    ["T09", "T10", "T11", "T12"],
    ["T13", "T14", "T15", "T16", "T17"],
    ["T18", "T19", "T20", "T21"],
    ["T22", "T23", "T24", "T25", "T26"],
    ["T27"]
  ],
  
  "resumable": true,
  "checkpoint_strategy": "after_each_task",
  "test_strategy": "test_driven_development"
}
```

#### 4.2 `task_state.json` — 运行时状态 ⭐ v2.0 新增

```json
{
  "plan_id": "refund-20260419",
  "manifest_version": "1.0.0",
  "session_id": "sess_abc123",
  
  "execution_status": {
    "phase": "executing",
    "current_level": 4,
    "started_at": "2026-04-19T17:05:00Z",
    "last_updated_at": "2026-04-19T17:23:00Z",
    "total_tasks": 16,
    "completed": 9,
    "failed": 0,
    "pending": 7,
    "skipped": 0
  },
  
  "task_states": {
    "T01": {
      "status": "success",
      "started_at": "2026-04-19T17:05:01Z",
      "completed_at": "2026-04-19T17:05:12Z",
      "duration_ms": 11000,
      "attempts": 1,
      "outputs": {
        "files_modified": ["internal/order/consts.go"],
        "functions_added": ["RefundStatus", "RefundStatusProcessing", "..."]
      },
      "checkpoint": {
        "verified_at": "2026-04-19T17:05:13Z",
        "all_checks_passed": true
      }
    },
    "T02": {
      "status": "success",
      "started_at": "2026-04-19T17:05:01Z",
      "completed_at": "2026-04-19T17:05:18Z",
      "duration_ms": 17000,
      "attempts": 1,
      "outputs": { "files_modified": ["internal/pkg/errors/codes.go"] },
      "checkpoint": { "verified_at": "2026-04-19T17:05:19Z", "all_checks_passed": true }
    },
    "T03": {
      "status": "success",
      "started_at": "2026-04-19T17:05:01Z",
      "completed_at": "2026-04-19T17:05:35Z",
      "duration_ms": 34000,
      "attempts": 1,
      "outputs": { "files_modified": ["internal/refund/dto/refund_dto.go"] },
      "checkpoint": { "verified_at": "2026-04-19T17:05:36Z", "all_checks_passed": true }
    },
    "T07": {
      "status": "in_progress",
      "started_at": "2026-04-19T17:20:00Z",
      "attempts": 1,
      "last_heartbeat": "2026-04-19T17:22:30Z",
      "resume_info": {
        "step": "implementing",
        "completed_steps": ["test_skeleton_written", "core_logic_partial"],
        "remaining_steps": ["complete_refund_method", "run_tests", "verify_checkpoint"],
        "context_snapshot": "子Agent最后处理的文件: refund_service.go, 已完成CreateRefund方法的前30行"
      }
    }
  },
  
  "level_progress": {
    "level_0": { "status": "completed", "completed_at": "2026-04-19T17:05:36Z", "tasks": ["T01", "T02", "T03"] },
    "level_1": { "status": "completed", "completed_at": "2026-04-19T17:08:00Z", "tasks": ["T04"] },
    "level_2": { "status": "completed", "completed_at": "2026-04-19T17:12:00Z", "tasks": ["T05"] },
    "level_3": { "status": "completed", "completed_at": "2026-04-19T17:18:00Z", "tasks": ["T06"] },
    "level_4": { "status": "in_progress", "started_at": "2026-04-19T17:20:00Z", "tasks": ["T07", "T08", "T09", "T10"] }
  },
  
  "failure_log": [],
  "interrupt_reason": null
}
```

### Phase 5: 断点续跑逻辑 ⭐ v2.0 核心

当执行中断后重新启动时的恢复流程:

```mermaid
flowchart TD
    A["启动 task-executor"] --> B["加载 task_manifest.json"]
    B --> C["加载 task_state.json"]
    C --> D{state.json 存在?}
    
    D -- 否 --> E["全新执行<br/>从 Level 0 开始"]
    
    D -- 是 --> F{检查各任务状态}
    F --> G["统计: completed / failed / in_progress / pending"]
    
    G --> H{有 in_progress 的任务?}
    H -- 是 --> I["判断是否可恢复"]
    I --> I1{心跳超时?<br/>(>5分钟无更新)}
    I1 -- 是 --> I2["标记为 failed,<br/>进入重试流程"]
    I1 -- 否 --> I3["从中断位置恢复<br/>使用 resume_info"]
    
    H -- 否 --> J["跳过所有 completed 任务"]
    
    I2 --> K["计算下一个执行层级"]
    I3 --> K
    J --> K
    
    K --> L["从第一个未完成层级继续执行"]
    L --> M["对已完成的任务执行快速校验<br/>(确认文件确实存在)"]
    M --> N["继续正常执行流程"]
```

**断点恢复的关键规则**:

| 场景 | 处理方式 | 说明 |
|------|----------|------|
| 任务状态=success | **跳过 + 快速校验** | 确认输出文件存在且内容非空即可 |
| 任务状态=pending | **正常执行** | 尚未开始,按正常流程执行 |
| 任务状态=in_progress | **判断恢复 vs 重跑** | 心跳<5min则恢复,否则标记failed重跑 |
| 任务状态=failed | **重跑(未达上限)/人工介入(已达上限)** | 保留上次失败信息供参考 |
| state.json不存在 | **全新执行** | 第一次运行,没有历史状态 |

**快速校验逻辑**(用于已完成的任务):

```python
def quick_verify_completed_task(task_id, task_state):
    """对已完成的任务做轻量级验证,确认不需要重跑"""
    checkpoint = task_state['checkpoint']
    if not checkpoint.get('all_checks_passed'):
        return False, "上次checkpoint未通过,需重跑"
    
    for check_item in task.get('checkpoint.check_items', []):
        if check_item['type'] == 'file_exists':
            if not os.path.exists(check_item['path']):
                return False, f"输出文件丢失: {check_item['path']}"
        elif check_item['type'] == 'function_exists':
            if not function_exists_in_file(check_item['path'], check_item['signature']):
                return False, f"函数缺失: {check_item['signature']}"
    
    return True, "校验通过,可跳过"
```

---

## 任务属性详解

### 完整任务属性 schema

```json
{
  "task_id": "string — 唯一标识 (T01, T02, ...)",
  "title": "string — 任务标题",
  "type": "enum — definition | implementation | test | database | config",
  "layer": "enum — infrastructure | data | business | interface | test",
  "entry_point_id": "string? — 关联的技术设计入口ID (EP-xxx)",
  "implementation_map_ids": ["string — 必填，关联 IM-xxx"],
  "dependency_ids": ["string"] — 依赖的任务ID列表",
  "estimated_complexity": "enum — trivial | low | medium | high",
  "test_required": "boolean — 是否需要编写测试",
  "estimated_tokens": "number? — 预估所需Token数 (可选)",
  
  "precise_context": { /* 精准上下文定义 ⭐ */ },
  "specifications": { /* 规范文档依赖 ⭐ */ },
  "checkpoint": { /* 断点检查项定义 ⭐ */ },
  "expected_output": { /* 预期输出 */ }
}
```

### precise_context 详细结构

```json
{
  "description": "string — 自然语言的任务描述(给子Agent看的)",
  
  "doc_slices": [
    {
      "source": "string — 文档路径或ID",
      "sections": ["string[]"] — 需要的章节列表(精确切片),
      "reason": "string — 为什么需要这些内容"
    }
  ],
  
  "code_references": [
    {
      "path": "string — 代码文件路径",
      "focus": "string — 关注的函数/结构体/常量",
      "reason": "string — 参考目的"
    }
  ],
  
  "knowledge_snippets": [
    {
      "uuid": "string — 知识库条目UUID",
      "reason": "string — 引用原因"
    }
  ],
  
  "rules": ["string[]"] — 需要遵循的编码规范ID列表,
  
  "output_constraints": {
    "files": ["string[]"] — 必须产出/修改的文件列表,
    "must_implement": ["string[]"] — 必须实现的函数/接口签名列表,
    "must_handle_scenarios": ["string[]"] — 必须处理的场景列表,
    "forbidden_patterns": ["string[]"] — 禁止出现的代码模式
  }
}
```

### specifications 规范文档依赖 ⭐

每个任务必须明确依赖的规范文档，用于指导子 Agent 的代码生成。

```json
{
  "specifications": {
    "language": "string — 编程语言规范 (java | python | go | node | ...)",
    "required_specs": [
      {
        "name": "string — 规范文档名称",
        "path": "string — 规范文档路径",
        "sections": ["string[]"] — 需要的章节(可选，默认全部),
        "reason": "string — 为什么需要这个规范"
      }
    ],
    "auto_detect_rules": {
      "description": "根据任务类型自动检测需要加载的规范",
      "rules": [
        "if type=database → include mysql_specification.md",
        "if type=implementation AND language=java → include java_basic_specification.md + java_ai_constraints.md + java_logging_specification.md + java_spring_specification.md + java_springboot_specification.md",
        "if task involves 线程池/并发/异步/队列/CompletableFuture/虚拟线程 AND language=java → additionally include java_concurrency_specification.md",
        "if task involves WebFlux/Reactor/Mono/Flux/R2DBC/背压 AND language=java → additionally include java_webflux_specification.md",
        "if task involves logging → include logging_specification.md",
        "if task involves api design → include tech_specification.md"
      ]
    }
  }
}
```

**规范文档映射表：**

| 任务类型 | 语言/技术 | 必须加载的规范文档 | 可选规范 |
|---------|----------|------------------|---------|
| `implementation` | Java | `java_basic_specification.md`, `java_ai_constraints.md` | `java_logging_specification.md`, `java_spring_specification.md`, `java_springboot_specification.md`（Spring Boot 项目必选）, `java_concurrency_specification.md`（线程池/队列/异步任务必选）, `java_webflux_specification.md`（响应式任务必选）, `java_middleware_specification.md` |
| `implementation` | Python | `python_specification.md` | `logging_specification.md` |
| `implementation` | Node.js | `js_specification.md` | `logging_specification.md` |
| `database` | MySQL | `mysql_specification.md` | - |
| `database` | PostgreSQL | - | `mysql_specification.md`(参考) |
| `interface/api` | Any | `tech_specification.md` | `prd_specification.md` |
| `test` | Any | 对应语言的规范 | - |
| `config` | Any | 对应语言的规范 | - |

**规范文档路径：**
- 所有规范文档位于项目根目录的 `specification/` 下
- 例如：`specification/java_basic_specification.md`

**任务示例：**

```json
{
  "task_id": "T07",
  "title": "实现退款记录 Repository 层",
  "type": "implementation",
  "layer": "data",
  "specifications": {
    "language": "java",
    "required_specs": [
      {
"name": "Java 基础规范",
"path": "specification/java_basic_specification.md",
"reason": "Repository 层需要遵循 Java 编码规范和异常处理"
      },
      {
        "name": "MySQL 开发规范",
        "path": "specification/mysql_specification.md",
        "sections": ["二、表设计规范", "三、索引设计"],
        "reason": "涉及数据库操作，需要遵循表设计和索引规范"
      },
      {
        "name": "日志规范",
        "path": "specification/logging_specification.md",
        "sections": ["二、日志内容规范", "三、异常日志规范"],
        "reason": "Repository 层需要记录操作日志和异常日志"
      }
    ]
  }
}
```

### checkpoint 详细结构

```json
{
  "enabled": "boolean — 是否启用断点检查",
  "check_items": [
    {
      "type": "enum — file_exists | function_exists | test_passes | compilation_success",
      "path": "string? — 文件路径(file_exists/function_exists/test_passes)",
      "signature": "string? — 函数签名(function_exists)",
      "strict": "boolean — 是否严格匹配(false时允许模糊匹配)"
    }
  ],
  "post_execute_hooks": [
    "string[] — 任务成功后要执行的附加操作(如: git add)"
  ]
}
```

---

## 上下文加载器 (Context Resolver) 规范

### v2.0 ContextResolver 伪代码

```python
class PreciseContextResolver:
    """
    v2.0 精准上下文解析器
    核心能力: 按需加载文档切片,拒绝加载整个文档
    """
    
    def resolve(self, precise_context: dict) -> dict:
        """根据精准上下文定义,加载最小必要的上下文"""
        result = {
            'task_description': precise_context['description'],
            'rules': {},
            'doc_content': {},     # 切片后的文档内容
            'code_references': {}, # 参考代码片段
            'knowledge': {},       # 知识库片段
            'constraints': precise_context.get('output_constraints', {})
        }
        
        # 1. 加载文档切片 (核心!)
        for slice_def in precise_context.get('doc_slices', []):
            content = self._load_doc_slice(
                source=slice_def['source'],
                sections=slice_def['sections']
            )
            result['doc_content'][slice_def['source']] = content
        
        # 2. 加载代码引用 (只加载关注的函数/结构体)
        for ref in precise_context.get('code_references', []):
            focused_code = self._extract_focus_area(
                path=ref['path'],
                focus=ref['focus']
            )
            result['code_references'][ref['path']] = focused_code
        
        # 3. 加载知识库片段
        for snippet in precise_context.get('knowledge_snippets', []):
            knowledge = self._load_knowledge(snippet['uuid'])
            result['knowledge'][snippet['uuid']] = knowledge
        
        # 4. 加载编码规范
        for rule_id in precise_context.get('rules', []):
            rule = self._load_rule(rule_id)
            result['rules'][rule_id] = rule
        
        # 5. 统计Token消耗
        result['token_estimate'] = self._estimate_tokens(result)
        
        return result
    
    def _load_doc_slice(self, source: str, sections: list) -> str:
        """
        加载文档的指定章节切片
        实现: 
          1. 读取源文档
          2. 按章节标题定位
          3. 提取目标章节内容
          4. 返回拼接后的切片文本
        """
        doc_text = self._read_file(source)
        slices = []
        
        for section_pattern in sections:
            # 支持多种定位方式:
            # - "N.2.1" → 按章节编号
            # - "EP-001详细定义" → 按章节标题
            # - "lines:100-200" → 按行号范围
            # - "### FR-001" → 按Markdown标题
            extracted = self._extract_section(doc_text, section_pattern)
            slices.append(extracted)
        
        return '\n\n---\n\n'.join(slices)
    
    def _extract_focus_area(self, path: str, focus: str) -> str:
        """
        从代码文件中提取关注的区域
        实现:
          1. 解析AST或正则定位
          2. 提取目标函数/结构体
          3. 包含必要的import语句
          4. 不包含文件中其他无关代码
        """
        full_content = self._read_file(path)
        
        # 提取目标函数/结构体
        focused = self._extract_symbol(full_content, focus)
        
        # 自动提取必要的import
        imports = self._extract_imports_for_symbol(focused)
        
        return imports + '\n\n' + focused
```

---

## 检查点机制

### 执行 `task-planner` 时的检查

| 检查项 | 条件 | 错误提示 |
|--------|------|----------|
| 技术设计存在 | `tech_design_final.lock.md` 存在 | "请先完成技术评审。" |
| **实现映射通过**⭐ | `implementation-map.md` 存在，且 `implementation-map-check.js` 返回 0、状态为 `implementation_ready` | "请先补全或确认实现映射，不能从技术设计直接猜测代码落点。" |
| **IM 覆盖**⭐ | 每个 `implementation`/`definition`/`feature` 任务至少包含一个 `implementation_map_ids`，且每个 IM 至少有一个任务 | "任务与 IM-xxx 未双向覆盖。" |
| 无循环依赖 | DAG 无环 | "检测到循环依赖,请检查任务依赖关系。" |
| 任务粒度合理 | 每个任务复杂度不超过 high | "存在过于复杂的任务,建议进一步拆分。" |
| **上下文完整性**⭐ | 每个任务都有 `precise_context` | "Txx 缺少精准上下文定义。" |
| **断点检查项**⭐ | 每个任务都有 `checkpoint` 定义 | "Txx 缺少断点检查项。" |
| **切片合理性**⭐ | 没有 task 加载了整个文档 | "Txx 的 doc_slices 包含了全文,请细化切片。" |
| **单测定义强制**⭐ | 所有 `implementation`/`definition`/`feature` 类型任务都有 `test_generation` 且 `enabled=true`，`coverage_target≥0.80`，且含 `report_path` | "Txx（类型: {type}）缺少单测定义，实现类任务必须配套单测。" |

---

## 输出产物

| 产物类型 | 路径 | 说明 | 更新时机 |
|---------|------|------|---------|
| 任务清单 | `.aisdd/workspaces/session_xxx/task_manifest.json` | 任务定义和依赖关系 | 生成时写入,后续不变 |
| 运行状态 | `.aisdd/workspaces/session_xxx/task_state.json` | 实时执行状态 | 每个任务完成后更新 |
| 上下文索引 | `.aisdd/workspaces/session_xxx/context_index.json` | 文档切片的位置索引 | 生成时创建,辅助ContextResolver快速定位 |
| 测试结果汇总 | `.aisdd/workspaces/session_xxx/test_results_summary.json` | 单测执行结果汇总 | 测试执行任务完成后生成 |
| 覆盖率报告 | `.aisdd/workspaces/session_xxx/coverage_report.html` | HTML格式覆盖率报告 | 测试执行任务完成后生成 |

---

## 测试驱动开发流程 ⭐ v3.0 核心

### 测试生成策略

每个代码实现任务(definition/implementation类型)必须按照以下流程执行:

```mermaid
flowchart TD
    A[开始实现任务] --> B{test_required?}
    B -- 是 --> C[1. 分析测试场景]
    B -- 否 --> D[直接实现代码]
    C --> E[2. 生成测试文件框架]
    E --> F[3. 编写测试用例]
    F --> G[4. 实现生产代码]
    G --> H[5. 执行测试]
    H --> I{测试通过?}
    I -- 是 --> J[6. 检查覆盖率]
    I -- 否 --> K[修复代码]
    K --> H
    J --> L{覆盖率达标?}
    L -- 是 --> M[写入checkpoint]
    L -- 否 --> N[补充测试用例]
    N --> F
    D --> M
    M --> O[任务完成]
```

### 测试用例生成规范

**Given-When-Then格式**:

```typescript
describe('RefundService.CreateRefund', () => {
  /**
   * 场景: 正常退款流程
   * Given: 用户已登录且订单状态为"已支付"
   * When: 用户发起退款请求,金额为订单实付金额
   * Then: 系统应返回退款成功,退款状态为"处理中"
   */
  it('should_create_refund_successfully_when_order_is_paid', async () => {
    // Given
    const mockOrder = { id: 'ORDER_001', status: 'PAID', amount: 100 };
    mockOrderRepo.findById.mockResolvedValue(mockOrder);
    
    // When
    const result = await refundService.createRefund({
      orderId: 'ORDER_001',
      amount: 100,
      reason: 'Test refund'
    });
    
    // Then
    expect(result.status).toBe('PROCESSING');
    expect(result.amount).toBe(100);
  });
});
```

### 测试执行与结果汇总

#### 单测执行任务 (test_execution类型)

每个批次的测试生成完成后,创建一个测试执行任务:

```json
{
  "task_id": "T27",
  "title": "执行所有单测并汇总结果",
  "type": "test_execution",
  "layer": "test",
  "dependency_ids": ["T22", "T23", "T24", "T25", "T26"],
  
  "test_execution_config": {
    "test_files": [
      "internal/refund/consts/consts_test.go",
      "internal/refund/dto/dto_test.go",
      "internal/refund/repo/refund_repo_test.go",
      "internal/refund/service/refund_service_test.go",
      "internal/refund/handler/refund_handler_test.go"
    ],
    "coverage_report": true,
    "fail_fast": false,
    "parallel_execution": true,
    "timeout_seconds": 300
  },
  
  "output_constraints": {
    "files": [".aisdd/workspaces/session_xxx/test_results_summary.json"],
    "must_include": [
      "total_tests",
      "passed_tests",
      "failed_tests",
      "coverage_percentage",
      "failed_test_details"
    ]
  }
}
```

#### 测试结果汇总格式

```json
{
  "plan_id": "refund-20260419",
  "execution_time": "2026-04-19T18:30:00Z",
  "duration_seconds": 45,
  
  "summary": {
    "total_test_files": 5,
    "total_test_cases": 42,
    "passed": 40,
    "failed": 2,
    "skipped": 0,
    "success_rate": 0.952
  },
  
  "coverage": {
    "total_lines": 850,
    "covered_lines": 722,
    "percentage": 0.85,
    "by_file": [
      {
        "file": "internal/refund/service/refund_service.go",
        "coverage": 0.92
      },
      {
        "file": "internal/refund/repo/refund_repo.go",
        "coverage": 0.88
      }
    ]
  },
  
  "failed_tests": [
    {
      "test_file": "internal/refund/service/refund_service_test.go",
      "test_name": "TestCreateRefund_Timeout",
      "error_message": "Expected status PROCESSING, got TIMEOUT",
      "stack_trace": "at line 145..."
    }
  ],
  
  "recommendations": [
    "修复测试 TestCreateRefund_Timeout 中的超时逻辑",
    "考虑为 RefundHandler 增加更多边界条件测试"
  ]
}
```

---

## 注意事项

1. **SOTA模型强制要求**: 任务拆分和Plan生成阶段必须使用高级模型,禁止降级使用快速模型
2. **粒度控制**: 每个任务预期执行时间≤10分钟,代码行数≤50行,超出的任务必须进一步拆分
3. **测试驱动开发（强制）**: 所有 `implementation`/`definition`/`feature` 类型任务默认 `test_required=true`，`test_generation.enabled=true`，**必须**先生成测试再实现代码，单测结果上报到 `.aisdd/workspaces/session_xxx/test_report.md`，缺少单测定义的任务不得进入执行阶段
4. **上下文最小化是硬性要求**: 每个 task 的 `precise_context.doc_slices` 不能包含"全文"/"全部章节"等粗粒度描述
5. **断点是默认行为**: 所有任务默认启用 checkpoint,除非显式禁用
6. **state.json 是唯一的真相来源**: 恢复执行时以 state.json 为准,不信任内存中的状态
7. **幂等性**: 任务设计必须是幂等的——重复执行不会产生副作用(如重复INSERT需要有唯一键约束)
8. **按入口+场景拆分**: 业务层按入口和场景双维拆分,避免一个大而全的方法
9. **并行度监控**: L0和L1层并行度应≥60%,低于此值需要重新评估拆分策略

---

## 相关 Skill

- **前置 Skill**:
  - [tech-review](../tech-review/SKILL.md) - 技术设计评审通过后触发
  - [knowledge-init](../knowledge-init/SKILL.md) - 提供知识库上下文
  - [tech-generate](../tech-generate/SKILL.md) - 技术设计文档(提供入口清单和数据流)
  - [implementation-map](../implementation-map/SKILL.md) - 目标代码落点、规则控制流和测试边界
- **后续 Skill**:
  - [task-executor](../task-executor/SKILL.md) - 执行任务清单(消费 manifest + state)

---

## 下一步引导

任务拆分完成后，请继续执行 **task-executor** skill 并行执行开发任务：

```bash
# 执行任务清单
task-executor
```

**task-executor 将执行：**
- 使用 Sub Agent 或独立 Context 并行执行任务
- 强制 TDD 流程：红灯→绿灯→重构
- 每任务完成后立即 checkpoint 持久化
- 支持断点续跑（中断后从断点恢复）
- 生成 `test_report.md` 单测报告

**执行模式：**
- 同层任务并行执行，最大化效率
- 编码任务必须先生成单测，再实现代码
- 单测未通过的任务会循环修复直至通过

**预期产出：**
- 完成的源代码文件
- 单元测试文件（覆盖率≥80%）
- 更新的 `task_state.json`
- `test_report.md` 测试报告

> ⚠️ **重要**: task-executor 完成后，执行 **task-verify** 进行任务验收。
