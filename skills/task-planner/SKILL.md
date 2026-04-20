---
skillId: task-planner
name: 任务拆分与执行计划
version: 2.0.0
description: V3.0架构的核心。将锁定后的技术文档拆分为极细粒度、低依赖、可并行、可断点续跑的任务清单。每个任务精确关联自己需要的最小上下文(文档切片),避免不必要的上下文膨胀。
trigger:
  - tech_design_final.lock.md 生成并通过评审后自动触发
dependencies:
  - tech-design-review
  - kb-manager
output:
  - .aisdd/workspaces/session_xxx/task_manifest.json
  - .aisdd/workspaces/session_xxx/task_state.json (运行时状态,支持断点续跑)
tags: [task-planning, decomposition, dag, parallel, checkpoint, context-minimization]
---

# 任务拆分与执行计划 Skill

## 概述

任务拆分与执行计划 Skill 是 **V3.0 架构的核心**。它负责将锁定的技术设计文档拆分为**极细粒度的、低依赖的、可并行执行的、可断点续跑的**任务清单。

> **v2.0 核心升级**:
> 1. **断点续跑(Checkpoint & Resume)**: 任务中断后可从断点恢复,无需重跑已完成任务
> 2. **精准上下文(Precise Context)**: 每个任务只关联自己需要的文档切片,而非整个文档
> 3. **幂等性保证**: 每个任务可安全重复执行

## 核心原则

### 1. 原子化任务

每个任务仅做**一件事**:
- 创建一个枚举定义
- 实现一个 Repo 接口
- 写一个单测用例
- 添加一个配置项

### 2. 低依赖设计

任务之间尽量无直接依赖,或仅依赖**稳定的接口定义**:
- 优先拆分接口定义任务(常量、Proto 文件)
- 依赖稳定的抽象,而非不稳定的具体实现

### 3. 并行友好

最大化可并行执行的任务数量:
- 独立任务可同时执行
- 通过依赖拓扑排序构建执行 DAG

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

## 执行流程

### Phase 1: 输入分析与预处理

#### 1.1 加载必要输入(最小集)

```yaml
主 Agent 加载列表 (Phase 1 仅加载这些):
  必须加载:
    - .aisdd/workspaces/session_xxx/tech_design_final.lock.md (完整,因为需要拆分)
    - .aisdd/knowledges/INDEX.md (全局上下文)
  可选加载:
    - prd_final.lock.md (仅在需要追溯需求来源时按需读取特定章节)
  
  明确不加载:
    - 具体源代码文件 (由子Agent按需加载)
    - 完整的知识库文档 (只读INDEX)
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

### Phase 2: 任务拆分

#### 2.1 按层次 + 入口 双维拆分

```mermaid
flowchart TD
    subgraph "L0: 基础设施 (无依赖,全并行)"
        T01["T01: 定义退款状态枚举"]
        T02["T02: 定义错误码常量"]
        T03["T03: 定义DTO/请求响应结构"]
    end
    
    subgraph "L1: 数据层 (依赖L0)"
        T04["T04: 执行DDL - 创建表"]
        T05["T05: 定义Model/GORM结构"]
        T06["T06: 实现RefundRepo基础CRUD"]
    end
    
    subgraph "L2: 业务层 - 按入口拆分 ⭐"
        T07["T07: 实现发起退款业务逻辑<br/>关联: EP-001"]
        T08["T08: 实现退款查询逻辑<br/>关联: EP-002"]
        T09["T09: 实现退款结果处理逻辑<br/>关联: EP-003"]
        T10["T10: 实现超时关闭逻辑<br/>关联: EP-004"]
    end
    
    subgraph "L3: 接口层 - 按入口拆分 ⭐"
        T11["T11: 实现RefundHandler(POST /refund)<br/>关联: EP-001"]
        T12["T12: 实现RefundQueryHandler(GET /refunds/{id})<br/>关联: EP-002"]
        T13["T13: 实现RefundResultConsumer<br/>关联: EP-003"]
        T14["T14: 实现TimeoutCloseJob<br/>关联: EP-004"]
    end
    
    subgraph "L4: 测试层"
        T15["T15: Service层单测 (按入口组织)"]
        T16["T16: Handler/Consumer/Job 单测"]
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

> **关键变化**: v1.0 按功能模块拆分(一个Service包含所有入口的逻辑);v2.0 **按入口拆分业务层和接口层**,每个入口对应独立的 Task。这样每个 Task 的上下文更聚焦。

#### 2.2 每个任务的精准上下文定义 ⭐ v2.0 核心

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
  
  "checkpoint": {
    "enabled": true,
    "check_items": [
      {"type": "file_exists", "path": "internal/refund/service/refund_service.go"},
      {"type": "function_exists", "signature": "func (*RefundService) CreateRefund(context.Context, *RefundRequest) (*RefundRecord, error)"},
      {"type": "test_passes", "path": "internal/refund/service/refund_service_test.go"}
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
    T01[T01: 枚举] --> T04[T04: DDL]
    T02[T02: 错误码] --> T07[T07: 发起退款Service]
    T02 --> T08[T08: 查询Service]
    T03[T03: DTO] --> T11[T11: Handler]
    T03 --> T12[T12: QueryHandler]
    T03 --> T13[T13: Consumer]
    T03 --> T14[T14: Job]
    T04 --> T05[T05: Model]
    T05 --> T06[T06: Repo]
    T06 --> T07
    T06 --> T08
    T06 --> T09[T09: 结果处理Service]
    T06 --> T10[T10: 超时关闭Service]
    T07 --> T11
    T08 --> T12
    T09 --> T13
    T10 --> T14
```

### Phase 4: 生成任务清单与状态文件

输出两个文件:

#### 4.1 `task_manifest.json` — 任务定义(不变的部分)

```json
{
  "plan_id": "refund-20260419",
  "created_at": "2026-04-19T17:00:00Z",
  "version": "1.0.0",
  "total_tasks": 16,
  "max_parallelism": 4,
  
  "tasks": [/* 所有任务定义,见上面的示例 */],
  
  "execution_order": [
    ["T01", "T02", "T03"],
    ["T04"],
    ["T05"],
    ["T06"],
    ["T07", "T08", "T09", "T10"],
    ["T11", "T12", "T13", "T14"],
    ["T15", "T16"]
  ],
  
  "resumable": true,
  "checkpoint_strategy": "after_each_task"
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
  "dependency_ids": ["string"] — 依赖的任务ID列表",
  "estimated_complexity": "enum — trivial | low | medium | high",
  "test_required": "boolean — 是否需要编写测试",
  "estimated_tokens": "number? — 预估所需Token数 (可选)",
  
  "precise_context": { /* 精准上下文定义 ⭐ */ },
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
| 无循环依赖 | DAG 无环 | "检测到循环依赖,请检查任务依赖关系。" |
| 任务粒度合理 | 每个任务复杂度不超过 high | "存在过于复杂的任务,建议进一步拆分。" |
| **上下文完整性**⭐ | 每个任务都有 `precise_context` | "Txx 缺少精准上下文定义。" |
| **断点检查项**⭐ | 每个任务都有 `checkpoint` 定义 | "Txx 缺少断点检查项。" |
| **切片合理性**⭐ | 没有 task 加载了整个文档 | "Txx 的 doc_slices 包含了全文,请细化切片。" |

---

## 输出产物

| 产物类型 | 路径 | 说明 | 更新时机 |
|---------|------|------|---------|
| 任务清单 | `.aisdd/workspaces/session_xxx/task_manifest.json` | 任务定义和依赖关系 | 生成时写入,后续不变 |
| 运行状态 | `.aisdd/workspaces/session_xxx/task_state.json` | 实时执行状态 | 每个任务完成后更新 |
| 上下文索引 | `.aisdd/workspaces/session_xxx/context_index.json` | 文档切片的位置索引 | 生成时创建,辅助ContextResolver快速定位 |

---

## 注意事项

1. **上下文最小化是硬性要求**: 每个 task 的 `precise_context.doc_slices` 不能包含"全文"/"全部章节"等粗粒度描述
2. **断点是默认行为**: 所有任务默认启用 checkpoint,除非显式禁用
3. **state.json 是唯一的真相来源**: 恢复执行时以 state.json 为准,不信任内存中的状态
4. **幂等性**: 任务设计必须是幂等的——重复执行不会产生副作用(如重复INSERT需要有唯一键约束)
5. **按入口拆分业务逻辑**: Service 层不应是一个大而全的类,而是按入口组织的方法集

---

## 相关 Skill

- **前置 Skill**: 
  - [tech-design-review](../tech-design-review/SKILL.md) - 技术设计评审通过后触发
  - [kb-manager](../kb-manager/SKILL.md) - 提供知识库上下文
  - [tech-design-generate](../tech-design-generate/SKILL.md) - 技术设计文档(提供入口清单和数据流)
- **后续 Skill**: 
  - [task-executor](../task-executor/SKILL.md) - 执行任务清单(消费 manifest + state)
