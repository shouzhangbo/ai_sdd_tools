---
name: implementation-map
description: Map approved technical designs to concrete code targets, implementation sketches, control rules, and tests before task planning.
---

# 实现映射生成 Skill

**触发**：`tech-review` 通过且 `tech_design_final.lock.md` 已生成后，或用户要求将技术设计映射到现有代码、文件、类或方法。

**依赖**：`tech-review`、`knowledge-init`、`constitution`。

**输出**：`.aisdd/workspaces/session_xxx/implementation-map.md`。

## 目标

生成一份可由 LLM 直接读取的“目标实现规格”，消除任务规划阶段对代码落点、特殊技术和规则分支的二次猜测。它描述**本次需求将如何改动真实代码**，不替代技术设计、任务清单或生产代码。

## 前置与边界

必须读取：锁定设计、API 契约、数据模型、相关 ADR、知识库模块/契约页，以及拟修改代码的真实实现和测试。缺任一关键外部契约、业务规则或数据迁移信息时，状态必须是 `implementation_blocked`；不得以虚构代码、假设接口或 TODO 伪代码伪装为可实现。

`tech/code_blocks/` 是存量代码知识；本 Skill 的 `implementation-map.md` 是本次变更的目标规格。两者都要引用，不能互相替代。

## 生成规则

1. 每个 `IM-xxx` 对应一个可独立实现和验证的业务实现单元，可关联多个 FR/EP，但不得覆盖无关模块。
2. 每个单元必须给出 `CREATE`、`MODIFY` 或 `DELETE` 的文件和符号级落点；目标不存在时说明创建原因，目标存在时引用真实源码作为复用证据。
3. 涉及事务、缓存/Redis、MQ、RPC/HTTP、定时任务、异步、权限或迁移时，必须在 “Special technology and module constraints” 明确协议、边界、幂等/失败处理和禁止项。
4. “Implementation sketch” 只保留签名、DTO、关键依赖和控制边界；“Control flow and rules” 覆盖正常、拒绝、并发/幂等、失败和补偿分支。
5. 每个单元必须有可执行测试场景及断言。没有测试策略的单元不得标记 ready。
6. `status: implementation_ready` 时，每个单元的 Blockers 必须为 `none`，且不得包含“待确认、待联调、TODO、TBD”。

使用 [模板](./templates/implementation-map-template.md)。生成后运行：

```bash
node .aisdd/bin/implementation-map-check.js . \
  --map .aisdd/workspaces/session_xxx/implementation-map.md
```

校验失败时，补全映射或降级为 `implementation_blocked` 并请求确认；不得让 `task-planner` 继续。

## 与后续阶段的契约

`task-planner` 必须以 `IM-xxx` 为拆分主键：每一个实现类任务要关联一个或多个 `IM-xxx`，并把该单元的代码目标、规则、证据和测试作为精准上下文切片。任务不能新增实现映射未声明的文件、外部依赖或业务分支；若实现中发现新需求，应停止并走变更流程。

`task-executor` 在编码前必须读取对应 `IM-xxx` 切片，代码、测试、日志及副作用必须与其中的规则和边界一致。测试通过只能证明已验证场景，不自动证明外部系统或生产运行行为。
