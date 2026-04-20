---
skillId: kb-manager
name: 知识库生成与维护
version: 2.0.0
description: 建立项目的"大脑"。支持新项目(依赖用户输入)和旧项目(codebase+用户输入)两种模式构建知识库,生成带有元数据索引的双模知识库,支持增量更新与全量重建
trigger:
  - 执行 init 后自动触发
  - 每次 Git 合并/提交 PR 后触发增量更新
  - 用户手动执行 kb-update
dependencies:
  - init
output:
  - .aisdd/knowledges/INDEX.md
  - .aisdd/knowledges/business/**/*
  - .aisdd/knowledges/tech/**/*
tags: [knowledge-base, indexing, documentation, rag, codebase-analysis]
---

# 知识库生成与维护 Skill

## 概述

知识库生成与维护 Skill 是整个 SDD/TDD 流程的**核心基础设施**。它负责从代码库、已有文档和用户输入中提取结构化知识,构建**双模知识库**(Business + Tech),为后续 PRD 生成、技术设计、任务规划等所有环节提供精准的上下文支撑。

> **核心理念**: 知识库是 AI Agent 理解项目的"长期记忆"。没有高质量的知识库,AI Agent 只能基于单次对话上下文工作,无法形成对项目的系统性理解。

## 执行前置检查

### 步骤 0: 环境检测

在执行任何知识库操作前,必须先检查项目环境:

```mermaid
flowchart TD
    A[开始执行 kb-manager] --> B{.aisdd/ 目录存在?}
    B -- 否 --> C[❌ 错误: 请先执行 init]
    C --> Z[终止]
    B -- 是 --> D{.aisdd/knowledges/ 目录存在?}
    D -- 否 --> E[📦 执行: 全量初始化模式]
    D -- 是 --> F{INDEX.md 存在且有效?}
    F -- 否 --> G[⚠️ INDEX.md 损坏 → 执行全量重建]
    F -- 是 --> H[🔄 执行: 增量更新模式]
    E --> I[进入知识库生成流程]
    G --> I
    H --> J[进入增量更新流程]
```

**判断逻辑说明**:

| 检查项 | 判定条件 | 执行策略 |
|--------|----------|----------|
| `.aisdd/` 不存在 | 目录缺失 | **终止**,提示用户先执行 `init` |
| `.aisdd/knowledges/` 不存在 | 首次运行或被删除 | **全量初始化** - 创建目录并生成知识库 |
| `INDEX.md` 不存在或格式错误 | 索引文件损坏或丢失 | **全量重建** - 清空并重新生成 |
| 以上均正常 | 知识库已建立 | **增量更新** - 仅处理变更部分 |

---

## 知识库生成逻辑

### 模式一: 新项目初始化 (无代码 / 代码极少)

**适用场景**: 
- 全新项目,尚无业务代码
- 只有脚手架代码,无业务逻辑
- 项目处于需求分析阶段

**数据来源**: 用户输入 + 后续文档归档

```mermaid
flowchart TD
    A[新项目初始化] --> B{是否有用户输入?}
    B -- 否 --> C[📝 提示用户提供信息]
    C --> C1[项目背景与目标]
    C --> C2[业务领域描述]
    C --> C3[技术选型偏好]
    C1 & C2 & C3 --> D[生成初始业务知识文档]
    
    B -- 是 --> D
    
    D --> E[创建 business/domain-model.md<br/>领域模型初稿]
    D --> F[创建 business/requirements/<br/>initial-requirements.md<br/>初始需求记录]
    D --> G[创建 tech/architecture/<br/>tech-stack-decision.md<br/>技术选型决策]
    
    E & F & G --> H[生成 INDEX.md 索引]
    H --> I[✅ 新项目知识库初始化完成]
    I --> J[📌 后续: 代码产生后切换到模式二]
```

#### 新项目初始化详细步骤

**步骤 1: 收集用户输入**

通过交互式问答收集以下信息:

| 信息类别 | 必填 | 收集方式 | 示例 |
|----------|------|----------|------|
| 项目名称 | ✅ | 直接询问 | "电商订单管理系统" |
| 项目目标 | ✅ | 自由文本 | "实现订单全生命周期管理..." |
| 核心业务领域 | ✅ | 多选/自由输入 | ["订单", "支付", "库存", "用户"] |
| 目标用户/角色 | ✅ | 列举 | ["买家", "卖家", "运营", "客服"] |
| 技术栈偏好 | ❌ | 选择 + 补充 | Go + Gin + MySQL |
| 关键业务流程 | ❌ | 文本描述 | "下单→支付→发货→确认收货" |
| 外部系统集成 | ❌ | 列举 | ["支付宝", "微信支付", "物流API"] |
| 非功能性需求 | ❌ | 文本描述 | "QPS > 1000, 可用性 99.9%" |

**步骤 2: 生成初始知识库文档**

根据用户输入,生成以下最小可用文档集:

```
.aisdd/knowledges/
├── INDEX.md                          # 知识库索引
├── business/
│   ├── domain-model.md               # 领域模型初稿(基于用户描述)
│   └── requirements/
│       └── initial-requirements.md   # 初始需求记录(用户口述整理)
└── tech/
    └── architecture/
        └── tech-stack-decision.md    # 技术选型决策记录
```

**步骤 3: 输出提示**

```
✅ 新项目知识库初始化完成!

📚 已生成文档:
   • business/domain-model.md          (领域模型初稿)
   • business/requirements/initial-requirements.md  (初始需求)
   • tech/architecture/tech-stack-decision.md      (技术选型)

💡 下一步建议:
   1. 开始编写代码后,执行 kb-update --mode=codebase 切换到完整模式
   2. 如有 PRD/设计文档,放入 knowledges/business/ 并执行 kb-update
   3. 每次重要迭代后执行 kb-update 保持知识库同步
```

---

### 模式二: 旧项目全量构建 (已有大量代码) ⭐ 重点

**适用场景**: 
- 已有大量业务代码的存量项目
- 需要为现有项目建立 AI 编程知识库
- 项目迁移到 SDD/TDD 流程

**数据来源**: Codebase 深度分析 + 用户补充输入

```mermaid
flowchart TD
    A[旧项目全量构建] --> B[Phase 1: 项目指纹采集]
    B --> B1[技术栈识别]
    B --> B2[目录结构与架构分析]
    B --> B3[依赖关系图谱]
    
    B1 & B2 & B3 --> C[Phase 2: 业务知识逆向工程]
    C --> C1[从代码注释/文档抽取业务术语]
    C --> C2[从 API 路由识别业务能力]
    C --> C3[从数据库模型识别领域实体]
    C --> C4[从配置文件识别业务规则]
    
    C1 & C2 & C3 & C4 --> D[Phase 3: 技术知识深度索引]
    D --> D1[架构分层文档生成]
    D --> D2[核心模块功能清单]
    D --> D3[API 契约文档生成]
    D --> D4[代码模式与规范识别]
    D --> D5[测试覆盖分析]
    
    D1 & D2 & D3 & D4 & D5 --> E[Phase 4: 用户验证与补充]
    E --> E1[展示生成的知识库摘要]
    E --> E2[请求用户确认/修正]
    E --> E3[合并用户补充信息]
    
    E1 & E2 & E3 --> F[Phase 5: 索引构建与持久化]
    F --> F1[生成完整 INDEX.md]
    F --> F2[写入所有知识文档]
    F --> F3[输出构建报告]
    
    F1 & F2 & F3 --> G[✅ 知识库构建完成]
```

#### Phase 1: 项目指纹采集

##### 1.1 技术栈识别

自动检测并记录:

```markdown
---
uuid: kb-tech-fingerprint-001
type: tech.fingerprint
title: 项目技术指纹
scan_time: 2026-04-19
---

## 语言与框架

| 类别 | 检测值 | 置信度 | 依据文件 |
|------|--------|--------|----------|
| 主语言 | Java | 100% | pom.xml, *.java 文件数占比 |
| Web框架 | Spring Boot | 95% | spring-boot-starter-web 依赖 |
| ORM框架 | MyBatis-Plus | 90% | mybatis-plus 依赖, Mapper 接口 |
| 数据库 | MySQL 8.0 | 85% | mysql-connector 版本, SQL 方言 |
| 缓存 | Redis | 80% | spring-data-redis 依赖 |
| 消息队列 | Kafka | 70% | spring-kafka 依赖 |

## 构建工具

| 工具 | 版本 | 配置文件 |
|------|------|----------|
| Maven | 3.8.x | pom.xml |
| JDK | 17 | java.version 属性 |

## 关键依赖版本

| 依赖 | 版本 | 用途 |
|------|------|------|
| spring-boot | 3.2.0 | 基础框架 |
| mybatis-plus | 3.5.5 | ORM |
| redisson | 3.25.0 | 分布式锁/缓存 |
| hutool | 5.8.24 | 工具库 |
| sa-token | 1.37.0 | 权限认证 |
```

##### 1.2 目录结构与架构分析

分析项目目录,识别架构模式:

```markdown
---
uuid: kb-tech-arch-overview-001
type: tech.architecture.overview
title: 项目架构概览
analysis_depth: full
source_files: ["pom.xml", "src/main/java/com/example/"]
---

## 架构模式识别

**检测结果**: 分层架构 (Layered Architecture) + 模块化 (Modular Monolith)

### 目录结构映射

```
src/main/java/com/example/
├── common/              # 公共层
│   ├── exception/       #   异常定义
│   ├── response/        #   统一响应
│   └── utils/           #   工具类
├── config/              # 配置层
│   ├── RedisConfig.java
│   └── MyBatisConfig.java
├── controller/          # 表现层 (Controller)
│   ├── OrderController.java
│   └── UserController.java
├── service/             # 业务逻辑层 (Service)
│   ├── OrderService.java
│   └── impl/
│       └── OrderServiceImpl.java
├── mapper/              # 数据访问层 (Mapper/DAO)
│   ├── OrderMapper.java
│   └── UserMapper.java
├── entity/              # 实体层 (Entity/Model)
│   ├── Order.java
│   └── User.java
└── dto/                 # 数据传输对象
    ├── OrderDTO.java
    └── OrderQueryDTO.java
```

### 架构特征

| 特征 | 值 | 说明 |
|------|-----|------|
| 分层数量 | 5 层 | Controller → Service → Mapper → Entity → DB |
| 是否 DDD | 部分 | 有 entity 但缺少聚合根/值对象 |
| API 风格 | RESTful | 使用 @RestController + @RequestMapping |
| 权限模型 | RBAC | 基于 Sa-Token 的角色权限 |
| 事务管理 | 声明式 | @Transactional 注解 |
```

##### 1.3 依赖关系图谱

生成模块间依赖关系:

```markdown
---
uuid: kb-tech-dependency-001
type: tech.dependency.graph
title: 模块依赖关系图
---

## 核心模块依赖

```mermaid
graph LR
    Controller[controller层] --> Service[service层]
    Service --> Mapper[mapper层]
    Service --> CommonUtil[common/utils]
    Mapper --> Entity[entity层]
    Service --> External[外部服务调用]
    Config[config层] -.-> Service
    Config -.-> Mapper
```

## 循环依赖检测

| 检测结果 | 详情 |
|----------|------|
| 循环依赖数 | 0 ✅ |
| 警告 | service/order 依赖 service/user 的程度较高,建议关注耦合度 |
```

#### Phase 2: 业务知识逆向工程

这是**最关键的一步**: 从代码中"逆向"还原业务知识。

##### 2.1 从代码注释/文档抽取业务术语

**扫描策略**:
1. 扫描所有类级别的 Javadoc/Docstring
2. 扫描方法级别的注释
3. 扫描 `README.md`, `CHANGELOG.md`, `docs/` 目录
4. 识别业务关键词(非技术词汇)

**输出示例**:

```markdown
---
uuid: kb-biz-glossary-001
type: business.glossary
title: 业务术语表
extraction_source: [code_comments, readme, docs]
confidence: medium  # 代码逆向,置信度为中等,需用户确认
---

## 核心业务术语

| 术语 | 英文 | 定义 | 出现位置 | 同义词 |
|------|------|------|----------|--------|
| 订单 | Order | 用户购买商品产生的交易记录 | Order.java, OrderController | 订单记录, 交易单 |
| 退款 | Refund | 订单款项退回给买家的流程 | RefundServiceImpl | 退货退款, 退款申请 |
| 发货 | Shipment | 卖家将商品交付物流公司 | ShipmentService | 打包发货, 物流发货 |
| 确认收货 | Confirm Receipt | 买家确认收到商品 | OrderController.confirmReceive | 完成订单, 收货确认 |
|售后 | AfterSale | 交易完成后的问题处理 | AfterSaleService | 售后服务, 退换货 |

## 业务角色

| 角色 | 英文 | 职责描述 | 代码体现 |
|------|------|----------|----------|
| 买家 | Buyer | 下单、支付、确认收货 | User.role = 'buyer' |
| 卖家 | Seller | 发货、处理售后 | User.role = 'seller' |
| 运营 | Operator | 管理商品、查看数据 | @PreCheckRole('operator') |
| 客服 | CS | 处理投诉、人工退款 | @PreCheckRole('cs') |

## 业务规则(从代码推断)

| 规则ID | 规则描述 | 代码位置 | 置信度 |
|--------|----------|----------|--------|
| BR-001 | 订单金额 > 0 | Order.create() 校验 | 高 |
| BR-002 | 退款时限: 确认收货后7天内 | RefundService.checkDeadline() | 高 |
| BR-003 | 库存不足时无法下单 | OrderService.checkStock() | 高 |
| BR-004 | 单笔订单最多50件商品 | OrderDTO.items.size <= 50 | 中 |
```

##### 2.2 从 API 路由识别业务能力

**扫描策略**:
1. 解析所有 `@RequestMapping`, `@GetMapping`, `@PostMapping` 等注解
2. 解析路由路径,提取业务名词和动词
3. 分析请求/响应 DTO 结构

**输出示例**:

```markdown
---
uuid: kb-biz-capabilities-001
type: business.capabilities
title: 业务能力清单(从API逆向)
extraction_source: [api_routes]
---

## 能力地图

### 订单域 (Order Domain)

| 能力名称 | HTTP方法 | 路径 | 对应方法 | 业务描述 |
|----------|----------|------|----------|----------|
| 创建订单 | POST | /api/orders | OrderController.create | 买家提交新订单 |
| 订单列表 | GET | /api/orders | OrderController.list | 查询我的订单 |
| 订单详情 | GET | /api/orders/{id} | OrderController.detail | 查看订单详情 |
| 取消订单 | PUT | /api/orders/{id}/cancel | OrderController.cancel | 买家取消未发货订单 |
| 确认收货 | PUT | /api/orders/{id}/confirm | OrderController.confirmReceive | 买家确认收到货物 |
| 申请退款 | POST | /api/orders/{id}/refund | RefundController.apply | 买家发起退款申请 |

### 用户域 (User Domain)

| 能力名称 | HTTP方法 | 路径 | 对应方法 | 业务描述 |
|----------|----------|------|----------|----------|
| 用户注册 | POST | /api/users/register | UserController.register | 新用户注册 |
| 用户登录 | POST | /api/users/login | UserController.login | 用户登录获取Token |
| 个人信息 | GET | /api/users/profile | UserController.profile | 查看个人信息 |
| 修改密码 | PUT | /api/users/password | UserController.updatePassword | 修改登录密码 |

### 商品域 (Product Domain)

| 能力名称 | HTTP方法 | 路径 | 对应方法 | 业务描述 |
|----------|----------|------|----------|----------|
| 商品列表 | GET | /api/products | ProductController.list | 浏览商品列表 |
| 商品详情 | GET | /api/products/{id} | ProductController.detail | 查看商品详细信息 |
```

##### 2.3 从数据库模型识别领域实体

**扫描策略**:
1. 解析 Entity/Model 类定义
2. 解析 MyBatis XML 映射文件中的表结构
3. 如有 Flyway/Liquibase 迁移脚本,优先使用

**输出示例**:

```markdown
---
uuid: kb-biz-domain-model-001
type: business.domain.model
title: 领域模型(从数据库逆向)
extraction_source: [entity_classes, mybatis_xml, migration_scripts]
---

## 实体关系图

```mermaid
erDiagram
    USER ||--o{ ORDER : places
    ORDER ||--|{ ORDER_ITEM : contains
    ORDER }o--|| PRODUCT : references
    ORDER ||--o{ REFUND : has
    USER ||--o{ REFUND : requests
    PRODUCT ||--o{ PRODUCT_SKU : has
```

## 实体详情

### User (用户)

| 字段 | 类型 | 约束 | 业务含义 |
|------|------|------|----------|
| id | BIGINT | PK, AUTO_INCREMENT | 用户唯一标识 |
| username | VARCHAR(50) | UNIQUE, NOT NULL | 登录用户名 |
| nickname | VARCHAR(100) | | 显示昵称 |
| phone | VARCHAR(20) | UNIQUE | 手机号(登录用) |
| password_hash | VARCHAR(255) | NOT NULL | 密码哈希 |
| role | ENUM | DEFAULT 'buyer' | 角色: buyer/seller/operator/cs |
| status | TINYINT | DEFAULT 1 | 状态: 1正常 0禁用 |
| created_at | DATETIME | | 注册时间 |
| updated_at | DATETIME | | 更新时间 |

### Order (订单)

| 字段 | 类型 | 约束 | 业务含义 |
|------|------|------|----------|
| id | BIGINT | PK, AUTO_INCREMENT | 订单号 |
| order_no | VARCHAR(32) | UNIQUE, NOT NULL | 业务订单编号 |
| user_id | BIGINT | FK, NOT NULL | 买家ID |
| total_amount | DECIMAL(10,2) | NOT NULL | 订单总金额 |
| pay_amount | DECIMAL(10,2) | NOT NULL | 实付金额 |
| status | TINYINT | NOT NULL | 订单状态(见状态机) |
| pay_time | DATETIME | | 支付时间 |
| ship_time | DATETIME | | 发货时间 |
| receive_time | DATETIME | | 收货时间 |
| created_at | DATETIME | | 创建时间 |
| updated_at | DATETIME | | 更新时间 |

### 订单状态机

```mermaid
stateDiagram-v2
    [*] --> PENDING_PAYMENT: 创建订单
    PENDING_PAYMENT --> PAID: 支付成功
    PENDING_PAYMENT --> CANCELLED: 取消/超时
    PAID --> SHIPPED: 卖家发货
    SHIPPED --> RECEIVED: 确认收货
    PAID --> REFUNDING: 申请退款
    SHIPPED --> REFUNDING: 申请退款
    REFUNDING --> REFUNDED: 退款成功
    REFUNDING --> REJECTED: 退款拒绝
    RECEIVED --> [*]: 完成
    CANCELLED --> [*]: 已取消
    REFUNDED --> [*]: 已退款
    REJECTED --> RECEIVED: 回到已收货
```
```

##### 2.4 从配置文件识别业务规则

**扫描策略**:
1. 解析 `application.yml/properties` 中的业务配置
2. 解析常量类/枚举类中的业务规则
3. 解析配置中心配置(如 Nacos/Apollo)

**输出示例**:

```markdown
---
uuid: kb-biz-rules-config-001
type: business.rules.config
title: 可配置业务规则(从配置文件提取)
extraction_source: [application_config, constants, enums]
---

## 订单相关规则

| 规则名称 | 配置值 | 默认值 | 说明 | 配置位置 |
|----------|--------|--------|------|----------|
| 订单超时未支付关闭时间 | 30分钟 | 30m | 超时自动取消 | order.cancel-timeout |
| 退款受理期限 | 7天 | 7d | 确认收货后可申请退款 | refund.deadline-days |
| 自动确认收货时间 | 15天 | 15d | 发货后自动确认 | order.auto-confirm-days |
| 单订单最大商品数 | 50 | 50 | 限制单个订单商品数量 | order.max-items-per-order |
| 最大退款次数 | 3 | 3 | 单订单最多退款次数 | refund.max-attempts |

## 金额相关规则

| 规则名称 | 配置值 | 默认值 | 说明 | 配置位置 |
|----------|--------|--------|------|----------|
| 最小订单金额 | 0.01元 | 0.01 | 订单最低金额限制 | order.min-amount |
| 运费 | 0元(满免) | 0 | 运费规则 | shipping.fee |
| 包邮门槛 | 99元 | 99 | 达到此金额包邮 | shipping.free-shipping-threshold |
| 退款手续费率 | 0% | 0 | 退款扣费比例 | refund.fee-rate |
```

#### Phase 3: 技术知识深度索引

##### 3.1 架构分层文档 (已在 Phase 1.2 生成)

##### 3.2 核心模块功能清单

**扫描策略**:
1. 遍历每个 Service 类
2. 提取所有 public 方法签名
3. 分析方法注释和实现逻辑
4. 识别方法间的调用关系

**输出示例**:

```markdown
---
uuid: kb-tech-module-order-001
type: tech.module.catalog
title: 订单模块功能清单
module: order-service
source_files: [
  "src/main/java/com/example/service/OrderService.java",
  "src/main/java/com/example/service/impl/OrderServiceImpl.java"
]
---

## 模块概要

| 属性 | 值 |
|------|-----|
| 模块名 | order-service |
| 主类 | OrderService / OrderServiceImpl |
| 职责 | 订单全生命周期管理 |
| 依赖模块 | UserService, ProductService, StockService, PaymentService |
| 被依赖方 | RefundService, AfterSaleService |

## 公开方法清单

| 方法名 | 签名 | 功能描述 | 复杂度 | 测试覆盖 |
|--------|------|----------|--------|----------|
| create | `Long create(OrderCreateDTO dto)` | 创建订单 | 高 | ✅ OrderServiceTest.testCreate |
| getById | `OrderVO getDetail(Long id)` | 查询订单详情 | 低 | ✅ |
| list | `PageResult<OrderVO> list(OrderQueryDTO query)` | 分页查询订单列表 | 中 | ✅ |
| cancel | `void cancel(Long orderId, Long userId)` | 取消订单 | 中 | ✅ |
| payCallback | `void handlePayCallback(PayCallbackDTO dto)` | 支付回调处理 | 高 | ⚠️ 缺少集成测试 |
| ship | `void ship(Long orderId, ShipDTO dto)` | 发货 | 中 | ✅ |
| confirmReceive | `void confirmReceive(Long orderId, Long userId)` | 确认收货 | 低 | ✅ |

## 关键业务流程(伪代码)

### 创建订单流程

```
create(dto):
  1. 参数校验 (DTO Validator)
  2. 查询商品信息 (ProductService.getBatch)
  3. 校验库存 (StockService.checkAndLock)
  4. 计算金额 (优惠券/运费/折扣)
  5. 生成订单号 (雪花算法)
  6. 写入订单表 (OrderMapper.insert)
  7. 写入订单明细表 (OrderItemMapper.batchInsert)
  8. 返回订单ID
```
```

##### 3.3 API 契约文档生成

**扫描策略**:
1. 解析所有 Controller 类的方法签名
2. 结合 Swagger/OpenAPI 注解(如有)
3. 分析请求参数和响应结构

**输出示例**:

```markdown
---
uuid: kb-tech-api-contract-001
type: tech.api.contract
title: API 契约文档
source_files: ["src/main/java/com/example/controller/*.java"]
---

## API 总览

| 统计项 | 数值 |
|--------|------|
| API 总数 | 28 个 |
| GET 接口 | 12 个 |
| POST 接口 | 10 个 |
| PUT 接口 | 5 个 |
| DELETE 接口 | 1 个 |
| 需要认证 | 25 个 |
| 公开接口 | 3 个 |

## 详细接口定义

### POST /api/orders - 创建订单

**认证**: 需要 (Bearer Token)

**请求体**:
```json
{
  "items": [
    { "productId": 1001, "skuId": 2001, "quantity": 2 },
    { "productId": 1002, "skuId": 2002, "quantity": 1 }
  ],
  "receiverName": "张三",
  "receiverPhone": "13800138000",
  "receiverAddress": "北京市朝阳区xxx"
}
```

**响应** (200):
```json
{
  "code": 200,
  "message": "success",
  "data": {
    "orderId": 12345,
    "orderNo": "ORD202604190001",
    "totalAmount": 299.00,
    "payAmount": 279.00,
    "payQrCode": "https://qr.example.com/pay/..."
  }
}
```

**错误码**:
| code | message | 场景 |
|------|---------|------|
| 400 | 商品不存在 | productId 无效 |
| 400 | 库存不足 | quantity > stock |
| 401 | 未登录 | 缺少 Token |
| 409 | 订单创建频繁 | 限流触发 |
```

##### 3.4 代码模式与规范识别

**扫描策略**:
1. 识别项目中使用的设计模式
2. 识别编码规范和约定
3. 识别反模式和技术债务

**输出示例**:

```markdown
---
uuid: kb-tech-patterns-001
type: tech.code.patterns
title: 代码模式与规范识别
source_files: ["src/main/java/com/example/"]
---

## 设计模式使用情况

| 模式 | 使用位置 | 评价 |
|------|----------|------|
| 模板方法 | BaseServiceImpl | ✅ 合理使用 |
| 策略模式 | PayStrategy (支付宝/微信) | ✅ 符合开闭原则 |
| 工厂模式 | OrderHandlerFactory | ✅ 合理 |
| 单例 | RedissonClient 配置 | ✅ 标准 |
| 建造者 | QueryWrapper 链式调用 | ✅ MyBatis-Plus 惯例 |

## 编码规范约定

| 规范类别 | 约定内容 | 遵循度 |
|----------|----------|--------|
| 命名规范 | 驼峰命名, 类名大驼峰, 方法/变量小驼峰 | 95% ✅ |
| 异常处理 | 统一 BizException + 全局异常处理器 | 100% ✅ |
| 日志规范 | 使用 Slf4j, 关键操作打日志 | 80% ⚠️ 部分缺少 |
| 接口响应 | 统一 Result<T> 包装 | 100% ✅ |
| 参数校验 | Validation 注解 + 自定义校验器 | 90% ✅ |
| 事务管理 | @Transactional 注解 | 95% ✅ |

## 技术债务警告

| ID | 严重度 | 描述 | 位置 | 建议 |
|----|--------|------|------|------|
| TD-001 | 🔴 高 | OrderServiceImpl.create() 方法超过150行,职责过多 | OrderServiceImpl:45-198 | 拆分为多个私有方法 |
| TD-002 | 🟡 中 | 存在循环依赖: OrderService → UserService → OrderService | Service 层 | 引入事件机制解耦 |
| TD-003 | 🟡 中 | 部分硬编码魔法数字 | RefundServiceImpl:78 | 提取为常量 |
| TD-004 | 🟢低 | 缺少单元测试的公共方法 | 详见测试覆盖报告 | 补充测试 |
```

##### 3.5 测试覆盖分析

**扫描策略**:
1. 查找所有测试文件(`*Test.java`, `*_test.py`, `*.spec.ts`)
2. 分析测试覆盖率(如有 JaCoCo/pytest-cov 报告)
3. 识别未被测试覆盖的核心方法

**输出示例**:

```markdown
---
uuid: kb-tech-test-coverage-001
type: tech.test.coverage
title: 测试覆盖分析报告
---

## 测试统计

| 指标 | 数值 |
|------|------|
| 测试文件总数 | 42 个 |
| 测试用例总数 | 386 个 |
| 行覆盖率(估算) | 67% |
| 分支覆盖率(估算) | 54% |

## 各模块覆盖情况

| 模块 | 测试文件数 | 用例数 | 覆盖评估 | 缺失的关键测试 |
|------|-----------|--------|----------|---------------|
| OrderService | 8 | 72 | ✅ 良好 | 支付回调并发场景 |
| UserService | 5 | 41 | ✅ 良好 | - |
| RefundService | 3 | 18 | ⚠️ 一般 | 退款审批流程, 大额退款风控 |
| ProductService | 4 | 35 | ✅ 良好 | - |
| PaymentService | 2 | 12 | 🔴 不足 | 支付超时重试, 重复回调处理 |
| StockService | 1 | 8 | 🔴 不足 | 超卖防护, 库存回滚 |

## 建议

1. **优先补充**: PaymentService 的支付回调相关测试(涉及资金安全)
2. **其次补充**: RefundService 的审批流测试
3. **持续改进**: 目标行覆盖率 > 80%, 分支覆盖率 > 70%
```

#### Phase 4: 用户验证与补充

**这是确保知识库质量的关键环节!**

##### 4.1 生成知识库摘要报告

向用户展示以下摘要:

```
╔══════════════════════════════════════════════════════════════╗
║                  📊 知识库构建摘要报告                         ║
╠══════════════════════════════════════════════════════════════╣
║  项目类型:     旧项目全量构建                                   ║
║  扫描范围:     src/main/java (共 256 个源文件)                   ║
║  扫描耗时:     约 3 分钟                                        ║
╠══════════════════════════════════════════════════════════════╣
║  📚 业务知识                                                     ║
║    • 识别业务术语:   24 个                                      ║
║    • 识别业务角色:   4 个                                       ║
║    • 识别业务规则:   12 条                                      ║
║    • 识别 API 能力:  28 个接口                                  ║
║    • 识别领域实体:   6 个 (User, Order, Product 等)             ║
╠══════════════════════════════════════════════════════════════╣
║    🔧 技术知识                                                   ║
║    • 技术栈:         Java 17 + Spring Boot 3.2 + MyBatis-Plus  ║
║    • 架构模式:       分层架构 (5层)                              ║
║    • 核心模块:       8 个 Service                               ║
║    • API 契约:       28 个接口文档                              ║
║    • 设计模式:       5 种                                       ║
║    • 技术债务:       4 项 (1高/2中/1低)                        ║
║    • 测试覆盖:       67% 行覆盖率 (目标 >80%)                   ║
╠══════════════════════════════════════════════════════════════╣
║  ⚠️  需要您确认的事项:                                           ║
║    1. 业务术语是否准确? 有无遗漏?                                ║
║    2. 领域实体关系是否正确?                                     ║
║    3. 业务规则是否完整?                                         ║
║    4. 是否有额外的业务文档需要纳入?                               ║
╚══════════════════════════════════════════════════════════════╝
```

##### 4.2 用户交互确认

通过结构化问答收集用户反馈:

| 问题类型 | 示例问题 | 用途 |
|----------|----------|------|
| 术语确认 | "'退款'这个术语在我们的系统中是否还有其他说法?" | 补充同义词 |
| 实体确认 | "订单和售后单的关系描述是否准确?" | 修正领域模型 |
| 规则补充 | "除了已识别的规则外,还有哪些重要的业务约束?" | 补充遗漏规则 |
| 文档补充 | "是否有 PRD/设计文档/会议纪要我应该参考?" | 纳入更多知识来源 |
| 优先级标注 | "哪些模块是最核心/最高频变更的?" | 标记重点模块 |

##### 4.3 合并用户补充

将用户提供的额外信息合并到对应的知识文档中,并标记来源为 `user_input`。

#### Phase 5: 索引构建与持久化

##### 5.1 生成完整 INDEX.md

(详见下方「INDEX.md 规范」章节)

##### 5.2 写入所有知识文档

按照标准目录结构写入所有生成的文档。

##### 5.3 输出构建报告

```
✅ 知识库全量构建完成!

📁 输出目录: .aisdd/knowledges/
📄 文档总数: 18 个
   • business/: 6 个文档
   • tech/:    12 个文档

📊 INDEX.md 已生成,包含:
   • 24 条业务术语
   • 28 个 API 能力
   • 6 个领域实体
   • 8 个核心模块索引
   • 4 项技术债务

💡 后续操作:
   1. 查看 .aisdd/knowledges/INDEX.md 了解全貌
   2. 执行 prd-generate 开始生成需求文档
   3. 定期执行 kb-update 保持同步
```

---

## 增量更新逻辑

### 触发条件

- Git 提交/PR 合并后自动触发
- 用户手动执行 `kb-update`

### 更新流程

```mermaid
flowchart TD
    A[增量更新触发] --> B[Git Diff 分析]
    B --> B1[获取变更文件列表]
    B --> B2[分类: 新增/修改/删除]
    
    B1 & B2 --> C[影响范围评估]
    C --> C1{变更类型?}
    
    C1 -- 新增文件 --> D[为新代码生成知识条目]
    C1 -- 修改文件 --> E[标记关联条目为 stale]
    C1 -- 删除文件 --> F[标记关联条目为 deprecated]
    
    D --> G[追加新条目到知识库]
    E --> H[重写过时条目]
    F --> I[归档或删除条目]
    
    G & H & I --> J[更新 INDEX.md]
    J --> K[✅ 增量更新完成]
```

### 变更文件到知识库条目的映射规则

| 变更文件类型 | 影响的知识库条目 | 操作 |
|-------------|-----------------|------|
| `*/entity/*.java` | 领域模型文档 | 更新实体字段 |
| `*/controller/*.java` | API 契约文档 | 更新/新增接口定义 |
| `*/service/*.java` | 模块功能清单 | 更新方法签名和描述 |
| `*/mapper/*.java` 或 `*.xml` | 领域模型文档 | 更新字段映射 |
| `application*.yml` | 业务规则配置文档 | 更新配置值 |
| `*Test.java` | 测试覆盖报告 | 更新覆盖率数据 |
| `docs/*.md` | 业务知识文档 | 重新解析/新增 |
| `pom.xml` / `package.json` | 技术指纹文档 | 更新依赖版本 |

---

## 知识库文档规范

### 文档类型总览

| 类型标识 | 类型名称 | 存放目录 | 数据来源 | 适用阶段 |
|----------|----------|----------|----------|----------|
| `business.glossary` | 业务术语表 | `business/` | 代码注释+用户确认 | 新项目/旧项目 |
| `business.capabilities` | 业务能力清单 | `business/` | API路由逆向 | 旧项目 |
| `business.domain.model` | 领域模型 | `business/` | 数据库模型逆向 | 新项目/旧项目 |
| `business.rules.config` | 业务规则配置 | `business/` | 配置文件提取 | 旧项目 |
| `business.requirement` | 需求文档 | `business/requirements/` | 用户输入/PRD | 新项目 |
| `tech.fingerprint` | 技术指纹 | `tech/` | 依赖文件分析 | 旧项目 |
| `tech.architecture.overview` | 架构概览 | `tech/architecture/` | 目录结构分析 | 旧项目 |
| `tech.dependency.graph` | 依赖关系图 | `tech/` | import分析 | 旧项目 |
| `tech.module.catalog` | 模块功能清单 | `tech/code_blocks/` | Service分析 | 旧项目 |
| `tech.api.contract` | API契约文档 | `tech/contracts/` | Controller分析 | 旧项目 |
| `tech.code.patterns` | 代码模式与规范 | `tech/` | 全局代码分析 | 旧项目 |
| `tech.test.coverage` | 测试覆盖报告 | `tech/tests/` | 测试文件分析 | 旧项目 |
| `tech.stack.decision` | 技术选型决策 | `tech/architecture/` | 用户输入 | 新项目 |

### 通用元数据规范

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
---
```

### 各类型文档详细规范

#### 1. 业务术语表 (`business.glossary`)

**用途**: 定义项目中所有业务术语,统一团队语言

**必须包含的内容**:
- 术语名称、英文对照、定义
- 出现位置(代码中的哪里使用了该术语)
- 同义词/别名
- 所属业务领域

**模板**:

```markdown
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
```

#### 2. 业务能力清单 (`business.capabilities`)

**用途**: 从 API 视角列出系统提供的所有业务能力

**必须包含的内容**:
- 按领域分组的 API 清单
- 每个 API 的 HTTP 方法、路径、对应方法、业务描述
- 与用户角色的权限映射关系

**模板**:

```markdown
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
```

#### 3. 领域模型 (`business.domain.model`)

**用途**: 描述系统的核心业务实体及其关系

**必须包含的内容**:
- ER 图(Mermaid 格式)
- 每个实体的字段表(字段名、类型、约束、业务含义)
- 关键业务的状态机图
- 实体间的关联关系说明

**模板**:

```markdown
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

\```mermaid
erDiagram
  ...
\```

## 实体详情

### {EntityName}

| 字段 | 类型 | 约束 | 业务含义 | 备注 |
|------|------|------|----------|------|
| ... | ... | ... | ... | ... |

## 关键状态机

\```mermaid
stateDiagram-v2
  ...
\```
```

#### 4. 业务规则配置 (`business.rules.config`)

**用途**: 记录系统中可配置的业务规则及其默认值

**必须包含的内容**:
- 规则名称、当前配置值、默认值
- 规则的业务说明
- 配置文件中的位置(便于查找修改)

**模板**:

```markdown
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
```

#### 5. 需求文档 (`business.requirement`)

**用途**: 记录业务需求,可能来自用户口述、PRD 文档等

**必须包含的内容**:
- 需求背景和目标
- 功能描述和验收标准
- 利益相关者(stakeholders)
- 优先级和状态

**模板**:

```markdown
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
```

#### 6. 技术指纹 (`tech.fingerprint`)

**用途**: 记录项目的技术栈全景

**必须包含的内容**:
- 语言、框架、中间件及其版本
- 构建工具和环境要求
- 关键依赖及版本

**模板**:

```markdown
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
```

#### 7. 架构概览 (`tech.architecture.overview`)

**用途**: 描述项目的整体架构设计和目录结构

**必须包含的内容**:
- 识别出的架构模式
- 目录结构树
- 分层说明和职责
- 架构特征表(分层、DDD、API风格等)

**模板**:

```markdown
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
\```
{目录树}
\```

## 架构特征
| 特征 | 值 | 说明 |
```

#### 8. 模块功能清单 (`tech.module.catalog`)

**用途**: 每个核心模块的功能索引

**必须包含的内容**:
- 模块基本信息(名称、主类、职责)
- 依赖关系(依赖谁、被谁依赖)
- 所有公开方法的签名和描述
- 关键业务流程的伪代码

**模板**:

```markdown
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
\```
{伪代码}
\```
```

#### 9. API 契约文档 (`tech.api.contract`)

**用途**: 所有 API 接口的详细契约

**必须包含的内容**:
- API 统计概览
- 每个接口的: 认证方式、请求参数、响应格式、错误码

**模板**:

```markdown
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
```

#### 10. 代码模式与规范 (`tech.code.patterns`)

**用途**: 记录项目中的设计模式使用、编码规范遵循度和技术债务

**必须包含的内容**:
- 设计模式使用表(模式名、位置、评价)
- 编码规范遵循度表
- 技术债务清单(ID、严重度、描述、建议)

**模板**:

```markdown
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
```

#### 11. 测试覆盖报告 (`tech.test.coverage`)

**用途**: 项目测试情况的全面分析

**必须包含的内容**:
- 测试统计数据(文件数、用例数、覆盖率)
- 各模块覆盖情况表
- 缺失的关键测试
- 改进建议

**模板**:

```markdown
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
```

---

## INDEX.md 规范

INDEX.md 是知识库的**核心索引文件**,是 AI Agent 快速了解项目全貌的入口。

### 完整模板

```markdown
---
index_version: 2.0
project_name: "{项目名称}"
generated_by: kb-manager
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
| [业务术语](#业务术语) | N | date | 核心业务概念定义 |
| [业务能力](#业务能力) | N | date | API视角的功能清单 |
| [领域模型](#领域模型) | N | date | 实体与关系 |
| [业务规则](#业务规则) | N | date | 可配置的业务约束 |
| [需求文档](#需求文档) | N | date | 业务需求记录 |
| [技术指纹](#技术指纹) | 1 | date | 技术栈全景 |
| [架构概览](#架构概览) | 1 | date | 架构设计与分层 |
| [模块索引](#模块索引) | N | date | 核心模块功能清单 |
| [API契约](#api契约) | 1 | date | 接口定义汇总 |
| [代码规范](#代码规范) | 1 | date | 模式与技术债务 |
| [测试覆盖](#测试覆盖) | 1 | date | 测试分析报告 |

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
| 2026-04-19 | INIT | 全量构建(旧项目codebase模式) | kb-manager |
| ... | UPDATE | 增量更新: OrderService | kb-manager |

---

## 🔗 相关文件

| 用途 | 路径 |
|------|------|
| 项目配置 | ../config.md |
| 规范文档 | ../rules/ |
| 工作区 | ../workspaces/ |
```

---

## 输出产物

| 产物类型 | 路径 | 说明 |
|---------|------|------|
| 索引文件 | `.aisdd/knowledges/INDEX.md` | 全局索引,项目知识入口 |
| 业务术语 | `.aisdd/knowledges/business/glossary.md` | 业务术语统一定义 |
| 业务能力 | `.aisdd/knowledges/business/capabilities.md` | API视角功能清单 |
| 领域模型 | `.aisdd/knowledges/business/domain-model.md` | 实体关系与状态机 |
| 业务规则 | `.aisdd/knowledges/business/rules-config.md` | 可配置业务约束 |
| 需求文档 | `.aisdd/knowledges/business/requirements/*.md` | 业务需求记录 |
| 技术指纹 | `.aisdd/knowledges/tech/fingerprint.md` | 技术栈全景 |
| 架构概览 | `.aisdd/knowledges/tech/architecture/overview.md` | 架构设计 |
| 模块索引 | `.aisdd/knowledges/tech/code_blocks/*.md` | 各模块功能清单 |
| API契约 | `.aisdd/knowledges/tech/contracts/api-contract.md` | 接口定义 |
| 代码规范 | `.aisdd/knowledges/tech/patterns.md` | 模式与技术债务 |
| 测试报告 | `.aisdd/knowledges/tech/tests/test-coverage.md` | 测试分析 |

---

## 使用场景

### 场景 1: 旧项目首次接入 (推荐 ⭐)

```bash
# 1. 先执行 init
> init
✅ 初始化完成

# 2. 自动触发 kb-manager (检测到无 knowledges/)
> kb-manager --mode=codebase-full
🔍 正在进行旧项目全量构建...
   Phase 1: 项目指纹采集... ✅
   Phase 2: 业务知识逆向工程... ✅ (发现 24 个术语, 28 个 API)
   Phase 3: 技术知识深度索引... ✅ (8 个模块, 67% 覆盖率)
   Phase 4: 等待用户验证...
   
   📊 发现 4 项技术债务,请确认:
   > [用户确认/修正]
   
✅ 知识库构建完成! 共 18 个文档
```

### 场景 2: 新项目初始化

```bash
# 1. 执行 init
> init
✅ 初始化完成

# 2. 触发 kb-manager (检测到代码稀少,走新项目模式)
> kb-manager --mode=fresh-init
📝 新项目模式 - 请提供以下信息:
   > 项目名称? 电商订单系统
   > 核心领域? 订单,支付,库存,用户
   > 技术栈偏好? Go + Gin
   
✅ 新项目知识库初始化完成!
   💡 代码产生后请执行: kb-update --mode=codebase-full
```

### 场景 3: 日常增量更新

```bash
# Git 提交后自动触发
git commit -m "feat: add refund flow"

# 或者手动触发
> kb-update
🔍 检测到 3 个文件变更...
   • internal/order/refund.go (修改) → 更新 order-service 模块文档
   • internal/order/refund_test.go (新增) → 更新测试覆盖报告
📝 已更新 2 个知识库条目
✅ 知识库已同步
```

### 场景 4: 全量重建

```bash
# 当知识库严重滞后或损坏时
> kb-update --full
🔄 正在全量重建知识库...
   (同场景1的完整流程)
✅ 知识库已重建
```

---

## 注意事项

### 1. 质量保证

- **置信度标记**: 所有从代码逆向的知识都应标记 `confidence` 字段,`low` 置信度的内容必须经用户确认后才可用于 PRD 生成等关键环节
- **用户验证环节**: 旧项目全量构建后**必须**经过用户验证,不能跳过
- **渐进式完善**: 首次构建不追求完美,后续通过增量更新持续优化

### 2. 性能优化

- **大型项目**(>1000 源文件): 采用采样策略,优先分析核心目录
- **增量更新的优势**: 仅处理变更文件,避免全量扫描
- **并行分析**: 不同模块可以并行分析,提高效率

### 3. 版本控制

- `INDEX.md` 应纳入版本控制,便于团队共享知识库状态
- 建议将 `.aisdd/knowledges/` 整体纳入版本控制
- `.aisdd/workspaces/` 不纳入版本控制(临时产物)

### 4. 冲突处理

- 多人协作时,不同分支的知识库更新可能冲突
- 建议在 PR 合并前执行 `kb-update` 解决冲突
- 以 main 分支的知识库为准

### 5. 隐私保护

- 扫描时自动跳过 `.env`, `secrets`, `credentials` 等敏感文件
- 不提取密码、密钥、Token 等敏感信息
- 配置中可指定额外的排除路径

---

## 相关 Skill

- **前置 Skill**: [init](../init/SKILL.md) - 必须先完成项目初始化
- **后续 Skill**: 
  - [prd-generate](../prd-generate/SKILL.md) - 使用知识库辅助 PRD 生成
  - [prd-review](../prd-review/SKILL.md) - 使用知识库辅助 PRD 评审
  - [tech-design-generate](../tech-design-generate/SKILL.md) - 使用知识库辅助技术设计
  - [tech-design-review](../tech-design-review/SKILL.md) - 使用知识库辅助技术评审
  - [task-planner](../task-planner/SKILL.md) - 使用知识库理解上下文进行任务拆解
  - [task-executor](../task-executor/SKILL.md) - 使用知识库指导代码实现
  - [delivery-and-archive](../delivery-and-archive/SKILL.md) - 交付时更新知识库
