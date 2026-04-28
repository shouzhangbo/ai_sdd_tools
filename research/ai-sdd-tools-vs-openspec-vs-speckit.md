# ai-sdd-tools vs OpenSpec vs spec-kit：SDD 工具横向对比

> 整理时间：2026-04-28  
> 来源：本项目 [ai-sdd-tools](../readme.md) · [OpenSpec](https://github.com/Fission-AI/OpenSpec) · [spec-kit](https://github.com/github/spec-kit)

---

## 目录

1. [项目概览](#一项目概览)
2. [设计哲学对比](#二设计哲学对比)
3. [Skill / 命令功能对比](#三skill--命令功能对比)
4. [工作流程对比](#四工作流程对比)
5. [质量保障机制对比](#五质量保障机制对比)
6. [产物体系对比](#六产物体系对比)
7. [技术架构与集成对比](#七技术架构与集成对比)
8. [目录结构对比](#八目录结构对比)
9. [适用场景对比](#九适用场景对比)
10. [综合评分矩阵](#十综合评分矩阵)
11. [选型建议](#十一选型建议)

---

## 一、项目概览

| 指标 | **ai-sdd-tools**（本项目） | **OpenSpec** | **spec-kit** |
|------|--------------------------|-------------|-------------|
| **所属** | 内部工程团队 | Fission-AI（独立团队） | GitHub 官方 |
| **定位** | AI 辅助全流程规范驱动开发工具集（SDD+TDD） | 轻量规范驱动开发工具，棕地优先 | 完整规范驱动开发工具包，方法论定义者 |
| **核心形态** | Agent Skill 集合（SKILL.md 指令驱动） | CLI 工具 + AI Skill 文件注入 | CLI 工具 + AI 斜杠命令 |
| **主要语言** | Markdown（SKILL.md 指令） | TypeScript | Python |
| **安装方式** | `ai-sdd init`（CLI 工具安装 Skill 集合） | `npm install -g @fission-ai/openspec` | `uv tool install specify-cli` |
| **AI 工具支持** | Claude Code、Cursor、CatPaw | 25+ 工具（Claude、Cursor、Copilot、Gemini 等） | 7+ 工具（Copilot、Claude、Codex、Gemini 等） |
| **开源状态** | 内部项目 | 开源（MIT） | 开源（MIT，GitHub 官方） |
| **Stars** | — | ~42,360 | ~90,308 |
| **技术栈锁定** | 无（语言无关，通过 constitution 约束） | 无 | 无 |
| **TDD 内建** | ✅ 强制 TDD（task-executor 硬性约束） | ⚠️ 无内建 TDD | ⚠️ 无内建 TDD |

### 一句话定位

- **ai-sdd-tools**：面向 AI 编程助手的**全流程规范驱动开发 Skill 集合**，从需求澄清到交付归档全链路覆盖，内建强制 TDD 和质量门禁，以 `Constitution.md` 为最高约束文档。
- **OpenSpec**：面向 AI 编码助手的**轻量规范驱动开发工具**，专为棕地（brownfield）项目和快速迭代设计，以 Delta 增量规范为核心创新，最快 3 步完成一个变更。
- **spec-kit**：GitHub 官方的**完整规范驱动开发工具包**，将规范视为软件的第一公民，通过 Constitution（宪法）体系约束所有 AI 生成行为，定义了 SDD 的行业标准。

---

## 二、设计哲学对比

### 2.1 ai-sdd-tools 设计哲学

**核心出发点**：AI Agent 能力强大，但需要严格的结构约束才能在企业级场景下可靠交付。通过**分阶段锁定 + 质量门禁 + TDD 强制**三重保障，让 AI 辅助开发的产出质量可预期、可追溯、可复用。

**五大核心原则**：

| 原则 | 说明 |
|------|------|
| **规范锁定（Lock Mechanism）** | 每个阶段产物通过评审后以 `.lock.md` 形式锁定，后续阶段只读锁定产物，防止漂移 |
| **质量门禁（Quality Gate）** | MRD 评审、技术评审、任务验收均设置 ≥8 分/PASSED 门禁，未达标自动修订循环 |
| **强制 TDD** | 所有编码任务强制先写单测骨架（红灯）再实现（绿灯），测试结果写入 `test_report.md` |
| **Sub Agent 并行隔离** | 同层任务强制在独立 Context 中并行执行，防止 Context 膨胀导致 AI 降智 |
| **知识库驱动** | 历史决策、业务规则、技术实现持续积累到知识库，减少重复探索 |

**核心机制**：

```
Constitution.md（最高约束）
    ↓ 约束所有下游 Skill
需求锁定 → PRD.lock → 技术锁定 → Tech.lock → 任务 Manifest → 并行执行 → TDD → 验收
```

---

### 2.2 OpenSpec 设计哲学

**五大原则**：fluid not rigid / iterative not waterfall / easy not complex / built for brownfield / scalable

**核心创新 — Delta Spec**：只描述变化（ADDED / MODIFIED / REMOVED），不重写全量规范，支持并行开发不冲突。

---

### 2.3 spec-kit 设计哲学

**权力倒置（Power Inversion）**：规范不服务代码，代码服务规范。PRD 不再是开发指南，而是直接生成实现的源头。

**核心创新 — Constitution 体系**：项目宪法作为全局约束层，所有 AI 生成内容必须符合宪法约定的原则。

---

### 2.4 哲学差异对比

| 维度 | ai-sdd-tools | OpenSpec | spec-kit |
|------|-------------|---------|---------|
| **核心约束机制** | `Constitution.md`（宪法）+ 分阶段 Lock 双重约束 | 无中心约束，通过现有规范隐式约束 | `constitution.md`（宪法）约束所有 AI 行为 |
| **迭代哲学** | 阶段有序推进，每阶段有明确门禁 | 流动非线性，可随时回退修改 | 步骤清晰有序，7 步标准流程 |
| **质量保障** | 多层自动评审打分 + TDD 强制 + 验收报告 | `/opsx:verify` 三维验证（可选） | `/speckit.analyze` 计划审计（可选） |
| **测试内建** | ✅ 强制 TDD + 单测门禁 + E2E 执行汇总报告 | ❌ 无内建测试机制 | ❌ 无内建测试机制 |
| **知识复用** | ✅ 知识库持续积累，RAG 检索驱动生成 | ❌ 无知识库机制 | ❌ 无知识库机制 |

---

## 三、Skill / 命令功能对比

### 3.1 完整功能矩阵

| 功能领域 | ai-sdd-tools Skill | OpenSpec 命令 | spec-kit 命令 |
|---------|-------------------|--------------|--------------|
| **项目初始化** | `init` — 建立 `.aisdd/` 环境 + 自动触发 constitution | `openspec init` — 初始化 + 选择 Profile | `specify init` — 初始化项目骨架 |
| **项目宪法** | `constitution` ⭐ — 生成六章宪法（技术/业务/外部/工程规范），约束所有下游 Skill | ❌ 无 | `speckit.constitution` — 建立项目宪法（开发原则） |
| **知识库** | `knowledge-init` ⭐ — 代码库扫描/知识抽取/RAG 索引，支持增量更新 | ❌ 无 | ❌ 无 |
| **需求澄清** | `mrd-generator` ⭐ — 多轮交互式澄清，生成结构化 MRD + Mermaid 可视化 | ❌ 无（直接 propose） | `speckit.specify` — 将描述转化为结构化规范 |
| **需求/规范审查** | `mrd-review` ⭐ — React+CoT 四角色评审，≥8分生成 PRD | ❌ 无 | `speckit.clarify` — 消除 `[NEEDS CLARIFICATION]` |
| **规范完整性检查** | 集成在 `mrd-review` 评审机制中 | ❌ 无 | `speckit.checklist` — 验证规范完整性 |
| **技术研究调研** | `tech-research` — 独立技术调研 Skill（含对比分析、方案权衡） | ❌（包含在 `design.md`）| `speckit.plan` — 自动生成 `research.md` |
| **技术文档生成** | `tech-generate` — RAG 驱动生成技术方案（API契约/DDL/时序图） | `/opsx:propose` — 生成 `design.md`（技术方案合并文档） | `speckit.plan` — 生成 plan.md + research.md + data-model.md + contracts/ |
| **技术评审** | `tech-review` — React+CoT 技术评审，≥8分锁定设计 | `/opsx:verify` — 三维验证（可选） | `speckit.analyze` — 计划质量审计（可选） |
| **增量/Delta 规范** | ❌ 无（通过知识库增量更新代替） | ✅ Delta Spec — ADDED/MODIFIED/REMOVED 增量机制 | ❌ 无 |
| **任务拆分** | `task-planner` ⭐ — 拆分为原子任务 DAG，强制单测定义，生成 `task_manifest.json` | 包含在 `/opsx:propose` 的 `tasks.md` 中 | `speckit.tasks` — 生成含 `[P]` 并行标记的任务清单 |
| **任务执行** | `task-executor` ⭐ — Sub Agent 并行，强制 TDD 三步流程，结果写入 `test_report.md` | `/opsx:apply` — 按 tasks.md 逐项执行 | `speckit.implement` — 执行所有任务 |
| **任务验收** | `task-verify` ⭐ — 6项检查（执行状态/文件/函数/测试记录/测试结果/覆盖率），质量门禁 | ❌ 无独立验收 | ❌ 无独立验收 |
| **E2E 测试生成** | `e2e-generator` ⭐ — 基于 API 契约生成测试用例，绑定 git commit 签名 | ❌ 无 | ❌ 无 |
| **E2E 测试执行** | `e2e-executor` ⭐ — 执行 E2E 用例，采集覆盖率，上报至 `test_report.md`，`e2e-summary` 生成最终报告 | ❌ 无 | ❌ 无 |
| **代码评审** | `git-diff-review` — 分支 diff 评审，8 维度分析 | ❌ 无 | ❌ 无 |
| **PR 评审** | `pr-review` — GitHub PR 评审，支持提交 Review Comments | ❌ 无 | ❌ 无 |
| **变更归档** | `delivery-archive` — 规范提交/创建PR/知识库回写 | `/opsx:archive` — Delta 合并到主规范 + 移入 archive 目录 | 通过 Git 合并，依赖 Git 历史 |
| **问题复盘** | `cause-review` ⭐ — 5Why 根因分析，需求/设计回溯，转 Bug Fix 或新需求 | ❌ 无 | ❌ 无 |
| **工作流可视化** | ❌ 无（依赖 IDE 展示） | ✅ `openspec view` — 本地交互式 Dashboard | ❌ 无 |
| **工作流自定义** | ❌ 固定阶段流程 | ✅ Schema 系统可完全自定义工作流 | ⚠️ 通过扩展系统扩充 |
| **扩展生态** | ❌ 无社区扩展机制 | Schema 自定义 | 40+ 社区扩展（Jira/Azure DevOps/CI Guard 等） |

### 3.2 功能覆盖度总结

| 功能分类 | ai-sdd-tools | OpenSpec | spec-kit |
|---------|:---:|:---:|:---:|
| 项目初始化 | ✅ | ✅ | ✅ |
| 项目宪法/全局约束 | ✅（六章宪法） | ❌ | ✅（开发原则宪法） |
| 知识库/RAG | ✅ | ❌ | ❌ |
| 需求澄清（多轮交互） | ✅ | ❌ | ⚠️（clarify） |
| 需求评审/打分 | ✅（自动打分） | ❌ | ⚠️（人工 checklist）|
| 技术调研文档 | ✅（独立 Skill） | ⚠️（在 design.md 中） | ✅（独立 research.md） |
| 技术设计生成 | ✅ | ✅ | ✅ |
| 技术评审/打分 | ✅（自动打分） | ⚠️（可选 verify） | ⚠️（可选 analyze） |
| 增量/Delta 规范 | ❌ | ✅（核心创新） | ❌ |
| 任务拆分 | ✅（含单测定义） | ✅ | ✅（含并行标记） |
| 任务执行（并行） | ✅（Sub Agent 强制并行） | ✅ | ✅ |
| 任务验收报告 | ✅（6项检查） | ❌ | ❌ |
| 强制 TDD | ✅（硬性约束） | ❌ | ❌ |
| E2E 测试生成 | ✅ | ❌ | ❌ |
| E2E 测试执行+覆盖率 | ✅ | ❌ | ❌ |
| 测试报告汇总 | ✅（单测+E2E 统一汇总） | ❌ | ❌ |
| 代码 Diff 评审 | ✅ | ❌ | ❌ |
| PR 评审 | ✅ | ❌ | ❌ |
| 问题复盘/根因分析 | ✅（5Why 分析） | ❌ | ❌ |
| 变更归档 | ✅（知识库回写） | ✅（Delta 合并+archive） | ⚠️（依赖 Git 历史） |
| 工作流可视化 | ❌ | ✅ | ❌ |
| 工作流自定义 | ❌ | ✅ | ⚠️ |
| 第三方系统集成 | ❌ | ⚠️ | ✅（Jira/Azure/Linear 等） |

---

## 四、工作流程对比

### 4.1 ai-sdd-tools 完整流程（13 个阶段）

```
① init（初始化）
    ↓
② knowledge-init（知识库构建）
    ↓
③ mrd-generator（需求澄清 + MRD 生成）⚠️ 人工确认
    ↓
④ mrd-review（React+CoT 评审 → 生成 PRD）🔴 ≥8分
    ↓
⑤ tech-generate（技术方案生成，RAG 驱动）
    ↓
⑥ tech-review（架构评审）🔴 ≥8分 → Tech.lock.md
    ↓
⑦ task-planner（原子任务 DAG，含单测定义）
    ↓
⑧ task-executor（Sub Agent 并行 + TDD 强制三步）
   ├─ Step 1: 代码生成
   ├─ Step 2: 单测生成（红灯）
   └─ Step 3: 执行单测 + 上报 test_report.md
    ↓
⑧.5 task-verify（6项验收检查）🔴 PASSED
    ↓
⑨ e2e-generator（E2E 测试用例，commit 签名绑定）
    ↓
⑩ e2e-executor（执行 E2E + 覆盖率 + 上报 test_report.md）
   → e2e-summary（最终测试报告，含需求标记+git branch）
    ↓
⑪ git-diff-review（分支 diff 评审）
    ↓
⑫ pr-review（PR 评审建议）
    ↓
⑬ delivery-archive（交付归档 + 知识库回写）

独立触发:
  cause-review → cause-fix → task-planner（Bug Fix）
              └─ cause-feature → mrd-generator（新需求）
```

### 4.2 OpenSpec 流程（3~8 步）

```
core 路径（最快，3步）:
  /opsx:propose → /opsx:apply → /opsx:archive

expanded 路径（精细控制，6步）:
  /opsx:explore（可选）
  /opsx:new → /opsx:ff（或逐步 /opsx:continue）
  /opsx:apply → /opsx:verify（可选）→ /opsx:archive
```

### 4.3 spec-kit 流程（5~7 步）

```
specify init → /speckit.constitution（仅首次）
  → git checkout -b 功能分支
  → /speckit.specify → /speckit.clarify（可选）
  → /speckit.plan → /speckit.analyze（可选）
  → /speckit.tasks → /speckit.implement
```

### 4.4 工作流对比

| 维度 | ai-sdd-tools | OpenSpec | spec-kit |
|------|-------------|---------|---------|
| **最少步骤** | 7 步（init→mrd→prd→tech→task→exec→archive） | 3 步 | 5 步 |
| **完整步骤** | 13 个阶段 | 6~8 步 | 7~8 步 |
| **可跳过步骤** | 少（大多数为强制步骤） | 多（verify/sync 可选） | 部分（clarify/analyze 可选） |
| **阶段化程度** | 高（每阶段有明确入口/出口/门禁） | 低（流动，随时可修改任意产物） | 中（清晰有序，部分可选） |
| **适合场景** | 企业级、需要可追溯、AI 全程介入 | 个人/小团队、快速迭代、棕地项目 | 从零开始的新项目、规范优先 |

---

## 五、质量保障机制对比

| 质量维度 | ai-sdd-tools | OpenSpec | spec-kit |
|---------|-------------|---------|---------|
| **需求质量** | React+CoT 四角色自动评审，≥8分通过，最多 3 轮自动修订 | ❌ 无评审机制 | `speckit.checklist` 人工验证 + `[NEEDS CLARIFICATION]` 强制标注 |
| **技术设计质量** | React+CoT 架构评审，≥8分锁定，10 项维度评审 | `/opsx:verify` 三维验证（可选） | `/speckit.analyze` 审计（可选） |
| **代码质量** | `git-diff-review`（8维度） + `pr-review`（GitHub PR 级） | ❌ 无 | ❌ 无 |
| **单元测试** | ✅ **强制 TDD**：task-executor 强制三步流程，测试未通过不得标 success | ❌ 无 | ❌ 无 |
| **任务验收** | `task-verify` 6项检查（不信任执行器自报状态） | ❌ 无 | ❌ 无 |
| **E2E 测试** | `e2e-generator` + `e2e-executor`，commit 签名绑定，覆盖率采集 | ❌ 无 | ❌ 无 |
| **最终测试报告** | `test_report.md` 汇总单测+E2E + `final-test-report.md`（含需求ID+git branch） | ❌ 无 | ❌ 无 |
| **实现验证** | 集成在 task-verify（基于事实检查） | `/opsx:verify`（完整性/正确性/一致性） | `/speckit.analyze` |
| **问题复盘** | `cause-review`（5Why + 需求/设计回溯 + 转任务） | ❌ 无 | ❌ 无 |

**关键差异**：

> ai-sdd-tools 是三者中**唯一内建完整质量闭环**的工具：从需求评审（防止需求不清入场）→ 技术评审（防止设计缺陷入场）→ 强制 TDD（防止无测试代码）→ 任务验收（防止虚假完成）→ E2E 测试（端到端验证）→ 问题复盘（事后根因追溯）。

---

## 六、产物体系对比

### 6.1 ai-sdd-tools 产物体系

```
.aisdd/
├── Constitution.md                        ← 项目宪法（最高约束）
├── knowledges/                            ← 知识库（持久化，跨 session 复用）
│   ├── INDEX.yaml                         ← 全局索引（RAG 检索入口）
│   ├── business/（需求/领域/规则）
│   └── tech/（架构/接口/代码块）
├── workspaces/session_xxx/                ← 单次 Pipeline 产物
│   ├── mrd_draft.md                       ← MRD 草稿
│   ├── mrd_final.lock.md 🔒              ← 锁定 MRD（含需求 ID）
│   ├── prd.md                             ← 产品需求文档
│   ├── tech_design_final.lock.md 🔒      ← 锁定技术设计
│   ├── task_manifest.json                 ← 任务 DAG（含单测定义）
│   ├── test_report.md                     ← 单测+E2E 统一汇总报告 ⭐
│   ├── final-test-report.md               ← 最终测试报告（需求ID+git branch）⭐
│   ├── task_verify_report.md              ← 任务验收报告
│   └── e2e/
│       ├── {feature}.testcase.md          ← E2E 测试用例（commit 签名）
│       └── runs/{branch}/{timestamp}/     ← E2E 执行历史（多版本）
├── review/                                ← 复盘归档
│   ├── RETRO-{日期}-{slug}.md
│   └── tasks/（Bug Fix/Feature 子任务）
└── config.yaml
```

### 6.2 产物维度对比

| 产物类型 | ai-sdd-tools | OpenSpec | spec-kit |
|---------|-------------|---------|---------|
| **需求文档** | MRD（市场需求文档）+ PRD（产品需求文档），分层结构 | `proposal.md`（为什么+做什么） | `spec.md`（用户故事+验收标准） |
| **规范文件** | `prd.md`（详细功能规格） | `specs/domain/spec.md`（领域主规范） | `spec.md`（特性规范） |
| **增量变更** | 通过知识库增量更新（非 Delta 格式） | `changes/*/specs/*/spec.md`（Delta 格式，ADDED/MODIFIED/REMOVED）⭐ | 通过 Git 分支隔离 |
| **技术调研** | 独立 `tech-research` Skill 产出 | 包含在 `design.md` 中 | 独立 `research.md` |
| **技术方案** | `tech_design_final.lock.md`（含 API契约/DDL/时序图） | `design.md`（技术方案合并文档） | `plan.md`（架构决策） |
| **数据模型** | 包含在 `tech_design_final.lock.md` 中 | 包含在 `design.md` 中 | 独立 `data-model.md` |
| **API 契约** | 包含在 `tech_design_final.lock.md` 中 | 包含在 `specs/` 中 | 独立 `contracts/` 目录 |
| **任务清单** | `task_manifest.json`（结构化 JSON，含 test_generation 字段） | `tasks.md`（Markdown） | `tasks.md`（Markdown，含 `[P]` 并行标记） |
| **单测报告** | `test_report.md`（单测+E2E 汇总，含需求ID+branch） | ❌ 无 | ❌ 无 |
| **E2E 测试用例** | `{feature}.testcase.md`（commit 签名绑定） | ❌ 无 | ❌ 无 |
| **E2E 执行报告** | 独立报告 + 汇总到 `test_report.md` + `final-test-report.md` | ❌ 无 | ❌ 无 |
| **验收报告** | `task_verify_report.md` + `task_verify_state.json` | ❌ 无 | ❌ 无 |
| **复盘文档** | `RETRO-{date}-{slug}.md` + Bug Fix / Feature 子任务 | ❌ 无 | ❌ 无 |
| **知识库** | `knowledges/`（结构化，可 RAG 检索，跨 session 复用） | ❌ 无 | ❌ 无 |
| **宪法文档** | `Constitution.md`（六章，含技术/业务/工程规范） | ❌ 无 | `constitution.md`（开发原则） |
| **归档机制** | `delivery-archive` 回写知识库 + PR 创建 | `archive/` 目录（带时间戳快照） | 依赖 Git 历史 |

---

## 七、技术架构与集成对比

### 7.1 AI 工具集成

| AI 工具 | ai-sdd-tools | OpenSpec | spec-kit |
|--------|-------------|---------|---------|
| **Claude Code** | ✅ `.claude/skills/` | ✅ `.claude/commands/opsx/` | ✅ 完整支持 |
| **Cursor** | ✅ `.cursor/skills/` | ✅ `.cursor/commands/opsx/` | ✅ 支持 |
| **CatPaw** | ✅ `.catpaw/skills/` | ❌ | ❌ |
| **GitHub Copilot** | ⚠️ 未明确 | ✅ `.github/prompts/opsx/` | ✅⭐ 最深度（官方出品） |
| **Gemini CLI** | ❌ | ✅ `.gemini/commands/opsx/` | ✅ 支持 |
| **OpenAI Codex** | ❌ | ✅ `.codex/skills/` | ✅ 支持 |
| **Windsurf** | ❌ | ✅ | ✅ |
| **支持工具总数** | 3 | 25+ | 7+ |

### 7.2 集成机制

| 机制 | ai-sdd-tools | OpenSpec | spec-kit |
|------|-------------|---------|---------|
| **Skill 注入方式** | SKILL.md 文件（AI 工具读取后按指令执行） | SKILL.md 注入 + 斜杠命令两通道并存 | 斜杠命令提示词文件（`.prompt.md`） |
| **安装方式** | `ai-sdd init` 一键安装到 `.claude/` `.cursor/` `.catpaw/` | `openspec init --tools` 选择工具 | `specify init --ai` 选择工具 |
| **更新方式** | `ai-sdd update` | `openspec update` | 重新 `git pull` + `specify init` |
| **CI/CD 集成** | ❌ 无 | ⚠️ 有限 | ✅ CI Guard 扩展 |

---

## 八、目录结构对比

### ai-sdd-tools 安装后结构

```
项目根目录/
├── .claude/skills/                    ← Claude Code 自动识别
│   ├── init/SKILL.md
│   ├── constitution/SKILL.md          ← 项目宪法
│   ├── knowledge-init/SKILL.md        ← 知识库
│   ├── mrd-generator/SKILL.md         ← 需求澄清
│   ├── mrd-review/SKILL.md            ← 需求评审→PRD
│   ├── tech-generate/SKILL.md         ← 技术方案
│   ├── tech-review/SKILL.md           ← 技术评审
│   ├── task-planner/SKILL.md          ← 任务拆分（含单测定义）
│   ├── task-executor/SKILL.md         ← 并行执行（强制 TDD）
│   ├── task-verify/SKILL.md           ← 任务验收
│   ├── e2e-generator/SKILL.md         ← E2E 生成
│   ├── e2e-executor/SKILL.md          ← E2E 执行（含汇总报告）
│   ├── git-diff-review/SKILL.md       ← 代码评审
│   ├── pr-review/SKILL.md             ← PR 评审
│   ├── delivery-archive/SKILL.md      ← 交付归档
│   └── cause-review/SKILL.md          ← 问题复盘
├── .cursor/skills/                    ← Cursor 自动识别（同上结构）
├── .catpaw/skills/                    ← CatPaw 自动识别（同上结构）
└── .aisdd/                            ← 工作区（运行时产物）
```

### OpenSpec 安装后结构

```
项目根目录/
├── openspec/
│   ├── specs/domain/spec.md           ← 领域主规范
│   ├── changes/feature-name/          ← 进行中的变更（Delta 格式）
│   │   ├── proposal.md / design.md / tasks.md
│   │   └── specs/(Delta 规范)
│   └── schemas/                       ← 自定义工作流模式
└── .claude/commands/opsx/*.md         ← Claude Code 斜杠命令
```

### spec-kit 安装后结构

```
项目根目录/
├── constitution.md                    ← 项目宪法
├── specs/001-feature/
│   ├── spec.md / plan.md / research.md
│   ├── data-model.md / contracts/
│   └── tasks.md / quickstart.md
├── extensions/catalog.community.json  ← 40+ 社区扩展
└── .github/prompts/speckit.*.prompt.md ← Copilot 斜杠命令
```

---

## 九、适用场景对比

### 9.1 ai-sdd-tools 最适合的场景

1. **企业级开发**：需要需求→设计→代码全链路可追溯，每个阶段有文档产物和质量门禁
2. **强调代码质量**：需要强制 TDD、自动化测试报告、E2E 验收的团队
3. **AI 全程介入**：需要 AI Agent 负责需求澄清、技术评审、代码生成、测试执行的完整闭环
4. **知识积累场景**：有大量历史代码库，需要 AI 理解现有架构再进行开发
5. **问题复盘场景**：需要在生产事故后进行根因分析并转化为可执行任务
6. **中国互联网团队**：工具链针对中文环境和内部工具链（CatPaw）优化

### 9.2 OpenSpec 最适合的场景

1. **棕地项目**（已有大量存量代码）：Delta Spec 专为增量变更设计
2. **小团队快速迭代**（1~10人）：低仪式感，最快 3 步完成一个变更
3. **多工具混用场景**：需要同时支持 25+ AI 工具
4. **需要高灵活性**：随时修改任意阶段产物，Schema 自定义工作流
5. **并行开发场景**：Delta Spec 天然支持多变更并行不冲突

### 9.3 spec-kit 最适合的场景

1. **绿地项目**（从零开始的新项目）：完整的规范体系从第一天建立
2. **深度 GitHub 生态**：Copilot、Actions、Issues 等深度集成
3. **需要与项目管理工具集成**：Jira、Azure DevOps、Confluence、Linear
4. **团队级 AI 约束**：通过 Constitution 确保所有人的 AI 行为符合团队原则
5. **学术或企业规范环境**：需要完整文档深度（research.md / data-model.md / contracts/）

### 9.4 场景选型矩阵

| 场景 | ai-sdd-tools | OpenSpec | spec-kit |
|------|:-----------:|:--------:|:--------:|
| 企业级全链路交付 | ⭐⭐⭐⭐⭐ | ⭐⭐ | ⭐⭐⭐ |
| 个人/小团队快速开发 | ⭐⭐⭐ | ⭐⭐⭐⭐⭐ | ⭐⭐⭐⭐ |
| 棕地/存量项目 | ⭐⭐⭐（知识库支持） | ⭐⭐⭐⭐⭐ | ⭐⭐ |
| 绿地/新项目 | ⭐⭐⭐⭐ | ⭐⭐⭐⭐ | ⭐⭐⭐⭐⭐ |
| 强制测试质量保障 | ⭐⭐⭐⭐⭐ | ⭐ | ⭐ |
| 多 AI 工具兼容性 | ⭐⭐（3种工具） | ⭐⭐⭐⭐⭐ | ⭐⭐⭐⭐ |
| 第三方系统集成 | ⭐ | ⭐⭐ | ⭐⭐⭐⭐⭐ |
| 上手简单 | ⭐⭐⭐（步骤多） | ⭐⭐⭐⭐⭐ | ⭐⭐⭐⭐ |
| 问题复盘/根因分析 | ⭐⭐⭐⭐⭐ | ❌ | ❌ |
| 知识库积累复用 | ⭐⭐⭐⭐⭐ | ❌ | ❌ |

---

## 十、综合评分矩阵

| 评估维度 | 权重 | ai-sdd-tools | OpenSpec | spec-kit |
|---------|------|:---:|:---:|:---:|
| **需求管理能力** | 15% | 9.5 | 6.0 | 8.5 |
| **技术设计支持** | 15% | 9.0 | 7.5 | 8.0 |
| **测试质量保障** | 20% | 10.0 | 2.0 | 2.0 |
| **知识积累与复用** | 10% | 9.5 | 2.0 | 2.0 |
| **工作流灵活性** | 10% | 6.0 | 9.5 | 8.0 |
| **上手门槛（越低越好）** | 10% | 6.0 | 9.5 | 8.5 |
| **AI 工具兼容性** | 10% | 6.0 | 9.5 | 8.0 |
| **产物可追溯性** | 10% | 9.5 | 8.0 | 8.5 |
| **加权总分** | 100% | **8.6** | **6.6** | **6.3** |

> **说明**：分数反映各维度的适配程度，而非绝对好坏。评估需结合具体使用场景。

---

## 十一、选型建议

### 选择 ai-sdd-tools 的判断条件

- **满足 3 条及以上，推荐使用**：
  - [ ] 需要强制 TDD + 自动化测试报告作为交付门禁
  - [ ] 需要 AI 完成从需求澄清到代码交付的全流程闭环
  - [ ] 使用 Claude Code、Cursor 或 CatPaw 作为主要 AI 工具
  - [ ] 有较多历史代码库，需要 AI 理解现有架构
  - [ ] 需要生产问题的根因分析和可追溯的复盘文档
  - [ ] 团队需要统一的需求→技术→代码质量门禁标准

### 选择 OpenSpec 的判断条件

- **满足 3 条及以上，推荐使用**：
  - [ ] 项目以迭代已有功能为主（棕地场景）
  - [ ] 需要最快上手（5分钟内跑起来）、最低仪式感
  - [ ] 多名开发者并行做不同功能，需要规范文件不冲突
  - [ ] 同时使用多种 AI 工具（25+ 工具支持）
  - [ ] 不需要强制的测试或复盘机制

### 选择 spec-kit 的判断条件

- **满足 3 条及以上，推荐使用**：
  - [ ] 启动新项目，想从第一天建立正确的规范体系
  - [ ] 主要使用 GitHub Copilot
  - [ ] 需要与 Jira、Azure DevOps、Confluence 等工具集成
  - [ ] 重视技术文档深度（独立的 research.md / data-model.md / contracts/）
  - [ ] 学术或企业环境，需要规范化的可引用方法论

### 组合使用策略

三者并非互斥，可以根据场景组合：

| 组合场景 | 建议策略 |
|---------|---------|
| **企业级 + 多工具** | ai-sdd-tools（质量闭环）+ OpenSpec（多工具 Skill 注入） |
| **新项目 + 高质量** | spec-kit（规范体系建立）→ ai-sdd-tools（执行阶段接管） |
| **快速原型 + 后期规范化** | OpenSpec 快速启动 → ai-sdd-tools 正式开发阶段接管 |
| **完整企业级** | spec-kit 宪法 + ai-sdd-tools 执行流程 + OpenSpec Delta 机制管理增量 |

---

## 附录：三工具核心差异一览

```
ai-sdd-tools               OpenSpec                spec-kit
────────────────────────   ────────────────────   ────────────────────────
✅ 强制 TDD 内建           ❌ 无测试机制           ❌ 无测试机制
✅ 知识库 RAG 驱动         ❌ 无知识库             ❌ 无知识库
✅ 多角色 AI 评审打分       ❌ 无评审机制           ⚠️  人工 checklist
✅ 问题复盘/根因分析        ❌ 无                  ❌ 无
✅ E2E 生成+执行+覆盖率     ❌ 无                  ❌ 无
✅ 任务验收 6项检查         ❌ 无                  ❌ 无
✅ 全链路 13 阶段           ⚠️  3~8步              ⚠️  5~7步
❌ AI 工具兼容性有限         ✅ 25+ 工具            ✅ 7+ 工具
❌ 无工作流可视化           ✅ 本地 Dashboard       ❌ 无
❌ 无增量 Delta 机制         ✅ Delta Spec（核心创新）❌ 无
❌ 无第三方系统集成          ⚠️  有限               ✅ 40+ 社区扩展
```

---

*参考资料：*
- *ai-sdd-tools 本项目 README：[../readme.md](../readme.md)*
- *OpenSpec：https://github.com/Fission-AI/OpenSpec*
- *spec-kit：https://github.com/github/spec-kit*
- *OpenSpec vs spec-kit 详细对比：[./openspec-vs-speckit.md](./openspec-vs-speckit.md)*
