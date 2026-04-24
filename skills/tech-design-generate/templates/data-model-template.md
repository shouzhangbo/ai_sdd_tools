# [功能/模块名称] 数据模型设计文档

> **模板版本**: v3.0.0  
> **适用场景**: 独立的数据模型设计文档，描述 E-R 图、类图、DDL 及字段映射  
> **关联模板**: [tech-design-template.md](./tech-design-template.md) | [api-contract-template.yaml](./api-contract-template.yaml)

---

## 1. 文档信息

| 属性 | 值 |
|------|-----|
| **文档版本** | V1.0.0 |
| **关联 PRD** | [PRD 文档标题] Vx.x.x |
| **关联技术设计** | [tech-design.md](../tech-design.md) |
| **创建日期** | YYYY-MM-DD |
| **作者** | AI Agent / [姓名] |

---

## 2. 版本修订记录

| 版本号 | 修订日期 | 修订人 | 变更类型 | 变更描述 |
|-------|---------|-------|---------|---------|
| V1.0.0 | YYYY-MM-DD | AI Agent | 新建 | 初始版本 |

---

## 3. 数据模型概述

### 3.1 设计原则

1. **业务可追溯**：每个数据字段必须能追溯到 PRD 业务术语
2. **E-R 完整性**：所有数据实体及其关系均在 E-R 图中体现
3. **类图完整性**：核心领域对象、Service、Repository 均在类图中体现
4. **DDL 规范性**：每个字段有业务含义注释，关键字段有 PRD 术语对应

### 3.2 业务实体清单

本次需求涉及的核心业务实体：

| 实体名称（PRD术语） | 技术类名 | 数据库表 | 变更类型 |
|-----------------|---------|---------|---------|
| [业务实体1] | [EntityClass] | [table_name] | 新建/修改 |
| [业务实体2] | [EntityClass] | [table_name] | 新建/修改 |
| [业务实体3] | [EntityClass] | [table_name] | 新建字段 |

---

## 4. E-R 图 ⭐

> **强制要求**：必须使用 Mermaid `erDiagram` 语法绘制，标注每个实体的主键（PK）和外键（FK），并使用中文语义化描述关系含义。

### 4.1 整体 E-R 图

```mermaid
erDiagram
    %% ==========================================
    %% 主表：[表1描述]
    %% 对应PRD业务实体：[PRD术语]
    %% ==========================================
    TABLE_A {
        bigint id PK "主键"
        bigint user_id FK "用户ID（关联users.id）"
        varchar(64) business_no "业务编号（PRD术语：[xxx编号]）"
        decimal(10,2) amount "金额（PRD术语：[xxx金额]），单位：元"
        tinyint status "状态（见StatusEnum）：0-待处理 1-处理中 2-成功 3-失败"
        varchar(32) reason_code "原因编码（PRD术语：[xxx原因]）"
        varchar(500) reason_detail "原因补充说明"
        timestamp created_at "创建时间"
        timestamp updated_at "最后更新时间"
        timestamp finished_at "完成时间（终态时写入）"
    }

    %% ==========================================
    %% 子表：[表2描述]
    %% 对应PRD业务实体：[PRD术语]
    %% ==========================================
    TABLE_B {
        bigint id PK "主键"
        bigint table_a_id FK "[关联表A的ID]"
        varchar(255) field_x "[字段X含义]（PRD术语：[xxx]）"
        varchar(64) field_y "[字段Y含义]"
        bigint file_size "文件大小（bytes）"
        timestamp created_at "创建时间"
    }

    %% ==========================================
    %% 日志表：[表3描述]
    %% 对应PRD业务实体：[PRD术语]
    %% ==========================================
    TABLE_C {
        bigint id PK "主键"
        bigint table_a_id FK "[关联表A的ID]"
        bigint operator_id "[操作人ID]"
        varchar(32) action "操作类型（枚举：CREATE/UPDATE/DELETE）"
        varchar(32) before_status "操作前状态"
        varchar(32) after_status "操作后状态"
        text remark "备注"
        timestamp operated_at "操作时间"
    }

    %% ==========================================
    %% 关联表（多对多）：[表4描述]（如有）
    %% ==========================================
    TABLE_D {
        bigint id PK "主键"
        bigint table_a_id FK "[关联表A的ID]"
        bigint table_e_id FK "[关联表E的ID]"
        timestamp created_at "关联创建时间"
    }

    %% ==========================================
    %% 关系定义（使用中文描述关系语义）
    %% ==========================================
    TABLE_A ||--o{ TABLE_B : "一条[A]记录可有多条[B]记录"
    TABLE_A ||--o{ TABLE_C : "一条[A]记录有多条操作日志"
    TABLE_A }o--o{ TABLE_D : "多对多关联"
```

> **E-R 图符号说明**：
> - `||--||` 一对一（强制）
> - `||--o|` 一对零或一
> - `||--o{` 一对零或多
> - `||--|{` 一对一或多
> - `}o--o{` 多对多

### 4.2 新增/变更字段标注

> 对于已有表新增字段的情况，在 E-R 图中标注 `"NEW"` 说明，方便评审识别变更范围。

```mermaid
erDiagram
    EXISTING_TABLE {
        bigint id PK "主键"
        varchar(64) existing_field "已有字段"
        varchar(32) new_field_1 "NEW 新增字段：[含义]（PRD术语：[xxx]）"
        tinyint new_field_2 "NEW 新增字段：[含义]"
        timestamp created_at "创建时间"
    }
```

---

## 5. 类图 ⭐

> **强制要求**：必须使用 Mermaid `classDiagram` 语法绘制，必须包含：
> - 核心领域对象（Entity / Aggregate）
> - Service 层的主要方法签名
> - Repository 接口（不展示实现细节）
> - 枚举类型（使用 `<<enumeration>>`）
> - 接口（使用 `<<interface>>`）

### 5.1 领域模型类图

```mermaid
classDiagram
    %% ==========================================
    %% 核心领域实体（Entity / Aggregate Root）
    %% ==========================================
    class XxxEntity {
        +Long id
        +String businessNo
        +Long userId
        +BigDecimal amount
        +XxxStatus status
        +String reasonCode
        +String reasonDetail
        +LocalDateTime createdAt
        +LocalDateTime finishedAt

        %% 领域行为方法（体现业务规则）
        +approve() void
        +reject(reason String) void
        +cancel(reason String) void
        +markSuccess(actualAmount BigDecimal) void
        +markFailed(errorMsg String) void
        +isTerminalState() boolean
    }

    %% ==========================================
    %% 状态枚举
    %% ==========================================
    class XxxStatus {
        <<enumeration>>
        PENDING
        APPROVED
        PROCESSING
        SUCCESS
        FAILED
        CANCELLED
    }

    %% ==========================================
    %% 值对象（Value Object，如有）
    %% ==========================================
    class XxxAmount {
        +BigDecimal value
        +String currency
        +validate() void
        +add(other XxxAmount) XxxAmount
    }

    %% ==========================================
    %% Service 层（展示主要方法，隐藏内部实现）
    %% ==========================================
    class XxxService {
        -XxxRepository xxxRepo
        -YyyService yyyService
        -EventBus eventBus

        +create(cmd CreateXxxCommand) XxxEntity
        +update(cmd UpdateXxxCommand) XxxEntity
        +cancel(id Long, reason String) void
        +getById(id Long) XxxEntity
        +listByCondition(query XxxQuery) Page~XxxEntity~

        -validateBizRule(cmd CreateXxxCommand) void
        -checkPermission(userId Long, entity XxxEntity) void
    }

    %% ==========================================
    %% Repository 接口（不展示实现类）
    %% ==========================================
    class XxxRepository {
        <<interface>>
        +save(entity XxxEntity) XxxEntity
        +findById(id Long) Optional~XxxEntity~
        +findByBusinessNo(no String) Optional~XxxEntity~
        +findByUserId(userId Long, pageable Pageable) Page~XxxEntity~
        +findByStatus(status XxxStatus, limit int) List~XxxEntity~
        +batchUpdateStatus(ids List~Long~, status XxxStatus) int
    }

    %% ==========================================
    %% 命令对象（Command，用于 Service 入参）
    %% ==========================================
    class CreateXxxCommand {
        +Long userId
        +BigDecimal amount
        +String reasonCode
        +String reasonDetail
        +List~String~ attachments
    }

    class UpdateXxxCommand {
        +Long id
        +Long operatorId
        +String action
        +String remark
    }

    %% ==========================================
    %% 领域事件（Domain Event）
    %% ==========================================
    class XxxCreatedEvent {
        +Long entityId
        +String businessNo
        +Long userId
        +BigDecimal amount
        +LocalDateTime occurredAt
    }

    class XxxStatusChangedEvent {
        +Long entityId
        +XxxStatus fromStatus
        +XxxStatus toStatus
        +LocalDateTime occurredAt
    }

    %% ==========================================
    %% 关系定义
    %% ==========================================
    XxxEntity --> XxxStatus : uses
    XxxEntity *-- XxxAmount : contains

    XxxService --> XxxRepository : depends on
    XxxService ..> CreateXxxCommand : processes
    XxxService ..> UpdateXxxCommand : processes
    XxxService ..> XxxCreatedEvent : publishes
    XxxService ..> XxxStatusChangedEvent : publishes
```

### 5.2 分层架构类图

```mermaid
classDiagram
    %% ==========================================
    %% 展示各层之间的依赖关系
    %% ==========================================
    class XxxController {
        -XxxService xxxService
        +create(request XxxCreateRequest) ResponseEntity
        +getById(id Long) ResponseEntity
        +list(query XxxQuery) ResponseEntity
    }

    class XxxService {
        <<interface>>
        +create(cmd CreateXxxCommand) XxxEntity
        +getById(id Long) XxxEntity
    }

    class XxxServiceImpl {
        -XxxRepository xxxRepo
        -EventBus eventBus
        +create(cmd CreateXxxCommand) XxxEntity
        +getById(id Long) XxxEntity
    }

    class XxxRepository {
        <<interface>>
        +save(entity XxxEntity) XxxEntity
        +findById(id Long) Optional~XxxEntity~
    }

    class XxxRepositoryImpl {
        -JdbcTemplate jdbcTemplate
        +save(entity XxxEntity) XxxEntity
        +findById(id Long) Optional~XxxEntity~
    }

    XxxController --> XxxService : depends on
    XxxServiceImpl ..|> XxxService : implements
    XxxServiceImpl --> XxxRepository : depends on
    XxxRepositoryImpl ..|> XxxRepository : implements
```

---

## 6. 数据库 DDL

> **强制要求**：每个字段必须有业务含义注释，关键字段注明 PRD 术语对应。

### 6.1 [表1名称]（[业务实体名称]）

```sql
-- ==============================================================
-- 表名: [table_name]
-- PRD 对应: "[PRD业务实体名称]" 实体（详见 tech-design.md 第N章）
-- 职责: [表的业务职责描述，一句话]
-- 创建时间: YYYY-MM-DD
-- 变更历史:
--   V1.0.0 (YYYY-MM-DD) 初始创建
-- ==============================================================
CREATE TABLE `[table_name]` (
  -- ---- 主键 ----
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '主键',

  -- ---- 业务关联字段 ----
  `user_id` BIGINT UNSIGNED NOT NULL COMMENT '用户ID（关联users.id）',
  `business_no` VARCHAR(64) NOT NULL COMMENT '业务编号（PRD术语:"[xxx编号]"，格式：[XXX+14位时间戳]）',

  -- ---- 核心业务字段 ----
  `amount` DECIMAL(10, 2) NOT NULL COMMENT '金额（PRD术语:"[xxx金额]"，单位：元，必须 > 0）',
  `actual_amount` DECIMAL(10, 2) DEFAULT NULL COMMENT '实际金额（PRD术语:"[xxx实际金额]"，完成后由回调写入）',

  -- ---- 状态字段 ----
  `status` TINYINT NOT NULL DEFAULT 0 COMMENT '状态（PRD术语:"[xxx状态]"）：0-待处理 1-处理中 2-成功 3-失败 4-已取消',
  `status_desc` VARCHAR(32) DEFAULT NULL COMMENT '状态描述（冗余字段，便于展示和排查）',

  -- ---- 原因字段 ----
  `reason_code` VARCHAR(32) NOT NULL COMMENT '原因编码（PRD术语:"[xxx原因]"，枚举值见附录A）',
  `reason_detail` VARCHAR(500) DEFAULT NULL COMMENT '原因补充说明（用户手动输入的文字描述）',

  -- ---- 渠道/来源信息 ----
  `channel` VARCHAR(16) DEFAULT NULL COMMENT '渠道（枚举：[CHANNEL_A/CHANNEL_B]），由回调写入',
  `channel_trade_no` VARCHAR(64) DEFAULT NULL COMMENT '渠道交易号（第三方流水号，用于对账）',
  `channel_callback_raw` TEXT DEFAULT NULL COMMENT '渠道回调原始报文（JSON格式，用于问题排查）',

  -- ---- 审核信息（如有审核流程）----
  `review_type` TINYINT DEFAULT 0 COMMENT '审核方式：0-自动审核 1-人工审核',
  `reviewer_id` BIGINT UNSIGNED DEFAULT NULL COMMENT '审核人ID（人工审核时填写）',
  `reviewed_at` TIMESTAMP NULL DEFAULT NULL COMMENT '审核时间',
  `reject_reason` VARCHAR(255) DEFAULT NULL COMMENT '拒绝原因（审核拒绝时填写）',

  -- ---- 时间字段 ----
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '最后更新时间',
  `finished_at` TIMESTAMP NULL DEFAULT NULL COMMENT '完成时间（终态时写入：成功/失败/取消）',

  -- ---- 软删除（如有）----
  -- `deleted_at` TIMESTAMP NULL DEFAULT NULL COMMENT '软删除时间（NULL表示未删除）',
  -- `is_deleted` TINYINT NOT NULL DEFAULT 0 COMMENT '是否软删除：0-否 1-是',

  -- ---- 主键与索引 ----
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_business_no` (`business_no`) COMMENT '业务编号唯一索引（幂等保障）',
  KEY `idx_user_id` (`user_id`) COMMENT '用户维度查询：查询某用户的[资源]列表',
  KEY `idx_status_created` (`status`, `created_at`) COMMENT '状态筛选：查询待处理记录（定时任务使用）',
  KEY `idx_channel_trade_no` (`channel_trade_no`) COMMENT '渠道对账：按渠道交易号查询'
) ENGINE = InnoDB
  DEFAULT CHARSET = utf8mb4
  COLLATE = utf8mb4_unicode_ci
  COMMENT = '[表业务含义描述]（PRD业务实体：[PRD术语]）';
```

### 6.2 [表2名称]（[业务实体名称]）

```sql
-- ==============================================================
-- 表名: [table_name_2]
-- PRD 对应: "[PRD业务实体名称2]" 实体
-- 职责: [表的业务职责描述]
-- ==============================================================
CREATE TABLE `[table_name_2]` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '主键',
  `[parent_id]` BIGINT UNSIGNED NOT NULL COMMENT '[父表]ID（关联[table_name].id）',
  `field_x` VARCHAR(255) NOT NULL COMMENT '[字段X含义]（PRD术语:"[xxx]"）',
  `field_y` VARCHAR(64) DEFAULT NULL COMMENT '[字段Y含义]',
  `file_size` BIGINT UNSIGNED DEFAULT 0 COMMENT '文件大小（bytes）',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',

  PRIMARY KEY (`id`),
  KEY `idx_[parent_id]` (`[parent_id]`) COMMENT '[父资源]维度查询'
) ENGINE = InnoDB
  DEFAULT CHARSET = utf8mb4
  COLLATE = utf8mb4_unicode_ci
  COMMENT = '[表业务含义]';
```

### 6.3 已有表变更（ALTER TABLE）

> 对已有表进行字段新增或修改时，使用 ALTER TABLE 语句，并说明每个变更的业务原因。

```sql
-- ==============================================================
-- 变更表: [existing_table_name]
-- 变更原因: [为什么需要修改这张表，关联哪个PRD需求]
-- 关联PRD: FR-xxx
-- ==============================================================

-- 新增字段（每条语句单独 ALTER，便于回滚）
ALTER TABLE `[existing_table_name]`
    ADD COLUMN `new_field_1` VARCHAR(32) DEFAULT NULL COMMENT '[新字段含义]（PRD术语:"[xxx]"）NEW'
    AFTER `existing_field`;

ALTER TABLE `[existing_table_name]`
    ADD COLUMN `new_field_2` TINYINT NOT NULL DEFAULT 0 COMMENT '[新字段含义]'
    AFTER `new_field_1`;

-- 新增索引
ALTER TABLE `[existing_table_name]`
    ADD INDEX `idx_new_field_1` (`new_field_1`) COMMENT '[索引用途说明]';

-- 修改字段（如有，说明原因）
-- ALTER TABLE `[existing_table_name]`
--     MODIFY COLUMN `existing_field` VARCHAR(128) NOT NULL COMMENT '[修改后的含义]（原：VARCHAR(64)，因[原因]扩展）';
```

---

## 7. 字段 ↔ PRD 业务术语完整对照表

> **规则**：PRD 中出现的每一个业务术语，必须在本表中找到对应的技术字段；反之亦然。

### 7.1 [table_name] 字段对照表

| 字段名 | PRD术语 | 数据来源 | 写入时机 | 可变性 | 说明 |
|-------|---------|---------|---------|-------|------|
| `id` | [业务ID/系统生成] | 自增主键 | INSERT 时 | 只读 | — |
| `user_id` | [用户/买家身份] | JWT 解析 | INSERT 时 | 只读 | — |
| `business_no` | [xxx编号] | 系统生成 | INSERT 时 | 只读 | 格式：[XXX+时间戳] |
| `amount` | [xxx金额] | 用户输入 | INSERT 时 | 只读 | 单位：元 |
| `actual_amount` | [实际xxx金额] | 第三方回调 | UPDATE(EP-003) | 只写一次 | — |
| `status` | [xxx状态] | 业务流程驱动 | 多步骤 UPDATE | 随状态机变更 | 见状态枚举定义 |
| `reason_code` | [xxx原因] | 用户选择 | INSERT 时 | 只读 | 枚举值见附录A |
| `channel` | [xxx渠道/方式] | 第三方系统决定 | UPDATE(EP-004) | 只写一次 | — |

---

## 8. 索引设计说明

> 说明每个索引的用途、查询场景和设计理由，避免无用索引。

### 8.1 [table_name] 索引说明

| 索引名 | 索引字段 | 索引类型 | 用途/查询场景 | 设计理由 |
|-------|---------|---------|------------|---------|
| `PRIMARY KEY` | `id` | 主键索引 | 主键查询 | 唯一标识 |
| `uk_business_no` | `business_no` | 唯一索引 | 幂等性保障 | 防止重复创建 |
| `idx_user_id` | `user_id` | 普通索引 | 查询某用户的[资源]列表（EP-003） | 高频查询字段 |
| `idx_status_created` | `(status, created_at)` | 复合索引 | 查询特定状态的待处理记录（定时任务 EP-004） | 最左前缀匹配，status 过滤后按时间排序 |
| `idx_channel_trade_no` | `channel_trade_no` | 普通索引 | 渠道对账查询（EP-005） | 外部系统回调时通过此字段查询 |

### 8.2 索引缺失风险评估

| 查询场景 | 是否有索引 | 风险评估 | 建议 |
|---------|---------|---------|------|
| 按用户ID分页查询 | ✅ `idx_user_id` | 低 | — |
| 按状态+时间范围查询 | ✅ `idx_status_created` | 低 | — |
| 全表扫描场景 | ❌ | 🔴 高风险 | 添加索引或限制查询范围 |

---

## 9. 数据迁移方案

> 如本次变更涉及存量数据迁移，必须在此章节说明迁移策略。

### 9.1 迁移必要性评估

| 变更类型 | 需要迁移 | 说明 |
|---------|---------|------|
| 新建表 | 否 | 无存量数据 |
| 新增 NOT NULL 字段（无默认值） | 是 | 需要先迁移再变更 DDL |
| 修改字段类型/长度 | 视情况 | 需评估是否影响存量数据 |
| 删除字段 | 建议软删除 | 先废弃再定期清理 |

### 9.2 迁移脚本（如需）

```sql
-- 数据迁移脚本
-- 执行环境: 测试环境验证通过后方可在生产执行
-- 预估执行时间: [N] 秒（基于当前数据量 [N] 条）
-- 回滚方案: [说明如何回滚]

-- Step 1: 添加字段（带默认值，先允许 NULL）
ALTER TABLE `[table_name]`
    ADD COLUMN `new_field` TINYINT DEFAULT NULL COMMENT '[字段含义]';

-- Step 2: 填充存量数据
UPDATE `[table_name]`
SET `new_field` = [计算逻辑]
WHERE `new_field` IS NULL
  AND [条件];

-- Step 3: 修改为 NOT NULL（确保数据全部填充后执行）
ALTER TABLE `[table_name]`
    MODIFY COLUMN `new_field` TINYINT NOT NULL DEFAULT 0 COMMENT '[字段含义]';
```

---

## 10. 存储方案选型

> 如本次需求涉及多种存储介质，说明每种存储的选型理由。

| 存储介质 | 用途 | 选型理由 | 数据规模估算 |
|---------|------|---------|------------|
| MySQL | 核心业务数据持久化 | 事务支持、关系型查询 | [N] 万条/月 |
| Redis | 分布式锁 / 会话缓存 | 低延迟、原子操作 | [N] KB |
| OSS/S3 | 附件/图片存储 | 大文件，成本低 | [N] GB/月 |
| Elasticsearch | 全文搜索（如有） | 复杂查询场景 | — |

---

## 附录

### 附录 A：状态枚举定义

| 枚举值 | 数字值 | PRD术语 | 业务含义 | 终态 |
|-------|-------|---------|---------|-----|
| PENDING | 0 | [待处理] | [状态含义描述] | 否 |
| PROCESSING | 1 | [处理中] | [状态含义描述] | 否 |
| SUCCESS | 2 | [成功] | [状态含义描述] | ✅ 是 |
| FAILED | 3 | [失败] | [状态含义描述] | ✅ 是 |
| CANCELLED | 4 | [已取消] | [状态含义描述] | ✅ 是 |

### 附录 B：原因编码定义（reason_code）

| 编码值 | PRD术语 | 适用场景 | 是否需要详情 |
|-------|---------|---------|------------|
| REASON_A | [原因A] | [适用场景] | 否 |
| REASON_B | [原因B] | [适用场景] | 是（必填 reason_detail）|
| OTHER | 其他 | 其他原因 | 是（必填 reason_detail）|

### 附录 C：参考资料

- [PRD 文档](../)
- [技术设计文档](../tech-design.md)
- [API 契约文档](../contracts/api-contract.yaml)
