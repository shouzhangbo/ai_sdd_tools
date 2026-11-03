---
schema_version: 1
status: implementation_ready
tech_design: .aisdd/workspaces/session_xxx/tech_design_final.lock.md
generated_at: YYYY-MM-DD
---

# 实现映射文档：{需求名称}

> 用途：把已锁定技术设计转为可编码规格。本文档不是最终源代码；它明确本次变更的代码落点、可复用证据、关键实现草图、规则控制流和测试边界，供 `task-planner` 直接消费。

## 0. 实现就绪结论

| 项目 | 结论 |
|---|---|
| 状态 | `implementation_ready` |
| 关联设计 | `tech_design_final.lock.md` 的版本与路径 |
| 覆盖范围 | 所有本次实现的 FR / EP / IM 数量 |
| 未决阻塞 | 无；若存在，状态必须改为 `implementation_blocked`，不得进入任务规划 |

## IM-{DOMAIN}-001：{实现单元名称}

### Traceability

- FR：`FR-001`
- EP：`EP-001`
- 设计章节：`tech_design_final.lock.md#...`
- 契约 / 数据模型 / ADR：`contracts/api-contract.yaml#...`、`data-model/data-model.md#...`、`ADR-xxx`

### Code targets

| Action | Path | Symbol / component | 变更说明 | 复用依据 |
|---|---|---|---|---|
| MODIFY | `src/.../ExistingService.java` | `ExistingService#method` | {新增的明确职责} | `src/.../ExistingService.java` 的现有调用/错误处理模式 |
| CREATE | `src/.../NewDto.java` | `NewDto` | {字段与校验职责} | {DTO / 序列化规范} |
| CREATE | `src/test/.../ExistingServiceTest.java` | `should...` | {覆盖规则分支} | {当前测试框架与样例} |

### Special technology and module constraints

| 技术 / 模块 | 实现要求 | 边界与禁止项 | 证据 |
|---|---|---|---|
| {事务 / Redis / MQ / RPC / Scheduler / 缓存} | {精确到事务边界、key、topic、超时、幂等键或 cron} | {不可猜测的外部语义、禁止的跨层访问} | `src/...` / ADR / 契约 |

### Implementation sketch

```java
// 仅保留接口、DTO、关键依赖与控制边界；不要在此复制完整生产实现。
public Result handle(Request request) {
    // 1. validate
    // 2. enforce idempotency / authorization
    // 3. execute local transaction
    // 4. emit confirmed side effect
    return Result.success();
}
```

### Control flow and rules

```text
1. 验证输入、身份和前置状态。
2. 若幂等记录已完成，返回同一业务结果；不得重复写入或重复发消息。
3. 在明确事务边界内执行状态变更与本地持久化。
4. 仅在提交后执行外部副作用；失败进入已设计的重试/补偿路径。
5. 对每个拒绝、冲突、超时和下游失败分支返回已定义的错误语义。
```

### Tests

| 场景 | 断言 | 类型 |
|---|---|---|
| 正常路径 | {状态、持久化、响应} | unit |
| 幂等重复请求 | {无重复写入/副作用} | unit / integration |
| 规则拒绝 | {错误码、无状态变更} | unit |
| 外部依赖失败 | {重试/补偿/可观测结果} | integration |

### Evidence

- `src/.../ExistingService.java`：{复用的函数、模式或调用链}
- `src/test/.../ExistingServiceTest.java`：{测试组织方式}

### Blockers

- none
