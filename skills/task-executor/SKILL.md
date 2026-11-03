---
skillId: task-executor
name: 任务执行
version: 2.2.0
description: 强制使用Sub Agent/独立Context并行调度执行任务清单。支持断点续跑、精准上下文加载、实现映射切片、强制TDD单测和测试报告汇总。
trigger:
  - task_manifest.json 生成后自动触发
dependencies:
  - task-planner
  - constitution
output:
  - 修改后的源代码文件(已暂存)
  - 单元测试文件(已暂存)
  - task_state.json (更新后的运行状态)
  - test_report.md (所有编码任务的单测结果汇总，路径: .aisdd/workspaces/session_xxx/test_report.md)
tags: [execution, tdd, parallel, sub-agent, checkpoint, resume, context-minimization, test-report]
---

# 任务执行 Skill

## 概述

任务执行 Skill 是整个 SDD/TDD 流程的核心执行环节。它负责**强制使用 Sub Agent 或独立 Context 并行调度**执行任务清单，最大化利用并行能力来提升执行速度、防止单 Context 因任务堆积而降智。

> **v2.0 核心升级**:
> 1. **断点续跑(Checkpoint & Resume)**: 中断后读取 `task_state.json`,跳过已完成任务,从断点恢复
> 2. **精准上下文加载**: 使用 `PreciseContextResolver`,每个子Agent只接收文档切片而非全文
> 3. **心跳与超时检测**: 长时间无响应的任务自动判定为失败并触发重试
> 4. **强制 Sub Agent 并行** ⭐ v2.1 新增: 同层任务必须通过 Sub Agent 或新 Context 并行分发,严禁串行在同一 Context 内执行
> 5. **强制单测 + 测试报告** ⭐ v2.1 新增: 所有编码类任务必须生成并运行单测,结果统一写入 `test_report.md`

## 核心原则

### 1. 上下文隔离 + 最小化 ⭐ v2.0 强化

每个子 Agent 运行在独立的 Context Window 中:

```mermaid
flowchart LR
    subgraph "v1.0: 粗粒度上下文"
        A1["完整技术设计文档<br/>~1000行 / ~15K tokens"]
        A2["完整PRD或无<br/>~800行 / ~12K tokens"]
        A3["完整参考代码文件<br/>~500行 / ~8K tokens"]
        A4["全部编码规范<br/>~2000行 / ~5K tokens"]
        A1 --> B1["子Agent收到:<br/>~40K tokens<br/>大量噪声"]
    end
    
    subgraph "v2.0: 精准切片上下文"
        C1["技术设计切片(EP-001章节)<br/>~150行 / ~2K tokens"]
        C2["PRD切片(FR-001/002/007)<br/>~80行 / ~1K tokens"]
        C3["参考代码(仅目标函数)<br/>~50行 / ~0.8K tokens"]
        C4["相关编码规范(3条)<br/>~300行 / ~1K tokens"]
        C1 --> D1["子Agent收到:<br/>~5K tokens<br/>全都是强相关"]
    end
```

### 2. TDD 驱动（编码任务强制）⭐

所有 `type` 为 `coding` / `implementation` / `feature` / `definition` 的任务强制采用以下流程，**不可跳过、不可声称通过**:

```
Step 0 — 加载并遵循语言编程模板（强制）⭐
  依据任务的 language 字段，从 .aisdd/rules/ 加载对应语言的编码规范模板
  （Java → java_basic_specification.md + java_ai_constraints.md + java_logging_specification.md
        + 栈专项：Spring Boot 项目加 java_springboot_specification.md；
          涉及线程池/队列/异步编排加 java_concurrency_specification.md；
          涉及 WebFlux/Reactor/R2DBC 加 java_webflux_specification.md；
          涉及 Spring 核心/MVC 加 java_spring_specification.md；
          涉及 Redis/MyBatis/Kafka/HTTP 加 java_middleware_specification.md
   Python → python_specification.md
   Node.js → node_specification.md
   JS/前端 → js_specification.md）
  编程模板中的【强制】约束必须全部遵守，尤其是：
    - 清晰架构分层，禁止跨层调用
    - 避免过度编程、避免过度抽象
    - 每个函数必须编写中文注释
    - 敏感操作（写库/Redis/Kafka/外部调用）与核心逻辑必须打印日志

Step 1 — 代码生成
  依据 task 中 precise_context 和 output_constraints 生成实现代码
  必须遵循 Step 0 加载的语言编程模板中的全部【强制】约束

Step 2 — 单测生成
  依据 task 中 test_generation.test_cases 生成单测文件
  单测文件路径: test_generation.test_file
  必须覆盖所有 must_handle_scenarios 场景
  先写测试骨架（红灯 ❌，此时实现代码尚未完整）

Step 3 — 执行单测 + 上报结果
  实际运行测试命令（不得仅声称「测试通过」）
  循环修复实现代码直至所有测试通过（绿灯 ✅）
  将测试结果追加写入: .aisdd/workspaces/session_xxx/test_report.md
  格式见 Phase 5.1 test_report.md 格式规范
```

> ⚠️ **强制规则**：
> - **编码必须参考语言编程模板**：缺少语言编程模板（`specifications` / `rules` 上下文）的任务，子 Agent 必须先通过 `.aisdd/INDEX.md` 加载对应语言的规范文档，再开始编码；禁止跳过规范直接编码
> - 测试未通过 → 任务不得标记为 `success`，必须修复后重试
> - 未实际执行测试命令的任务，视为执行失败
> - 单测结果未写入 `test_report.md` 的任务，不得标记为 `success`
> - `coverage_target` 由 task 的 `test_generation.coverage_target` 指定，最低 0.80

非编码任务（如文档、配置、脚本类）可不强制 TDD，但建议做冒烟校验。

### 3. 强制并行：Sub Agent 优先 ⭐ v2.1 新增

**这是硬约束，不可妥协**：同一 Level 内的任务绝对不允许串行在同一 Context 内顺序执行。

### 4. 强制日志规范 ⭐ **强制性要求**

所有代码生成任务必须在**核心模块和与外部交互的地方**添加日志输出，日志必须写入文件。

#### 日志输出路径规范

| 项目类型 | 日志文件路径 |
|----------|--------------|
| 纯后端项目 | `{project_root}/logs/info.log` |
| 前后端分离项目 | `{backend_project_root}/logs/info.log` |

#### 必须添加日志的位置（强制检查）

| 位置类型 | 日志级别 | 日志内容要求 |
|----------|----------|--------------|
| 核心模块入口 | INFO | 模块初始化、启动信息 |
| 外部 API 调用 | INFO | 请求参数、目标地址 |
| 外部 API 响应 | INFO | 响应状态、耗时 |
| 数据库操作 | INFO | SQL/操作类型、表名、耗时 |
| 文件 I/O 操作 | INFO | 文件路径、操作类型 |
| 异常捕获 | ERROR | 错误详情、堆栈信息 |
| 关键业务逻辑 | INFO | 业务状态变更、关键决策点 |

#### 日志格式规范

```
[时间] [级别] [模块/类名] [TraceID] - 消息内容
```

示例：
```
[2026-01-15 10:30:45.123] [INFO] [OrderService] [trace-abc123] - 创建订单开始，用户ID: 10086, 金额: 199.99
[2026-01-15 10:30:45.234] [INFO] [PaymentClient] [trace-abc123] - 调用支付网关，URL: /api/v1/pay, 超时: 30s
[2026-01-15 10:30:45.456] [INFO] [PaymentClient] [trace-abc123] - 支付网关响应，状态: 200, 耗时: 222ms
[2026-01-15 10:30:45.567] [INFO] [OrderService] [trace-abc123] - 订单创建成功，订单ID: ORD-20260115-001
```

#### 各语言日志配置示例

**Go (使用 zap/logrus)：**
```go
// 日志初始化 - 必须写入文件
func initLogger() *zap.Logger {
    config := zap.NewProductionConfig()
    config.OutputPaths = []string{
        "stdout",
        "./logs/info.log",  // 强制写入此路径
    }
    config.ErrorOutputPaths = []string{
        "stderr",
        "./logs/error.log",
    }
    logger, _ := config.Build()
    return logger
}

// 使用示例 - 核心模块和外部交互必须记录
func (s *OrderService) CreateOrder(ctx context.Context, req *CreateOrderReq) (*Order, error) {
    logger.Info("创建订单开始",
        zap.String("trace_id", getTraceID(ctx)),
        zap.Int64("user_id", req.UserID),
        zap.Float64("amount", req.Amount),
    )
    
    // 调用外部服务
    logger.Info("调用支付服务", zap.String("service", "payment"))
    resp, err := s.paymentClient.Charge(ctx, req)
    if err != nil {
        logger.Error("支付服务调用失败", zap.Error(err))
        return nil, err
    }
    logger.Info("支付服务响应", zap.Int("status", resp.Status))
    
    return order, nil
}
```

**Java (使用 SLF4J/Logback)：**
```java
// logback.xml 配置
<configuration>
    <appender name="FILE" class="ch.qos.logback.core.rolling.RollingFileAppender">
        <file>logs/info.log</file>  <!-- 强制此路径 -->
        <rollingPolicy class="ch.qos.logback.core.rolling.TimeBasedRollingPolicy">
            <fileNamePattern>logs/info.%d{yyyy-MM-dd}.log</fileNamePattern>
            <maxHistory>30</maxHistory>
        </rollingPolicy>
        <encoder>
            <pattern>%d{yyyy-MM-dd HH:mm:ss.SSS} [%level] [%logger{36}] [%X{traceId}] - %msg%n</pattern>
        </encoder>
    </appender>
</configuration>

// 使用示例
@Service
public class OrderService {
    private static final Logger logger = LoggerFactory.getLogger(OrderService.class);
    
    public Order createOrder(CreateOrderRequest request) {
        logger.info("创建订单开始, userId={}, amount={}", request.getUserId(), request.getAmount());
        
        try {
            // 调用外部服务
            logger.info("调用支付服务, service=payment");
            PaymentResponse response = paymentClient.charge(request);
            logger.info("支付服务响应, status={}", response.getStatus());
            
            return order;
        } catch (Exception e) {
            logger.error("创建订单失败, error={}", e.getMessage(), e);
            throw e;
        }
    }
}
```

**Python (使用 logging)：**
```python
import logging
from logging.handlers import RotatingFileHandler
import os

# 强制创建日志目录并配置文件
os.makedirs('logs', exist_ok=True)

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s [%(levelname)s] [%(name)s] [%(trace_id)s] - %(message)s',
    handlers=[
        RotatingFileHandler('logs/info.log', maxBytes=10*1024*1024, backupCount=5),
        logging.StreamHandler()
    ]
)
logger = logging.getLogger(__name__)

# 使用示例
def create_order(request):
    logger.info(f"创建订单开始, user_id={request.user_id}, amount={request.amount}")
    
    try:
        logger.info("调用支付服务, service=payment")
        response = payment_client.charge(request)
        logger.info(f"支付服务响应, status={response.status}")
        return order
    except Exception as e:
        logger.error(f"创建订单失败, error={str(e)}", exc_info=True)
        raise
```

**Node.js (使用 winston/pino)：**
```javascript
const winston = require('winston');
const fs = require('fs');
const path = require('path');

// 强制创建日志目录
const logDir = path.join(process.cwd(), 'logs');
if (!fs.existsSync(logDir)) {
    fs.mkdirSync(logDir, { recursive: true });
}

const logger = winston.createLogger({
    level: 'info',
    format: winston.format.combine(
        winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss.SSS' }),
        winston.format.printf(({ timestamp, level, message, ...meta }) => {
            const traceId = meta.traceId || 'no-trace';
            return `[${timestamp}] [${level.toUpperCase()}] [${meta.module || 'default'}] [${traceId}] - ${message}`;
        })
    ),
    transports: [
        new winston.transports.File({ filename: 'logs/info.log' }),  // 强制此路径
        new winston.transports.File({ filename: 'logs/error.log', level: 'error' }),
        new winston.transports.Console()
    ]
});

// 使用示例
class OrderService {
    async createOrder(request) {
        logger.info('创建订单开始', { 
            module: 'OrderService',
            traceId: request.traceId,
            userId: request.userId,
            amount: request.amount 
        });
        
        try {
            logger.info('调用支付服务', { module: 'OrderService', traceId: request.traceId, service: 'payment' });
            const response = await this.paymentClient.charge(request);
            logger.info('支付服务响应', { module: 'OrderService', traceId: request.traceId, status: response.status });
            
            return order;
        } catch (error) {
            logger.error('创建订单失败', { module: 'OrderService', traceId: request.traceId, error: error.message });
            throw error;
        }
    }
}
```

#### 子 Agent 任务执行检查清单

子 Agent 在编码任务完成时，必须确认以下日志相关检查项：

```yaml
日志规范检查清单:
  □ 核心模块入口有 INFO 级别日志（初始化/启动信息）
  □ 所有外部 API 调用有 INFO 级别日志（请求参数、目标地址）
  □ 所有外部 API 响应有 INFO 级别日志（响应状态、耗时）
  □ 所有数据库操作有 INFO 级别日志（SQL/表名/耗时）
  □ 所有文件 I/O 操作有 INFO 级别日志（文件路径、操作类型）
  □ 所有异常捕获有 ERROR 级别日志（错误详情、堆栈）
  □ 关键业务逻辑有 INFO 级别日志（状态变更、关键决策）
  □ 日志配置写入指定路径: logs/info.log
  □ 日志格式符合规范: [时间] [级别] [模块] [TraceID] - 消息
```

⚠️ **强制性**: 以上检查项为强制性要求，子 Agent 必须在代码中实现。如未实现，任务不得标记为 `success`。

```
优先级 1 — Sub Agent 模式（推荐）:
  每个任务 → 独立 Sub Agent → 完全隔离的 Context
  适用: Claude Code / CatPaw / Cursor 等支持 sub agent 工具调用的环境

优先级 2 — 新 Context 并行模式（降级）:
  环境不支持 sub agent 时，为每个任务启动独立的新会话/新 context
  任务完成后将结果文件路径和状态写回主调度器
  适用: 不支持 sub agent 的环境

❌ 严禁: 在同一 Context 内逐个串行执行同层所有任务
         原因: 上下文累积会导致 AI 降智，且无法利用并行加速
```

### 4. 并行执行 + 断点安全

基于任务依赖拓扑排序:
- 无依赖的任务强制并发执行（Sub Agent 或新 Context）
- 每个任务完成后立即写 checkpoint
- 中断后可从最近 checkpoint 恢复

### 5. 子任务独立分支 + 聚合合并（强制）⭐⭐

**每个子任务必须在独立分支上工作，生成代码后提交并推送到远程；全部子任务完成后，再聚合合并回主开发分支。分支与合并规则统一参考 [git-opt](../git-opt/SKILL.md)。**

```
主开发分支 feature/xxx
    │
    ├─ git checkout -b feature/xxx-task-T01   ← 子任务 T01 独立分支
    ├─ ...编码 + 单测...
    ├─ git add . && git commit                ← 子任务提交
    └─ git push -u origin feature/xxx-task-T01 ← 子任务推送到远程 ⭐
    │
    ├─ feature/xxx-task-T02（同上）
    ├─ feature/xxx-task-T03（同上）
    │
    └─ 全部完成后 → 聚合合并回 feature/xxx
        ├─ git checkout feature/xxx
        ├─ 逐个 git merge --no-ff feature/xxx-task-Txx
        ├─ 冲突 → 人工介入（AI 禁止自行裁决）⭐
        └─ git push origin feature/xxx
```

**【强制】子任务提交规则**：
1. 每个子任务在**独立分支** `{主分支}-task-{task_id}` 上工作（分支名小写）
2. **代码生成并测试通过后，必须 `git commit` + `git push` 到远程该子任务分支**，不允许只提交到本地或留待最后统一提交
3. 未推送的子任务分支不得标记为 `success`
4. 子任务分支推送到远程后，才允许进入聚合合并阶段

**【强制】聚合合并规则**：
1. 全部子任务分支推送完成后，主调度器切回主开发分支
2. 按依赖拓扑顺序逐个 `git merge --no-ff {子任务分支}`
3. 每合并一个子任务分支后 `git push origin {主分支}`，确保远端始终可追踪

**【强制】冲突人工介入规则**：
- 合并遇到冲突 → **立即停止自动合并**（`git merge --abort`），**禁止 AI 自行选择保留哪一方或自动解决冲突**
- 冲突必须由**人工介入**决策：展示冲突文件清单 + 双方变更内容 + 受影响任务，等待人工解决后手动 `git merge --continue`
- 若 AI 无法判断合并结果是否符合业务预期（语义冲突，即使 git 未报文本冲突），同样**上报人工决策**，不得擅自合并
- 冲突/待决策未解决前，该子任务不得标记为 `merged`，聚合不得完成

## 执行流程

### Phase -1: Constitution 合规检查（前置强制步骤）

> ⚠️ **此步骤是强制前置步骤，不可跳过。** 代码实现是宪法约束落地的最后一道关卡，执行任务前必须确认宪法约束已知晓，并在整个执行过程中持续遵守。

#### -1.1 检查 Constitution.md 是否存在

```yaml
检查路径: .aisdd/Constitution.md
如果不存在:
  - 停止执行
  - 输出错误: "❌ 未找到项目宪法文档 (.aisdd/Constitution.md)。请先执行 constitution skill 生成项目宪法后再继续。"
  - 终止当前 Skill
```

#### -1.2 加载宪法，注入执行约束

读取 `.aisdd/Constitution.md`，将以下约束提取为**执行期全局约束**，在所有子 Agent 编码时强制遵守：

| 宪法条款 | 在编码执行中的约束 |
|---------|----------------|
| 第二章 技术栈锁定 | 代码中只能引入宪法允许的库/框架/组件 |
| 第二章 架构约束规则 | 代码分层调用必须符合宪法规定（如禁止 Controller 直接访问 DB） |
| 第二章 通信规范 | API 实现必须符合宪法规定的风格和协议 |
| 第三章 业务规则宪法 | 业务逻辑实现必须满足不可违背的业务规则 |
| 第四章 外部交互宪法 | 外部系统调用必须遵守宪法规定的集成方式 |
| 第五章 安全规范 | 禁止日志打印敏感信息、禁止硬编码密钥等 |
| 第五章 禁止技术清单 | 代码中绝对禁止引入宪法明确禁止的技术 |

#### -1.3 子 Agent 编码约束注入

每个子 Agent 在接收任务上下文时，**必须同时注入宪法约束提示**：

```
⚖️ 宪法约束（编码时必须遵守）
本次编码任务必须严格遵守项目宪法 (.aisdd/Constitution.md) 的以下约束：
- 技术栈: [从宪法提取的允许技术栈]
- 架构约束: [从宪法提取的分层/调用规则]
- 安全规范: [从宪法提取的安全要求]
- 禁止技术: [从宪法提取的禁止技术清单]
- 业务规则: [与当前任务相关的宪法业务规则]

如在编码过程中发现需求与上述约束冲突，立即停止并上报，禁止绕过宪法约束继续编码。
```

#### -1.4 执行期宪法违规检测

在任务执行过程中，如子 Agent 发现代码实现需要违反宪法约束（如需要引入禁止的库），必须：

```
⚠️ 宪法违规检测（执行期）

任务 ID: [task_id]
违规描述: 当前实现需要 [具体操作]，违反 Constitution.md 第 [X] 章 "[条款名]"
冲突内容: [详细描述]

当前任务已暂停执行，等待主 Agent 决策：
A. 修改任务实现方案，绕开冲突点
B. 启动宪法修订程序（主 Agent 上报给用户）
C. 标记为已知豁免，需用户确认

⛔ 禁止子 Agent 自行决定绕过宪法约束继续编码。
```

> **只有确认 Constitution.md 存在且宪法约束已注入执行上下文后，才可进入 Phase 0。**

---

### Phase 0: 启动与状态恢复 ⭐ v2.0 新增

#### 0.0 Git 强制前置校验（硬性门禁）⭐⭐

> **执行任何任务前必须通过 Git 强制校验**，校验规则统一参考 [git-opt](../git-opt/SKILL.md) 的"Git 强制前置校验"；不通过立即停止，禁止开始任何编码。

```bash
# 校验 1: 必须是 Git 仓库（存在 .git 目录）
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

# 校验 3: 当前分支非 master/main（任务执行必须在开发分支）
CURRENT_BRANCH=$(git branch --show-current)
if [ "$CURRENT_BRANCH" = "master" ] || [ "$CURRENT_BRANCH" = "main" ]; then
  echo "❌ 停止: 不允许在 master/main 分支上执行任务，请先切换到开发分支"
  exit 1
fi
echo "✅ Git 强制校验通过: .git + 远程 origin + 开发分支 $CURRENT_BRANCH"
```

#### 0.1 加载输入 ⭐ 版本检测

```yaml
必须加载:
  - .aisdd/workspaces/session_xxx/task_manifest.json (任务定义)
  - .aisdd/workspaces/session_xxx/task_state.json (运行状态,如存在)
  - 每个任务 `implementation_map_ids` 对应的 implementation-map.md 切片（代码目标、规则和测试边界）
  - .aisdd/Constitution.md (宪法约束，已在 Phase -1 完成检查，执行期持续参考)
  - 自动检测最新版本的技术设计文档 (用于任务上下文中的参考)
```

**文档版本说明：**

Task Executor 本身通过 `task_manifest.json` 获取任务定义，但任务中的 `precise_context` 可能包含对技术设计文档的引用。

编码任务还必须包含 `implementation_map_ids` 和对应 `implementation-map.md` 的 `IM-xxx` 切片。若实现映射缺失、状态不是 `implementation_ready`，或发现目标代码/外部契约与映射不一致，停止该任务并走变更流程；不得在编码阶段自行扩大范围。

版本检测规则：
1. **优先使用 task_manifest 中的版本**: 如果 task_manifest 明确指定了技术设计文档路径，使用该路径
2. **自动检测最新版本**: 如果未指定或指定为 "latest"，自动检测最新版本

```python
def resolve_doc_reference(doc_ref: str, workspace: str) -> str:
    """解析文档引用，支持版本检测"""
    if doc_ref == "latest" or doc_ref == "auto":
        # 自动检测最新版本
        versions_file = f"{workspace}/tech_design_versions.json"
        if os.path.exists(versions_file):
            with open(versions_file, 'r') as f:
                info = json.load(f)
            latest = info['latest_version']
            return f"{workspace}/tech-design_v{latest}.md"
        return f"{workspace}/tech-design.md"

    # 如果包含版本号，直接使用
    return doc_ref
```

**版本一致性检查：**

在断点续跑时，检查 task_manifest 版本与当前最新版本是否一致：

```python
def check_manifest_version(manifest: dict, workspace: str):
    """检查任务清单版本是否与最新文档版本一致"""
    manifest_version = manifest.get('tech_design_version', 1)

    versions_file = f"{workspace}/tech_design_versions.json"
    if os.path.exists(versions_file):
        with open(versions_file, 'r') as f:
            info = json.load(f)
        latest_version = info['latest_version']

        if manifest_version != latest_version:
            print(f"⚠️ 警告: 任务清单基于技术设计 V{manifest_version}，但最新版本是 V{latest_version}")
            print(f"   建议: 重新执行 task-planner 生成基于最新版本的任务清单")
            print(f"   或: 确认是否继续使用当前版本")
```

#### 0.2 判断执行模式

```mermaid
flowchart TD
    A["启动 task-executor"] --> B["加载 manifest + state"]
    B --> C{state.json 存在?}
    
    C -- 否 --> MODE_A["🟢 全新执行模式<br/>从 Level 0 开始所有任务"]
    
    C -- 是 --> D{检查 state 完整性}
    D -- 不完整/损坏 --> MODE_B["🟡 部分恢复模式<br/>校验成功的任务跳过,<br/>其余从头执行"}
    
    D -- 完整 --> E{统计各状态数量}
    E --> F{有 in_progress 任务?}
    
    F -- 有 --> G{"心跳检查:<br/>last_heartbeat 距今多久?"}
    G -- "< 5分钟" --> MODE_C["🔵 断点恢复模式<br/>从中断位置继续"]
    G -- "> 5分钟" --> MODE_D["🟠 超时重跑模式<br/>标记failed,重新执行"]
    
    F -- 无 --> MODE_E["✅ 续跑模式<br/>跳过completed,<br/>从第一个pending层级开始"]
```

#### 0.3 快速校验已完成的任务

对于状态为 `success` 的任务,执行轻量级验证:

```python
def quick_verify_tasks(task_state: dict) -> tuple[list, list]:
    """
    对已完成的任务做快速校验
    返回: (verified_task_ids, need_rerun_task_ids)
    """
    verified = []
    rerun = []
    
    for task_id, state in task_state['task_states'].items():
        if state['status'] != 'success':
            continue
        
        # 执行checkpoint中定义的检查项
        checkpoint_ok = True
        for check in get_checkpoint_items(task_id):
            if check['type'] == 'file_exists':
                if not os.path.exists(check['path']):
                    checkpoint_ok = False
                    break
            elif check['type'] == 'function_exists':
                if not symbol_exists(check['path'], check['signature']):
                    checkpoint_ok = False
                    break
        
        if checkpoint_ok:
            verified.append(task_id)
            log(f"✅ {task_id}: 校验通过,跳过")
        else:
            rerun.append(task_id)
            log(f"⚠️ {task_id}: checkpoint失效,需要重跑")
            # 将状态重置为 pending
            reset_task_status(task_id, 'pending')
    
    return verified, rerun
```

### Phase 1: 逐层执行

#### 1.1 层级遍历

```python
async def execute_plan(manifest, state):
    """主执行循环"""
    resolver = PreciseContextResolver()  # v2.0 精准上下文解析器
    state_persister = StatePersister()   # 状态持久化器
    
    for level_idx, level_task_ids in enumerate(manifest['execution_order']):
        level_status = state.get('level_progress', {}).get(f'level_{level_idx}')
        
        # 检查该层级是否已完成
        if level_status and level_status['status'] == 'completed':
            log(f"Level {level_idx}: 已完成,跳过")
            continue
        
        # 过滤出本层需要执行的任务 (排除已成功/跳过的)
        tasks_to_execute = []
        for tid in level_task_ids:
            t_state = state['task_states'].get(tid, {})
            if t_state.get('status') in ('pending', 'failed', 'retry_pending'):
                tasks_to_execute.append(get_task_by_id(manifest, tid))
            elif t_state.get('status') == 'success':
                log(f"  {tid}: 已完成,跳过")
        
        if not tasks_to_execute:
            mark_level_completed(level_idx)
            continue
        
        # 并发执行本层任务
        log(f"Level {level_idx}: 执行 {len(tasks_to_execute)} 个任务...")
        results = await execute_level_parallel(tasks_to_execute, resolver, state_persister)
        
        # 更新状态
        for result in results:
            update_task_state(result, state)
        
        # 持久化状态 (每层完成后立即写入!)
        state_persister.persist(state)
        
        # 检查是否有失败
        failed = [r for r in results if r['status'] == 'failed']
        if failed and should_stop_on_failure():
            log("存在失败任务且达到停止条件,暂停执行")
            break
    
    return state
```

#### 1.1.1 Sub Agent 并行分发规则 ⭐ 分支管理增强

```python
async def execute_level_parallel(tasks, resolver, state_persister, main_branch: str):
    """
    同层任务并行分发 — 强制使用 Sub Agent 或新 Context
    每个 Sub Agent 在独立分支上工作，最后合并到主分支
    """
    # 获取当前主开发分支
    main_dev_branch = main_branch or get_current_branch()

    if supports_sub_agent():  # 优先判断当前环境是否支持 sub agent
        # === 模式 1: Sub Agent 并行（带分支管理）===
        agents = []
        branch_map = {}  # 记录 task_id -> branch_name

        for task in tasks:
            task_id = task['id']

            # 为每个任务创建独立分支
            task_branch = f"{main_dev_branch}-task-{task_id.lower()}"
            branch_map[task_id] = task_branch

            # 创建并切换到任务分支（从主开发分支切出）
            create_task_branch(main_dev_branch, task_branch)

            # 解析上下文（包含规范文档）
            context = resolver.resolve(task['precise_context'])

            # 添加规范文档到上下文
            if 'specifications' in task:
                context['specifications'] = load_specifications(task['specifications'])

            # 启动 Sub Agent，在独立分支上工作
            agent = launch_sub_agent(
                prompt=render_task_prompt_with_git(task, context, task_branch),
                task_id=task_id,
                isolated=True,
                working_branch=task_branch,  # 指定工作分支
                env_vars={
                    'TASK_BRANCH': task_branch,
                    'MAIN_BRANCH': main_dev_branch,
                    'TASK_ID': task_id
                }
            )
            agents.append((task_id, agent, task_branch))

        # 等待所有 sub agent 完成
        results = await asyncio.gather(*[a.wait() for _, a, _ in agents])

        # === 合并阶段 ===
        merge_results = await merge_task_branches(
            main_dev_branch=main_dev_branch,
            task_branches=branch_map,
            results=results
        )

        return merge_results

    else:
        # === 模式 2: 新 Context 并行（降级方案，仍带分支管理）===
        log("⚠️ 当前环境不支持 Sub Agent，启用新 Context 并行模式")
        contexts = []
        branch_map = {}

        for task in tasks:
            task_id = task['id']
            task_branch = f"{main_dev_branch}-task-{task_id.lower()}"
            branch_map[task_id] = task_branch

            # 创建任务分支
            create_task_branch(main_dev_branch, task_branch)

            context = resolver.resolve(task['precise_context'])
            if 'specifications' in task:
                context['specifications'] = load_specifications(task['specifications'])

            ctx = open_new_context(
                prompt=render_task_prompt_with_git(task, context, task_branch),
                task_id=task_id,
                output_path=get_task_output_path(task_id),
                env_vars={
                    'TASK_BRANCH': task_branch,
                    'MAIN_BRANCH': main_dev_branch
                }
            )
            contexts.append((task_id, ctx, task_branch))

        results = await asyncio.gather(*[c.wait() for _, c, _ in contexts])

        # 合并分支
        merge_results = await merge_task_branches(
            main_dev_branch=main_dev_branch,
            task_branches=branch_map,
            results=results
        )

        return merge_results


def create_task_branch(main_branch: str, task_branch: str):
    """从主开发分支创建任务分支"""
    # 确保在主开发分支上
    run_git_command(f"git checkout {main_branch}")
    run_git_command("git pull origin {main_branch}")

    # 创建任务分支
    run_git_command(f"git checkout -b {task_branch}")
    run_git_command(f"git push -u origin {task_branch}")

    log(f"✅ 已创建任务分支: {task_branch} (基于 {main_branch})")


def load_specifications(specs_config: dict) -> list:
    """加载规范文档内容"""
    loaded_specs = []
    base_path = os.getcwd()

    for spec in specs_config.get('required_specs', []):
        spec_path = os.path.join(base_path, spec['path'])
        if os.path.exists(spec_path):
            with open(spec_path, 'r', encoding='utf-8') as f:
                content = f.read()

            # 如果指定了章节，提取对应章节
            if 'sections' in spec and spec['sections']:
                content = extract_sections(content, spec['sections'])

            loaded_specs.append({
                'name': spec['name'],
                'content': content,
                'reason': spec.get('reason', '')
            })
        else:
            log(f"⚠️ 规范文档不存在: {spec_path}")

    return loaded_specs


async def merge_task_branches(main_dev_branch: str, task_branches: dict, results: list) -> list:
    """
    将所有任务分支合并到主开发分支
    处理冲突，如有冲突则提醒人工接管
    """
    log(f"\n{'='*60}")
    log(f"开始合并任务分支到主分支: {main_dev_branch}")
    log(f"{'='*60}\n")

    # 切换回主开发分支
    run_git_command(f"git checkout {main_dev_branch}")

    merged_tasks = []
    conflicted_tasks = []

    for task_id, result in zip(task_branches.keys(), results):
        task_branch = task_branches[task_id]

        if result['status'] != 'success':
            log(f"⏭️  任务 {task_id} 执行失败，跳过合并分支 {task_branch}")
            continue

        try:
            # 尝试合并任务分支
            log(f"🔄 合并任务 {task_id} 的分支 {task_branch}...")

            # 先拉取远程最新代码
            run_git_command(f"git pull origin {main_dev_branch}")

            # 尝试合并
            merge_output = run_git_command(f"git merge --no-ff {task_branch} -m 'Merge {task_branch} into {main_dev_branch}'")

            log(f"✅ 任务 {task_id} 合并成功")
            merged_tasks.append({
                'task_id': task_id,
                'branch': task_branch,
                'status': 'merged'
            })

        except GitMergeConflictError as e:
            # 合并冲突，需要人工处理
            log(f"❌ 任务 {task_id} 合并冲突!")
            log(f"   冲突分支: {task_branch}")
            log(f"   冲突文件: {e.conflicted_files}")

            # 中止合并
            run_git_command("git merge --abort")

            conflicted_tasks.append({
                'task_id': task_id,
                'branch': task_branch,
                'conflicted_files': e.conflicted_files,
                'status': 'conflict'
            })

    # 推送合并结果到远程
    if merged_tasks:
        run_git_command(f"git push origin {main_dev_branch}")
        log(f"\n✅ 已推送 {len(merged_tasks)} 个任务的合并结果到远程")

    # 处理冲突
    if conflicted_tasks:
        log(f"\n{'='*60}")
        log(f"⚠️ 检测到 {len(conflicted_tasks)} 个任务存在合并冲突")
        log(f"{'='*60}\n")

        for conflict in conflicted_tasks:
            log(f"  - 任务 {conflict['task_id']}: {conflict['branch']}")
            log(f"    冲突文件: {', '.join(conflict['conflicted_files'])}")

        log(f"\n🔧 请人工解决以下冲突后手动合并:")
        log(f"\n解决步骤:")
        log(f"  1. git checkout {main_dev_branch}")
        for conflict in conflicted_tasks:
            log(f"  2. git merge {conflict['branch']}  # 解决冲突")
        log(f"  3. git push origin {main_dev_branch}")

        # 保存冲突信息到文件
        conflict_report = {
            'main_branch': main_dev_branch,
            'timestamp': datetime.utcnow().isoformat(),
            'conflicted_tasks': conflicted_tasks,
            'merged_tasks': merged_tasks,
            'manual_resolution_required': True
        }

        conflict_file = f".aisdd/workspaces/session_xxx/merge_conflicts_{int(time.time())}.json"
        with open(conflict_file, 'w', encoding='utf-8') as f:
            json.dump(conflict_report, f, indent=2, ensure_ascii=False)

        log(f"\n📄 冲突报告已保存: {conflict_file}")

        # 抛出异常，提醒人工接管
        raise MergeConflictException(
            f"存在 {len(conflicted_tasks)} 个合并冲突需要人工解决",
            conflicted_tasks=conflicted_tasks,
            conflict_file=conflict_file
        )

    log(f"\n{'='*60}")
    log(f"✅ 所有任务分支合并完成")
    log(f"{'='*60}\n")

    return results
```

> ⚠️ **调用者注意**: 主调度器 `execute_plan` 不得在 `for task in tasks` 循环中 `await` 单个任务——
> 所有同层任务必须先全部提交（launch），再统一等待（gather）。

#### 1.2 单个任务的完整执行生命周期

```mermaid
sequenceDiagram
    participant M as 主调度器
    participant S as StatePersist
    participant R as ContextResolver
    participant A as 子Agent
    participant V as Validator
    participant F as 文件系统
    
    M->>S: 标记任务为 in_progress<br/>+ 写入 heartbeat
    M->>R: resolve(precise_context)
    R->>F: 读取文档切片 (仅指定章节)
    R->>F: 读取代码片段 (仅指定函数)
    R-->>M: 返回最小上下文 (~5K tokens)
    
    M->>A: 派发任务 + 精准上下文
    
    loop 心跳循环 (每30s)
        A->>S: 更新 heartbeat 时间戳
        A->>A: 执行任务...
    end
    
    alt 编码任务（type=coding/implementation/feature）
        A->>A: Step1: 写测试骨架 (红灯 ❌)
        A->>A: Step2: 写实现代码 (绿灯 ✅)
        A->>A: Step3: 运行单测，采集结果
        A->>F: 将单测结果写入 test_report.md
    else 非编码任务
        A->>A: 直接实现 + 冒烟校验
    end
    
    A-->>M: 返回执行结果（含 test_result）
    
    M->>V: validate(result, checkpoint_items)
    V->>F: 检查文件是否存在
    V->>F: 检查函数签名是否存在
    V-->>M: 校验结果
    
    alt 校验通过
        M->>S: 标记 success + 写入 checkpoint
    else 校验失败
        M->>S: 标记 failed + 记录错误信息
        M->>M: 判断是否重试?
    end
```

### Phase 2: 子Agent调用 — 精准上下文版 ⭐ v2.0 核心

#### 2.0 Sub Agent 启动规范

在向子 Agent 下发任务前，主调度器必须明确以下内容：

```yaml
子 Agent 隔离要求:
  - 每个子 Agent 拥有独立、全新的 Context Window（不继承主 context 的历史）
  - 子 Agent 不得读取其他任务的工作目录
  - 子 Agent 的唯一输入: 任务 Prompt + 精准上下文切片
  - 子 Agent 的唯一输出: 修改的文件列表 + 单测结果（编码任务）+ 状态码

并行约束:
  - 同层所有 Sub Agent 必须同时 launch，不得等待某个完成再启动下一个
  - 主调度器通过 gather/join 统一等待所有 Sub Agent 结束
  - 任意 Sub Agent 失败不中断其他 Sub Agent 的执行
```

#### 2.1 子Agent Prompt 模板 (v2.0) ⭐ 含 Git 分支和规范

```markdown
## 📋 任务执行指令

**任务ID**: {{task_id}}
**任务标题**: {{title}}
**类型**: {{type}} | **层级**: {{layer}}
**关联入口**: {{entry_point_id}}
**工作分支**: {{task_branch}}
**主开发分支**: {{main_branch}}

---

### 🔀 Git 分支信息

⚠️ **重要**: 你在独立分支 `{{task_branch}}` 上工作
- 所有代码变更提交到此分支
- 不要切换分支
- 任务完成后执行 commit 和 push
- 主调度器会自动合并到 `{{main_branch}}`

```bash
# 检查当前分支（应该是 {{task_branch}}）
git branch --show-current

# 任务完成后执行
git add .
git commit -m "feat({{scope}}): {{title}}

- {{description}}

Refs: {{task_id}}"
git push origin {{task_branch}}
```

---

### 📝 你的任务

{{description}}

---

### 📚 只读上下文 (Precise Context)

以下是你需要的**全部上下文**,不要自行搜索或加载其他文件。

#### 📄 技术设计文档切片

{{#each doc_slices}}
--- 来源: {{this.source}} ---
{{this.content}}
*包含章节: {{this.sections}}*
{{/each}}

#### 📋 PRD 需求切片

{{#each prd_slices}}
--- 需求条目: {{this.fr_id}} ---
{{this.content}}
{{/each}}

#### 💻 参考代码

{{#each code_references}}
--- 文件: {{this.path}} (关注: {{this.focus}}) ---
```go
{{this.focused_content}}
```
*引用原因: {{this.reason}}*
{{/each}}

#### 📜 开发规范文档 ⭐ 必须遵守

> 🚨 **硬性约束（编码前必须通读并全部遵守，违反视为任务失败）**：
> 1. **必须参考语言编程模板**：按本任务语言加载对应规范（Java → `java_basic_specification.md` / `java_ai_constraints.md` / `java_logging_specification.md`，并按技术栈追加 `java_springboot_specification.md`（Spring Boot 项目）、`java_concurrency_specification.md`（线程池/队列/异步任务）、`java_webflux_specification.md`（响应式任务）、`java_spring_specification.md`（Spring 核心/MVC）、`java_middleware_specification.md`（Redis/MyBatis/Kafka/HTTP）；Python → `python_specification.md`；Node.js → `node_specification.md`；JS/前端 → `js_specification.md`）
> 2. **清晰架构**：分层清晰，禁止跨层调用，禁止逻辑堆叠
> 3. **避免过度编程**：只实现需求要求的功能，禁止增加未要求的功能
> 4. **避免过度抽象**：禁止引入不必要的接口/抽象层/设计模式
> 5. **每个函数必须中文注释**：函数/方法必须写中文注释说明职责、参数与返回；核心逻辑补充中文行注释
> 6. **敏感操作必须打印日志**：写数据库、写 Redis、发 Kafka/消息、调用外部服务、文件写入、删除/更新操作，执行前后必须记录日志（含操作对象与关键参数）
> 7. **核心逻辑必须打印日志**：入口、关键状态变更、外部依赖调用结果、异常分支均需日志
> 8. **禁止日志打印敏感信息**（密码/身份证/银行卡号/Token），需脱敏

{{#each specifications}}
--- {{this.name}} ---
{{this.content}}

*引用原因: {{this.reason}}*
{{/each}}

#### 📖 编码规范

{{#each rules}}
--- 规范: {{this.rule_id}} ---
{{this.content}}
{{/each}}

#### 🧠 知识库引用

{{#each knowledge_snippets}}
--- UUID: {{this.uuid}} ---
{{this.content}}
{{/each}}

---

### ✅ 输出约束

**必须产出/修改的文件**:
{{#each output_constraints.files}}
- `{{this}}`
{{/each}}

**必须实现的函数/接口**:
{{#each output_constraints.must_implement}}
- `{{this}}`
{{/each}}

**必须处理的场景**:
{{#each output_constraints.must_handle_scenarios}}
1. {{this}}
{{/each}}

**禁止出现的模式**:
{{#each output_constraints.forbidden_patterns}}
- ❌ {{this}}
{{/each}}

---

### 🔧 执行步骤

{{#if is_coding_task}}
#### TDD 模式（编码任务强制，不可跳过）

**Step 1 — 红灯**: 创建测试文件
创建 `{{test_file_path}}`，编写以下测试用例:
{{#each test_cases}}
- `Test{{this.name}}`: {{this.description}}
{{/each}}

运行测试，确认红灯 ❌（此时测试应失败，因为实现尚未存在）

**Step 2 — 绿灯**: 创建实现文件
创建 `{{impl_file_path}}`，实现上述函数，使所有测试通过。

**Step 3 — 运行单测并采集结果**
执行: `{{test_command}}`

⚠️ **强制要求**:
- 必须实际运行测试命令，不得仅声称「测试通过」
- 若测试失败，必须修复实现代码，循环直到全部通过 ✅
- 测试全部通过后，将以下内容追加写入 `.aisdd/workspaces/session_xxx/test_report.md`:

```markdown
## {{task_id}} — {{title}}

- **测试文件**: `{{test_file_path}}`
- **执行命令**: `{{test_command}}`
- **执行时间**: {{executed_at}}
- **结果**: ✅ 通过 / ❌ 失败
- **用例数**: {{total_cases}} 个（通过 {{passed}}，失败 {{failed}}）
- **覆盖率**: {{coverage}}%（如工具支持）
- **日志规范**: ✅ 已配置 / ❌ 未配置（输出路径: logs/info.log）
- **失败详情**（如有）:
  ```
  {{failure_output}}
  ```
```

**Step 4 — 日志规范检查** ⭐ **强制性**

在提交代码前，必须确认以下日志规范检查项：

```yaml
日志规范强制检查:
  □ 核心模块入口有 INFO 级别日志（初始化/启动信息）
  □ 所有外部 API 调用有 INFO 级别日志（请求参数、目标地址）
  □ 所有外部 API 响应有 INFO 级别日志（响应状态、耗时）
  □ 所有数据库操作有 INFO 级别日志（SQL/表名/耗时）
  □ 所有文件 I/O 操作有 INFO 级别日志（文件路径、操作类型）
  □ 所有异常捕获有 ERROR 级别日志（错误详情、堆栈）
  □ 关键业务逻辑有 INFO 级别日志（状态变更、关键决策）
  □ 日志配置写入指定路径: logs/info.log
  □ 日志格式符合: [时间] [级别] [模块] [TraceID] - 消息
```

**日志配置示例（根据语言选择）：**
- Go: `zap.Config.OutputPaths = []string{"stdout", "./logs/info.log"}`
- Java: `<file>logs/info.log</file>` in logback.xml
- Python: `logging.FileHandler('logs/info.log')`
- Node.js: `new winston.transports.File({ filename: 'logs/info.log' })`

⚠️ **未实现日志规范的任务不得标记为 success**

**Step 5 — Git 提交** ⭐
代码、测试和日志都通过后，提交到你的工作分支:

```bash
# 1. 检查当前分支（必须是 {{task_branch}}）
git branch --show-current

# 2. 查看变更（包括 logs 目录）
git status

# 3. 添加所有文件（代码 + 测试 + 日志配置）
git add .

# 4. 提交（遵循 Conventional Commits）
git commit -m "feat({{task_id}}): {{title}}

- {{description}}
- 单测覆盖率: {{coverage}}%
- 添加日志输出到 logs/info.log

Refs: {{task_id}}"

# 5. 推送到远程
git push origin {{task_branch}}

# 6. 确认推送成功
git log --oneline -1
```

> ⚠️ **重要**: 
> - 必须提交到 `{{task_branch}}` 分支，不是 `{{main_branch}}`
> - 提交信息必须包含任务ID
> - 推送成功后任务才算完成

{{else}}

#### 直接实现模式（非编码任务）

直接创建/修改实现文件，满足输出约束即可。

运行编译/类型检查确认无误。建议附上冒烟命令的输出结果。
{{/if}}

---

### ⚠️ 重要规则

1. **只使用上面提供的上下文**，不要读取其他文件
2. **严格按照输出约束产出**，不要多也不要少
3. **保持与参考代码一致的风格**
4. **完成后列出所有修改的文件路径**
5. **编码任务必须实际运行单测**，不得跳过或仅声称通过——测试未通过则任务视为失败
6. **单测结果必须追加写入 `test_report.md`**，格式严格按照模板填写
```

#### 2.2 ContextResolver 实现

```python
class PreciseContextResolver:
    """
    v2.0 精准上下文解析器
    原则: 能不加载的就不加载,能切片就不给全文
    """
    
    def __init__(self, workspace_path: str):
        self.workspace = workspace_path
        self._doc_cache = {}  # 文档缓存,避免重复读取
    
    def resolve(self, precise_context: dict) -> dict:
        """解析精准上下文,返回可直接注入Prompt的内容"""
        
        result = {
            'doc_slices': [],
            'prd_slices': [],
            'code_references': [],
            'rules': [],
            'knowledge_snippets': [],
            'total_tokens_estimate': 0
        }
        
        # 1. 解析文档切片
        for slice_def in precise_context.get('doc_slices', []):
            source = slice_def['source']
            sections = slice_def['sections']
            
            content = self._load_and_slice(source, sections)
            
            result['doc_slices'].append({
                'source': source,
                'sections': sections,
                'content': content,
                'token_count': self._count_tokens(content),
                'reason': slice_def.get('reason', '')
            })
        
        # 2. 解析 PRD 切片 (如果 doc_slices 中有 prd 来源则合并,否则单独处理)
        for slice_def in precise_context.get('prd_slices', []):
            content = self._load_and_slice(slice_def['source'], slice_def['sections'])
            result['prd_slices'].append({
                'fr_id': slice_def.get('fr_id', ''),
                'content': content,
                'token_count': self._count_tokens(content)
            })
        
        # 3. 解析代码引用 (提取关注的区域)
        for ref in precise_context.get('code_references', []):
            focused = self._extract_code_focus(ref['path'], ref['focus'])
            result['code_references'].append({
                'path': ref['path'],
                'focus': ref['focus'],
                'focused_content': focused,
                'reason': ref.get('reason', ''),
                'token_count': self._count_tokens(focused)
            })
        
        # 4. 加载规范
        for rule_id in precise_context.get('rules', []):
            rule_content = self._load_rule(rule_id)
            result['rules'].append({
                'rule_id': rule_id,
                'content': rule_content,
                'token_count': self._count_tokens(rule_content)
            })
        
        # 5. 加载知识库片段
        for snippet in precise_context.get('knowledge_snippets', []):
            kb_content = self._load_knowledge(snippet['uuid'])
            result['knowledge_snippets'].append({
                'uuid': snippet['uuid'],
                'content': kb_content,
                'token_count': self._count_tokens(kb_content)
            })
        
        # 6. 统计总Token数
        result['total_tokens_estimate'] = sum(
            s['token_count'] 
            for s in result['doc_slices'] + result['prd_slices'] 
            + result['code_references'] + result['rules'] 
            + result['knowledge_snippets']
        )
        
        # 7. 安全检查: 如果Token数超过阈值,发出警告
        MAX_SAFE_TOKENS = 8000  # 单任务最大安全Token数
        if result['total_tokens_estimate'] > MAX_SAFE_TOKENS:
            logger.warning(
                f"⚠️ Task 上下文 Token 数 ({result['total_tokens_estimate']}) "
                f"超过安全阈值 ({MAX_SAFE_TOKENS}), 请考虑进一步细化切片"
            )
        
        return result
    
    def _load_and_slice(self, source: str, sections: list) -> str:
        """加载文档并按章节切片"""
        # 缓存检查
        if source not in self._doc_cache:
            full_text = self._read_file(source)
            self._doc_cache[source] = self._parse_sections(full_text)
        
        parsed = self._doc_cache[source]
        
        # 提取指定章节
        slices = []
        for section_pattern in sections:
            matched = self._find_section(parsed, section_pattern)
            if matched:
                slices.append(matched)
            else:
                logger.warning(f"⚠️ 未找到章节: {section_pattern} 在 {source}")
                slices.append(f"[⚠️ 章节 '{section_pattern}' 未找到]")
        
        return '\n\n'.join(slices)
    
    def _extract_code_focus(self, file_path: str, focus: str) -> str:
        """从代码文件中提取关注的函数/结构体"""
        full_text = self._read_file(file_path)
        
        # 方法1: AST 解析 (精确但语言相关)
        extracted = self._try_ast_extraction(full_text, focus)
        if extracted:
            # 自动收集必要的import
            imports = self._extract_imports(full_text, extracted)
            return imports + '\n\n' + extracted
        
        # 方法2: 正则匹配 (通用但可能不够精确)
        extracted = self._regex_extract(full_text, focus)
        if extracted:
            imports = self._extract_imports(full_text, extracted)
            return imports + '\n\n' + extracted
        
        # 兜底: 返回前N行 (至少给点上下文)
        logger.warning(f"无法提取焦点区域 '{focus}' from {file_path}, 返回前100行")
        return full_text[:100] + "\n\n... (文件截断, 仅显示前100行)"
    
    def _parse_sections(self, markdown_text: str) -> dict:
        """将Markdown文档解析为 {section_key: content} 的字典"""
        sections = {}
        current_key = None
        current_lines = []
        
        for line in markdown_text.split('\n'):
            # 匹配Markdown标题
            header_match = re.match(r'^(#{1,6})\s+(.+)', line)
            if header_match:
                # 保存上一个section
                if current_key:
                    sections[current_key] = '\n'.join(current_lines).strip()
                
                level = len(header_match.group(1))
                title = header_match.group(2).strip()
                current_key = f"{title}"  # 可加上编号作为key
                current_lines = [line]
            else:
                if current_key:
                    current_lines.append(line)
        
        # 最后一个section
        if current_key:
            sections[current_key] = '\n'.join(current_lines).strip()
        
        return sections
```

### Phase 3: Checkpoint 与状态持久化 ⭐ v2.0 核心

#### 3.1 任务级 Checkpoint

每个任务完成后立即执行:

```python
class StatePersister:
    """状态持久化管理器"""
    
    def __init__(self, state_file_path: str):
        self.state_path = state_file_path
        self._lock = threading.Lock()
    
    def on_task_start(self, task_id: str, state: dict):
        """任务开始时"""
        with self._lock:
            state['task_states'][task_id] = {
                'status': 'in_progress',
                'started_at': datetime.utcnow().isoformat(),
                'attempts': state['task_states'].get(task_id, {}).get('attempts', 0) + 1,
                'last_heartbeat': datetime.utcnow().isoformat(),
                'resume_info': None
            }
            self._persist(state)
    
    def on_heartbeat(self, task_id: str, step_info: str, state: dict):
        """心跳更新 (子Agent定期调用)"""
        with self._lock:
            if task_id in state['task_states']:
                ts = state['task_states'][task_id]
                ts['last_heartbeat'] = datetime.utcnow().isoformat()
                ts['resume_info'] = {
                    'step': step_info.get('current_step'),
                    'completed_steps': step_info.get('completed_steps', []),
                    'remaining_steps': step_info.get('remaining_steps', []),
                    'context_snapshot': step_info.get('context_snapshot', '')
                }
                # 每10次心跳持久化一次 (避免IO过于频繁)
                if random.random() < 0.1:
                    self._persist(state)
    
    def on_task_complete(self, task_id: str, result: dict, state: dict):
        """任务成功完成"""
        with self._lock:
            task_state = state['task_states'][task_id]
            task_state['status'] = 'success'
            task_state['completed_at'] = datetime.utcnow().isoformat()
            task_state['duration_ms'] = self._calc_duration(task_state)
            task_state['outputs'] = {
                'files_modified': result.get('files_modified', []),
                'functions_added': result.get('functions_added', []),
                'tests_passed': result.get('tests_passed')
            }
            task_state['checkpoint'] = {
                'verified_at': datetime.utcnow().isoformat(),
                'all_checks_passed': True,
                'check_results': result.get('check_results', [])
            }
            task_state['resume_info'] = None  # 清除恢复信息
            
            # 更新全局统计
            state['execution_status']['completed'] += 1
            state['execution_status']['pending'] -= 1
            state['execution_status']['last_updated_at'] = datetime.utcnow().isoformat()
            
            self._persist(state)
    
    def on_task_failed(self, task_id: str, error: str, state: dict, can_retry: bool):
        """任务失败"""
        with self._lock:
            task_state = state['task_states'][task_id]
            max_attempts = get_max_attempts(task_id)
            
            if can_retry and task_state['attempts'] < max_attempts:
                task_state['status'] = 'retry_pending'
                task_state['last_error'] = error
            else:
                task_state['status'] = 'failed'
                task_state['last_error'] = error
                state['failure_log'].append({
                    'task_id': task_id,
                    'error': error,
                    'attempts': task_state['attempts'],
                    'timestamp': datetime.utcnow().isoformat()
                })
            
            self._persist(state)
    
    def _persist(self, state: dict):
        """原子性写入状态文件"""
        # 先写临时文件,再rename (防止写到一半崩溃导致损坏)
        temp_path = self.state_path + '.tmp'
        with open(temp_path, 'w', encoding='utf-8') as f:
            json.dump(state, f, ensure_ascii=False, indent=2)
        os.rename(temp_path, self.state_path)
```

#### 3.2 Checkpoint 校验逻辑

```python
class CheckpointValidator:
    """断点校验器"""
    
    def validate(self, task: dict, result: dict) -> tuple[bool, list]:
        """
        校验任务输出是否符合 checkpoint 定义
        返回: (是否通过, 错误列表)
        """
        errors = []
        checkpoint = task.get('checkpoint', {})
        
        if not checkpoint.get('enabled', True):
            return True, []  # 未启用checkpoint,默认通过
        
        for check_item in checkpoint.get('check_items', []):
            check_type = check_item['type']
            
            try:
                if check_type == 'file_exists':
                    path = check_item['path']
                    if not os.path.exists(path):
                        errors.append(f"文件不存在: {path}")
                    elif os.path.getsize(path) == 0:
                        errors.append(f"文件为空: {path}")
                
                elif check_type == 'function_exists':
                    path = check_item['path']
                    signature = check_item['signature']
                    strict = check_item.get('strict', False)
                    
                    if not os.path.exists(path):
                        errors.append(f"源文件不存在: {path}")
                    elif not self._symbol_exists(path, signature, strict):
                        errors.append(f"函数/接口不存在: {signature} 在 {path}")
                
                elif check_type == 'test_passes':
                    path = check_item['path']
                    # 注意: 这里不做实际测试运行(由子Agent负责)
                    # 只检查测试文件是否存在且非空
                    if not os.path.exists(path):
                        errors.append(f"测试文件不存在: {path}")
                
                elif check_type == 'compilation_success':
                    # 由子Agent在执行过程中保证
                    pass

                elif check_type == 'log_config_exists':
                    # 检查日志配置是否存在
                    path = check_item['path']
                    log_file = os.path.join(os.path.dirname(path), 'logs', 'info.log')
                    if not os.path.exists(os.path.dirname(log_file)):
                        errors.append(f"日志目录不存在: {os.path.dirname(log_file)}")

                elif check_type == 'log_calls_present':
                    # 检查关键位置是否有日志调用
                    path = check_item['path']
                    required_patterns = check_item.get('patterns', [])
                    if os.path.exists(path):
                        content = self._read_file(path)
                        for pattern in required_patterns:
                            if pattern not in content:
                                errors.append(f"文件 {path} 缺少日志调用: {pattern}")
                    else:
                        errors.append(f"源文件不存在: {path}")

            except Exception as e:
                errors.append(f"校验异常 [{check_type}]: {str(e)}")
        
        return len(errors) == 0, errors
```

### Phase 4: 冲突处理与合并

`Integration Merger` 合并所有通过验证的代码变更:

> ⚠️ **强制规则（冲突人工介入）**：
> - 文本冲突（git 报冲突）→ `git merge --abort`，**禁止 AI 自动解决**，上报人工介入
> - 语义冲突（git 可自动合并但合并结果可能不符合业务预期）→ 同样**上报人工决策**，AI 不得擅自合并
> - 合并未完成/冲突未解决前，聚合阶段不得结束，任务不得标记为 merged

```python
class IntegrationMerger:
    def merge(self, results: list) -> tuple[bool, list]:
        merged_files = {}
        conflicts = []
        
        for result in results:
            if result['status'] != 'success':
                continue
                
            for file_path, content in result.get('file_contents', {}).items():
                if file_path in merged_files:
                    # 尝试自动合并
                    merge_result = self._try_auto_merge(
                        merged_files[file_path], 
                        content,
                        result['task_id']
                    )
                    if merge_result['conflicted']:
                        conflicts.append({
                            'file': file_path,
                            'tasks': [merge_result['existing_task'], result['task_id']],
                            'type': 'need_manual_resolution'
                        })
                    else:
                        merged_files[file_path] = merge_result['merged_content']
                else:
                    merged_files[file_path] = content
        
        return len(conflicts) == 0, conflicts
```

### Phase 5: 测试报告汇总 ⭐ v2.1 新增

所有编码任务执行完成后（或每层结束后），主调度器负责将各子 Agent 写入的单测片段合并，生成完整的 `test_report.md`。

#### 5.1 test_report.md 格式规范

报告路径: `.aisdd/workspaces/session_xxx/test_report.md`

```markdown
# 单元测试报告

**计划 ID**: {{plan_id}}
**生成时间**: {{generated_at}}
**执行模式**: Sub Agent 并行 / 新 Context 并行

---

## 汇总

| 指标 | 数值 |
|------|------|
| 编码任务总数 | {{total_coding_tasks}} |
| 已运行单测 | {{tested_count}} |
| 全部通过 ✅ | {{all_passed_count}} |
| 存在失败 ❌ | {{failed_count}} |
| 未运行单测 ⚠️ | {{skipped_count}} |
| 平均覆盖率 | {{avg_coverage}}% |
| 日志规范达标 📝 | {{log_compliant_count}}/{{total_coding_tasks}} |

---

## 各任务单测结果

<!-- 以下内容由各子 Agent 在执行过程中追加写入，主调度器不覆盖 -->

## T01 — 示例任务标题

- **测试文件**: `src/__tests__/example.test.ts`
- **执行命令**: `pnpm test src/__tests__/example.test.ts`
- **执行时间**: 2026-04-22T10:30:00Z
- **结果**: ✅ 通过
- **用例数**: 8 个（通过 8，失败 0）
- **覆盖率**: 92%

---

## 待人工介入

> 以下任务的单测存在失败，需人工检查后重新执行:

{{#each failed_tasks}}
- [ ] **{{this.task_id}}** — {{this.title}}：{{this.failure_summary}}
{{/each}}
```

#### 5.2 主调度器汇总逻辑

```python
def generate_test_report(manifest, state, report_path):
    """
    所有任务执行完毕后，生成最终汇总报告
    各任务片段已由子 Agent 追加写入，此处只更新 Header 汇总区
    """
    coding_tasks = [
        t for t in manifest['tasks']
        if t['type'] in ('coding', 'implementation', 'feature')
    ]
    
    total   = len(coding_tasks)
    passed  = sum(1 for t in coding_tasks
                  if state['task_states'].get(t['id'], {}).get('test_result') == 'passed')
    failed  = sum(1 for t in coding_tasks
                  if state['task_states'].get(t['id'], {}).get('test_result') == 'failed')
    skipped = total - passed - failed
    
    # 统计日志规范达标情况
    log_compliant = sum(1 for t in coding_tasks
                       if state['task_states'].get(t['id'], {}).get('log_configured', False))
    
    # 更新报告头部汇总表（不覆盖各任务详情区）
    update_report_header(report_path, {
        'total_coding_tasks': total,
        'all_passed_count': passed,
        'failed_count': failed,
        'skipped_count': skipped,
        'log_compliant_count': log_compliant,
        'generated_at': datetime.utcnow().isoformat(),
    })
    
    # 如有失败任务，追加「待人工介入」区块
    failed_tasks = [
        {'task_id': t['id'], 'title': t['title'],
         'failure_summary': state['task_states'][t['id']].get('last_error', '未知')}
        for t in coding_tasks
        if state['task_states'].get(t['id'], {}).get('test_result') == 'failed'
    ]
    if failed_tasks:
        append_failed_section(report_path, failed_tasks)
        log(f"⚠️ {len(failed_tasks)} 个任务单测失败，请查看 test_report.md")
    
    # 如有未配置日志的任务，发出警告
    if log_compliant < total:
        log(f"⚠️ {total - log_compliant} 个任务未配置日志规范")
    
    log(f"📊 测试报告已生成: {report_path}")
    log(f"   总计 {total} 个编码任务 | ✅ {passed} 通过 | ❌ {failed} 失败 | ⚠️ {skipped} 未运行")
    log(f"   日志规范达标: {log_compliant}/{total}")
```

## 执行状态管理

### 完整状态机

```mermaid
stateDiagram-v2
    [*] --> pending: 任务创建 / 从manifest加载
    pending --> in_progress: 开始执行
    in_progress --> success: 校验通过 → checkpoint写入
    in_progress --> failed: 校验失败 或 执行异常
    failed --> retry_pending: attempts < max_attempts
    retry_pending --> in_progress: 重试执行 (保留上次resume_info)
    failed --> [*]: attempts >= max_attempts → 需人工介入
    success --> skipped: 恢复执行时快速校验通过
    skipped --> [*]
    in_progress --> timed_out: 心跳超时 (>5min无更新)
    timed_out --> retry_pending: 自动转为待重试
```

### 执行报告示例

```json
{
  "plan_id": "refund-20260419",
  "execution_mode": "resumed",
  "resumed_from_level": 4,
  "skipped_completed_tasks": 9,
  
  "execution_summary": {
    "total_tasks": 16,
    "completed": 15,
    "failed": 1,
    "pending": 0,
    "total_duration_sec": 342,
    "avg_task_duration_sec": 21.4,
    "parallelism_utilized": 3.2
  },
  
  "context_efficiency": {
    "avg_tokens_per_task": 4800,
    "max_tokens_per_task": 7200,
    "min_tokens_per_task": 2100,
    "estimated_total_saved_tokens": 152000,
    "savings_vs_full_context": "73%"
  },
  
  "task_results": [
    {
      "task_id": "T07",
      "status": "success",
      "duration_sec": 18,
      "tokens_used": 5200,
      "files_modified": ["internal/refund/service/refund_service.go", "logs/info.log"],
      "tests_passed": true,
      "test_result": "passed",
      "coverage": "87%",
      "checkpoint_verified": true,
      "test_report_updated": true,
      "log_configured": true,
      "log_output_path": "logs/info.log"
    },
    {
      "task_id": "T13",
      "status": "failed",
      "error": "MQ client mock配置缺失,无法完成Consumer测试",
      "attempts": 2,
      "needs_human_intervention": true,
      "log_configured": false
    }
  ],
  
  "conflicts": []
}
```

## 配置项

在 `.aisdd/config.json` 中可配置:

```json
{
  "task_executor": {
    "parallel_mode": "sub_agent",
    "max_parallel": 4,
    "max_retry": 2,
    "heartbeat_interval_sec": 30,
    "heartbeat_timeout_sec": 300,
    "max_tokens_per_task": 8000,
    "checkpoint_resume": true,
    "fast_verify_on_resume": true,
    "state_persist_freq": "every_task",
    "force_tdd_for_coding": true,
    "test_report_path": ".aisdd/workspaces/{session_id}/test_report.md"
  }
}
```

| 配置项 | 默认值 | 说明 |
|--------|--------|------|
| `parallel_mode` | `sub_agent` | 并行模式：`sub_agent`（优先）或 `new_context`（降级）|
| `max_parallel` | `4` | 最大并行任务数 |
| `max_retry` | `2` | 单任务最大重试次数 |
| `heartbeat_timeout_sec` | `300` | 超过此时间无心跳视为超时 |
| `max_tokens_per_task` | `8000` | 超过则警告 |
| `force_tdd_for_coding` | `true` | 编码任务强制 TDD + 单测，**不建议关闭** |
| `test_report_path` | 见上 | 测试报告输出路径 (`test_report.md`) |

## 注意事项

1. **上下文最小化是硬约束**: 子Agent收到的上下文不应超过 8K tokens，否则质量会下降
2. **状态持久化是安全的**: 使用 write-to-temp + rename 模式，防止写到一半崩溃
3. **幂等性是前提**: 所有任务必须是幂等的——重复执行不会产生副作用
4. **心跳是必须的**: 子Agent必须定期更新 heartbeat，否则会被判定为超时
5. **恢复优先于重跑**: 中断后优先尝试恢复，只有确定无法恢复时才重跑
6. **Sub Agent 并行是硬约束** ⭐: 同层任务必须并行，任何情况下不得在同一 Context 内串行执行多个任务
7. **编码任务单测不可省略** ⭐: 未提供单测运行结果的编码任务不得标记为 `success`，测试报告是交付物的一部分
8. **分支隔离是硬约束** ⭐: 每个 Sub Agent 必须在独立分支上工作，禁止直接在主开发分支上修改
9. **规范文档必须加载** ⭐: 执行任务前必须根据 task 的 specifications 配置加载对应的规范文档
10. **合并冲突必须人工处理** ⭐: 自动合并失败时，必须保存冲突报告并通知人工接管
11. **日志规范是强制要求** ⭐: 所有核心模块和外部交互处必须添加日志，写入 `logs/info.log`，未实现不得标记为 `success`

## Git 提交 ⭐

任务执行完成后（所有任务成功或达到最终状态），必须执行 Git 提交（参考 git-opt skill）：

```bash
# 1. 检查当前分支（非 master）
CURRENT_BRANCH=$(git branch --show-current)
if [ "$CURRENT_BRANCH" = "master" ] || [ "$CURRENT_BRANCH" = "main" ]; then
  echo "❌ 错误: 不能在 master/main 分支上提交"
  exit 1
fi

# 2. 查看所有变更
git status

# 3. 添加所有代码文件
git add .

# 4. 统计变更信息
FILE_COUNT=$(git diff --cached --numstat | wc -l)
INSERTIONS=$(git diff --cached --stat | grep -o '[0-9]* insertions' | grep -o '[0-9]*' || echo 0)
DELETIONS=$(git diff --cached --stat | grep -o '[0-9]* deletions' | grep -o '[0-9]*' || echo 0)

# 5. 从 task_state.json 提取任务统计
TASK_STATS=$(cat .aisdd/workspaces/session_xxx/task_state.json | jq -r '
  [.task_states[] | select(.status == "success")] | length as $completed |
  [.task_states[] | select(.status == "failed")] | length as $failed |
  "\($completed) completed, \($failed) failed"
')

# 6. 生成提交信息
git commit -m "feat: implement tasks from task_manifest

- Total tasks: $TASK_STATS
- Files changed: $FILE_COUNT
- Insertions: ${INSERTIONS}, Deletions: ${DELETIONS}
- All unit tests passed (see test_report.md)"

# 7. 推送到远程
git push

echo "✅ 代码已提交到远程分支: $CURRENT_BRANCH"
```

**提交信息规范**（参考 git-opt skill）：
- **type**: `feat`（新功能）
- **scope**: 可选（如 `feat(refund):`）
- **subject**: 简短描述
- **body**: 
  - 任务统计（完成数/失败数）
  - 文件变更统计
  - 测试通过说明

---

## 分支管理策略 ⭐

### 多任务并行分支模型

当同一层级有多个任务时，采用**每个 Sub Agent 独立分支**的策略：

```
main_dev_branch: feature/REQ-001-refund
├── task_branch: feature/REQ-001-refund-task-t07  (Sub Agent 1)
├── task_branch: feature/REQ-001-refund-task-t08  (Sub Agent 2)
├── task_branch: feature/REQ-001-refund-task-t09  (Sub Agent 3)
└── task_branch: feature/REQ-001-refund-task-t10  (Sub Agent 4)
```

### 分支生命周期

1. **创建阶段** (Phase 1)
   - 从主开发分支切出任务分支
   - 推送到远程
   - Sub Agent 在任务分支上工作

2. **开发阶段** (Phase 2)
   - Sub Agent 独立开发，互不干扰
   - 代码 + 单测完成后提交到任务分支
   - 推送任务分支到远程

3. **合并阶段** (Phase 3)
   - 所有任务完成后，统一合并到主开发分支
   - 使用 `--no-ff` 保留合并历史
   - 推送合并结果到远程

### 冲突处理策略

| 场景 | 处理方式 | 说明 |
|-----|---------|------|
| 修改不同文件 | 自动合并 | Git 自动处理，无冲突 |
| 修改同一文件不同区域 | 自动合并 | Git 自动处理，无冲突 |
| 修改同一文件同一区域 | 人工解决 | 需要人工介入解决冲突 |
| 删除/重命名冲突 | 人工解决 | 需要人工判断 |

### 冲突解决流程

```
检测到冲突
    ↓
自动中止合并 (git merge --abort)
    ↓
保存冲突报告到文件
    ↓
通知人工接管
    ↓
人工执行以下步骤：
  1. git checkout <main_dev_branch>
  2. git merge <conflicted_task_branch>
  3. # 解决冲突文件
  4. git add <resolved_files>
  5. git commit
  6. git push
```

---

## 相关 Skill

- **前置 Skill**: [task-planner](../task-planner/SKILL.md) - 提供任务清单和精准上下文定义
- **后续 Skill**: 
  - [task-verify](../task-verify/SKILL.md) - **任务验收（直接后续）**：读取 test_report.md 与 task_state.json，逐任务校验执行完成度、单测运行情况及测试结果，输出结构化验收报告和质量门禁结论
  - [e2e-generate](../e2e-generate/SKILL.md) - 生成 E2E 测试（验收通过后）
  - [delivery-archive](../delivery-archive/SKILL.md) - 交付与归档（验收通过后）
