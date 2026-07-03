---
skillId: sdd-tdd-pipeline
name: SDD/TDD 全流程编排
version: 1.1.0
description: 根据需求文档或自然语言需求描述，先校验项目已完成 init（存在 .aisdd/）和 git init（存在 .git/），缺少 .gitignore 时按项目技术栈自动生成；随后串联 prd-generate、prd-review、tech-generate、tech-review、task-planner、task-executor、task-verify、e2e-generate、e2e-executor，执行完整 SDD+TDD 需求研发验证 Pipeline；执行期间必须实时输出任务执行过程、调用了哪些 Skill、每个 Skill 的执行过程和产物摘要，并持续输出 .aisdd/ 下任务文件信息；对 PRD 评审、技术评审、任务验收三个质量门禁最多循环 4 次，仍未通过则终止并通知人工接管；E2E 通过后提醒用户提交 PR、评审 PR、合并 PR 并继续后续流程。
trigger:
  - 用户提供需求文档并要求完整执行 SDD/TDD 研发验证流程
  - 用户提供自然语言需求描述并要求自动完成从 PRD 到 E2E 验证
  - 用户手动执行 sdd-tdd-pipeline
dependencies:
  - prd-generate
  - prd-review
  - tech-generate
  - tech-review
  - task-planner
  - task-executor
  - task-verify
  - e2e-generate
  - e2e-executor
input:
  - 需求文档路径，如 docs/requirement.md、.aisdd/workspaces/session_xxx/*.md
  - 用户直接输入的需求描述
  - 可选：项目代码路径、session 目录、环境变量和部署/测试目标地址
output:
  - .gitignore（项目根目录缺失时自动生成）
  - .aisdd/workspaces/session_xxx/pipeline_state.json
  - .aisdd/workspaces/session_xxx/pipeline_event_log.jsonl
  - .aisdd/workspaces/session_xxx/skill_call_trace.md
  - .aisdd/workspaces/session_xxx/aisdd_task_files_snapshot.md
  - .aisdd/workspaces/session_xxx/pipeline_run_report.md
  - .aisdd/workspaces/session_xxx/pipeline_handoff.md（仅失败接管时生成）
  - 下游各 Skill 的标准产物
tags: [pipeline, sdd, tdd, orchestration, quality-gate, prd, tech-design, task-execution, e2e, pr, observability, trace]
---

# SDD/TDD 全流程编排 Skill

## 概述

本 Skill 是一个编排型 Pipeline。它不重写底层 Skill 的生成、评审、执行或测试逻辑，而是负责按固定顺序调度以下 Skill，并在关键质量门禁处执行可恢复的循环控制；同时负责把 Pipeline 执行过程、Skill 调用过程、任务执行过程和 `.aisdd/` 下任务文件变化完整输出出来。

1. `prd-generate`
2. `prd-review`
3. `tech-generate`
4. `tech-review`
5. `task-planner`
6. `task-executor`
7. `task-verify`（用户输入中的 `task-verfiy` 视为此 Skill）
8. `e2e-generate`
9. `e2e-executor`

核心规则：PRD 评审、技术评审、任务验收三个门禁必须通过后才能进入下一阶段。每个门禁最多允许 4 次 Pipeline 级循环；第 4 次仍未通过时立即终止 Pipeline，生成接管报告，并通知人工处理。

## 适用输入

支持需求文档路径和自然语言需求描述两类入口。需求文档需读取内容后传入 `prd-generate`，自然语言描述直接传入 `prd-generate`，由其执行需求澄清和 PRD 生成。如果用户未指定 session 目录，创建 `.aisdd/workspaces/session_YYYYMMDD_HHMMSS/`。

每次执行必须维护 Pipeline 状态：

```json
{
  "pipeline_id": "PIPE-YYYYMMDD-HHMMSS",
  "session": ".aisdd/workspaces/session_YYYYMMDD_HHMMSS",
  "status": "running|passed|failed|handoff_required",
  "current_stage": "prd|tech|task|e2e|completed",
  "quality_gates": {
    "prd": { "attempt": 1, "max_attempts": 4, "status": "running|passed|failed" },
    "tech": { "attempt": 1, "max_attempts": 4, "status": "running|passed|failed" },
    "task_verify": { "attempt": 1, "max_attempts": 4, "status": "running|passed|failed" }
  },
  "skill_calls": [
    {
      "seq": 1,
      "skill_id": "prd-generate",
      "stage": "prd",
      "attempt": 1,
      "status": "running|passed|failed|blocked",
      "input_summary": "...",
      "output_summary": "...",
      "artifacts": [],
      "started_at": "ISO-8601",
      "finished_at": "ISO-8601"
    }
  ],
  "aisdd_task_files": [
    {
      "path": ".aisdd/workspaces/session_xxx/task_manifest.json",
      "exists": true,
      "size_bytes": 12345,
      "modified_at": "ISO-8601",
      "summary": "tasks=18, coding=12, levels=4"
    }
  ],
  "artifacts": []
}
```

## 强制过程输出与可观测性

Pipeline 执行期间必须把“正在做什么、调用了什么 Skill、每个 Skill 做到哪一步、`.aisdd/` 下任务文件发生了什么变化”同时输出到对话、状态文件和报告文件。不得只在最终报告中一次性补写。

### 过程输出目标

每次运行必须创建并持续更新以下文件：

| 文件 | 用途 | 更新时机 |
|------|------|----------|
| `pipeline_event_log.jsonl` | 机器可读事件流，记录阶段、Skill、门禁、任务文件快照事件 | 每个阶段开始/结束、每次 Skill 调用前后、每次门禁判定后、每次 `.aisdd/` 快照后 |
| `skill_call_trace.md` | 人可读 Skill 调用轨迹，说明调用顺序、输入、输出、阻塞点和产物 | 每次调用 Skill 前后追加 |
| `aisdd_task_files_snapshot.md` | `.aisdd/` 下任务文件信息快照，说明文件路径、大小、更新时间和内容摘要 | 初始化后、`task-planner` 后、每轮 `task-executor` 后、每轮 `task-verify` 后、E2E 后、Pipeline 结束前 |
| `pipeline_run_report.md` | 最终运行报告，汇总以上过程和结论 | 运行结束或失败接管时生成/更新 |

### 对话输出格式

Pipeline 运行时，每个关键动作必须向用户输出一条简洁状态信息。格式固定为：

```text
[SDD Pipeline][{stage}][{event}] {message}
```

事件类型：

| event | 必须输出内容 |
|-------|--------------|
| `stage-start` | 阶段名、本阶段目标、预计调用的 Skill |
| `skill-start` | 即将调用的 Skill、attempt、输入来源、关键输入文件 |
| `skill-progress` | 底层 Skill 已知的当前子步骤、正在处理的任务 ID 或产物 |
| `skill-end` | Skill 结果、生成/更新的产物路径、耗时、是否阻塞 |
| `gate-result` | 门禁 attempt、分数/结论、阻塞问题数量、下一步 |
| `task-progress` | 当前任务层级、任务 ID、任务标题、状态、测试命令和结果摘要 |
| `aisdd-files` | `.aisdd/` 任务文件快照路径、任务总数、成功/失败/待执行数量、最近更新文件 |
| `handoff` | 终止阶段、原因、接管报告路径 |
| `completed` | 完成状态、关键报告路径、PR 后续提醒 |

不得输出空泛文本，例如“正在执行中”。必须带阶段、Skill、任务或文件路径等可定位信息。

### `pipeline_event_log.jsonl` 事件结构

每行是一个 JSON 对象：

```json
{
  "ts": "ISO-8601",
  "pipeline_id": "PIPE-YYYYMMDD-HHMMSS",
  "session": ".aisdd/workspaces/session_xxx",
  "stage": "precheck|prd|tech|task_plan|task_execute|task_verify|e2e_generate|e2e_execute|completed",
  "event": "stage_start|stage_end|skill_start|skill_progress|skill_end|gate_result|task_progress|aisdd_files_snapshot|handoff|completed",
  "skill_id": "task-executor",
  "attempt": 1,
  "status": "running|passed|failed|blocked|skipped",
  "message": "...",
  "inputs": [],
  "outputs": [],
  "artifacts": [],
  "metrics": {},
  "errors": []
}
```

### `skill_call_trace.md` 最小格式

```markdown
# Skill 调用轨迹

| 顺序 | 阶段 | Attempt | Skill | 输入摘要 | 输出摘要 | 产物 | 状态 | 耗时 |
|------|------|---------|-------|----------|----------|------|------|------|
| 1 | prd | 1 | prd-generate | requirement.md | prd_v1.md | ... | passed | 32s |

## 详细过程

### 1. prd-generate / prd / attempt 1

- 调用原因: ...
- 输入文件: ...
- 关键执行步骤:
  - ...
- 输出文件:
  - ...
- 结果: passed|failed|blocked
- 下一步: ...
```

### `.aisdd/` 任务文件快照

快照只输出任务相关和 Pipeline 相关文件，不输出密钥、环境变量文件、缓存大文件和完整日志正文。必须覆盖以下路径模式：

```text
.aisdd/workspaces/session_xxx/pipeline_state.json
.aisdd/workspaces/session_xxx/pipeline_event_log.jsonl
.aisdd/workspaces/session_xxx/skill_call_trace.md
.aisdd/workspaces/session_xxx/task_manifest.json
.aisdd/workspaces/session_xxx/task_state.json
.aisdd/workspaces/session_xxx/test_report.md
.aisdd/workspaces/session_xxx/tester_report.md
.aisdd/workspaces/session_xxx/task_verify_report.md
.aisdd/workspaces/session_xxx/task_verify_state.json
.aisdd/workspaces/session_xxx/e2e/e2e_index.json
.aisdd/workspaces/session_xxx/e2e/runs_index.json
.aisdd/workspaces/session_xxx/final-test-report.md
```

每次快照必须输出：

| 字段 | 说明 |
|------|------|
| 路径 | 相对项目根目录路径 |
| 是否存在 | `exists=true/false` |
| 文件大小 | bytes 或可读大小 |
| 最近更新时间 | 文件 mtime |
| 生成/更新来源 | 对应 Skill 或 Pipeline |
| 内容摘要 | JSON/Markdown 的结构化摘要，不贴完整正文 |

对任务文件必须额外解析摘要：

| 文件 | 必须摘要 |
|------|----------|
| `task_manifest.json` | 任务总数、按 type 计数、按 layer 计数、是否每个实现任务都有 `test_generation` |
| `task_state.json` | `pending/in_progress/success/failed/skipped` 数量、失败任务 ID、最近 checkpoint |
| `test_report.md` / `tester_report.md` | 已运行测试任务数、通过/失败数量、最近失败摘要 |
| `task_verify_state.json` | `quality_gate`、失败任务 ID、warning 数量、下一轮修复顺序 |
| `e2e_index.json` / `runs_index.json` | 用例数量、最近执行分支、最近执行时间、通过/失败数量 |

### Skill 调用包装器

调用任何底层 Skill 时，Pipeline 必须使用统一包装流程：

```pseudo
emit_conversation("skill-start", skill_id, stage, attempt, input_files)
append_event_log("skill_start", ...)
append_skill_call_trace("开始调用", ...)
update_pipeline_state(skill_calls += running)

run skill
capture known sub-steps, generated artifacts, warnings, blockers

append_event_log("skill_end", ...)
append_skill_call_trace("调用完成", ...)
update_pipeline_state(skill_calls[seq].status, output_summary, artifacts)
emit_conversation("skill-end", skill_id, status, artifacts, elapsed)
snapshot_aisdd_task_files_if_needed()
```

如果底层 Skill 自身有分阶段输出，Pipeline 必须转写为 `skill-progress` 事件；如果底层 Skill 没有结构化进度输出，Pipeline 至少在开始、关键产物生成、结束三个节点输出进度。

Skill 调用轨迹必须保留真实调用顺序。不得在报告中只写“调用了相关 Skill”，必须明确写出具体 Skill ID、Attempt、输入文件、输出文件和状态。

## 总体流程

```mermaid
flowchart TD
    A["需求文档或需求描述"] --> P["前置校验: .aisdd/ + .git/ + .gitignore"]
    P --> B["初始化 session、state、event log、trace、.aisdd 快照"]
    B --> C["PRD 门禁循环: prd-generate -> prd-review"]
    C -->|通过| D["技术门禁循环: tech-generate -> tech-review"]
    C -->|4 次仍失败| H1["终止并人工接管"]
    D -->|通过| E["task-planner"]
    D -->|4 次仍失败| H2["终止并人工接管"]
    E --> F["任务验收循环: task-executor -> task-verify"]
    F -->|通过| G["e2e-generate -> e2e-executor"]
    F -->|4 次仍失败| H3["终止并人工接管"]
    G --> I["生成报告并提醒 PR 后续动作"]
```

## 前置检查
执行任何阶段前必须完成以下检查：

1. 当前目录必须是目标项目根目录，或用户显式提供 `project_root`。
2. 校验项目已执行 `init`：项目根目录必须存在 `.aisdd/`。如果不存在，先调用 `init` Skill 生成 `.aisdd/`；调用后仍不存在则停止 Pipeline，生成接管说明，提示人工先完成初始化。
3. 校验项目已执行 `git init`：项目根目录必须存在 `.git/`。如果不存在，执行 `git init`；执行后仍不存在则停止 Pipeline，提示人工处理 Git 初始化。
4. 只有 `.aisdd/` 和 `.git/` 都存在时，才允许继续后续操作。
5. 如果项目根目录不存在 `.gitignore`，必须自动创建并填充；如果已存在，不覆盖用户内容。
6. 校验本 Pipeline 依赖的全部 Skill 在当前项目中存在。必须逐个检查 `prd-generate`、`prd-review`、`tech-generate`、`tech-review`、`task-planner`、`task-executor`、`task-verify`、`e2e-generate`、`e2e-executor` 的 `SKILL.md`。
7. 如果任一依赖 Skill 缺失，停止 Pipeline，列出缺失清单，并提示重新执行 `init` 或安装缺失 Skill；不得跳过缺失 Skill 或用临时逻辑替代。
8. 如果 `.aisdd/Constitution.md` 不存在，停止并提示先执行 `constitution` / `knowledge-init`。本 Pipeline 不绕过任何底层 Skill 的宪法检查。
9. 如果已有 `.aisdd/workspaces/session_xxx/`，优先复用用户指定 session；否则新建 session。
10. 读取 `.aisdd/config.md`、`.aisdd/config.yaml` 或 `.aisdd/config.json` 中的评分阈值；如果不存在，使用本 Skill 默认阈值。
11. 检查 Git 状态但不擅自丢弃任何未提交改动。后续 Git 提交、push 和 PR 事项只做提醒，除底层 E2E 前置检查要求外不自动执行。
12. 初始化 `pipeline_state.json`、`pipeline_event_log.jsonl`、`skill_call_trace.md`、`aisdd_task_files_snapshot.md`。如果复用 session，必须追加而非覆盖已有过程记录，并在新运行开始处写入新的 `pipeline_id`。
13. 在正式调用第一个业务 Skill 前，必须输出一次 `[SDD Pipeline][precheck][aisdd-files]`，列出 `.aisdd/` 任务文件快照路径和当前已存在的关键任务文件。

### 依赖 Skill 存在性检查

在当前项目的 `skills/`、`.claude/skills/`、`.cursor/skills/`、`.catpaw/skills/`、`.codex/skills/` 中查找依赖；任一位置存在 `{skill_id}/SKILL.md` 即视为存在。必须检查：`prd-generate`、`prd-review`、`tech-generate`、`tech-review`、`task-planner`、`task-executor`、`task-verify`、`e2e-generate`、`e2e-executor`。缺失时输出“Pipeline 阻塞：依赖 Skill 缺失”，列出缺失项，并提示重新执行 `init` 或手动安装缺失 Skill 后再运行。

### `.gitignore` 自动生成规则

当 `.gitignore` 缺失时，按项目根目录中的框架特征生成。先写入通用规则，再按检测到的技术栈追加对应块；多个技术栈可以同时追加。

通用规则必须包含：OS/IDE 文件（`.DS_Store`, `Thumbs.db`, `.idea/`, `.vscode/`, `*.swp`, `*.swo`）、环境与密钥文件（`.env`, `.env.*`, `!.env.example`, `*.pem`, `*.key`, `*.crt`, `*.p12`, `*.pfx`）、日志与运行时文件（`logs/`, `*.log`, `tmp/`, `temp/`, `.cache/`），以及 SDD 运行态产物（`.aisdd/workspaces/`, `.aisdd/tmp/`, `.aisdd/cache/`, `.aisdd/**/*.log`）。

技术栈检测与追加规则：

| 检测文件 | 技术栈 | 追加忽略项 |
|----------|--------|------------|
| `package.json` | Node/Web | `node_modules/`, `dist/`, `build/`, `coverage/`, `.next/`, `.nuxt/`, `.vite/`, `.turbo/`, `.svelte-kit/` |
| `pyproject.toml` / `requirements.txt` / `setup.py` | Python | `__pycache__/`, `*.py[cod]`, `.venv/`, `venv/`, `.pytest_cache/`, `.mypy_cache/`, `.ruff_cache/`, `htmlcov/`, `*.egg-info/` |
| `pom.xml` / `build.gradle` / `settings.gradle` | Java/JVM | `target/`, `build/`, `.gradle/`, `out/`, `*.class`, `*.jar`, `*.war` |
| `go.mod` | Go | `bin/`, `*.test`, `coverage.out`, `*.prof` |
| `Cargo.toml` | Rust | `target/` |
| `composer.json` | PHP | `vendor/`, `composer.phar` |
| `Gemfile` | Ruby | `.bundle/`, `vendor/bundle/`, `coverage/` |
| `Dockerfile` / `docker-compose.yml` | Docker | `.docker/`, `docker-data/` |

生成后必须把 `.gitignore` 记录到 `pipeline_state.json.artifacts` 中，并在 `pipeline_run_report.md` 中说明它是 Pipeline 自动创建的。

默认阈值：

| 门禁 | 通过标准 |
|------|----------|
| PRD 评审 | `total_score >= 8.0` 且 `blocking_issues` 为空 |
| 技术评审 | `total_score >= 8.0` 且所有维度 `score >= 6.0` 且 `blocking_issues` 为空 |
| 任务验收 | `quality_gate == PASSED` 或 `PASSED_WITH_WARNINGS` |

如果项目配置明确允许 PRD 有条件通过，则 PRD 门禁可接受 `7.5 <= total_score < 8.0` 且无阻塞问题，但必须记录为 `conditional_pass`，并把非阻塞建议写入后续技术设计输入上下文。

## 门禁循环通用规则

三个门禁都使用同一套外层循环规则：

```pseudo
MAX_ATTEMPTS = 4

for attempt in 1..MAX_ATTEMPTS:
    emit stage/attempt start
    run upstream skill
    record upstream skill call trace
    run review_or_verify skill
    record review/verify skill call trace
    read gate report
    emit gate result
    snapshot .aisdd task files

    if pass_predicate(report):
        mark gate passed
        continue next stage

    write failure summary to pipeline_state.json

    if attempt == MAX_ATTEMPTS:
        write pipeline_handoff.md
        append handoff event and .aisdd task file snapshot
        set pipeline status = handoff_required
        stop

    prepare revision context from report
    rerun upstream skill in revision/fix mode
```

循环次数定义：

- 第 1 次是首次生成/执行后的评审或验收。
- 第 2-4 次是根据上一次评审或验收报告修订后的重新评审或验收。
- 第 4 次报告仍不通过时，不能再启动第 5 次循环。
- 如果底层 Skill 自带循环计数，Pipeline 仍以本 Skill 的 4 次上限为准，不允许叠加突破 4 次。

每次失败都必须把以下信息写入 `pipeline_state.json`：

```json
{
  "gate": "prd|tech|task_verify",
  "attempt": 2,
  "status": "failed",
  "score": 7.1,
  "blocking_issues": [],
  "report_path": ".aisdd/workspaces/session_xxx/review_reports/prd_review.json",
  "next_action": "revision|handoff"
}
```

每次门禁循环还必须写入：

- `pipeline_event_log.jsonl`：本轮 `skill_start`、`skill_end`、`gate_result`、`aisdd_files_snapshot` 事件。
- `skill_call_trace.md`：本轮调用的上游 Skill 和评审/验收 Skill 明细。
- `aisdd_task_files_snapshot.md`：本轮结束后 `.aisdd/` 任务文件状态。
- 对话输出：至少包含本轮开始、两个 Skill 调用开始/结束、门禁结论和 `.aisdd/` 快照摘要。

## 阶段 1：PRD 门禁循环

### 1.1 执行顺序

每轮按以下顺序执行：

1. 调用 `prd-generate`
   - 第 1 轮输入：用户需求文档或自然语言需求描述。
   - 第 2-4 轮输入：上一轮 `prd_review.json`、`prd_improvement_suggestions.md`、上一版本 PRD。
   - 必须使用 `prd-generate` 的版本升级机制生成 `prd_v{N}.md` 或更新最新 PRD。
   - 必须输出 `skill-start`、至少一条 `skill-progress`、`skill-end`，并把最新 PRD 路径写入 `skill_call_trace.md`。

2. 调用 `prd-review`
   - 输入最新 PRD。
   - 必须读取 `skills/prd-review/review-roles-and-rubric.md`。
   - 输出 `review_reports/prd_review.json`。
   - 必须输出评审总分、阻塞问题数量、报告路径和下一步动作。

### 1.2 通过判定

PRD 门禁通过条件：

```pseudo
report.blocking_issues is empty
and report.total_score >= PRD_PASS_SCORE
and all available dimension scores >= PRD_MIN_DIMENSION_SCORE
```

默认：

```text
PRD_PASS_SCORE = 8.0
PRD_MIN_DIMENSION_SCORE = 6.0
```

如果项目配置允许有条件通过：

```pseudo
report.blocking_issues is empty
and report.total_score >= 7.5
and all available dimension scores >= 6.0
```

此时必须在 `pipeline_state.json` 中记录：

```json
{
  "prd_gate": {
    "status": "conditional_pass",
    "score": 7.7,
    "warnings_forwarded_to_tech_generate": true
  }
}
```

### 1.3 不通过处理

当 PRD 评审不通过：

1. 从 `prd_review.json` 中提取 `blocking_issues`、`improvement_suggestions`、`code_conflicts`、`knowledge_conflicts`。
2. 生成本轮修订上下文，传回 `prd-generate`。
3. 重新生成新版本 PRD。
4. 重新调用 `prd-review`。

第 4 次仍不通过时，停止，不进入 `tech-generate`。

## 阶段 2：技术设计门禁循环

### 2.1 执行顺序

每轮按以下顺序执行：

1. 调用 `tech-generate`
   - 第 1 轮输入：已通过 PRD 门禁的最新 PRD。
   - 第 2-4 轮输入：上一轮 `tech_review.json`、上一版本技术设计、API 契约和数据模型文档。
   - 必须保持三份文档同步：`tech-design.md`、`contracts/api-contract.yaml`、`data-model/data-model.md`。
   - 必须输出三份核心技术产物的路径和是否同步更新。

2. 调用 `tech-review`
   - 输入最新技术设计、API 契约、数据模型和 PRD。
   - 必须读取 `skills/tech-review/review-roles-and-rubric.md`。
   - 输出 `review_reports/tech_review.json`。
   - 必须输出评审总分、低分维度、阻塞问题数量、报告路径和下一步动作。

### 2.2 通过判定

技术设计门禁通过条件：

```pseudo
report.blocking_issues is empty
and report.total_score >= 8.0
and every dimension score >= 6.0
and special_checks do not contain failed blocking check
```

如果 `tech-review` 发现宪法冲突、Critical 安全问题、核心架构不可落地、核心节点职责不清等阻塞问题，即使总分达到 8.0，也必须判定为失败。

### 2.3 不通过处理

当技术评审不通过：

1. 从 `tech_review.json` 中提取阻塞问题、维度低分项、特殊检查失败项、角色评审建议。
2. 将修订上下文传回 `tech-generate`。
3. 重新生成新版本技术设计、API 契约和数据模型。
4. 重新调用 `tech-review`。

第 4 次仍不通过时，停止，不进入 `task-planner`。

## 阶段 3：任务拆分

技术设计门禁通过后，调用 `task-planner`：

输入：

- 最新锁定技术设计。
- 最新锁定 PRD。
- `tech_review.json`。
- 项目知识库和宪法约束。

输出：

- `task_manifest.json`
- `task_state.json`
- 初始测试计划和 TDD 单测定义。

过程输出：

- 调用前输出 `task-planner` 的输入文件：锁定 PRD、锁定技术设计、`tech_review.json`、宪法/知识库摘要。
- 调用后输出任务总数、按类型统计、按层级统计、可并行层级数量、实现类任务是否全部包含 `test_generation`。
- 调用后必须立即生成 `.aisdd/` 任务文件快照，至少摘要 `task_manifest.json` 和 `task_state.json`。

强制规则：

1. 每个实现类任务必须包含 `test_generation`。
2. 每个实现类任务必须能追溯到 PRD 和技术设计条目。
3. 任务 DAG 必须支持断点续跑。
4. 任务拆分失败或违反宪法时，停止并要求人工处理；该阶段不做自动循环。

## 阶段 4：任务执行与验收门禁循环

### 4.1 执行顺序

每轮按以下顺序执行：

1. 调用 `task-executor`
   - 第 1 轮执行全部待执行任务。
   - 第 2-4 轮只执行 `task-verify` 输出的失败任务及受影响下游任务。
   - 必须保持 TDD：实现类任务先生成/补齐单测，再修复实现，最后实际运行测试命令。
   - 必须输出任务执行过程：当前 layer、任务 ID、任务标题、执行状态、修改文件、单测文件、测试命令、测试结果。
   - 同一 layer 并行执行时，必须输出每个子任务的开始和结束；如果底层使用 Sub Agent，必须输出子 Agent 对应的任务 ID 和结果摘要。
   - 每轮结束必须输出 `task_state.json` 中 `pending/in_progress/success/failed/skipped` 数量和失败任务 ID。

2. 调用 `task-verify`
   - 输入 `task_manifest.json`、`task_state.json`、`tester_report.md` 或统一 `test_report.md`。
   - 输出 `task_verify_report.md` 和 `task_verify_state.json`。
   - 必须输出每轮验收结论、失败任务 ID、warning 数量、`ordered_fix_sequence` 和报告路径。
   - 每轮验收后必须生成 `.aisdd/` 任务文件快照，并在对话中输出摘要。

### 4.2 通过判定

任务验收门禁通过条件：

```pseudo
task_verify_state.quality_gate in ["PASSED", "PASSED_WITH_WARNINGS"]
```

其中：

- `PASSED` 可直接进入 E2E。
- `PASSED_WITH_WARNINGS` 可继续，但必须把 warning 写入 `pipeline_run_report.md` 和最终说明。
- `FAILED` 必须进入下一轮修复，不能进入 E2E。

### 4.3 不通过处理

当任务验收失败：

1. 读取 `task_verify_state.json.fail_task_ids`。
2. 读取 `ordered_fix_sequence`，按 DAG 依赖顺序重新执行失败任务。
3. 将每个失败项的 `fix_action` 注入 `task-executor` 的修复上下文。
4. 重新运行相关单测并更新 `test_report.md`。
5. 重新调用 `task-verify`。

第 4 次仍失败时，停止，不进入 `e2e-generate`。

## 阶段 5：E2E 测试生成

任务验收门禁通过后，调用 `e2e-generate`。

调用 `e2e-generate` 前必须输出 `.aisdd/` 任务文件快照，证明 `task_manifest.json` 全部完成、`task_verify_state.json` 已通过或带警告通过、`test_report.md` 已存在。

执行前必须尊重 `e2e-generate` 的强制前置检查：

1. Git 工作区必须满足测试用例生成要求。
2. 当前代码必须已提交并推送到远端分支；如果远端或权限不可用，停止并通知人工处理。
3. `task_manifest.json` 中所有任务必须完成。
4. `contracts/api-contract.yaml` 必须存在。

如果 `e2e-generate` 阻塞，Pipeline 停止并生成 `pipeline_handoff.md`；此阶段不自动回退修改代码。

`e2e-generate` 调用结束后必须输出生成的 E2E 用例数量、`e2e_index.json` 路径、绑定的 git branch / commit 和阻塞检查结果。

## 阶段 6：E2E 测试执行

调用 `e2e-executor` 执行生成的 E2E 用例。

执行要求：

1. 校验 E2E 用例来源和 `git_commit`。
2. 检查目标服务可达。
3. 执行全部 P0 用例；如配置允许，再执行 P1/P2。
4. 将结果写入 `e2e/runs/{branch_slug}/{timestamp}/`。
5. 将 E2E 结果追加到统一 `test_report.md`，并生成 `final-test-report.md`。
6. 逐批输出 E2E 执行过程：用例 ID、接口/场景、状态码或断言摘要、通过/失败、报告路径。
7. E2E 结束后必须生成 `.aisdd/` 任务文件快照，摘要 `e2e/runs_index.json`、本次 run 目录、`test_report.md`、`final-test-report.md`。

如果 E2E 失败：

- 生成接管报告，包含失败用例、接口、请求响应摘要、关联 PRD/技术设计条目和建议修复入口。
- 不在本 Pipeline 中自动启动新的代码修复循环，避免绕过任务验收门禁。

## 阶段 7：完成提醒

E2E 执行通过后，Pipeline 结束，不再自动执行后续流程。必须在 `pipeline_run_report.md` 和对用户的最终提示中提醒：

1. 提交 PR。
2. 评审 PR。
3. Merge PR。
4. Merge 后继续执行后续流程。
5. 如需先查看本分支相对 `master` 的代码变更，可查看当前分支与 `master` 的 git diff；如需了解修改意图，可查看 git commit message / git log。
6. 上一条只是提醒，不自动执行；只有用户明确同意时，才调用 `git-diff-review` Skill 做当前分支与 `master` 的差异评审。

## 人工接管规则

以下任一情况必须终止 Pipeline 并通知人工接管：

1. PRD 门禁第 4 次仍未通过。
2. 技术设计门禁第 4 次仍未通过。
3. 任务验收门禁第 4 次仍未通过。
4. 底层 Skill 检测到宪法冲突且需要人工决策。
5. Git 提交或 push 需要凭证、权限或分支策略处理。
6. E2E 服务不可达、环境缺失或用例执行失败。
7. 任一底层 Skill 明确要求人工确认才能继续。

接管报告路径：

```text
.aisdd/workspaces/session_xxx/pipeline_handoff.md
```

接管报告格式：

```markdown
# SDD/TDD Pipeline 人工接管报告

**Pipeline ID**: PIPE-YYYYMMDD-HHMMSS
**Session**: .aisdd/workspaces/session_xxx
**终止阶段**: prd|tech|task_verify|e2e
**终止原因**: ...
**已尝试次数**: N / 4

## 最近一次失败摘要

- 报告路径: ...
- 总分/门禁: ...
- 阻塞问题:
  - ...

## 已完成产物

| 产物 | 路径 | 状态 |
|------|------|------|
| PRD | ... | passed|failed |
| 技术设计 | ... | passed|failed |
| 任务清单 | ... | generated|not_generated |
| 测试报告 | ... | passed|failed |

## Skill 调用轨迹

- Trace 文件: .aisdd/workspaces/session_xxx/skill_call_trace.md
- 最近调用:
  - ...

## .aisdd 任务文件快照

- Snapshot 文件: .aisdd/workspaces/session_xxx/aisdd_task_files_snapshot.md
- 最近任务状态: pending=0, success=..., failed=...
- 最近更新文件:
  - ...

## 建议人工处理动作

1. ...
2. ...
3. ...

## 恢复方式

修复后重新执行 `sdd-tdd-pipeline`，并指定同一 session 目录继续。
```

## Pipeline 运行报告

无论成功或失败，都必须生成：

```text
.aisdd/workspaces/session_xxx/pipeline_run_report.md
```

成功报告至少包含：

1. 输入需求来源。
2. 每个阶段使用的 Skill 和产物路径。
3. Skill 调用轨迹汇总：调用顺序、Attempt、状态、输入摘要、输出摘要、产物路径、耗时。
4. 任务执行过程汇总：任务总数、并行层级、成功/失败/跳过数量、失败任务 ID、每轮修复任务。
5. `.aisdd/` 任务文件信息：关键任务文件路径、大小、更新时间、内容摘要、最新快照路径。
6. 三个门禁的尝试次数、最终分数和结论。
7. 单测、任务验收、E2E 结果摘要。
8. Git 分支和 commit。
9. `pipeline_event_log.jsonl`、`skill_call_trace.md`、`aisdd_task_files_snapshot.md` 路径。
10. PR 提交、PR 评审、Merge PR、后续流程执行提醒。
11. 可选提醒：用户同意后可调用 `git-diff-review` 查看当前分支相对 `master` 的差异。

## 执行约束

1. 不允许跳过任一核心 Skill。
2. 不允许在门禁失败时继续后续阶段。
3. 不允许把缺失报告当作通过。
4. 不允许超过 4 次 Pipeline 级循环。
5. 不允许覆盖或删除用户已有改动；遇到非本 Pipeline 产生的冲突时必须报告并等待人工处理。
6. 不允许伪造测试结果；所有单测和 E2E 必须有实际执行记录。
7. 不允许绕过底层 Skill 的宪法、知识库、Git、签名和版本一致性检查。
8. 不允许静默调用底层 Skill；每次调用必须在对话、`pipeline_event_log.jsonl`、`skill_call_trace.md` 中留下记录。
9. 不允许遗漏 `.aisdd/` 任务文件快照；`task-planner`、每轮 `task-executor`、每轮 `task-verify`、E2E 结束、Pipeline 结束前都必须输出。
10. 不允许在 `.aisdd/` 快照中泄露密钥、环境变量值、完整大日志正文；只输出路径、元数据和结构化摘要。

## 关联 Skill

- [prd-generate](../prd-generate/SKILL.md)
- [prd-review](../prd-review/SKILL.md)
- [tech-generate](../tech-generate/SKILL.md)
- [tech-review](../tech-review/SKILL.md)
- [task-planner](../task-planner/SKILL.md)
- [task-executor](../task-executor/SKILL.md)
- [task-verify](../task-verify/SKILL.md)
- [e2e-generate](../e2e-generate/SKILL.md)
- [e2e-executor](../e2e-executor/SKILL.md)

可选提醒 Skill：

- [git-diff-review](../git-diff-review/SKILL.md) - 仅在用户明确同意查看当前分支与 `master` 的差异评审时调用
