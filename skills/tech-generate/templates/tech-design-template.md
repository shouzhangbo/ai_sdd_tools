# [功能/模块名称] 技术设计文档

> **模板版本**: v3.0.0  
> **适用场景**: 小型需求（功能点 ≤ 3 个，影响模块 ≤ 2 个，预计工作量 ≤ 3 人天）合并版  
> **关联模板**: [api-contract-template.yaml](./api-contract-template.yaml) | [data-model-template.md](./data-model-template.md)

---

## 1. 文档信息

| 属性 | 值 |
|------|-----|
| **文档版本** | V1.0.0 |
| **关联 PRD** | [PRD 文档标题] Vx.x.x |
| **需求规模** | [小型 / 中型 / 大型] —— 功能点 N 个，影响模块 N 个 |
| **创建日期** | YYYY-MM-DD |
| **作者** | AI Agent / [姓名] |
| **关联文档** | [api-contract.yaml](../contracts/api-contract.yaml) \| [data-model.md](../data-model/data-model.md) |

---

## 2. 版本修订记录

| 版本号 | 修订日期 | 修订人 | 关联 PRD 版本 | 变更类型 | 变更描述 | 影响范围 |
|-------|---------|-------|-------------|---------|---------|---------|
| V1.0.0 | YYYY-MM-DD | AI Agent | PRD Vx.x.x | 新建 | 初始版本 | — |

---

## 3. 需求映射

> 所有技术设计内容必须能双向追溯到 PRD 需求条目。

| PRD 需求编号 | 需求描述 | 优先级 | 来源版本 | 技术落地方式 |
|------------|---------|-------|---------|------------|
| FR-001 | [需求描述] | P0 | PRD V1.0.0 | [技术实现简述] |
| FR-002 | [需求描述] | P1 | PRD V1.0.0 | [技术实现简述] |

---

## 4. 技术方案选型对比 ⭐

> **强制要求**：每个关键技术决策点必须有 ≥2 个方案对比，严禁直接给出唯一方案。

### 4.1 技术决策点识别

本次需求涉及的关键技术决策点：

| 决策点ID | 决策点描述 | 影响范围 | 紧迫程度 |
|---------|----------|---------|---------|
| TD-001 | [决策点名称，如：数据存储选型] | [影响的模块] | 高/中/低 |
| TD-002 | [决策点名称，如：异步通信方案] | [影响的模块] | 高/中/低 |

### 4.2 TD-001：[决策点名称]

> 🎯 **背景**：[为什么需要做这个选型决策，来自 PRD 哪个需求]

#### 方案对比

| 维度 | 方案 A：[名称] | 方案 B：[名称] | 方案 C：[名称]（可选）|
|------|--------------|--------------|-------------------|
| **技术成熟度** | ★★★★★ | ★★★★☆ | ★★★☆☆ |
| **性能** | 高吞吐，低延迟 | 中等 | 极高延迟，适合批量 |
| **运维复杂度** | 低（云托管）| 高（需要自建集群）| 中 |
| **开发成本** | 低（SDK 成熟）| 中 | 高（学习曲线陡）|
| **团队熟悉度** | 熟悉 | 不熟悉 | 不熟悉 |
| **与现有架构兼容性** | 高（已在用）| 需改造 | 需重构 |
| **社区/生态** | 活跃 | 活跃 | 较小 |
| **适用场景** | 高并发写多读少 | 低延迟 OLTP | 超大规模离线 |

#### 优劣分析

**方案 A：[名称]**
- ✅ 优势：[详细描述]
- ⚠️ 劣势/风险：[详细描述]
- 📦 典型使用场景：[描述]

**方案 B：[名称]**
- ✅ 优势：[详细描述]
- ⚠️ 劣势/风险：[详细描述]
- 📦 典型使用场景：[描述]

#### 适用性分析（结合本项目约束）

| 约束因素 | 说明 | 影响哪个方案 |
|---------|------|------------|
| 团队技术栈 | [当前团队主要使用 X 技术] | 倾向方案 A |
| 性能要求 | [PRD 要求 QPS ≥ N] | 方案 B 不满足 |
| 成本约束 | [预算限制] | 方案 C 排除 |

#### 采用建议

> **推荐方案：方案 X（[名称]）**
>
> 理由：[综合以上对比，结合项目约束，给出清晰的推荐理由。必须说明为什么不选其他方案。]
>
> ⚠️ 注意事项：[使用本方案时需要关注的风险或前提条件]
>
> 📋 本决策将生成 ADR-N，归档至知识库。

### 4.N 其他关键技术决策...

<!-- 按需复制以上章节 -->

---

## 5. 系统入口清单 ⭐

> **强制要求**：必须枚举本需求涉及的**所有**系统入口，包括"隐形入口"（MQ Consumer、定时任务等）。

### 5.1 入口总览表

| 入口ID | 入口类型 | 入口名称 | 触发条件 | 关联PRD需求 | 优先级 |
|--------|----------|----------|----------|-------------|--------|
| EP-001 | HTTP API | [接口名称] | [触发条件] | FR-001, FR-002 | P0 |
| EP-002 | MQ Consumer | [消费者名称] | [消息触发] | FR-003 | P0 |
| EP-003 | 定时任务 | [任务名称] | [调度表达式] | FR-004 | P1 |
| EP-004 | Webhook | [回调名称] | [外部系统回调] | FR-005 | P0 |

### 5.2 各入口详细定义

#### EP-001: [入口名称]（HTTP API）

**基本信息**

| 属性 | 值 |
|------|-----|
| 入口类型 | HTTP RESTful API |
| 请求方法 | POST / GET / PUT / DELETE |
| 请求路径 | `/api/v1/[resource]` |
| 认证方式 | JWT Bearer Token |
| 幂等性 | 支持 / 不支持 |
| 关联PRD | FR-001, FR-002 |

> **详细接口契约请见**: [api-contract.yaml](../contracts/api-contract.yaml) #EP-001

**数据流概要**
```
[HTTP Request]
    │
    ▼
[Auth Middleware] ──→ 解析JWT获取userId
    │
    ▼
[Handler.Method()]
    │  ├─→ [Service.Validate()] ──→ 业务规则校验
    │  ├─→ [Repository.Save()] ──→ 写入数据库
    │  └─→ [EventBus.Publish()] ──→ 发布事件
    │
    ▼
[HTTP Response]
```

#### EP-002: [入口名称]（MQ Consumer）

**基本信息**

| 属性 | 值 |
|------|-----|
| 入口类型 | Message Queue Consumer |
| Topic/Queue | `[topic名称]` |
| 消费者组 | [consumer-group] |
| 并发数 | N |
| 重试策略 | 指数退避，最大重试 N 次 |
| 死信队列 | [dlq名称] |
| 关联PRD | FR-003 |

> 按需参照上方格式补充更多入口

---

## 6. 整体设计概述

### 6.1 设计目标

本次技术设计的核心目标：
1. [目标描述，如：支撑 PRD FR-001 至 FR-005 的功能实现]
2. [非功能目标，如：接口 P99 延迟 ≤ 500ms]
3. [质量目标，如：系统可用性 ≥ 99.9%]

### 6.2 技术方案简述

[2-3 句话概括本次技术方案的核心思路和关键技术选择]

### 6.3 系统架构图

> **强制要求**：必须展示分层结构，包含接入层、业务逻辑层、数据访问层、基础设施层。

```mermaid
flowchart TD
    subgraph "接入层 (Entry Layer)"
        HTTP["🌐 HTTP API\n/api/v1/..."]
        MQ_C["📨 MQ Consumer\n[ConsumerName]"]
        CRON["⏰ Cron Job\n[JobName]"]
    end

    subgraph "业务逻辑层 (Business Layer)"
        SVC["🔧 [XxxService]\n核心业务逻辑"]
        SVC2["📦 [YyyService]\n[职责描述]"]
    end

    subgraph "数据访问层 (Repository Layer)"
        REPO["🗄️ [XxxRepository]"]
        CACHE["⚡ [XxxCache]"]
    end

    subgraph "基础设施 (Infrastructure)"
        DB[("💾 MySQL")]
        Redis[("⚡ Redis")]
        MQ[("📨 消息队列")]
    end

    HTTP --> SVC
    MQ_C --> SVC
    CRON --> SVC
    SVC --> SVC2
    SVC --> REPO
    SVC --> CACHE
    REPO --> DB
    CACHE --> Redis
    SVC --> MQ
```

### 6.4 用例图

> **强制要求**：必须展示参与者（Actor）、用例（Use Case）、系统边界（System Boundary）三要素，每个用例标注关联的 PRD 需求编号。

```mermaid
flowchart TD
    subgraph "系统边界 — [模块/功能名称]"
        UC1["🔲 [用例名称1]\n(FR-001)"]
        UC2["🔲 [用例名称2]\n(FR-002)"]
        UC3["🔲 [用例名称3]\n(FR-003)"]
        UC4["🔲 [系统内部用例]\n(FR-004)"]
        UC5["🔲 [外部触发用例]\n(FR-005)"]
    end

    Actor1["👤 [角色1，如：普通用户]"]
    Actor2["👨‍💼 [角色2，如：管理员]"]
    ExtSystem["🔗 [外部系统]"]
    Scheduler["⏰ 调度系统"]

    Actor1 --> UC1
    Actor1 --> UC2
    Actor2 --> UC3
    UC1 --> UC2
    ExtSystem --> UC5
    Scheduler --> UC4

    style UC1 fill:#d4edda
    style UC4 fill:#fff3cd
    style UC5 fill:#cce5ff
```

---

## 7. 数据流与信息流 ⭐

### 7.1 数据流图（DFD）

```mermaid
flowchart LR
    subgraph "外部实体"
        U["👤 用户"]
        ES["🔗 外部系统"]
    end

    subgraph "系统入口层"
        API["API网关\nHTTP Entry"]
        MQ_IN["MQ Consumer\nAsync Entry"]
        CRON_IN["调度器\nScheduled Entry"]
    end

    subgraph "业务逻辑层"
        SVC["[XxxService]\n核心逻辑"]
    end

    subgraph "数据存储层"
        REPO_W["[XxxRepo]\n[表名]"]
    end

    subgraph "基础设施层"
        DB[("MySQL")]
        RDS[("Redis")]
        MQ_OUT["消息队列"]
    end

    U -->|"① HTTP 请求"| API
    API -->|"② 请求DTO"| SVC
    SVC -->|"③ 查询/写入"| REPO_W
    REPO_W -->|"④ SQL"| DB
    SVC -->|"⑤ 事件"| MQ_OUT
    MQ_OUT -->|"⑥ 消息"| MQ_IN
    MQ_IN -->|"⑦ 处理"| SVC
    ES -->|"回调"| API
    CRON_IN -->|"定时触发"| SVC
    RDS -.->|"分布式锁/缓存"| SVC
```

### 7.2 业务实体映射表（技术 ↔ PRD 术语）

| PRD 业务术语 | 定义 | 技术实体 | 数据库表 | 核心字段 | 状态枚举 |
|-------------|------|----------|----------|---------|---------|
| [PRD术语1] | [PRD中的定义] | [Entity类名] | [表名] | [关键字段] | [状态枚举] |
| [PRD术语2] | [PRD中的定义] | [Entity类名] | [表名] | [关键字段] | — |

### 7.3 全链路数据变换追踪

以"[核心入口名称]"为例，追踪数据从用户输入到持久化的完整变换：

| 步骤 | 组件 | 输入数据 | 变换动作 | 输出数据 | 对应业务规则 |
|------|------|----------|----------|----------|-------------|
| 1 | API Gateway | HTTP Raw Body | JSON反序列化 + 参数校验 | [XxxRequest DTO] | FR-001 |
| 2 | Auth Middleware | JWT Token | Token解析 + 用户身份提取 | UserContext | 安全基线 |
| 3 | [XxxHandler] | RequestDTO + UserContext | 组装Service入参 | [XxxCommand] | — |
| 4 | [XxxService] | [XxxCommand] | **业务规则校验** | ValidationResult | FR-002 |
| 5 | [XxxService] | 通过校验的Command | **构建领域对象** | [XxxAggregate] | — |
| 6 | [XxxRepository] | [XxxAggregate] | **ORM映射** | INSERT/UPDATE SQL | 持久化 |
| 7 | EventBus | [XxxAggregate] | **领域事件序列化** | [XxxCreatedEvent] | FR-003 |
| 8 | ResponseAssembler | [XxxAggregate] | **DTO组装** | [XxxResponse] | 返回给前端 |

### 7.4 状态机图

> 如果业务实体有状态流转，必须绘制状态机图，标注 PRD 需求编号。

```mermaid
stateDiagram-v2
    [*] --> STATE_A : [触发条件]\n(FR-001)
    STATE_A --> STATE_B : [触发条件]\n(FR-002)
    STATE_A --> STATE_C : [触发条件]\n(FR-003)
    STATE_B --> STATE_D : [触发条件]
    STATE_C --> STATE_D : [触发条件]
    STATE_D --> [*]

    note right of STATE_A
        PRD术语: "[业务状态名称]"
        业务含义: [状态说明]
    end note
```

---

## 8. 三角追溯矩阵 ⭐

> 确保：每一个接口都能追溯到业务功能，每一个业务功能都能追溯到数据表。

| 接口（入口） | 业务功能（PRD） | 操作的数据表 | 涉及的字段 | 数据变更类型 |
|-----------|--------------|-------------|-----------|------------|
| EP-001 [入口名] | FR-001 [功能名] | [表名] | [字段列表] | INSERT |
| EP-002 [入口名] | FR-002 [功能名] | [表名] | [字段列表] | UPDATE |
| EP-003 [入口名] | FR-003 [功能名] | [表名] | [字段列表] | SELECT |

---

## 9. 详细设计（后端）

### 9.1 核心业务逻辑时序图

> **强制要求**：每个入口必须有独立的时序图，不允许用一张大图概括所有流程。

#### EP-001: [入口名称]（时序图）

```mermaid
sequenceDiagram
    participant Client as 👤 客户端
    participant GW as 🌐 API网关
    participant H as Handler<br/>[XxxHandler]
    participant S as Service<br/>[XxxService]
    participant R as Repo<br/>[XxxRepo]
    participant DB as 💾 MySQL
    participant MQ as 📨 消息队列
    participant Cache as ⚡ Redis

    Client->>GW: [HTTP Method] [Path]<br/>{请求体}
    GW->>H: 路由 + 认证中间件

    Note over H: Step1: 参数校验
    H->>H: 校验必填字段 & 格式

    Note over H: Step2: 权限校验
    H->>Cache: 获取分布式锁 lock:[resource]:[id]
    Cache-->>H: 获取锁成功

    Note over S: Step3: 业务规则校验
    H->>S: [XxxCommand]
    S->>R: FindBy[条件](id)
    R->>DB: SELECT ...
    DB-->>R: [Entity]
    R-->>S: [EntityDTO]
    S->>S: 校验规则：\n1. [规则1]\n2. [规则2]

    Note over R: Step4: 持久化
    S->>R: Save([aggregate])
    R->>DB: INSERT/UPDATE ...
    DB-->>R: OK
    R-->>S: [Aggregate with ID]

    Note over MQ: Step5: 发布领域事件
    S->>MQ: Publish([XxxCreatedEvent])\nTopic: [topic名称]

    Note over Cache: Step6: 释放锁
    S->>Cache: DEL lock:[resource]:[id]

    S-->>H: [XxxResult]
    H-->>GW: {响应体}
    GW-->>Client: 200/201 OK
```

#### EP-002: [入口名称]（时序图）

<!-- 按需复制上方格式 -->

### 9.2 交互图（跨模块调用）

> 当涉及多个模块协作时，绘制组件交互图说明模块间的协作关系。

```mermaid
sequenceDiagram
    participant ModA as 模块A<br/>[XxxService]
    participant ModB as 模块B<br/>[YyyService]
    participant ModC as 模块C<br/>[ZzzService]

    ModA->>ModB: [调用方法]([参数])
    ModB->>ModC: [调用方法]([参数])
    ModC-->>ModB: [返回值]
    ModB-->>ModA: [返回值]
```

### 9.3 核心业务逻辑说明

[详细说明核心业务流程中的关键判断逻辑，特别是复杂的条件分支]

```mermaid
flowchart TD
    A["开始"] --> B{"[条件判断1]"}
    B -- 是 --> C["[处理分支1]"]
    B -- 否 --> D{"[条件判断2]"}
    D -- 是 --> E["[处理分支2]"]
    D -- 否 --> F["[异常处理]"]
    C --> G["结束"]
    E --> G
    F --> G
```

> **数据模型及 DDL 请见**: [data-model.md](../data-model/data-model.md)

---

## 10. 详细设计（前端）

> 如本次需求无前端变更，删除此章节。

### 10.1 页面/组件结构

```
[PageName]
├── [ComponentA]        # [职责描述]
│   ├── [SubComponent1]
│   └── [SubComponent2]
└── [ComponentB]        # [职责描述]
```

### 10.2 页面路由

| 路由路径 | 组件 | 权限要求 | 关联PRD |
|---------|------|---------|---------|
| `/[path]` | `[ComponentName]` | [权限] | FR-001 |

### 10.3 状态管理

[描述前端状态管理方案，如 Redux/Vuex/Pinia 的 Store 设计]

### 10.4 接口调用封装

```typescript
// [XxxApi] - 封装对应后端 EP-001 的调用
export const [xxxApi] = {
  [methodName]: (params: [XxxRequest]): Promise<[XxxResponse]> => {
    return request.post('/api/v1/[resource]', params);
  }
};
```

---

## 11. 技术特性评估 ⭐

### 11.1 并发与性能参数估算

| 参数 | 数值 | 依据/说明 |
|------|------|----------|
| **预估 QPS（峰值）** | X req/s | [来自 PRD 或历史数据估算] |
| **预估 TPS（写入峰值）** | X tx/s | [并发写入事务数] |
| **数据库连接池大小** | min=10, max=50 | [基于 QPS × 平均响应时间估算] |
| **线程池参数（核心线程）** | CPU 核心数 × 2 | [IO 密集型任务推荐] |
| **线程池参数（最大线程）** | CPU 核心数 × 4 | [根据 P99 响应时间调整] |
| **线程池队列容量** | 1000 | [防止 OOM，超出后触发 Reject 策略] |
| **MQ 消费并发数** | 3~5 | [基于消费速率与分区数] |
| **Redis 连接池大小** | min=5, max=20 | [基于缓存调用频率] |
| **接口超时时间（P99 目标）** | ≤ 500ms | [依据 PRD 非功能需求] |
| **定时任务最大执行时长** | < 调度间隔的 80% | [防止任务堆叠] |

> ⚠️ 以上参数为初始推荐值，需在压测后根据实际数据调整。

### 11.2 技术缺陷与已知风险

| # | 缺陷/风险点 | 严重程度 | 根因 | 缓解措施 | 是否可接受 |
|---|------------|---------|------|---------|----------|
| 1 | [缺陷描述] | 🔴 高 / 🟠 中 / 🟡 低 | [技术原因] | [缓解方案] | 是/否 |
| 2 | 分布式锁超时导致重复执行 | 🟠 中 | Redis 锁未正确续期 | 使用 Redisson WatchDog / 幂等设计 | 是 |
| 3 | 大事务性能瓶颈 | 🟠 中 | 多表操作在同一事务中 | 拆分事务 + 补偿机制 | 是 |

### 11.3 技术方案特点与适用说明

**本方案的核心技术特点**：

1. **[特点名称]**
   - 描述：[详细说明该技术方案的特点]
   - 对系统的影响：[正面或负面影响]
   - 运维关注点：[运维人员需要关注的事项]

2. **[特点名称]**
   - 描述：[...]

**与同类方案的差异**：

| 维度 | 本方案 | 同类方案 A | 说明 |
|------|--------|-----------|------|
| 消息可靠性 | At-Least-Once | At-Most-Once | 需配合幂等设计 |
| 状态一致性 | 最终一致 | 强一致 | 适合高吞吐场景 |

**使用本技术方案的前提条件**：
- [ ] [前提条件 1]
- [ ] [前提条件 2]

### 11.4 容量规划估算

| 资源 | 当前估算 | 1年后估算 | 计算依据 |
|------|---------|---------|--------|
| 数据库存储 | X GB/月 | Y GB/月 | [单条记录大小 × 日均单量 × 30] |
| Redis 内存 | X MB | Y MB | [缓存 Key 数 × 平均 Value 大小] |
| 日志存储 | X GB/天 | Y GB/天 | [日志级别 × QPS × 平均日志大小] |
| 带宽消耗 | X Mbps | Y Mbps | [平均响应包大小 × QPS] |

---

## 12. 影响范围与依赖

### 12.1 直接影响的现有模块

| 模块/服务 | 影响类型 | 变更内容说明 |
|---------|---------|------------|
| [模块名] (`[包路径/`) | 新增接口 / 修改逻辑 / 新增表 | [详细说明] |
| [模块名] (`[包路径/`) | 接口扩展 | [详细说明] |

### 12.2 外部依赖

| 外部服务 | 依赖类型 | 接口/SDK | 联系人 | SLA |
|---------|---------|---------|------|-----|
| [服务名] | 同步调用 / MQ | [接口路径] | [负责人] | 99.9% |

### 12.3 入口影响清单

| 受影响的现有入口 | 影响类型 | 变更说明 |
|---------------|---------|---------|
| `GET /api/v1/[path]` | 响应扩展 | [新增字段说明] |
| `POST /api/v1/[path]` | 前置校验增强 | [校验逻辑变更] |

---

## 13. 测试要点

> 按入口组织测试用例，覆盖正常路径、边界条件、异常场景。

### EP-001 测试用例

| 用例ID | 场景描述 | 前置条件 | 输入 | 预期结果 | 关联PRD |
|-------|---------|---------|-----|---------|---------|
| TC-001-01 | 正常场景：[描述] | [前置条件] | [输入数据] | [预期结果] | FR-001 |
| TC-001-02 | 边界场景：[描述] | [前置条件] | [边界值] | [预期结果] | FR-001 |
| TC-001-03 | 异常场景：[描述] | [前置条件] | [异常输入] | 返回错误码 4xx | FR-001 |

---

## 14. 风险评估

| 风险ID | 风险描述 | 发生概率 | 影响程度 | 综合等级 | 应对策略 | 负责人 |
|-------|---------|---------|---------|---------|---------|------|
| R-001 | [风险描述] | 高/中/低 | 高/中/低 | 🔴/🟠/🟡 | [应对措施] | [负责人] |

---

## 附录

### 附录 A：关键术语表

| 术语 | 说明 | 来源 |
|------|------|------|
| [术语1] | [解释] | PRD / 技术设计 |

### 附录 B：参考资料

- [PRD 文档](../)
- [API 契约文档](../contracts/api-contract.yaml)
- [数据模型文档](../data-model/data-model.md)
- [相关 ADR](../)
