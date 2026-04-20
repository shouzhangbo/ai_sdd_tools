---
skillId: tech-design-generate
name: 技术文档生成
version: 2.0.0
description: 基于锁定的PRD和现有代码库上下文,生成技术方案设计文档。强制要求包含完整入口清单、数据流/信息流图、以及技术与业务的映射关系,确保技术文档与业务文档可双向追溯
trigger:
  - prd_final.lock.md 生成并通过评审后自动触发
  - 用户手动执行 tech-design
dependencies:
  - prd-review
  - kb-manager
output:
  - .aisdd/workspaces/session_xxx/tech_design_draft.md
tags: [tech-design, architecture, api, entry-point, data-flow, traceability]
---

# 技术文档生成 Skill

## 概述

技术文档生成 Skill 负责将评审通过的 PRD 转化为可执行的技术设计方案。它遵循"规范驱动开发"理念,在编码前先完成设计文档的编写。

> **v2.0 核心升级**: 强制要求技术文档必须建立**完整的入口清单 + 数据流/信息流追踪 + 技术↔业务双向映射**,确保技术设计与PRD之间可以无缝追溯。任何无法追溯到业务需求的技术设计都是过度工程;任何无法找到技术落地的业务需求都是空谈。

## 核心原则

### 1. 规范优先,而非代码优先

在编写任何代码之前,必须先完成设计文档的编写和评审。AI Agent 应优先进入"规划模式"(Plan Mode),先探索现有代码库、起草设计文档,待文档经人工审核确认后再进入编码阶段。

### 2. 单一事实来源(SSoT)

每一份技术设计文档应成为相关功能模块的权威参考。文档中的每个规则、流程、接口定义都应具有唯一标识,并在全文范围内保持一致的命名和引用方式。

### 3. 可追溯性 (Traceability) ⭐ v2.0 强化

所有技术设计内容必须能追溯到 PRD 中的需求条目。**同时,每个 PRD 业务概念也必须能追溯到对应的数据结构和接口**。这是双向追溯:

```
PRD 需求条目 ←→ 技术功能点 ←→ 接口/数据结构 ←→ 代码实现
   ↑                                                              ↓
   └──────────────── 双向可追溯 ──────────────────────────────────┘
```

### 4. 入口完整性 (Entry Completeness) ⭐ v2.0 新增

技术文档必须枚举本需求涉及的所有系统入口,包括但不限于:

| 入口类型 | 说明 | 示例 |
|----------|------|------|
| HTTP API | 同步请求入口 | POST /api/v1/orders/{id}/refund |
| RPC 服务 | 内部服务间调用 | refundService.Refund() |
| 定时任务 | Cron/Scheduled 触发 | RefundTimeoutChecker |
| MQ Consumer | 异步消息消费 | orderRefundCreatedTopic |
| Webhook/回调 | 外部系统回调 | paymentCallbackHandler |
| 事件监听 | 框架级事件 | @EventListener(OrderPaidEvent) |
| CLI 命令 | 命令行工具入口 | php artisan refund:process |
| 文件导入/导出 | 批量数据处理 | OrderBatchImportJob |

> **规则**: 如果一个功能有多个入口(如HTTP+MQ双写),必须全部列出并说明各自的职责边界和数据一致性策略。

### 5. 数据流透明 (Data Flow Transparency) ⭐ v2.0 新增

技术文档必须清晰描述数据从入口到存储的完整流转路径,包括:

- **请求流(Request Flow)**: 从入口到响应的完整调用链
- **数据变换(Data Transformation)**: 数据在每一步如何被读取/修改/写入
- **状态变更(State Transition)**: 业务实体在流程中经历的状态变化
- **副作用(Side Effects)**: 除主流程外触发的异步操作(MQ/缓存/日志)

## 执行流程

### 1. 加载输入

#### 1.1 加载锁定PRD

```yaml
必须加载: .aisdd/workspaces/session_xxx/prd_final.lock.md
用途: 
  - 提取所有业务术语和概念定义
  - 提取所有用户故事和验收标准
  - 确保每个技术设计点都有业务来源
```

#### 1.2 加载知识库

```yaml
必须加载: .aisdd/knowledges/INDEX.md
用途:
  - 了解项目现有的技术栈和架构约定
  - 复用已有的代码块和接口规范
  - 避免与现有设计冲突
```

#### 1.3 加载模板

```yaml
必须加载: .aisdd/rules/tech-design-template.md
用途: 确保生成的文档符合团队规范格式
```

### 2. 需求规模评估

根据 PRD 的规模和复杂度,自动决定产出的文档层级:

| 需求规模 | 判断标准 | 产出文档 |
|---------|---------|---------|
| **小型需求** | 功能点 ≤ 3 个,影响模块 ≤ 2 个,预计工作量 ≤ 3 人天 | 合并版设计文档(概要与详细合一) |
| **中型需求** | 功能点 3~10 个,影响模块 2~5 个,预计工作量 ≤ 10 人天 | 概要设计 + 详细设计 |
| **大型需求** | 功能点 > 10 个,影响模块 > 5 个,预计工作量 > 10 人天 | 总体设计 + 概要设计 + 详细设计 |

### 3. 入口清单生成 ⭐ v2.0 核心

这是 v2.0 的**第一步核心工作**——在开始任何详细设计之前,先穷举所有入口。

#### 3.1 入口发现过程

```mermaid
flowchart TD
    A["解析PRD<br/>提取所有用户操作和触发条件"] --> B{"是用户主动操作?"}
    B -- 是 --> C["→ HTTP/RPC 入口"]
    B -- 否 --> D{"是时间触发?"}
    D -- 是 --> E["→ 定时任务入口"]
    D -- 否 --> F{"是外部系统通知?"}
    F -- 是 --> G["→ MQ/Webhook/回调入口"]
    F -- 否 --> H{"是内部事件?"}
    H -- 是 --> I["→ 事件监听入口"]
    
    C --> J["汇总入口清单"]
    E --> J
    G --> J
    I --> J
    
    J --> K["为每个入口标注:<br/>1. 触发条件<br/>2. 输入数据<br/>3. 处理逻辑<br/>4. 输出数据<br/>5. 关联PRD需求"]
```

#### 3.2 入口清单模板

```markdown
## N. 系统入口清单 (Entry Point Registry)

> 本章节列出了本次需求涉及的所有系统入口。**每个入口都必须有明确的触发条件、输入输出定义和关联的业务需求。**

### N.1 入口总览表

| 入口ID | 入口类型 | 入口名称 | 触发条件 | 关联PRD需求 | 优先级 |
|--------|----------|----------|----------|-------------|--------|
| EP-001 | HTTP API | 发起退款 | 用户点击"申请退款"按钮 | FR-001, FR-002 | P0 |
| EP-002 | HTTP API | 查询退款详情 | 用户进入退款详情页 | FR-005 | P0 |
| EP-003 | MQ Consumer | 退款结果通知消费 | 支付系统退款完成后发送消息 | FR-003 | P0 |
| EP-004 | 定时任务 | 超时未处理退款自动关闭 | 每5分钟扫描 | FR-007 | P1 |
| EP-005 | RPC Service | 内部退款查询 | 订单服务内部调用 | FR-006 | P0 |
| EP-006 | Webhook | 支付渠道回调 | 第三方支付平台回调 | FR-004 | P0 |

### N.2 各入口详细定义

#### EP-001: 发起退款 (HTTP API)

**基本信息**
| 属性 | 值 |
|------|-----|
| 入口类型 | HTTP RESTful API |
| 请求方法 | POST |
| 请求路径 | `/api/v1/orders/{orderId}/refund` |
| 认证方式 | JWT Bearer Token |
| 权限要求 | 用户只能对自己的订单发起退款 |
| 幂等性 | 支持 (基于 orderId + userId 去重) |
| 关联PRD | FR-001 (买家发起退款), FR-002 (填写退款原因和金额) |

**请求定义**
```json
{
  "orderId": "ORD20260419001",
  "reason": "商品质量问题",
  "amount": 99.00,
  "evidenceImages": ["https://cdn.example.com/img/001.jpg"]
}
```

**请求字段 → 业务概念映射**
| 请求字段 | 字段类型 | 必填 | 业务含义 | 对应PRD术语 | 校验规则 |
|----------|---------|------|----------|-------------|----------|
| orderId | string | ✅ | 订单标识符 | "订单编号" | 格式: ORD + 14位时间戳 |
| reason | string | ✅ | 退款原因 | "退款原因" | 枚举值,见附录A |
| amount | number | ✅ | 申请退款金额 | "退款金额" | > 0 且 <= 订单实付金额 |
| evidenceImages | string[] | ❌ | 凭证图片 | "退款凭证" | 最多5张,每张<5MB |

**响应定义**
```json
{
  "code": 0,
  "message": "success",
  "data": {
    "refundId": "REF20260419001",
    "status": "PENDING_REVIEW",
    "estimatedCompletionTime": "2026-04-19T17:00:00Z"
  }
}
```

**处理流程摘要**
```
1. 参数校验 (orderId格式, amount范围)
2. 身份认证 & 权限校验 (JWT解析, 订单归属检查)
3. 业务规则校验 (订单状态是否允许退款, 是否在退款时效内)
4. 幂等性检查 (同一订单是否已有进行中的退款)
5. 创建退款记录 (写入 refund_records 表)
6. 发送退款创建事件 (MQ: order.refund.created)
7. 返回退款ID和初始状态
```

**数据流概要**
```
[HTTP Request]
    │
    ▼
[Auth Middleware] ──→ 解析JWT获取userId
    │
    ▼
[RefundHandler.Create()] 
    │  ├─→ [RefundService.ValidateOrder()] ──→ 查询 orders 表
    │  ├─→ [RefundService.CheckRefundEligibility()] ──→ 业务规则引擎
    │  ├─→ [RefundRepository.Create()] ───→ INSERT refund_records
    │  └─→ [EventBus.Publish(RefundCreatedEvent)] ──→ MQ Topic
    │
    ▼
[HTTP Response] ──→ 返回 refundId + status
```

#### EP-003: 退款结果通知消费 (MQ Consumer)

**基本信息**
| 属性 | 值 |
|------|-----|
| 入口类型 | Message Queue Consumer |
| 消息队列 | RabbitMQ / Kafka |
| Topic/Queue | `order.refund.result.notification` |
| 消费者组 | refund-notification-group |
| 并发数 | 3 |
| 重试策略 | 指数退避, 最大重试3次 |
| 死信队列 | order.refund.result.dlq |
| 关联PRD | FR-003 (退款结果通知) |

**消息体定义**
```json
{
  "eventId": "evt_abc123",
  "eventType": "REFUND_RESULT_NOTIFICATION",
  "timestamp": "2026-04-19T16:30:00Z",
  "payload": {
    "refundId": "REF20260419001",
    "orderId": "ORD20260419001",
    "userId": 10086,
    "result": "SUCCESS",
    "actualAmount": 99.00,
    "channel": "ALIPAY",
    "channelTradeNo": "2026041922001401234567890123"
  },
  "metadata": {
    "sourceSystem": "payment-service",
    "traceId": "abc-def-123",
    "retryCount": 0
  }
}
```

**消息字段 → 业务概念映射**
| 消息字段 | 业务含义 | 对应PRD术语 | 数据去向 |
|----------|----------|-------------|----------|
| result | 退款执行结果 | "退款状态:成功/失败" | 更新 refund_records.status |
| actualAmount | 实际退款金额 | "实际退款金额" | 更新 refund_records.actual_amount |
| channel | 退款渠道 | "退款方式" | 写入 refund_records.channel |
| channelTradeNo | 渠道交易号 | "第三方流水号" | 写入 refund_records.channel_trade_no |

**处理流程摘要**
```
1. 消息体校验 (schema validation)
2. 幂等性处理 (基于 eventId 去重)
3. 更新退款记录状态 (refund_records.status = SUCCESS/FAILED)
4. 发送用户通知 (站内信 / SMS / Push)
5. 记录审计日志
```

#### EP-004: 超时未处理退款自动关闭 (定时任务)

**基本信息**
| 属性 | 值 |
|------|-----|
| 入口类型 | Scheduled Task / Cron Job |
| 调度表达式 | `0 */5 * * * *` (每5分钟) |
| 任务名称 | RefundTimeoutAutoCloseJob |
| 执行超时 | 4分钟 (小于调度间隔) |
| 分布式锁 | 是 (Redis: lock:refund:timeout:check) |
| 关联PRD | FR-007 (超时自动关闭) |

**处理逻辑**
```
1. 获取分布式锁 (防止多实例重复执行)
2. 查询超时退款记录:
   SELECT * FROM refund_records 
   WHERE status = 'PENDING_REVIEW' 
     AND created_at < NOW() - INTERVAL 72 HOUR
     LIMIT 100
3. 批量更新状态为 TIMEOUT_CLOSED
4. 发送超时关闭事件 (MQ: order.refund.timeout)
5. 释放分布式锁
```

---

### 4. 数据流与信息流设计 ⭐ v2.0 核心

在完成入口清单后,绘制完整的数据流和信息流图。

#### 4.1 数据流图 (Data Flow Diagram - DFD)

使用标准 DFD 符号描述数据在系统各组件间的流动:

```mermaid
flowchart LR
    subgraph "外部实体"
        U[👤 用户]
        PS[💳 支付宝/微信]
        IS[📱 IM推送服务]
    end

    subgraph "系统入口层"
        API[API网关<br/>HTTP Entry]
        MQ_IN[MQ Consumer<br/>Async Entry]
        CRON[调度器<br/>Scheduled Entry]
        WH[Webhook接收器<br/>Callback Entry]
    end

    subgraph "业务逻辑层"
        RS[退款Service<br/>RefundService]
        OS[订单Service<br/>OrderService]
        NS[通知Service<br/>NotificationService]
    end

    subgraph "数据访问层"
        RR[退款Repo<br/>refund_records]
        OR[订单Repo<br/>orders]
        UL[用户日志Repo<br/>user_action_logs]
    end

    subgraph "基础设施层"
        DB[(MySQL)]
        RDS[(Redis)]
        MQ_OUT[消息队列<br/>RabbitMQ/Kafka]
    end

    %% 数据流
    U -->|"①POST /refund<br/>{orderId,reason,amount}"| API
    API -->|"②RefundRequest"| RS
    RS -->|"③查询订单"| OS
    OS -->|"④OrderDTO"| RS
    RS -->|"⑤INSERT"| RR
    RR -->|"⑥写入"| DB
    RS -->|"⑦RefundCreatedEvent"| MQ_OUT
    MQ_OUT -->|"⑧退款消息"| MQ_IN
    MQ_IN -->|"⑨RefundResultPayload"| RS
    RS -->|"⑩UPDATE status"| RR
    RR -->|"⑪更新"| DB
    RS -->|"⑫NotifyCommand"| NS
    NS -->|"⑬推送指令"| IS
    
    PS -->|"退款回调"| WH
    WH -->|"PaymentCallback"| RS
    
    CRON -->|"定时触发"| RS
    RS -->|"读取超时记录"| RR
    RDS -.->|"分布式锁"| CRON
```

#### 4.2 信息流与业务数据对照表 ⭐ v2.0 核心

这是连接**技术设计**与**PRD业务文档**的关键桥梁。每一行都是一个"技术 ↔ 业务"的映射点。

```markdown
## M. 信息流与业务数据对照表 (Information Flow Mapping)

> 本表建立了技术数据结构与 PRD 业务术语之间的精确映射关系。
> **规则**: PRD 中出现的每一个业务术语,必须在本表中找到对应的技术字段;反之亦然。

### M.1 核心业务实体映射

| PRD 业务术语 | 定义(来自PRD) | 技术实体 | 数据库表 | 核心字段 | 状态枚举 |
|-------------|---------------|----------|----------|----------|----------|
| **订单** | 用户购买商品产生的交易记录 | Order | orders | id, user_id, total_amount, status | PENDING/PAID/SHIPPED/COMPLETED/CANCELLED |
| **退款单** | 用户发起的资金退还申请 | RefundRecord | refund_records | id, order_id, user_id, amount, status | PENDING_REVIEW/APPROVED/PROCESSING/SUCCESS/FAILED/TIMEOUT_CLOSED/CANCELLED |
| **退款原因** | 用户选择或填写的退款原因 | RefundReason | enum (代码内) | code, label, description | QUALITY_ISSUE/NOT_AS_DESCRIBED/CHANGE_MIND/OTHER |
| **退款凭证** | 用户上传的证明材料 | EvidenceImage | evidence_images (独立表或OSS路径) | id, refund_id, url, uploaded_at | — |
| **退款时效** | 从下单到可以发起退款的时间窗口 | RefundWindow | 配置项/常量 | max_hours_after_delivery | 默认72小时 |

### M.2 全链路数据变换追踪

以"发起退款"为例,追踪数据从用户输入到持久化的完整变换过程:

| 步骤 | 组件 | 输入数据 | 变换动作 | 输出数据 | 对应业务规则 |
|------|------|----------|----------|----------|-------------|
| 1 | API Gateway | HTTP Raw Body | JSON反序列化 + 参数校验 | RefundCreateRequest DTO | FR-002: 必须填写退款原因和金额 |
| 2 | Auth Middleware | JWT Token | Token解析 + 用户身份提取 | UserContext(userId, roles) | 安全基线: 必须已登录 |
| 3 | RefundHandler | RefundCreateRequest + UserContext | 组装Service入参 | CreateRefundCommand | — |
| 4 | RefundService | CreateRefundCommand | **业务规则校验** | ValidationResult | FR-001: 仅买家可发起; 订单状态必须在[PAID, SHIPPED]; 在退款时效内 |
| 5 | RefundService | 通过校验的 Command | **构建领域对象** | Refund Aggregate | DDD: 创建退款聚合根 |
| 6 | RefundRepository | Refund Aggregate | **ORM映射** | INSERT SQL | 持久化 |
| 7 | EventBus | Refund Aggregate | **领域事件序列化** | RefundCreatedEvent (JSON) | FR-003: 触发后续通知流程 |
| 8 | ResponseAssembler | Refund Aggregate | **DTO组装** | RefundCreateResponse | 返回给前端 |

### M.3 状态机与业务流程对应

```mermaid
stateDiagram-v2
    [*] --> PENDING_REVIEW : 用户发起退款(EP-001)\nFR-001
    PENDING_REVIEW --> APPROVED : 审核通过\n(FR-008 自动审核 / FR-009 人工审核)
    PENDING_REVIEW --> REJECTED : 审核拒绝\n(FR-010)
    PENDING_REVIEW --> TIMEOUT_CLOSED : 超过72小时\n(FR-007 定时任务EP-004)
    PENDING_REVIEW --> CANCELLED : 用户取消\n(FR-011)
    
    APPROVED --> PROCESSING : 进入退款处理\n(调用支付渠道)
    PROCESSING --> SUCCESS : 退款到账\n(EP-003 MQ消费)\nFR-003
    PROCESSING --> FAILED : 退款失败\n(EP-003 MQ消费)\nFR-004
    
    SUCCESS --> [*]
    FAILED --> [*]: 可重新发起
    REJECTED --> [*]: 可修改后重新发起
    TIMEOUT_CLOSED --> [*]
    CANCELLED --> [*]

    note right of PENDING_REVIEW
        PRD术语: "待审核"
        业务含义: 退款申请已提交,
        等待系统自动审核或人工审核
    end note
    
    note right of SUCCESS
        PRD术语: "退款成功"
        业务含义: 资金已原路返回,
        用户可在支付App查看
    end note
```

### M.4 接口 → 业务功能 → 数据表 三角追溯矩阵

```markdown
## T. 三角追溯矩阵 (Triangulation Traceability Matrix)

> 这是技术文档最重要的索引表。它确保:每一个接口都能追溯到业务功能,每一个业务功能都能追溯到数据表。

| 接口(入口) | 业务功能(PRD) | 操作的数据表 | 涉及的字段 | 数据变更类型 |
|-----------|--------------|-------------|-----------|------------|
| EP-001 POST /refund | FR-001 发起退款 | refund_records | id, order_id, user_id, amount, reason, status | INSERT |
| EP-001 POST /refund | FR-001 发起退款 | orders | status (可能变更) | UPDATE (可选) |
| EP-002 GET /refund/{id} | FR-005 查询退款详情 | refund_records | 全部字段 (只读) | SELECT |
| EP-003 MQ Consumer | FR-003 退款结果通知 | refund_records | status, actual_amount, channel, channel_trade_no | UPDATE |
| EP-003 MQ Consumer | FR-003 退款结果通知 | user_action_logs | action_type, ref_id, detail | INSERT (审计日志) |
| EP-004 Cron Job | FR-007 超时自动关闭 | refund_records | status, closed_reason, closed_at | UPDATE |
| EP-005 RPC | FR-006 内部查询 | refund_records | 全部字段 (只读) | SELECT |
| EP-006 Webhook | FR-004 支付回调 | refund_records | channel_callback_raw | UPDATE (追加原始回调) |
```

---

### 5. 详细设计内容生成

#### 5.1 API 契约定义

生成 OpenAPI / Proto 结构定义:

```yaml
openapi: 3.0.0
info:
  title: 订单退款 API
  version: 1.0.0
paths:
  /api/v1/orders/{orderId}/refund:
    post:
      summary: 发起退款 (EP-001)
      description: |
        关联PRD: FR-001, FR-002
        入口类型: HTTP API
        幂等性: 支持 (基于 orderId + userId)
      parameters:
        - name: orderId
          in: path
          required: true
          schema:
            type: string
            pattern: '^ORD\\d{14}$'
            description: '订单编号 (PRD术语: "订单编号")'
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/RefundCreateRequest'
      responses:
        '200':
          description: 退款申请创建成功
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/RefundCreateResponse'
        '400':
          description: 参数错误
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/ErrorResponse'
        '409':
          description: 冲突 (重复发起/状态不允许)
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/ErrorResponse'
components:
  schemas:
    RefundCreateRequest:
      type: object
      required: [reason, amount]
      properties:
        reason:
          $ref: '#/components/schemas/RefundReasonEnum'
          description: '退款原因 (PRD术语: "退款原因", 见FR-002)'
        amount:
          type: number
          format: decimal
          minimum: 0.01
          description: '退款金额 (PRD术语: "退款金额"), 单位:元, 必须 <= 订单实付金额'
        evidenceImages:
          type: array
          items:
            type: string
            format: uri
          maxItems: 5
          description: '凭证图片URL列表 (PRD术语: "退款凭证")'
    RefundCreateResponse:
      type: object
      properties:
        refundId:
          type: string
          description: '退款单号 (PRD术语: "退款编号")'
        status:
          $ref: '#/components/schemas/RefundStatusEnum'
          description: '当前退款状态 (PRD术语: "退款状态")'
        estimatedCompletionTime:
          type: string
          format: date-time
          description: '预计完成时间'
```

#### 5.2 数据库变更(DDL)

生成数据库表结构变更脚本,**每个字段都标注业务含义**:

```sql
-- ============================================================
-- 表名: refund_records (退款记录表)
-- PRD对应: "退款单" 业务实体 (详见 M.1 核心业务实体映射)
-- 职责: 存储每一次退款申请的完整生命周期数据
-- ============================================================
CREATE TABLE `refund_records` (
  -- ---- 主键 ----
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '主键',
  
  -- ---- 业务关联字段 ----
  `order_id` VARCHAR(64) NOT NULL COMMENT '订单编号 (关联orders.id, PRD术语:"订单编号")',
  `user_id` BIGINT UNSIGNED NOT NULL COMMENT '买家用户ID (关联users.id)',
  
  -- ---- 金额字段 ----
  `apply_amount` DECIMAL(10,2) NOT NULL COMMENT '申请退款金额 (PRD术语:"申请退款金额", 单位:元)',
  `actual_amount` DECIMAL(10,2) DEFAULT NULL COMMENT '实际退款金额 (PRD术语:"实际退款金额", 退款成功后由支付回调写入)',
  
  -- ---- 状态字段 ----
  `status` TINYINT NOT NULL DEFAULT 0 COMMENT '退款状态 (见状态枚举定义): 0-待审核 1-审核通过 2-处理中 3-成功 4-失败 5-超时关闭 6-已取消',
  `status_desc` VARCHAR(32) DEFAULT NULL COMMENT '状态描述 (冗余字段,便于展示和排查)',
  
  -- ---- 退款原因 ----
  `reason_code` VARCHAR(32) NOT NULL COMMENT '原因编码 (PRD术语:"退款原因", 枚举值见附录A)',
  `reason_detail` VARCHAR(500) DEFAULT NULL COMMENT '原因补充说明 (用户手动输入的文字描述)',
  
  -- ---- 退款凭证 ----
  `evidence_count` TINYINT UNSIGNED DEFAULT 0 COMMENT '凭证图片数量 (0-5张)',
  
  -- ---- 渠道信息 (退款处理后由回调填充) ----
  `channel` VARCHAR(16) DEFAULT NULL COMMENT '退款渠道 (ALIPAY/WXPAY/BANK_TRANSFER), 由支付回调写入',
  `channel_trade_no` VARCHAR(64) DEFAULT NULL COMMENT '渠道交易号 (第三方流水号, 用于对账和查账)',
  `channel_callback_raw` TEXT DEFAULT NULL COMMENT '渠道回调原始报文 (JSON格式, 用于问题排查)',
  
  -- ---- 审核信息 ----
  `review_type` TINYINT DEFAULT 0 COMMENT '审核方式: 0-自动审核 1-人工审核',
  `reviewer_id` BIGINT UNSIGNED DEFAULT NULL COMMENT '审核人ID (人工审核时填写)',
  `reviewed_at` TIMESTAMP NULL DEFAULT NULL COMMENT '审核时间',
  `reject_reason` VARCHAR(255) DEFAULT NULL COMMENT '拒绝原因 (审核拒绝时填写)',
  
  -- ---- 时间字段 ----
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间 (即用户发起退款的时间)',
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '最后更新时间',
  `finished_at` TIMESTAMP NULL DEFAULT NULL COMMENT '完成时间 (终态时写入: 成功/失败/超时/取消)',
  
  -- ---- 主键与索引 ----
  PRIMARY KEY (`id`),
  -- 业务查询索引: 按订单号查退款记录
  KEY `idx_order_id` (`order_id`),
  -- 用户维度查询: 查询某用户的退款列表
  KEY `idx_user_id` (`user_id`),
  -- 状态筛选: 查询待处理的退款 (定时任务使用)
  KEY `idx_status_created` (`status`, `created_at`),
  -- 渠道对账: 按渠道交易号查询
  KEY `idx_channel_trade_no` (`channel_trade_no`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='退款记录表 (PRD业务实体: 退款单)';
```

**字段 → PRD 业务术语 完整对照表**:

| 字段名 | PRD术语 | 数据来源 | 写入时机 | 可读/可写 |
|--------|---------|----------|----------|----------|
| id | 退款编号(系统生成) | 自增主键 | INSERT时 | 只读 |
| order_id | 订单编号 | 用户输入(路径参数) | INSERT时 | 只读 |
| user_id | 买家身份 | JWT解析 | INSERT时 | 只读 |
| apply_amount | 申请退款金额 | 用户输入 | INSERT时 | 只读 |
| actual_amount | 实际退款金额 | 支付渠道回调 | UPDATE(EP-003/EP-006) | 只读 |
| status | 退款状态 | 业务流程驱动 | 多步骤UPDATE | 只读 |
| reason_code | 退款原因 | 用户选择 | INSERT时 | 只读 |
| reason_detail | 原因补充说明 | 用户输入 | INSERT时 | 只读 |
| channel | 退款方式 | 支付渠道决定 | UPDATE(EP-003) | 只读 |
| channel_trade_no | 第三方流水号 | 支付渠道返回 | UPDATE(EP-006) | 只读 |
| review_type | 审核方式 | 系统判定 | UPDATE(审核时) | 只读 |
| reject_reason | 拒绝原因 | 审核人填写 | UPDATE(拒绝时) | 只读 |

#### 5.3 时序图(必须覆盖所有入口)

**不再只有一个大时序图,而是按入口分别绘制**:

##### EP-001: 发起退款 (HTTP同步流程)

```mermaid
sequenceDiagram
    participant U as 👤 用户
    participant GW as 🌐 API网关
    participant H as Handler<br/>RefundHandler
    participant S as Service<br/>RefundService
    participant O as OrderService
    participant R as Repo<br/>RefundRepo
    participant DB as 💾 MySQL
    participant MQ as 📨 RabbitMQ
    participant Cache as ⚡ Redis

    U->>GW: POST /api/v1/orders/{orderId}/refund<br/>{reason, amount}
    GW->>H: 路由 + 认证中间件
    
    Note over H: Step1: 参数校验
    H->>H: 校验 orderId 格式<br/>校验 amount > 0
    
    Note over H: Step2: 权限校验
    H->>Cache: 分布式锁 lock:refund:{orderId}:create
    Cache-->>H: 获取锁成功
    
    Note over S: Step3: 业务规则校验
    H->>S: CreateRefundCommand
    S->>O: GetOrder(orderId)
    O->>DB: SELECT * FROM orders WHERE id=?
    DB-->>O: OrderEntity
    O-->>S: OrderDTO
    S->>S: 校验规则:<br/>1. order.userId == currentUserId<br/>2. order.status IN [PAID, SHIPPED]<br/>3. now - order.deliveredAt < 72h<br/>4. amount <= order.paidAmount
    
    Note over R: Step4: 持久化
    S->>R: Save(refundAggregate)
    R->>DB: INSERT INTO refund_records ...
    DB-->>R: InsertResult (refundId)
    R-->>S: RefundAggregate with ID
    
    Note over MQ: Step5: 发布领域事件
    S->>MQ: Publish(RefundCreatedEvent)<br/>Topic: order.refund.created
    
    Note over Cache: Step6: 释放锁
    S->>Cache: DEL lock:refund:{orderId}:create
    
    S-->>H: RefundCreateResult
    H-->>GW: {refundId, status: PENDING_REVIEW}
    GW-->>U: 201 Created
```

##### EP-003: 退款结果通知 (MQ异步流程)

```mermaid
sequenceDiagram
    participant PS as 💳 支付服务
    participant MQ as 📨 RabbitMQ
    participant C as Consumer<br/>RefundResultConsumer
    participant S as Service<br/>RefundService
    participant R as Repo<br/>RefundRepo
    participant DB as 💾 MySQL
    participant NS as 📢 通知服务
    participant Log as 📋 审计日志

    PS->>MQ: 发送退款结果消息<br/>Topic: order.refund.result.notification
    MQ->>C: 投递消息
    
    Note over C: Step1: 消息校验
    C->>C: Schema Validation<br/>EventId 去重检查
    
    Note over S: Step2: 更新退款状态
    C->>S: ProcessRefundResultCommand
    S->>R: FindById(refundId)
    R->>DB: SELECT * FROM refund_records WHERE id=?
    DB-->>R: RefundRecord
    R-->>S: RefundEntity
    
    alt 退款成功
        S->>S: status = SUCCESS<br/>actual_amount = payload.amount<br/>channel = payload.channel<br/>channel_trade_no = payload.tradeNo
    else 退款失败
        S->>S: status = FAILED<br/>记录失败原因
    end
    
    S->>R: UpdateStatus(refundEntity)
    R->>DB: UPDATE refund_records SET ... WHERE id=?
    DB-->>R: OK
    
    Note over NS: Step3: 发送通知
    S->>NS: SendRefundNotification(userId, refundId, result)
    NS->>NS: 推送站内信 + SMS + AppPush
    
    Note over Log: Step4: 审计日志
    S->>Log: AuditLog(action=REFUND_RESULT, detail=...)
    
    S-->>C: ProcessResult(ACK)
    C-->>MQ: ACK (消息消费成功)
```

##### EP-004: 超时自动关闭 (定时任务流程)

```mermaid
sequenceDiagram
    participant Scheduler as ⏰ 调度器
    participant Job as 🔧 TimeoutCloseJob
    participant Lock as 🔒 Redis锁
    participant S as Service<br/>RefundService
    participant R as Repo<br/>RefundRepo
    participant DB as 💾 MySQL
    participant MQ as 📨 RabbitMQ

    Scheduler->>Job: 触发 (每5分钟)
    
    Note over Lock: Step1: 获取分布式锁
    Job->>Lock: SETNX lock:refund:timeout:check TTL=240s
    Lock-->>Job: 获取成功 (另一实例未执行)
    
    Note over R: Step2: 查询超时记录
    Job->>S: ExecuteTimeoutCheck()
    S->>R: FindPendingTimeoutRecords(limit=100)
    R->>DB: SELECT * FROM refund_records<br/>WHERE status='PENDING_REVIEW'<br/>AND created_at < NOW() - INTERVAL 72 HOUR<br/>LIMIT 100
    DB-->>R: RefundRecord[] (最多100条)
    R-->>S: records
    
    Note over DB: Step3: 批量更新
    loop 每条超时记录
        S->>R: BatchUpdateStatus(ids, TIMEOUT_CLOSED)
        R->>DB: UPDATE refund_records<br/>SET status=5, closed_reason='TIMEOUT'<br/>WHERE id IN (...)
    end
    DB-->>R: affected rows
    
    Note over MQ: Step4: 发布超时事件
    S->>MQ: Publish(RefundTimeoutEvents[])
    
    Note over Lock: Step5: 释放锁
    Job->>Lock: DEL lock:refund:timeout:check
    
    Job-->>Scheduler: 完成 (耗时 < 4min)
```

#### 5.4 影响范围评估

评估本次设计对现有系统的影响:

```markdown
## 影响范围评估

### 直接影响模块
1. **订单模块** (`internal/order/`)
   - 新增退款相关接口
   - 修改订单状态流转逻辑 (增加 REFUNDING 中间状态)
   
2. **支付模块** (`internal/payment/`)
   - 新增退款渠道适配
   - 新增退款结果回调处理
   
3. **库存模块** (`internal/inventory/`)
   - 新增库存回滚逻辑 (退款成功后恢复库存)

### 间接影响
- **消息队列**: 新增 2 个 Topic (order.refund.created, order.refund.result.notification)
- **数据库**: 新增 `refund_records` 表, `orders` 表新增 `refund_status` 字段
- **缓存**: 需要缓存退款状态 (Redis Key: refund:{orderId}:status)
- **定时任务**: 新增 1 个超时关闭 Job

### 入口影响清单
| 受影响的现有入口 | 影响类型 | 说明 |
|-----------------|---------|------|
| GET /api/v1/orders/{id} | 响应扩展 | 返回数据新增 refundInfo 字段段 |
| POST /api/v1/orders/{id}/cancel | 前置校验增强 | 有进行中的退款时不允许取消订单 |
| GET /api/v1/users/{id}/orders | 查询扩展 | 列表接口支持按退款状态筛选 |
```

### 6. 输出草稿

生成技术设计草稿文件:
- 路径: `.aisdd/workspaces/session_YYYYMMDD_HHMMSS/tech_design_draft.md`
- 版本号: V1.0.0

---

## 文档结构模板

### 小型需求(合并版)模板

```markdown
# [功能名称] 技术设计文档

## 1. 文档信息
- **文档版本**: V1.0.0
- **关联 PRD**: [PRD 文档标题] Vx.x.x
- **需求规模评估**: [小型] —— 功能点 N 个,影响模块 N 个
- **创建日期**: YYYY-MM-DD

## 2. 版本修订记录
| 版本号 | 修订日期 | 修订人 | 关联 PRD 版本 | 变更类型 | 变更描述 | 影响范围 |
|-------|---------|-------|-------------|---------|---------|---------|
| V1.0.0 | YYYY-MM-DD | AI Agent | PRD Vx.x.x | 新建 | 初始版本 | — |

## 3. 需求映射
| PRD 需求编号 | 需求描述 | 优先级 | 来源版本 |
|------------|---------|-------|---------|
| FR-001 | XXX | P0 | PRD V1.0.0 |

## 4. 系统入口清单 ⭐
### 4.1 入口总览表
### 4.2 各入口详细定义 (含请求/响应/字段映射)

## 5. 整体设计概述
### 5.1 设计目标
### 5.2 技术方案简述
### 5.3 模块结构图

## 6. 数据流与信息流 ⭐
### 6.1 数据流图 (DFD)
### 6.2 业务实体映射表 (技术↔PRD术语)
### 6.3 全链路数据变换追踪
### 6.4 状态机图 (含PRD术语注释)

## 7. 三角追溯矩阵 ⭐
### 7.1 接口→功能→数据表 映射

## 8. 详细设计
### 8.1 后端设计
- 接口定义(URL、Method、请求/响应参数)
- 数据库变更(DDL 语句 + 字段业务含义标注)
- 核心业务逻辑(按时序图分入口绘制)

### 8.2 前端设计 (如有)
- UI 组件设计
- 页面路由
- 状态管理
- 接口调用封装

## 9. 影响范围与依赖
### 9.1 影响的现有模块
### 9.2 外部依赖
### 9.3 入口影响清单

## 10. 测试要点
## 11. 风险评估
```

### 概要设计模板(中型及以上需求)

```markdown
# [系统/模块名称] 概要设计说明书

## 1. 文档信息
## 2. 版本修订记录
## 3. 需求概述
### 3.1 需求来源
### 3.2 功能需求清单
### 3.3 非功能需求
### 3.4 UI 设计概述 (如有)

## 4. 系统架构设计
### 4.1 整体架构图
### 4.2 技术栈选型与理由
### 4.3 模块划分与职责
### 4.4 模块间依赖关系图

## 5. 系统入口清单 ⭐
### 5.1 入口总览表 (全类型)
### 5.2 HTTP API 入口详解
### 5.3 RPC / MQ / 定时任务 / 回调入口详解

## 6. 数据架构设计
### 6.1 核心数据模型(ER 图)
### 6.2 数据流转设计 (DFD)
### 6.3 业务实体映射 (技术↔PRD术语对照)
### 6.4 存储方案选型

## 7. 接口总体设计
### 7.1 内部接口规范
### 7.2 外部接口规范

## 8. 信息流与追溯设计 ⭐
### 8.1 全链路数据变换追踪
### 8.2 状态机定义 (含PRD术语)
### 8.3 三角追溯矩阵 (接口→功能→数据表)

## 9. 部署架构设计
## 10. 关键技术决策与折衷
## 11. 风险评估与应对策略
## 12. 后续详细设计任务拆解
```

### 详细设计模板

```markdown
# [模块名称] 详细设计说明书

## 1. 文档信息
## 2. 版本修订记录
## 3. 模块概述
### 3.1 模块定位与职责
### 3.2 与概要设计的关系
### 3.3 需求映射

## 4. 入口级详细设计 ⭐ (按入口组织,而非按功能组织)
### 4.1 EP-xxx: [入口名称] 详细设计
#### 4.1.1 接口契约 (OpenAPI/Proto)
#### 4.1.2 请求/响应字段 → PRD术语映射表
#### 4.1.3 处理流程 (Mermaid时序图)
#### 4.1.4 数据变换追踪表
#### 4.1.5 异常分支处理
### 4.2 EP-xxx: [下一个入口] 详细设计
...

## 5. 数据结构详细设计
### 5.1 数据库表结构(DDL + 每个字段的业务含义)
### 5.2 字段 → PRD术语 完整对照表
### 5.3 索引设计及理由
### 5.4 数据迁移方案

## 6. 核心算法/业务规则说明
## 7. 异常处理设计 (按异常场景→对应入口组织)
## 8. 配置项说明
## 9. 性能设计
## 10. 安全设计
## 11. 测试要点 (按入口组织测试用例)
```

---

## 版本管理

### 版本号规范

采用语义化版本号(SemVer)格式: `主版本号.次版本号.修订号`

- **主版本号(Major)**: 重大架构变更、不兼容的接口改动
- **次版本号(Minor)**: 新增功能模块、新增接口、向前兼容的功能扩展
- **修订号(Patch)**: Bug 修复、文档错误更正、小幅优化

### 版本联动机制

技术设计文档的版本必须与 PRD 文档的版本联动:

| PRD 变更类型 | 技术设计文档操作 | 版本变更 |
|------------|----------------|---------|
| 新增功能需求 | 新增对应的设计章节 + 入口定义 + 数据流 | 次版本号 +1 |
| 修改/删除现有需求 | 修改或删除对应设计内容 + 更新入口/数据流 | 次版本号 +1 |
| 仅修正 PRD 文字/格式 | 无需变更设计文档 | 不变更 |
| 架构级重大调整 | 重新设计并标注废弃内容 | 主版本号 +1 |

---

## 质量检查

Agent 在生成文档后、交付前必须执行以下自检:

| # | 检查项 | 通过标准 | v2.0新增 |
|---|-------|---------|---------|
| 1 | PRD 依赖检查 | 文档中明确标注了关联 PRD 的版本号 | |
| 2 | 需求映射检查 | 每个设计功能点都能追溯到 PRD 需求条目 | |
| 3 | **入口完整性检查**⭐ | 所有入口(HTTP/RPC/MQ/Cron/Webhook/事件)均已枚举,无遗漏 | ✅ 新增 |
| 4 | **入口→需求关联检查**⭐ | 每个入口都标注了关联的 PRD 需求编号 | ✅ 新增 |
| 5 | **数据流完整性检查**⭐ | 每个入口都有对应的完整数据流(从输入到持久化) | ✅ 新增 |
| 6 | **业务术语映射检查**⭐ | PRD 中的每个业务术语都能找到对应的技术字段 | ✅ 新增 |
| 7 | **三角追溯检查**⭐ | 接口→功能→数据表的追溯矩阵无断裂 | ✅ 新增 |
| 8 | **时序图覆盖检查**⭐ | 每个入口都有独立的时序图,不是笼统的一个大图 | ✅ 新增 |
| 9 | 接口完整性检查 | 每个接口定义了完整的请求/响应参数和错误码 | |
| 10 | DDL字段标注检查 | 每个数据库字段都有业务含义注释和PRD术语映射 | ✅ 增强 |
| 11 | 异常处理检查 | 覆盖了主要异常场景及处理方式 | |
| 12 | 影响范围检查 | 标注了对现有模块和入口的影响 | ✅ 增强 |
| 13 | 引用完整性检查 | 所有文档内引用和外部引用均可追溯 | |
| 14 | 模板完整性检查 | 各章节无缺失,无空占位符 | |

## 禁止行为

Agent 在生成文档时严禁以下行为:

- ❌ 在 PRD 缺失或 PRD 版本无效的情况下生成技术设计文档
- ❌ **遗漏任何类型的入口**(特别是 MQ Consumer 和定时任务这类"隐形入口") ⭐ v2.0
- ❌ **只画一个大时序图而不按入口拆分** ⭐ v2.0
- ❌ **DDL 字段缺少业务含义注释** ⭐ v2.0
- ❌ **缺少技术字段与 PRD 业务术语的映射关系** ⭐ v2.0
- ❌ 在有 UI 文档的情况下忽略 UI 信息,生成与设计稿不一致的前端设计
- ❌ 跳过规模评估,盲目套用模板
- ❌ 生成空洞的章节内容(如"待补充"、"略"等占位语)
- ❌ 忽略 PRD 更新,仍基于旧版本 PRD 生成或更新文档
- ❌ 在更新文档时遗漏修改版本修订记录
- ❌ 生成的技术方案与 PRD 需求无追溯关系

## 输出产物

| 产物类型 | 路径 | 说明 |
|---------|------|------|
| 技术设计草稿 | `.aisdd/workspaces/session_xxx/tech_design_draft.md` | 技术设计初稿(含入口清单+数据流+追溯矩阵) |
| API 契约 | `.aisdd/workspaces/session_xxx/contracts/api.md` | OpenAPI 定义文件(含PRD术语标注) |
| DDL 脚本 | `.aisdd/workspaces/session_xxx/ddl/` | 数据库变更脚本(含字段业务含义注释) |
| 入口清单 | `.aisdd/workspaces/session_xxx/entry_registry.md` | 独立的入口清单文件(可选,用于快速查阅) |

## 相关 Skill

- **前置 Skill**: 
  - [prd-review](../prd-review/SKILL.md) - PRD 评审通过后触发
  - [kb-manager](../kb-manager/SKILL.md) - 提供知识库上下文(现有入口和技术栈)
- **后续 Skill**: 
  - [tech-design-review](../tech-design-review/SKILL.md) - 技术设计评审(会重点检查入口完整性和追溯性)
  - [task-planner](../task-planner/SKILL.md) - 基于设计拆分任务(可按入口拆分任务)
