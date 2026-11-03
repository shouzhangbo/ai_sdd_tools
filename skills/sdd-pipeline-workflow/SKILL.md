---
skillId: sdd-pipeline-workflow
name: SDD 全流程编排工作流
version: 1.2.0
description: SDD（Specification-Driven Development）端到端流水线编排。串联已有 skill 集合（tech-generate → tech-review → 设计再规范 → implementation-map → task-planner → task-executor → 单测执行 → 集成测试执行 → e2e-executor），自动完成从“需求 → 技术设计 → 代码落点映射 → 任务拆分 → 编码与验证 → 交付归档”的闭环。
trigger:
  - 用户输入"按 SDD 流程开发 xxx"
  - 用户输入"运行 SDD 流水线"
  - 用户输入"按规范全流程实现 xxx"
  - 用户执行 sdd-pipeline
  - 用户手动调用 sdd-pipeline-workflow
commands:
  sdd-pipeline: 启动完整 SDD 流水线（从技术设计开始，要求 PRD 已锁定）
  sdd-pipeline --from=tech-review: 从技术评审阶段开始（跳过技术设计）
  sdd-pipeline --from=implementation-map: 从实现映射阶段开始（要求技术设计已锁定）
  sdd-pipeline --from=planner: 从任务规划阶段开始（要求实现映射已校验）
  sdd-pipeline --from=executor: 从任务执行阶段开始（要求任务清单已生成）
  sdd-pipeline --from=integration: 仅执行集成测试 + E2E + 归档（要求代码已就绪）
  sdd-pipeline --skip-e2e: 跳过 E2E 阶段（仅执行到集成测试 + 归档询问）
  sdd-pipeline --skip-integration: 跳过集成测试阶段
dependencies:
  - constitution           # 项目宪法（最高约束）
  - knowledge-init         # 知识库（业务/技术上下文）
  - prd-generate           # 上游：需求已锁定（由调用方保证）
  - prd-review             # 上游：PRD 已评审通过
  - tech-generate          # 步骤 1：技术设计（含 tech-research 调研）
  - tech-review            # 步骤 2：技术评审
  - implementation-map     # 步骤 4：代码落点和规则映射
  - task-planner           # 步骤 5-6：任务规划 + 生成 plan list
  - task-executor          # 步骤 7：任务执行（含 TDD 单测）
  - e2e-generate           # 步骤 8 上游：E2E 用例生成
  - e2e-executor           # 步骤 8：执行 E2E 测试
  - delivery-archive       # 步骤 10：交付与知识库归档（询问后调用）
output:
  - .aisdd/workspaces/session_xxx/tech-design.md
  - .aisdd/workspaces/session_xxx/contracts/api-contract.yaml
  - .aisdd/workspaces/session_xxx/data-model/data-model.md
  - .aisdd/workspaces/session_xxx/research/tech-research-YYYYMMDD.md
  - .aisdd/workspaces/session_xxx/tech_design_final.lock.md
  - .aisdd/workspaces/session_xxx/review_reports/tech_review.json
  - .aisdd/workspaces/session_xxx/design_compliance_report.md     # 设计再规范检查报告
  - .aisdd/workspaces/session_xxx/implementation-map.md
  - .aisdd/workspaces/session_xxx/task_manifest.json
  - .aisdd/workspaces/session_xxx/task_state.json
  - .aisdd/workspaces/session_xxx/integration_tests/             # 集成测试代码与执行结果
  - .aisdd/workspaces/session_xxx/integration_test_report.md
  - .aisdd/workspaces/session_xxx/test_report.md                 # 单测 + 集成测试 + E2E 汇总
  - .aisdd/workspaces/session_xxx/e2e/{feature}.testcase.md
  - .aisdd/workspaces/session_xxx/e2e/runs/{branch}/{timestamp}/test-report.md
  - .aisdd/workspaces/session_xxx/final-test-report.md
  - .aisdd/workspaces/session_xxx/sdd_pipeline_summary.md        # ⭐ 全流程总结报告
tags: [sdd, pipeline, orchestration, end-to-end, tdd, e2e, delivery, summary, archive]
---

# SDD 全流程编排工作流 Skill

## 概述

**SDD 全流程编排工作流（sdd-pipeline-workflow）** 是 AI 编程规范体系的"总指挥"。它将分散在 `skills/` 目录中的独立 skill 按规范驱动开发（SDD）的最佳顺序串联为一条端到端流水线，**自动完成从需求到归档的完整闭环**：

```
PRD（已锁定并通过评审）
   ↓
[1] tech-generate          技术设计（含 tech-research 调研）
   ↓
[2] tech-review            技术评审（多角色内省式评分 ≥ 8）
   ↓
[3] 设计再规范             将评审通过的设计对照规范文件做合规性检查
   ↓
[4] implementation-map     映射代码落点、技术约束、规则控制流与测试边界
   ↓
[5] task-planner 规划      拆分策略、依赖拓扑、并行度优化
   ↓
[6] task-planner 生成清单  输出 task_manifest.json（DAG）
   ↓
[7] task-executor 执行     Sub-Agent 并行执行 + TDD 单测
   ↓
[8] 集成测试               跨模块/跨服务的集成验证（自管阶段，无独立 skill）
   ↓
[9] e2e-generate + executor 端到端测试（基于 api-contract.yaml）
   ↓
[10] 全流程总结            输出 sdd_pipeline_summary.md，向用户汇报
   ↓
[11] 询问归档 → delivery-archive   （需用户确认）
```

> **核心设计理念**：本 skill **不发明新流程**，而是**将已有 skill 按规范驱动的最佳实践编排**。每一步都委托给对应 skill 执行，仅负责：
> 1. 维护流水线状态（`pipeline_state.json`，支持断点续跑）
> 2. 阶段间的前置条件校验
> 3. 失败处理与回滚决策
> 4. 最终向用户汇报并主动询问归档意愿

## 与 quick-dev 的关系

| 维度 | `quick-dev` | `sdd-pipeline-workflow` |
|------|-------------|------------------------|
| 适用场景 | 工具脚本 / CLI / 小功能 / 实验性功能 | **正式业务功能 / API / 需要归档的项目** |
| PRD | ❌ 不要求 | ✅ **强制要求 PRD 已锁定并通过 prd-review** |
| 技术评审 | ❌ 跳过 | ✅ **必须 tech-review ≥ 8 分** |
| 设计再规范 | ❌ 跳过 | ✅ **必须对照规范文件做合规检查** |
| 集成测试 | ❌ 跳过 | ✅ **执行集成测试** |
| 端到端测试 | ❌ 跳过 | ✅ **生成并执行 E2E 测试** |
| 交付归档 | ⚠️ 可选 | ✅ **主动询问用户是否归档** |
| 预计耗时 | 20~50 分钟 | 数小时到数天（按功能复杂度） |

> 简单场景请使用 `quick-dev`；正式业务功能请使用 `sdd-pipeline-workflow`。

## 前置条件（Pre-flight Check）

启动流水线前，**必须**完成以下校验。任何一项不满足都将中止流水线：

| 检查项 | 来源 | 不满足时的处理 |
|--------|------|----------------|
| 项目已 `init` | `.aisdd/` 目录存在 | 提示用户先执行 `init` |
| 项目宪法存在 | `.aisdd/Constitution.md` | 提示先执行 `constitution` skill |
| 知识库已建立 | `.aisdd/knowledges/INDEX.md` 非空 | 提示先执行 `knowledge-init` |
| PRD 已锁定 | `.aisdd/workspaces/<session>/prd_final.lock.md` 存在 | 提示先执行 `prd-generate` |
| PRD 已评审 | `.aisdd/workspaces/<session>/review_reports/prd_review.json` 存在且通过 | 提示先执行 `prd-review` |
| PRD 已过流转门禁 | `review_reports/prd_gate_result.json` 存在且 `flow_decision == PASS`（`CONDITIONAL` 需用户显式确认，`BLOCK` 直接中止） | 提示先执行 `prd-review`（Phase 0.5 门禁），修订后重跑 |
| Git 工作区干净 | `git status` 无未提交改动 | 提示用户提交或 stash |

## 流水线阶段详解

### 阶段 1：技术设计（`tech-generate`）

**委托 skill**：`tech-generate`（含 `tech-research` 子步骤）

**输入**：PRD（已锁定）、Constitution、知识库索引

**输出**：
- `.aisdd/workspaces/session_xxx/research/tech-research-YYYYMMDD.md`（技术调研）
- `.aisdd/workspaces/session_xxx/tech-design.md`（技术设计）
- `.aisdd/workspaces/session_xxx/contracts/api-contract.yaml`（API 契约）
- `.aisdd/workspaces/session_xxx/data-model/data-model.md`（数据模型）

**关键校验**：
- tech-design 必须包含完整入口清单（EP-xxx）+ 数据流图
- api-contract.yaml 必须是合法 OpenAPI 3.1
- data-model 必须包含 E-R 图、DDL、索引设计

**失败处理**：若 tech-generate 任何子步骤失败，**中止流水线**，输出错误摘要，提示用户人工介入。

### 阶段 2：技术评审（`tech-review`）

**委托 skill**：`tech-review`

**输入**：tech-design.md、api-contract.yaml、data-model.md

**输出**：
- `.aisdd/workspaces/session_xxx/tech_design_final.lock.md`（锁定的最终设计）
- `.aisdd/workspaces/session_xxx/review_reports/tech_review.json`（多维度评分）

**关键校验**：
- 综合评分必须 **≥ 8.0**（可在 `.aisdd/config.md` 中调整阈值）
- 所有【强制】级约束必须通过
- ADR 已生成（架构决策记录）

**失败处理**：若评分 < 阈值，进入"评审-设计"循环：自动调用 `tech-generate` 让 AI 根据评审意见修订设计（最多 3 轮）。3 轮后仍未通过，**中止流水线**并提示用户人工介入。

### 阶段 3：设计再规范（Design Compliance）⭐ 本流水线特有

**委托 skill**：本阶段**不调用独立 skill**，由本编排器基于以下规则文件直接执行：

**输入**：tech_design_final.lock.md

**对照规范文件**（根据项目语言与栈，从 `.aisdd/INDEX.md` 自动加载）：
- 若语言为 Python：加载 `rule-python`、`rule-langgraph` / `rule-flask` / `rule-fastapi`、`rule-http-restful`、`rule-python-mysql`、`rule-python-redis`、`rule-python-mq`
- 若语言为 Java：加载 `rule-java-basic`、`rule-java-spring`、`rule-java-springboot`、`rule-java-middleware`、`rule-java-logging`、`rule-java-ai`；方案涉及线程池/队列/异步编排时加载 `rule-java-concurrency`；方案为响应式（WebFlux/Reactor/R2DBC）时加载 `rule-java-webflux`
- 通用：加载 `rule-mysql`、`rule-redis`、`rule-mq`、`rule-logging`

**检查维度**（每项输出 PASS / WARN / FAIL）：

| 维度 | 检查内容 | 引用规范文件 |
|------|----------|--------------|
| 命名一致性 | 接口/表/字段命名是否符合规范 | 基础规范 |
| API 一致性 | 是否遵循 RESTful 设计规范 | `rule-http-restful` |
| 数据访问 | 是否提及参数化查询、连接池、事务边界 | `rule-python-mysql` / `rule-mysql` |
| 缓存设计 | 是否提及 Cache Aside、Key 命名、分布式锁 | `rule-python-redis` / `rule-redis` |
| 消息设计 | 是否提及幂等、重试、死信、落地表 | `rule-python-mq` / `rule-mq` |
| 日志规范 | 是否规划了核心模块日志、敏感操作日志 | `rule-logging` |
| 安全规范 | 鉴权、脱敏、CORS、注入防护 | 语言级规范 |
| 可测试性 | 是否考虑了单测 / 集成 / E2E 的可执行性 | `tech_specification` |
| ADR 完备性 | 关键架构决策是否都有 ADR 支撑 | ADR 索引 |

**输出**：
- `.aisdd/workspaces/session_xxx/design_compliance_report.md`
- 包含每项 PASS / WARN / FAIL 详情 + 整改建议

**关键决策**：
- 全部 PASS → 进入阶段 4
- 仅 WARN（无 FAIL）→ 进入阶段 4，但在 `sdd_pipeline_summary.md` 中标记
- 存在 FAIL → **回退到阶段 2**：基于 FAIL 项自动调用 `tech-generate` 修订设计 → 再走阶段 2 / 3

### 阶段 4：实现映射（`implementation-map`）

**输入**：`tech_design_final.lock.md`、API 契约、数据模型、知识库及相关源码/测试。

**输出**：`implementation-map.md`，其中每个 `IM-xxx` 都必须包含代码文件/符号落点、特殊技术边界、实现草图、规则伪代码、测试和真实源码证据。

**门禁**：运行 `implementation-map-check.js` 必须通过，且所有条目为 `implementation_ready`、无阻塞项；否则中止，不得进入任务规划。

### 阶段 5-6：任务规划与生成清单（`task-planner`）

**委托 skill**：`task-planner`

**输入**：implementation-map.md、tech_design_final.lock.md、知识库、Constitution

**输出**：
- `.aisdd/workspaces/session_xxx/task_manifest.json`（DAG 任务清单）
- `.aisdd/workspaces/session_xxx/task_state.json`（运行时状态，断点续跑用）

**关键校验**：
- 每个 `implementation` 类型任务必须有 `test_generation` 字段（单测强制）
- 单任务预估耗时 ≤ 10 分钟（粒度细化）
- L0 / L1 层并行度 ≥ 60%

### 阶段 7：任务执行（`task-executor`）

**委托 skill**：`task-executor`

**输入**：task_manifest.json

**输出**：
- 修改后的源代码文件（等待用户审阅、暂存和提交）
- 单元测试文件（等待用户审阅、暂存和提交）
- `.aisdd/workspaces/session_xxx/test_report.md`（单测结果汇总）

**关键校验**：
- 单测覆盖率 ≥ 0.80
- 单测结果必须全部 PASS
- 失败的实现任务支持断点重试（最多 3 次）

**失败处理**：单任务连续失败 3 次 → **中止流水线**，输出失败任务摘要 + 日志路径，提示用户人工介入。

### 阶段 8：集成测试 ⭐ 本流水线特有

**说明**：项目内若无独立 `integration-test` skill，本阶段由本编排器**直接调度框架原生测试能力**：

| 语言/框架 | 集成测试方式 |
|----------|--------------|
| Java + Spring | `@SpringBootTest` + Testcontainers（MySQL/Redis/Kafka） |
| Python + FastAPI/Flask | `pytest` + `httpx.AsyncClient` + Testcontainers |
| Node.js | `jest` + `supertest` + Testcontainers |

**输入**：源代码、单测代码、tech-design.md 中标注的"集成测试策略"章节

**执行步骤**：
1. 检测项目语言与框架（读取 `.aisdd/config.md` 或 `pyproject.toml` / `pom.xml` / `package.json`）
2. 根据框架选择集成测试模板，生成 `.aisdd/workspaces/session_xxx/integration_tests/` 目录
3. 启动中间件容器（Testcontainers）或连接到测试环境
4. 启动应用服务（mock 或真实进程）
5. 执行跨模块 / 跨服务调用验证
6. 采集覆盖率

**输出**：
- `.aisdd/workspaces/session_xxx/integration_tests/`（集成测试代码与执行结果）
- `.aisdd/workspaces/session_xxx/integration_test_report.md`
- **追加**写入 `.aisdd/workspaces/session_xxx/test_report.md`（与单测汇总）

**关键校验**：
- 集成测试用例必须覆盖 tech-design 中标注的"集成点"
- 集成覆盖率（跨模块）报告必须生成

### 阶段 9：端到端测试（`e2e-generate` + `e2e-executor`）

**委托 skill**：`e2e-generate` → `e2e-executor`

**输入**：api-contract.yaml、tech-design.md、已通过本地验证的源代码。

**输出**：
- `.aisdd/workspaces/session_xxx/e2e/{feature}.testcase.md`（用例）
- `.aisdd/workspaces/session_xxx/e2e/runs/{branch}/{timestamp}/test-report.md`（执行报告）
- `.aisdd/workspaces/session_xxx/final-test-report.md`（最终汇总）

**前置条件**：代码和测试可在当前受控工作区运行；提交、推送或创建 PR 仍须用户明确授权。

**关键校验**：
- 用例必须覆盖 api-contract 中每个 `operationId`
- E2E 通过率 = 100%（不允许 skip）

### 阶段 10：全流程总结（Summary）

**说明**：本阶段由本编排器直接生成，不委托独立 skill。

**输出**：
- `.aisdd/workspaces/session_xxx/sdd_pipeline_summary.md`

**总结内容**：
1. **流水线执行总览**
   - 总耗时、各阶段耗时
   - 各阶段 PASS / WARN / FAIL 状态
2. **交付物清单**
   - PRD / 技术设计 / API 契约 / 数据模型
   - 源代码（行数、文件数）
   - 测试代码（单测 / 集成测试 / E2E 行数与覆盖率）
   - 文档（ADR、调研报告等）
3. **质量指标**
   - tech-review 综合评分
   - 单测覆盖率、集成测试覆盖率、E2E 通过率
   - 设计再规范 PASS / WARN / FAIL 统计
4. **风险与遗留**
   - 阶段 3 中的 WARN 项
   - 任何被允许通过的非阻断性问题
5. **下一步建议**
   - 是否建议立即归档
   - 是否建议人工复核

### 阶段 11：归档询问（Archive Confirmation）

**说明**：本编排器**不会自动调用 delivery-archive**。在向用户展示总结后，必须**显式询问**用户是否进入归档阶段。

**询问方式**（使用 AskUserQuestion）：

```
question: "本次 SDD 流水线已全部完成。是否进入交付归档阶段（创建 PR、回写知识库、归档 ADR）？"
options:
  - label: "立即归档"（推荐）
    description: "调用 delivery-archive skill，创建 PR、回写知识库、生成归档报告"
  - label: "暂不归档"
    description: "我还需要补充或修改，先不归档"
  - label: "仅生成 PR 不归档知识库"
    description: "只创建 PR，跳过知识库回写"
```

**用户选择后**：
- "立即归档" → 调用 `delivery-archive`
- "暂不归档" → 输出 `sdd_pipeline_summary.md` 路径，结束流水线
- "仅生成 PR" → 调用 `github-pr-workflow`（或 `delivery-archive` 的 PR 子流程）

## 流水线状态与断点续跑

每次启动流水线都会生成 `.aisdd/workspaces/session_xxx/pipeline_state.json`：

```json
{
  "session_id": "session_20260811_xxx",
  "started_at": "2026-08-11T10:00:00+08:00",
  "current_stage": "stage-7-integration",
  "stage_status": {
    "stage-1-tech-design": "completed",
    "stage-2-tech-review": "completed",
    "stage-3-design-compliance": "completed",
    "stage-4-planner": "completed",
    "stage-5-manifest": "completed",
    "stage-6-executor": "completed",
    "stage-7-integration": "in_progress",
    "stage-8-e2e": "pending",
    "stage-9-summary": "pending",
    "stage-10-archive": "pending"
  },
  "retry_count": {
    "stage-2-tech-review": 0,
    "stage-3-design-compliance": 1
  }
}
```

- 流水线中断后再次启动，自动从 `current_stage` 恢复
- 任何阶段连续失败 3 次，强制终止并报告
- 用户可通过 `--from=<stage>` 显式指定起点（跳过已完成阶段）

## 失败处理策略

| 阶段 | 失败后动作 |
|------|-----------|
| 阶段 1（设计） | 中止流水线，提示用户 |
| 阶段 2（评审） | 自动重试（修订设计 → 再评审），最多 3 轮 |
| 阶段 3（再规范） | FAIL 项回退到阶段 2；WARN 项继续 |
| 阶段 4（实现映射） | 存在阻塞项则中止，提示补充设计或人工确认 |
| 阶段 5-6（规划） | 中止流水线，提示用户 |
| 阶段 7（执行） | 单任务重试 3 次；连续失败则中止 |
| 阶段 8（集成测试） | 提示用户；可使用 `--skip-integration` 跳过 |
| 阶段 9（E2E） | 提示用户；可使用 `--skip-e2e` 跳过 |

## 输出产物清单

| 产物类型 | 路径 | 说明 |
|---------|------|------|
| 技术设计 | `tech-design.md` + `api-contract.yaml` + `data-model.md` | 阶段 1 |
| 评审报告 | `tech_design_final.lock.md` + `tech_review.json` | 阶段 2 |
| 再规范报告 | `design_compliance_report.md` | 阶段 3 ⭐ |
| 实现映射 | `implementation-map.md` | 阶段 4 |
| 任务清单 | `task_manifest.json` + `task_state.json` | 阶段 5-6 |
| 源代码 | 实现文件（待用户审阅和提交） | 阶段 7 |
| 单测报告 | `test_report.md` | 阶段 7 |
| 集成测试 | `integration_tests/` + `integration_test_report.md` | 阶段 8 ⭐ |
| E2E 报告 | `e2e/runs/.../test-report.md` + `final-test-report.md` | 阶段 9 |
| 全流程总结 | `sdd_pipeline_summary.md` | 阶段 10 ⭐ |
| 归档产物 | PR 链接 + 更新后的知识库 | 阶段 11（需用户确认） |

## 注意事项

1. **PRD 是入口**：本流水线的入口是**已锁定且已评审的 PRD**。若用户只有零散需求，必须先调用 `prd-generate` → `prd-review`。
2. **不可跳过的强约束**：阶段 1、2、4、5、7 是不可跳过的核心环节。阶段 3、8、9 可通过参数跳过（不推荐）。
3. **设计再规范 ≠ 技术评审**：阶段 2 评审的是"设计是否合理"，阶段 3 检查的是"设计是否符合代码规范"。两者职责分明，不可互相替代。
4. **集成测试 ≠ 单测**：单测验证函数逻辑，集成测试验证跨模块 / 跨服务的端到端调用链路。
5. **归档询问不可省略**：阶段 11 必须**主动询问**用户，不可擅自调用 delivery-archive。
6. **断点续跑**：流水线支持中断后从断点恢复，每次状态变更立即持久化到 `pipeline_state.json`。
7. **路径规范**：所有产物路径均相对于 `.aisdd/workspaces/session_xxx/`，确保跨平台兼容。

## 相关 Skill

本流水线涉及的 skill 集合：

- **上游必备**：[prd-generate](../prd-generate/SKILL.md) → [prd-review](../prd-review/SKILL.md)
- **步骤 1（设计）**：[tech-research](../tech-research/SKILL.md) → [tech-generate](../tech-generate/SKILL.md)
- **步骤 2（评审）**：[tech-review](../tech-review/SKILL.md) + [adr-generate](../adr-generate/SKILL.md)
- **步骤 4（实现映射）**：[implementation-map](../implementation-map/SKILL.md)
- **步骤 5-6（规划）**：[task-planner](../task-planner/SKILL.md)
- **步骤 7（执行）**：[task-executor](../task-executor/SKILL.md)
- **步骤 8（集成测试）**：本编排器自管（基于 Testcontainers）
- **步骤 9（E2E）**：[e2e-generate](../e2e-generate/SKILL.md) → [e2e-executor](../e2e-executor/SKILL.md)
- **步骤 11（归档）**：[delivery-archive](../delivery-archive/SKILL.md) / [github-pr-workflow](../github-pr-workflow/SKILL.md)
- **同级替代（轻量场景）**：[quick-dev](../quick-dev/SKILL.md)

## 使用示例

```bash
# 完整流水线（从技术设计开始，要求 PRD 已锁定并通过评审）
sdd-pipeline

# 从评审阶段开始（设计已完成，需要走评审 → 再规范 → 规划）
sdd-pipeline --from=tech-review

# 从任务规划开始（设计与评审已通过）
sdd-pipeline --from=planner

# 仅执行集成测试 + E2E（代码已就绪）
sdd-pipeline --from=integration

# 跳过 E2E（仅到集成测试 + 归档询问）
sdd-pipeline --skip-e2e

# 跳过集成测试
sdd-pipeline --skip-integration
```

流水线结束后，用户将看到 `sdd_pipeline_summary.md` 中的完整总结，并被询问是否进入归档阶段。
