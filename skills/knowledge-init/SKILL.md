---
skillId: knowledge-init
name: 知识库生成与维护
version: 3.7.0
description: 建立项目的"大脑"。支持新项目(依赖用户输入)和旧项目(codebase+用户输入)两种模式构建知识库,生成带有元数据索引的三模知识库(Business + Tech + Engineering Manual),支持增量更新与全量重建。v3.6 将接口文档定为必产物:先出路由台账固定分母,再逐接口填充契约,最后由 validate 机器对账,缺口非零即判未完成。v3.7 把同类对账门禁扩到 Git 可用性(scope/降级留痕)、多语言知识树(翻译漂移)、检索(依赖图一跳 + parent 层级)与部署/排障手册,规则一律可被 knowledge-engine.js 验证。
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
  - .aisdd/knowledges/manual/project-overview.md
  - .aisdd/knowledges/manual/quickstart.md
  - .aisdd/knowledges/manual/contribution-guide.md
  - .aisdd/knowledges/manual/faq.md
  - .aisdd/knowledges/manual/external-integrations.md
  - .aisdd/knowledges/manual/repository-history.md
  - .aisdd/knowledges/manual/deployment.md
  - .aisdd/knowledges/manual/troubleshooting.md
  - .aisdd/knowledges/manual/adr/*.md
  - .aisdd/knowledges/tech/diagrams/*.md
  - .aisdd/knowledges/tech/entrypoints.md
  - .aisdd/knowledges/tech/contracts/route-ledger.md
  - .aisdd/knowledges/tech/contracts/*.md
  - .aisdd/knowledges/wiki_plan.yaml
  - .aisdd/knowledges/service-map.json
  - .aisdd/knowledges/visualizations/service-runtime-map.html
tags: [knowledge-base, indexing, documentation, rag, codebase-analysis, repo-wiki, engineering-manual]
---

# 知识库生成与维护 Skill

## 概述

知识库生成与维护 Skill 是整个 SDD/TDD 流程的**核心基础设施**。它负责从代码库、已有文档和用户输入中提取结构化知识,构建**三模知识库**(Business + Tech + Engineering Manual),为后续 PRD 生成、技术设计、任务规划等所有环节提供精准的上下文支撑。

> **核心理念**: 知识库是 AI Agent 理解项目的"长期记忆"。没有高质量的知识库,AI Agent 只能基于单次对话上下文工作,无法形成对项目的系统性理解。

### v3.0 核心升级

| 升级点 | v2.0 | v3.0 |
|--------|------|------|
| 知识库模式 | 双模 (Business + Tech) | **三模** (Business + Tech + Engineering Manual) |
| 架构分析 | 目录结构 + 依赖图 | 新增**宏观引用关系图谱**、**组件图**、**时序图**、**类图** |
| 工程手册 | ❌ 缺失 | ✅ 项目概述、快速开始、贡献指南、FAQ、外部集成视图 |
| 隐性知识 | ❌ 缺失 | ✅ ADR（架构决策记录）沉淀设计决策 |
| 文档模板 | 部分有模板 | ✅ **所有**文档类型均有标准 Markdown 模板 |
| 视角层次 | 细节视角为主 | **宏观视角 + 细节视角 + 工程手册**三层完整覆盖 |

### v3.1 升级（对齐 Qoder Repo Wiki 能力补齐）🆕

| 能力 | 说明 |
|------|------|
| 项目入口全景 | 新增 `tech/entrypoints.md`，补齐 HTTP 之外的 RPC/MQ/定时器/事件等入口盘点（Phase 3.7） |
| wiki_plan 预生成配置 | 支持 `.aisdd/knowledges/wiki_plan.yaml` 页面白名单/范围/提示（步骤 0.2） |
| kb-edit 人工干预 | 提供 modify/supplement/rewrite 三种人工干预命令（一致性保障 §4） |
| kb_card 摘要段 | 模块聚合文档增加 AI 快速加载摘要，降低下游 token 消耗 |
| 经验沉淀联动 | cause-review/test-feedback 知识沉淀段经 delivery-archive 自动汇入 FAQ |
| 检索加载策略 | 定义下游 Skill 的三档知识加载策略，规范 INDEX→聚合→切片路径 |

### v3.2 升级（可验证知识引擎底座）🆕

生成质量不能只依赖 Prompt 约定。`init` 会把零依赖工具安装为 `.aisdd/bin/knowledge-engine.js`，它不调用模型、不上传源码，也不会重写知识正文：

| 命令 | 产物/行为 | 用途 |
|------|-----------|------|
| `scan` | `.engine/manifest.json` | 记录源文件 SHA-256、轻量符号/入口事实、**逐文件 HTTP 路由（类级前缀已拼接、注释行已剔除）**与 Git HEAD；同时输出 `gitState`（`ok`/`no-commits`/`no-git`）；`--dry-run` 只把 JSON 打到 stdout、不写入 |
| `diff` | `.engine/impact-report.json` | 计算增删改文件、**端点/签名级事实变更 `factChanges`**（`ROUTE …`/`ENTRY …`/`symbol …` 的 added/removed）与受影响知识页（`source_files` 支持精确路径/目录前缀/glob，附 `matchedBy` 依据）；端点有增删时置 `requiresLedgerUpdate: true` |
| `validate` | 进程退出码 + JSON 报告（无效即 `exit=2`） | 校验 frontmatter、来源文件、相对链接、Mermaid fence、明显私钥，**对账接口完整性**：静态路由数 ↔ 台账行数 ↔ 契约小节数 ↔ `source_files` 覆盖；**对账 Git 状态**：`gitState != ok` 时 `repository-history` 页不得 `active` 且 `git_state` 必须与实测一致；**对账翻译漂移**：语言页 `source_document`/`translation_status`/`###` 小节数/契约 `entry_count` ↔ 主树，`uuid` 全库唯一（见一致性保障 §5）；**对账运维手册**：命中 §6.8 部署证据分母却无 `manual.deployment.topology` 页、或证据文件未被 `source_files` 逐个穷举 → error；命中 §6.9 触发条件（路由 > 0 / service-map 有流程 / FAQ 有 `### 🧠`）却无 `manual.troubleshooting` 页 → error。报告中的 `deployment` 段给出 `evidenceFiles`/`byKind`/`uncoveredEvidenceFiles`/`troubleshootingRequired` |
| `cards` | `.engine/cards.json` | 将模块文档 `kb_card` 固化为独立、带哈希证据的知识卡 |
| `embed` | `.engine/embeddings.json` | 以显式配置的 OpenAI-compatible Provider 为已确认卡片建立语义向量；默认关闭且不发送完整源码 |
| `search --query` | JSON 证据结果 | 路径、符号、入口、依赖、知识卡五路本地检索，并对命中种子做**依赖图一跳扩展**（输出 `related`，带 `from`/`via` 依据）；无外部 embedding 依赖 |
| `language-init --language` | `knowledges/{lang}/**` | 从主语言树复制出**待翻译**语言树，注入 `content_language` / `translation_status: pending` / `source_document` / 带语言后缀的 `uuid`；不翻译正文 |
| `export` | `knowledges/export.html` | 单文件离线 Wiki，用于交接与对外交付 |
| `hook` | `.git/hooks/pre-commit` | 安装非破坏式提交前 `validate`（`--force` 覆盖）；非 Git 目录直接拒绝 |
| `update --dry-run` | 更新计划 | 聚合上述检查；安全模式下只输出计划，不改知识正文 |

```bash
node .aisdd/bin/knowledge-engine.js update . --dry-run
node .aisdd/bin/knowledge-engine.js validate .
```

> 提交或 PR 中优先运行 `diff` + `validate`；人工确认受影响知识页后再由 Agent 撰写正文并重新 `scan`/`cards`。不得在 Git hook 中静默改写业务知识。

### v3.3 升级（轻量服务定位与运行地图）🆕

复杂项目需要全局图谱；但简单 Web 服务更需要先回答：**它属于哪个 App、只负责什么、不负责什么、从哪里被调用、完成后把什么交给谁**。因此在现有三模文档之外增加轻量服务视图：

1. 运行 `profile`，从代码中识别 HTTP / RPC / MQ producer / MQ consumer / 定时任务入口，生成 `.aisdd/knowledges/service-map.json` 草稿；
2. Agent 或负责人补充服务所属应用、领域边界、上游/下游与每条流程的本地处理步骤；不确定信息保持 `status: discovered`；
3. 对已核实流程设为 `status: confirmed` 并附源码证据；
4. 运行 `render`，产出可离线浏览的 `visualizations/service-runtime-map.html`。

```bash
node .aisdd/bin/knowledge-engine.js scan .
node .aisdd/bin/knowledge-engine.js profile .
# 审阅 service-map.json，补充跨服务契约和流程步骤
node .aisdd/bin/knowledge-engine.js render .
```

**简单服务最小知识集**（优先生成，不因规模小而跳过）：

| 内容 | 回答的问题 | 事实来源 |
|------|------------|----------|
| 服务定位 | 属于哪个 App/网站，面向谁，边界是什么 | 用户/负责人确认 |
| 负责与不负责 | 服务的核心能力、明确不承载的责任 | 用户确认 + 模块代码 |
| 入口目录 | HTTP、RPC、MQ、定时任务如何进入服务 | 扫描事实 + 源码行证据 |
| 运行链路 | 每个入口依次调用什么、产出什么、交给谁 | 源码证据 + 人工确认 |
| 外部契约 | 上游输入、下游 HTTP/RPC/MQ/存储依赖 | 配置/客户端/消息代码 + 人工确认 |

**禁止臆造跨服务链路**：扫描只能确定入口和局部调用线索；服务名、业务归属、跨服务语义以及异步消费闭环必须由负责人或已有契约确认。HTML 对 `discovered` 与 `confirmed` 使用不同状态，供新人区分“代码发现”与“已验证事实”。

### v3.4 升级（Agent 自动收尾，不把命令交给用户）🆕

**强制规则**：Agent 生成或更新任意知识 Markdown 后，必须自行执行下列收尾流程；不得只在回复中列出命令让用户手动执行。只有以下情形允许暂停并请求用户输入：`service-map.json` 中无法从源码或已有契约确定的服务归属/跨服务语义，或 `validate` 发现 Agent 无法安全修复的错误。

```bash
# 0. 前置：由 Agent 在分析开始时执行；缺失工具时提示先 ai-sdd init
node .aisdd/bin/knowledge-engine.js scan .

# 1. Agent 已生成/更新 Markdown 后：先校验；有可修复错误则修复并重试
node .aisdd/bin/knowledge-engine.js validate .

# 2. 服务视图：不存在则生成草稿，Agent 补充可证实内容；不得覆盖已有人工确认
test -f .aisdd/knowledges/service-map.json || node .aisdd/bin/knowledge-engine.js profile .

# 3. 生成最终派生产物和新的证据基线
node .aisdd/bin/knowledge-engine.js scan .
node .aisdd/bin/knowledge-engine.js cards .
node .aisdd/bin/knowledge-engine.js render .
node .aisdd/bin/knowledge-engine.js export .
```

**失败处理**：

- `validate` 非零：Agent 必须读取 JSON 错误、修复自己生成的 frontmatter/链接/Mermaid 后重试；不得提交无效知识库。
- `validate` 报接口缺口（`contract` 类错误）：Agent 必须补齐台账与逐接口契约；确实无法从源码确定的参数/响应，只允许在台账该行写 `待补:<原因>` 并把该页 `status` 设为 `stale`，**不得**宣告知识库完成。
- `profile` 仅产生 `discovered` 流程：Agent 应继续从 Controller、RPC client、MQ producer/consumer、定时任务和既有契约补充本服务步骤；仍无法确认的必须保留 `discovered`，并在最终报告列为待确认项。
- `cards`、`render`、`export` 失败：Agent 必须在最终报告中说明具体命令、错误和未生成产物，不能宣称知识库已完成。
- `embed` 不是默认收尾步骤；只有用户明确同意配置 Provider 后才执行，且不得泄露密钥。

### v3.5 升级（Git 演进事实与本地知识库边界）🆕

Git 不是附录，而是理解项目演进、当前工作线和发布节点的基础事实。每次初始化或增量更新，Agent 必须从当前本地仓库读取并生成/更新 `manual/repository-history.md`，至少包括：

- 当前 HEAD、当前分支、远程仓库名称（凭据必须脱敏）、指向 HEAD 的 tag；
- 本地分支清单与最近提交（默认最近 20 条：SHA、日期、作者、主题）；
- 从提交事实可证实的模块演进和版本节点；不能从提交标题可靠推断的业务原因必须标记“待确认”；
- 当前工作区是否有未提交变更。未提交变更只标记状态，禁止纳入历史结论或由 Agent 自动提交。

Git 上下文可用性必须先按**步骤 0.3** 预检；`git_state != ok` 时这一页仍是必产物，但只能记录到文件层面事实并把 `status` 设为 `stale`，不得把"读不到"写成"项目无历史"。

`scan` 的 manifest 同时保存上述 Git 基线、Git 可用性判定（`gitState`）与有效 `wiki_plan.scope`，`update` 会写入本地 `update-record.json`，用于解释本次扫描、校验及影响范围。Git 元数据是证据，不等同于运行验证。

**本地生命周期规则**：`.aisdd/` 默认是**本地生成物**——`init` 在目标为 Git 仓库时把 `.aisdd/` 写入 `.gitignore`。Agent 不得执行 `git add .aisdd`、不得要求用户提交知识库产物、不得把本地 `.aisdd` 变更当作业务代码变更。

**团队共享（对标 Repo Wiki 的"提交 `.qoder/repowiki` 目录"模型）**：需要把知识库交给团队时，只有以下三条路径，且必须由用户显式选择其一，Agent 不得自行决定：

| 路径 | 做法 | 必须排除 |
|------|------|---------|
| ① 显式纳入本仓 Git | 由用户修改 `.gitignore`：把忽略项从 `.aisdd/` 收窄，提交 `.aisdd/knowledges/` 正文与 `wiki_plan.yaml` | `.aisdd/knowledges/.engine/`（含全项目路径与符号事实）、`.aisdd/workspaces/`（临时产物）、`.aisdd/bin/`（可由 `init` 重装） |
| ② 独立文档仓库 | 把 `.aisdd/knowledges/` 正文同步到团队文档仓 | 同上 |
| ③ 导出物交付 | `knowledge-engine.js export` 生成单文件 `export.html` 用于交接与对外交付 | — |

纳入 Git 后，仓库里的 Markdown 就是事实来源之一：同事直接编辑知识页后执行 `kb-update`，Agent 必须以文件内容为准刷新派生产物（`scan` → `validate` → `cards` → `export`）并保留 `KB-HUMAN-*` 人工段——这对应 Repo Wiki 的"Git 目录同步（Sync）"。

**运行流程状态**：只可使用 `discovered`（代码发现）、`partial`（部分确认）、`code_confirmed`（每个节点均有源码/契约证据）和 `runtime_verified`（另有测试、联调或运行证据）。旧的 `confirmed` 仅为兼容字段；只要任一节点缺少 evidence 或写有“待确认/待联调”，HTML 必须渲染为“部分确认”，不能渲染为已验证。

### v3.6 升级（接口文档为必产物，机器对账缺口）🆕

实际使用中发现：接口文档是知识库最基础的事实，但旧版本只要求"解析所有 Controller"，没有分母、没有对账，导致 agent 交出一页"按域分组目录"就通过验收。v3.6 把这条补成硬门禁：

| 变更 | 位置 | 效果 |
|------|------|------|
| 路由台账 `tech/contracts/route-ledger.md` | Phase 3.3.1 | 先固定分母：每条路由一行，含类级前缀拼接后的完整路径与 `文件:行号` |
| 逐接口契约 + 固定标题格式 | Phase 3.3.2 | 小节标题固定 `### {METHOD} {path} - {标题}`，供机器解析计数；禁止汇总页顶替契约页 |
| 完整性自检留痕 | Phase 3.3.3 | 必须写 `KB-CONTRACT-CHECK` 状态行；缺口非零即 `status: stale`，不得宣告完成 |
| `source_files` 精确穷举 | Phase 3.3.2 + 元数据规范 | 通配符会让 `diff` 永不命中，接口页冻结在首次快照；现要求逐文件精确路径覆盖全部 Controller |
| 引擎对账 | `knowledge-engine.js validate` | 台账数 vs 契约条目数 vs 入口文件覆盖度不一致 → error 非零退出，收尾流程无法假装通过 |
| 入口识别扩展 | `knowledge-engine.js scan` | 补 `value=`/`path=`/裸注解、类级前缀、RabbitMQ/RocketMQ/gRPC/Dubbo/EventListener、Express/FastAPI/Gin 路由 |

### v3.7 升级（对账门禁扩到 Git、多语言、检索与运维手册）🆕

v3.6 之后继续按"缺口清单 → 按验收重跑代价合批"修复，原则不变：**每条规则都必须被引擎验证，纯原则句会被 agent 跳过**。

| 变更 | 位置 | 效果 |
|------|------|------|
| `scope.exclude` 解析修复 | 步骤 0.2 + `readScope` | 排除项读不到时会静默"没排掉"；现按 YAML 列表（内联 `[a, b]` 与块式 `- a`）解析，`manifest.scope` 原样回显配置的规则，配错可当场核对 |
| 扫描范围补齐 | 步骤 0.2 + `walk` | `.md`/`.rst`/`.txt`/`.adoc` 与配置、构建、多语言源码进入证据池，`source_files` 可直接引用 `README.md`、`docs/design.md`；既有文档不再"看不见" |
| 知识库版本控制口径自洽 | 步骤 0.3 + 本地生命周期 | 删除"知识库纳入版本控制"与"`init` 把 `.aisdd/` 写进 `.gitignore`"两处互相矛盾的表述，只保留三条团队共享路径 |
| `scope` 支持 .gitignore 语义子集 | 步骤 0.2 | 裸名任意层级、结尾 `/` 仅目录、开头 `/` 或中间 `/` 锚定、`**` 跨段、`!` 反向豁免；不支持 `{a,b}`/字符类/转义，写错会静默不生效 |
| diff 到事实级 | 增量映射 + `diff` | 输出 `factChanges`（`ROUTE {METHOD} {path}`、`{KIND} {value}`、`{kind} {name}`）与 `requiresLedgerUpdate`，新增/删除接口能否被机器看见，不再只看文件哈希 |
| Git 可用性三态预检 | 步骤 0.3 + `validate` | `ok`/`no-commits`/`no-git` 实测写入 `manifest.gitState`；页里 `git_state` 与实测不符、非 ok 却 `status: active` → error，缺页 → warning |
| 多语言知识树闭环 | 一致性保障 §5 + `language-init` | 语言页强制注入 `content_language`/`translation_status`/`source_document` 与 `status: stale`、uuid 追加语言后缀；`validate` 对账溯源、小节数、契约 `entry_count` 与条目集合，`uuid` 全库唯一 |
| `search` 依赖图一跳 | 检索加载策略 | `related` 给出 `direction(imports|imported-by)`/`via`/`from`，改一个文件能捞出反向依赖；只按导入末段唯一命中建边，噪声不进结果 |
| `parent` 页面层级语义 | 步骤 0.2 + `validate` | `parent` 写父页标题，自指、指向不存在标题、成环 → error；INDEX.md 按 `index_version`/`project_name`/`last_updated` 校验，不再被当成知识页报缺字段 |
| 部署与排障手册对账 | Phase 6.8 / 6.9 + `validate` | 命中部署证据分母（镜像/编排/Helm/K8s/CI/PaaS/IaC，`Makefile` 除外）却无部署页、或 `source_files` 漏列证据文件 → error；路由 > 0 / 有流程 / FAQ 有 `### 🧠` 时缺排障手册 → error |
| Issue 流转口径入贡献指南 | Phase 6.3 | 从 `.github/ISSUE_TEMPLATE/*` 等提取模板，无模板时给建议口径并标 `confidence: low` |

### 三模知识库结构

```
.aisdd/knowledges/
├── INDEX.md                    # 全局索引(入口，含类型+模块双维度)
├── wiki_plan.yaml              # 🆕 预生成配置(页面白名单/扫描范围/生成提示)
├── business/                   # 📚 业务知识库
│   ├── glossary.md             #   业务术语表（大表，按域拆分可放 domains/）
│   ├── capabilities.md         #   业务能力清单
│   ├── domain-model.md         #   领域模型(ER图+状态机)
│   ├── rules-config.md         #   业务规则配置
│   ├── requirements/           #   需求文档归档
│   └── domains/                # 🆕 按业务域拆分（术语/规则过多时使用）
│       └── order.md            #   订单域聚合知识
├── tech/                       # 🔧 技术知识库
│   ├── fingerprint.md          #   技术指纹
│   ├── entrypoints.md          #   🆕 项目入口全景(HTTP/RPC/MQ/定时器/事件)
│   ├── architecture/           #   架构文档（SSOT：架构分层只在此定义）
│   │   ├── overview.md         #     架构概览
│   │   └── adr-*.md            #     架构决策记录(旧项目时在 manual/adr/)
│   ├── diagrams/               #   🆕 可视化图谱
│   │   ├── component-diagram.md  #   组件图
│   │   ├── sequence-diagrams.md  #   核心流程时序图
│   │   ├── class-diagram.md      #   核心类图
│   │   ├── er-diagram.md         #   🆕 ER 图（领域模型配套）
│   │   └── reference-graph.md   #   模块引用关系图
│   ├── dependency-graph.md     #   依赖关系图
│   ├── code_blocks/            #   模块功能清单
│   ├── modules/                # 🆕 按模块聚合文档（推荐主检索入口）
│   │   └── order.md            #   订单模块：功能+API+类+流程图聚合
│   ├── contracts/              #   ⭐ API 契约（必产物）
│   │   ├── route-ledger.md     #     🆕 路由台账（分母，每条路由一行）
│   │   └── {domain}.md         #     逐接口契约（条目>60 时按域拆分）
│   ├── patterns.md             #   代码模式与规范
│   └── tests/                  #   测试覆盖报告
└── manual/                     # 🆕 📖 工程使用手册（人读，AI 检索默认跳过）
    ├── project-overview.md     #   项目概述(项目简介+技术栈+架构速览)
    ├── quickstart.md           #   快速开始(环境搭建+启动步骤+示例)
    ├── contribution-guide.md   #   贡献指南(分支规范+提交规范+PR流程+Issue 流转)
    ├── faq.md                  #   FAQ & 最佳实践
    ├── repository-history.md   #   🆕 仓库演进历史(Git 基线，必产物)
    ├── deployment.md           #   🆕 部署与运行拓扑(有部署证据即必产物)
    ├── troubleshooting.md      #   🆕 故障排查手册(有入口/依赖即必产物)
    ├── external-integrations.md #  外部系统集成视图
    └── adr/                    #   架构决策记录
        └── ADR-001-*.md
```

## 执行前置检查

### 步骤 0: 环境检测

在执行任何知识库操作前,必须先检查项目环境:

```mermaid
flowchart TD
    A[开始执行 knowledge-init] --> B{.aisdd/ 目录存在?}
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

#### 0.1 扫描范围与成本控制（排除路径 + 文件上限）⭐

> 对齐 Qoder Repo Wiki 的成本控制能力。大型项目必须限制扫描范围，避免全量扫描导致 token 与耗时失控。

```yaml
引擎内置排除目录（`DEFAULT_IGNORES`，目录名在遍历时直接剪枝，优先于 `scope.include`）:
  - .git/  .aisdd/  node_modules/  dist/  build/  target/  coverage/
  - .next/ .venv/ venv/ __pycache__/ .idea/ .vscode/ vendor/
  - Agent 侧目录: .claude/ .codex/ .cursor/ .qoder/ .catpaw/
  另：命中敏感路径规则（`.env*`、含 secret/credential/private_key/id_rsa 的路径）的文件一律不读、不写入知识库
  ⚠️ 生成代码目录（proto-gen/、openapi-gen/）需要自行在 `scope.exclude` 里显式写，引擎不猜

扫描上限（Agent 侧成本自查，**设计上不做成引擎门禁**）:
  文件总数上限: 10000        # 参考阈值：超限先向用户报告规模并建议收窄 scope，由用户决定是否继续
  单文件字节上限: 1048576    # 引擎实测：超过 1 MiB 的文本文件不进入证据池（walk 静默跳过）
  单目录最大文件数: 2000     # 参考阈值，同上
  扫描超时: 按项目规模设阈值  # 引擎无超时概念，阈值由 Agent 侧控制

  为什么阈值只作提示：合理上限随项目规模/技术栈差异极大（单体仓库 vs 多模块容器目录），
  把它写成 `validate` 的 error 会让大项目首次初始化直接判失败，也会把"范围是否合适"
  这个只有用户能回答的问题伪装成机器结论。引擎负责让范围**可配置**（`scope`）且结果**可核对**
  （`manifest.files.length` / `manifest.scope`），Agent 负责把成本摊开给用户看。

聚焦策略（大型项目）:
  优先扫描: src/、app/、internal/、domain/、controller/、service/
  可选聚焦: 在 `.aisdd/knowledges/wiki_plan.yaml` 的 `scope.include/exclude` 里收窄（唯一被引擎读取的配置，见步骤 0.2）
```

**执行规则**：
- 命中排除目录的文件一律跳过，不计数、不生成条目（引擎 `DEFAULT_IGNORES` 已内置在目录遍历阶段剪枝，优先于 `scope.include`）
- 超过参考阈值 → **先报告再动作**：给出 `manifest.files.length`、Top 目录占比与预估 token 成本，建议用户收窄 `scope.include`/`scope.exclude`；未经用户确认不得自行截断扫描结果，也不得因为"文件多"就省略接口/模块页
- 全量扫描必须输出"扫描范围摘要"（扫描目录数、文件数、排除数），供用户确认成本；`manifest.files.length` 与 `manifest.scope` 即机器可核对的来源

**证据来源类型（引擎 `scan` 实际采集范围）**：代码文件 + **项目既有文档**（`*.md`/`*.rst`/`*.txt`/`*.adoc`）+ 配置与构建文件（`*.yaml`/`*.toml`/`*.properties`/`*.xml`/`Dockerfile`/`Makefile`/`Jenkinsfile` 等）。因此 `source_files` 可以直接引用 `README.md`、`docs/design.md`、`pom.xml`——它们是被追踪的证据，`validate` 不会把这类引用判为"路径不存在"。**既有文档必须读**：概述、术语、历史决策、外部集成大量事实只存在于文档里，只扫代码会丢掉这部分。

**路由/入口静态识别覆盖**（未列出的栈：文件仍进证据层，但静态路由为 0，见 3.3.1 的 `denominator: manual`）：

| 栈 | 识别写法 |
|----|---------|
| Java / Kotlin | 类级 `@RequestMapping` 前缀 + `@Get/Post/Put/Delete/PatchMapping`；支持 `value=`/`path=`/数组/裸注解 |
| JS / TS / Python | `app\|router\|api\|bp\|blueprint.get(...)`、Nest `@Get('x')`、FastAPI |
| Go | `xxx.GET("/path")`（Gin 等） |
| Rust | `#[get("...")]` |
| PHP | `Route::get('...')`（Laravel） |

#### 0.2 wiki_plan 预生成配置检查 🆕

> 对齐 Qoder Repo Wiki 的 `wiki_plan.yaml` 能力：让用户在生成前声明"要哪些页面、扫哪些范围、有什么提示"。

```yaml
检查路径: .aisdd/knowledges/wiki_plan.yaml
不存在 → 走默认全量生成（当前行为不变）
存在 → 读取并遵循以下字段:
  - repowiki.template: `architecture`（默认技术架构）或 `product_requirement`（业务需求视角）
  - repowiki.notes: 注入 Phase 2/3 生成提示（如"文档面向新工程师"）
  - repowiki.documents: 页面白名单，严格按列表生成对应文档；每页可设 `parent` 与 `hints`
  - knowledgecard.notes: 注入卡片拆分/摘要侧重点，不改变 Markdown 的事实边界
  - scope.include/exclude: 引擎 `readScope` 读取的**唯一**范围配置（`.aisdd/config.yaml` 的 `knowledge_include/exclude` 从未被引擎实现，范围一律写在这里），与 0.1 的内置排除目录叠加
  - hints: 每页面的额外写作提示
```

**wiki_plan.yaml 模板**:

```yaml
# .aisdd/knowledges/wiki_plan.yaml（可选，缺失则全量生成）
version: 1
repowiki:
  template: architecture       # architecture / product_requirement
  notes:
    - text: "文档应聚焦业务流程而非代码细节，面向新入职工程师"
      author: "{用户名}"
  documents:                   # 页面白名单（提供后严格按列表生成）
    - title: "系统架构总览"
      goal: "描述整体架构、核心模块及其交互"
      parent: ""
      hints: ""
    - title: "退款模块"
      goal: "描述退款模块的功能、API 与状态流转"
      parent: "系统架构总览"
knowledgecard:
  notes:
    - text: "聚焦退款链路的状态机、幂等与外部依赖"
scope:                        # 扫描范围（与 0.1 合并），语法见下方"scope 语法"
  include: ["src/**"]         # 为空表示全部
  exclude: ["**/test/**", "target/", "!src/main/test"]
```

**scope 语法（`.gitignore` 语义子集，由引擎 `readScope` + `isInScope` 实现）**：

| 写法 | 匹配范围 | 说明 |
|------|---------|------|
| `build` | 任意层级的 `build` 目录及其内容，以及任意层级名为 `build` 的文件 | 不含 `/` 的模式按**名字**匹配（gitignore 同款），不是只匹配根目录 |
| `target/` | 同上，但只匹配目录（目录内容随目录一起排除） | 结尾 `/` 表示"仅目录"，不会误伤同名文件 |
| `/dist` | 只匹配**仓库根**下的 `dist` | 开头 `/` 锚定到 `wiki_plan.yaml` 所在的项目根 |
| `src/test` | 只匹配根下的 `src/test` 路径 | 模式中间含 `/` 即锚定，不匹配 `a/src/test` |
| `**/test/**`、`a/**/b` | 跨层级 | `**` 可匹配零个或多个路径段，`a/**/b` 同时匹配 `a/b` |
| `src/**` | `src` 目录本身与其下所有内容 | |
| `*.min.js`、`?cfg.yaml` | 单层通配 | `*` 不跨 `/`，`?` 单字符 |
| `!src/main/test/` | 反向豁免 | exclude 按列表顺序**最后命中的规则生效**，`!` 把前面规则排除掉的路径重新纳入 |

**不支持（写了不报错但也不会展开，必须人工改写为显式路径）**：`{a,b}` 花括号展开、字符类 `[0-9]`、转义 `\*`、`:glob`/`:exclude` 等前缀修饰、`**` 出现在模式中间以外的锚定含义变化。

**include 与 exclude 的组合规则**：
- `include` 为空 → 全项目为候选集；非空 → 文件必须命中至少一条 include 规则（`include` 里的 `!` 前缀没有意义，排除请用 `exclude`）
- `exclude` 逐条按顺序求值，最后命中项决定最终状态（命中 `!` 规则 = 保留）
- 0.1 的默认排除目录（`node_modules/`、`.git/`、`target/` 等）**优先于 include**：include 无法把默认排除目录重新拉回扫描范围，需要扫描这类目录时必须改用其他路径或调整目录结构
- 目录级规则对整棵子树生效（命中目录即视为命中其下所有文件），无需为每个子目录逐条写路径
- 引擎仍会遍历被排除的目录（只在结果集里剔除），因此超大仓库要靠 `include` 收窄，而不是只靠 `exclude`
- 与 Git 同款限制：父目录被整条排除后，`!` 想重新纳入其下的单个文件不可靠，请改为精确的 `include`

**documents 标题到知识库路径的映射规则**:

| 标题匹配（模糊） | 默认生成路径 | 文档类型 |
|-----------------|-------------|----------|
| 架构 / overview / architecture | `tech/architecture/overview.md` | `tech.architecture.overview` |
| 入口 / entrypoint | `tech/entrypoints.md` | `tech.entrypoint.catalog` |
| 术语 / glossary | `business/glossary.md` | `business.glossary` |
| 领域 / domain | `business/domain-model.md` | `business.domain.model` |
| API / 契约 / contract | `tech/contracts/` | `tech.api.contract` |
| 快速开始 / quickstart | `manual/quickstart.md` | `manual.quickstart` |
| 其他（模块名等） | `tech/modules/{slug}.md` | `tech.module.aggregate` |

**规则**：
- `documents` 非空时，只生成白名单页面 + INDEX.md（仍必须保证 SSOT 完整性）
- **白名单不能排除必产物**：项目存在 HTTP/RPC 入口时，`tech/contracts/route-ledger.md` 与逐接口契约页始终生成，即使白名单没有对应标题（接口文档是下游 PRD/技术设计/任务拆解判断影响面的基础事实）
- 增量更新同样遵循白名单：新增文件命中的模块不在白名单 → 不生成新条目，仅在变更日志记录
- `notes` 作为生成提示注入每次 LLM 生成调用

**`documents[].parent` 语义（页面层级）**：
- `parent` 写的是**父页标题**（不是路径）；生成的子页必须把该标题原样写进 frontmatter `parent` 字段，主页面不写 `parent`
- `parent` 只表达"归属/导航"层级，**不表达依赖方向**（依赖关系走 `tech/dependency-graph.md` 与 manifest 的 imports），也不改变 SSOT 归属
- 层级必须可解析：`parent` 指向的标题在知识库里存在、不得自指、不得成环（`validate` 机器校验，违反即 error 并 `exit=2`）
- INDEX.md 按 `parent` 渲染缩进层级：顶层页平铺，子页缩进排在父页之后；同一父页下的子页按标题排序
- 未出现在白名单里的父标题视为错误配置，不允许"隐式目录页"

#### 0.3 Git 仓库状态预检与降级留痕 🆕

> `manual/repository-history.md` 是每次必产物，但目标目录可能不是 Git 仓库（解压的源码包、只读镜像、SVN 迁移中的目录），或仓库尚无任何提交。没有预检时，Agent 会在 `git log` 上失败后静默跳过整页，或把"读不到"写成"项目无历史"。

**预检在生成/更新任何知识页之前执行**，并把结果写进 `repository-history.md`：

```bash
git --version                                        # 命令不可用 → git_state: no-git
git -C <root> rev-parse --is-inside-work-tree        # 非 true   → git_state: no-git
git -C <root> rev-parse HEAD                         # 失败     → git_state: no-commits
```

引擎把同一判定落进产物，供机器对账（不要只信 Agent 自述）：`scan` 的 `manifest.gitState`、`validate` 输出的 `gitState`。

| git_state | 含义 | 可采集 | 不可采集 |
|-----------|------|--------|---------|
| `ok` | 仓库可用且有 HEAD | HEAD/分支/tag/远程/最近提交/工作区脏状态 | — |
| `no-commits` | 是 Git 仓库但零提交 | 分支清单（空）、远程配置、工作区文件状态 | HEAD、提交历史、tag、演进结论 |
| `no-git` | 非 Git 工作树或 git 命令不可用 | 仅目录内的文件事实 | 全部 Git 演进事实 |

**降级规则（三种状态统一）**：
- `repository-history.md` **仍必须生成**，frontmatter 写 `git_state: {ok|no-commits|no-git}`；`git_state != ok` 时 `status` 只能是 `stale`，并在正文"缺口清单"逐条写明缺哪些事实、恢复条件（例：`完成首次提交后重跑 knowledge-engine.js scan`）。
- 禁止用空表、"暂无"或目录结构推测冒充提交历史；"读不到"与"没有"是两种结论，只有前者可以出现在这一页。
- `no-git` / `no-commits` 时**不得执行** `knowledge-engine.js hook`（引擎会拒绝安装 pre-commit），也不得宣称已接入提交钩子；增量更新改为依赖 `manifest.json` 的文件指纹比对（`diff` 无需 Git 也可运行，但 `update-record.json` 的 `gitHead` 为 `null`）。
- 涉及"版本节点/发布节奏/热点模块演进"的结论（Phase 1 技术指纹、ADR 时间线、FAQ 历史归因）在 `git_state != ok` 时一律标注"缺乏提交证据，仅文件层面结论"。

**自检留痕**（与 `KB-CONTRACT-CHECK` 同规则：缺口非零即不得宣告完成）：`repository-history.md` 结尾必须写入状态块，`validate` 会在 `manifest.gitState` 与该页 `status`/`git_state` 矛盾时输出 error 并非零退出。

```markdown
<!-- KB-GIT-CHECK -->
git_state: ok | no-commits | no-git
collectable: {HEAD, branch, tags, remotes, recentCommits, worktree} | 子集
missing: {无} | {缺失事实，逗号分隔}
status: active | stale          # git_state != ok 时必须为 stale
```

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
    D --> D6[🆕 可视化图谱生成]

    D6 --> D6a[组件图]
    D6 --> D6b[核心流程时序图]
    D6 --> D6c[核心类图]
    D6 --> D6d[宏观引用关系图]
    
    D7[🆕 入口全景盘点: HTTP/RPC/MQ/定时器/事件]
    
    D1 & D2 & D3 & D4 & D5 & D6a & D6b & D6c & D6d & D7 --> E[Phase 4: 用户验证与补充]
    E --> E1[展示生成的知识库摘要]
    E --> E2[请求用户确认/修正]
    E --> E3[合并用户补充信息]
    
    E1 & E2 & E3 --> F[Phase 5: 索引构建与持久化]
    F --> F1[生成完整 INDEX.md]
    F --> F2[写入所有知识文档]
    F --> F3[输出构建报告]

    F1 & F2 & F3 --> W[🆕 Phase 6: 工程使用手册生成]
    W --> W1[项目概述 project-overview.md]
    W --> W2[快速开始 quickstart.md]
    W --> W3[贡献指南 contribution-guide.md]
    W --> W4[FAQ & 最佳实践 faq.md]
    W --> W5[外部集成视图 external-integrations.md]
    W --> W6[架构决策记录 adr/*.md]
    
    W1 & W2 & W3 & W4 & W5 & W6 --> G[✅ 知识库构建完成]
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

##### 3.3 API 契约文档生成（必产物 ⭐ 不允许缺省）

> **接口文档是知识库的基础事实**：没有逐接口契约，PRD/技术设计/任务拆解都无从判断改动影响面。本节产物为**强制项**——任何模式（新项目/旧项目）、任何 `wiki_plan` 白名单下，只要项目存在 HTTP/RPC 入口，就必须生成路由台账与逐接口契约。

**三步顺序不可颠倒**：先固定分母（台账）→ 再逐条填充（契约）→ 最后自比对（自检行）。

**3.3.1 路由台账 `tech/contracts/route-ledger.md`（分母，先于契约生成）**

扫描策略：
1. 逐个解析所有 Controller/Router 文件，**每条路由登记一行**，禁止抽样、禁止"按域分组表"替代
2. 完整路径 = 类级前缀 + 方法级路径拼接后的结果（`@RequestMapping("/api/x")` + `@GetMapping("/y")` → `GET /api/x/y`）
3. `value=`/`path=`/裸注解等等价写法一律计入；注释掉的映射计入"已排除"并注明原因
4. 台账每行必须带**源码位置 `文件:行号`**，作为后续对账与跳转依据

| METHOD | 完整路径 | Controller:方法 | 源码位置 | 契约条目 |
|--------|---------|----------------|----------|----------|
| POST | /api/orders | OrderController:create | src/.../OrderController.java:42 | [#post-apioffers](../contracts/order-service.md) |

`契约条目` 列只允许三种值：链接、`待补:<原因>`、`不适用:<原因>`。

**分母来源必须声明**：`validate` 用静态路由数反查台账行数。当项目框架不在 0.1 的识别表内、或路由为运行时动态注册时，静态结果为 0 条——此时台账 frontmatter 必须写 `denominator: manual` 并逐条人工登记，否则 `validate` 报"分母不可信"；确认项目确实没有 HTTP 入口时可不出台账，引擎只给告警不给错误。

**3.3.2 逐接口契约 `tech/contracts/{slug}.md`**

**扫描策略**:
1. 解析所有 Controller 类的方法签名，**台账里每一条都要有一个对应小节**
2. 结合 Swagger/OpenAPI 注解(如有)
3. 分析请求参数和响应结构

**硬性格式约定（供 `validate` 机器对账，不得变形）**：
- 小节标题固定为 `### {METHOD} {完整路径} - {标题}`（三级标题、大写 METHOD、路径以 `/` 开头）
- 每小节必须含：认证方式、请求参数/请求体、响应结构、错误码
- 每页 frontmatter **必填 `entry_count: {本页小节数}`**，引擎按正文实际接口小节数核对；各页之和须等于台账行数
- 单页接口条目 > 60 时按域拆分为多个 `tech/contracts/{domain}.md`
- `source_files` **必须逐文件写精确相对路径并穷举本页覆盖的所有 Controller**，禁止通配符与目录（通配会导致 `diff` 永远匹配不上，接口页冻结在首次快照）
- 禁止用"汇总/盘点/目录"页顶替契约页：只列域分组的页面**不得**标 `type: tech.api.contract`

**输出示例**:

```markdown
---
uuid: kb-tech-api-contract-001
type: tech.api.contract
title: API 契约文档 — 订单域
source_files: ["src/main/java/com/example/controller/OrderController.java", "src/main/java/com/example/controller/OrderItemController.java"]
entry_count: 28
contract_ledger: tech/contracts/route-ledger.md
last_updated: 2026-04-19
status: active
---

## API 总览

| 统计项 | 数值 |
|--------|------|
| API 总数 | 28 个（= entry_count = 台账本页行数） |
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

**3.3.3 完整性自检（必写留痕，缺口不为零不得宣告完成）**

生成契约页后必须运行对账并原样写下状态行：

```bash
node .aisdd/bin/knowledge-engine.js validate .
```

```markdown
<!-- KB-CONTRACT-CHECK -->
接口台账 {N} 条 / 契约条目 {M} 条 / 缺口 {N-M}（逐条列在台账"契约条目"列）
台账路径集合 == 契约小节集合: yes | no(列出差集)
覆盖 Controller 文件 {C}/{C_total}；source_files 精确路径: yes
validate: exit={code} errors={count}
```

**规则**：
- `N != M` 或差集非空 → 该知识页状态必须为 `status: stale`，并在最终报告里列为"未完成项"，**禁止**输出"知识库构建完成"
- `C < C_total`（有 Controller 未被任何契约页 source_files 覆盖）→ 视为契约未生成，等同缺失必产物
- 台账与契约必须同批提交更新；增量更新时新增路由必须先进台账（见「变更文件到知识库条目的映射规则」）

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

##### 3.6 可视化图谱生成 🆕

> **目标**: 用 Mermaid 图表生成宏观工程架构的可视化全景，让 AI Agent 和开发者一眼看清系统全貌。

**生成规则**: 每类图表独立存放在 `tech/diagrams/` 目录下，均嵌入 Mermaid 语法。

---

**3.6.1 组件图 (Component Diagram)**

描述系统各组件/服务及其通信关系，适用于微服务和模块化单体。

**扫描策略**:
1. 分析顶级包结构和 `@Component`/`@Service`/`@Controller` 等注解
2. 识别跨模块/跨服务的调用关系（RPC、HTTP、消息队列）
3. 识别数据库、缓存、消息队列等基础设施组件

**输出示例**:

```markdown
---
uuid: kb-tech-diagram-component-001
type: tech.diagram.component
title: 系统组件图
source_files: ["src/main/java/com/example/"]
last_updated: YYYY-MM-DD
status: active
---

# 系统组件图

> 展示系统各组件及其交互关系

\```mermaid
C4Component
  title 系统组件图 - {项目名称}

  Container_Boundary(api, "API 层") {
    Component(orderCtrl, "OrderController", "Spring MVC", "订单相关 REST 接口")
    Component(userCtrl, "UserController", "Spring MVC", "用户相关 REST 接口")
    Component(productCtrl, "ProductController", "Spring MVC", "商品相关 REST 接口")
  }

  Container_Boundary(svc, "业务层") {
    Component(orderSvc, "OrderService", "Spring Service", "订单核心业务逻辑")
    Component(userSvc, "UserService", "Spring Service", "用户管理")
    Component(stockSvc, "StockService", "Spring Service", "库存管理")
    Component(paymentSvc, "PaymentService", "Spring Service", "支付集成")
  }

  Container_Boundary(infra, "基础设施") {
    ComponentDb(mysql, "MySQL", "Database", "业务数据存储")
    ComponentDb(redis, "Redis", "Cache", "会话 & 热点缓存")
    Component(kafka, "Kafka", "Message Queue", "异步事件总线")
  }

  Rel(orderCtrl, orderSvc, "调用")
  Rel(userCtrl, userSvc, "调用")
  Rel(orderSvc, stockSvc, "校验库存")
  Rel(orderSvc, paymentSvc, "发起支付")
  Rel(orderSvc, kafka, "发布 OrderCreated 事件")
  Rel(orderSvc, mysql, "读写")
  Rel(userSvc, redis, "缓存 Session")
\```

## 组件清单

| 组件名 | 类型 | 职责 | 依赖 |
|--------|------|------|------|
| OrderService | 业务服务 | 订单全生命周期管理 | StockService, PaymentService, MySQL, Kafka |
| UserService | 业务服务 | 用户注册/登录/权限 | MySQL, Redis |
| StockService | 业务服务 | 库存校验与锁定 | MySQL, Redis |
| PaymentService | 集成服务 | 第三方支付适配 | 支付宝/微信 API |
```

---

**3.6.2 核心流程时序图 (Sequence Diagrams)**

为最核心的业务流程生成时序图，通常选取 3-5 个高频或高复杂度流程。

**扫描策略**:
1. 识别最复杂的 Service 方法（代码行数最多、调用链最长）
2. 优先选取涉及跨服务/跨中间件的流程
3. 覆盖核心状态变更流程

**输出示例**:

```markdown
---
uuid: kb-tech-diagram-sequence-001
type: tech.diagram.sequence
title: 核心流程时序图
last_updated: YYYY-MM-DD
status: active
---

# 核心业务流程时序图

## 1. 创建订单流程

\```mermaid
sequenceDiagram
  autonumber
  actor Buyer as 买家
  participant OrderCtrl as OrderController
  participant OrderSvc as OrderService
  participant StockSvc as StockService
  participant PaySvc as PaymentService
  participant MySQL as MySQL
  participant Kafka as Kafka

  Buyer->>OrderCtrl: POST /api/orders
  OrderCtrl->>OrderSvc: create(OrderCreateDTO)
  OrderSvc->>StockSvc: checkAndLock(items)
  StockSvc-->>OrderSvc: 库存锁定成功
  OrderSvc->>MySQL: 写入 orders + order_items
  OrderSvc->>PaySvc: createPaySession(orderId, amount)
  PaySvc-->>OrderSvc: payQrCode
  OrderSvc->>Kafka: publish(OrderCreatedEvent)
  OrderSvc-->>OrderCtrl: OrderVO(orderId, payQrCode)
  OrderCtrl-->>Buyer: 201 Created
\```

## 2. 支付回调处理流程

\```mermaid
sequenceDiagram
  autonumber
  participant PayGateway as 支付网关
  participant PayCtrl as PayCallbackController
  participant OrderSvc as OrderService
  participant MySQL as MySQL
  participant Kafka as Kafka

  PayGateway->>PayCtrl: POST /api/pay/callback
  PayCtrl->>PayCtrl: 验签(HMAC)
  PayCtrl->>OrderSvc: handlePayCallback(dto)
  OrderSvc->>MySQL: UPDATE order SET status=PAID
  OrderSvc->>Kafka: publish(OrderPaidEvent)
  OrderSvc-->>PayCtrl: success
  PayCtrl-->>PayGateway: 200 OK
\```
```

---

**3.6.3 核心类图 (Class Diagram)**

展示核心领域类之间的继承、组合、依赖关系。

**扫描策略**:
1. 识别核心 Entity / Model 类及其继承关系
2. 识别 Service 接口与实现类
3. 识别重要的设计模式类（策略、工厂等）

**输出示例**:

```markdown
---
uuid: kb-tech-diagram-class-001
type: tech.diagram.class
title: 核心类图
last_updated: YYYY-MM-DD
status: active
---

# 核心类图

\```mermaid
classDiagram
  class BaseEntity {
    +Long id
    +LocalDateTime createdAt
    +LocalDateTime updatedAt
  }

  class Order {
    +String orderNo
    +Long userId
    +BigDecimal totalAmount
    +BigDecimal payAmount
    +OrderStatus status
    +create(OrderCreateDTO dto) Long
    +cancel(Long orderId) void
    +confirmReceive(Long orderId) void
  }

  class OrderItem {
    +Long orderId
    +Long productId
    +Long skuId
    +Integer quantity
    +BigDecimal price
  }

  class OrderService {
    <<interface>>
    +create(OrderCreateDTO) Long
    +getById(Long) OrderVO
    +cancel(Long, Long) void
  }

  class OrderServiceImpl {
    -StockService stockService
    -PaymentService paymentService
    +create(OrderCreateDTO) Long
  }

  BaseEntity <|-- Order
  BaseEntity <|-- OrderItem
  Order "1" *-- "N" OrderItem : contains
  OrderService <|.. OrderServiceImpl : implements
  OrderServiceImpl --> StockService : depends
  OrderServiceImpl --> PaymentService : depends
\```
```

---

**3.6.4 宏观引用关系图 (Reference Graph)**

展示整个工程的宏观模块引用图谱，包括每个模块的被引用次数（热度）。

**扫描策略**:
1. 统计每个包/模块被其他模块 import 的次数
2. 识别核心基础模块（高被引用 = 修改风险高）
3. 识别叶子模块（低被引用 = 可安全重构）

**输出示例**:

```markdown
---
uuid: kb-tech-diagram-reference-001
type: tech.diagram.reference
title: 宏观模块引用关系图
last_updated: YYYY-MM-DD
status: active
---

# 模块引用关系图

> 节点大小 = 被引用次数（越大越核心，修改风险越高）

\```mermaid
graph TD
  common["common/utils\n(被引用 18次) 🔴核心"]
  entity["entity\n(被引用 12次) 🔴核心"]
  mapper["mapper\n(被引用 8次) 🟡重要"]
  service["service\n(被引用 6次) 🟡重要"]
  controller["controller\n(被引用 0次) 🟢叶子"]
  config["config\n(被引用 3次) 🟢一般"]

  controller --> service
  service --> mapper
  service --> common
  mapper --> entity
  service --> entity
  config --> service
  config --> mapper
\```

## 热点模块分析

| 模块 | 被引用次数 | 风险等级 | 说明 |
|------|----------|--------|------|
| common/utils | 18 | 🔴 高风险 | 全局工具类,修改影响范围极广 |
| entity | 12 | 🔴 高风险 | 领域实体,字段变动需同步多处 |
| mapper | 8 | 🟡 中风险 | DAO层,SQL变更需注意兼容性 |
| service | 6 | 🟡 中风险 | 业务层,核心逻辑所在 |
| config | 3 | 🟢 低风险 | 配置类,影响范围较小 |
| controller | 0 | 🟢 低风险 | 入口层,可安全修改接口定义 |
```

---

##### 3.7 目标项目入口全景盘点 (`tech/entrypoints.md`) 🆕

> 对齐 Qoder Repo Wiki 对"数据从哪进入系统"的全景覆盖。此前知识库仅覆盖 HTTP API 路由（Phase 2.2/3.3），**RPC、MQ、定时器、事件监听等入口被系统性遗漏**，本节补齐 7 类入口的全景盘点。

**扫描策略**:

| 入口类型 | 识别信号 | 示例 |
|----------|----------|------|
| 🌐 HTTP | `@RestController`/`@GetMapping`/`router.*`/`app.get` | Controller 路由 |
| 🔌 RPC | `*.proto`/`@GrpcService`/`@DubboService`/`Thrift` 接口 | gRPC/Dubbo 服务 |
| 📨 MQ 生产者 | `KafkaTemplate.send`/`RabbitTemplate`/`pulsarClient.produce` | 发送消息的位置 |
| 📥 MQ 消费者 | `@KafkaListener`/`@RabbitListener`/`@RocketMQMessageListener` | 消费组与处理逻辑 |
| ⏰ 定时任务 | `@Scheduled`/`cron`/`Celery beat`/`airflow DAG` | 定时批处理 |
| 🎪 事件监听 | `@EventListener`/`EventBus`/`EventEmitter` | 应用内事件 |
| 📂 其他 | 文件监听/Webhook 回调/CLI 命令/WebSocket | 冷门入口 |

**输出示例**:

```markdown
---
uuid: kb-tech-entrypoint-001
type: tech.entrypoint.catalog
title: 项目入口全景
generated_from: [tech.api.contract, tech.module.catalog, tech.diagram.component]
last_updated: YYYY-MM-DD
status: active
---

# 项目入口全景

> 数据进入系统的全部入口一览。变更任何入口协议时，必须同步更新本文档。

## 入口总览

| 类型 | 数量 | 备注 |
|------|------|------|
| HTTP API | 28 | 见 tech/contracts/ |
| RPC 服务 | 3 | gRPC: 2 / Dubbo: 1 |
| MQ 生产者 | 2 | 订单创建事件、支付结果事件 |
| MQ 消费者 | 4 | 库存扣减、发货、积分、对账 |
| 定时任务 | 2 | 每日对账、超时订单关闭 |
| 事件监听 | 5 | 应用内 Spring Event |
| 其他 | 1 | Webhook 支付回调 |

## 入口详情

### 🌐 HTTP API
> 详见 tech/contracts/（SSOT），此处仅列汇总：28 个接口，25 个需认证。

### 🔌 RPC 服务
| 服务 | 协议 | 暴露方法 | 消费方 |
|------|------|----------|--------|
| OrderGrpcService | gRPC | getOrder, listOrders | 支付服务 |
| RefundRpcService | Dubbo | applyRefund | 售后网关 |

### 📥 MQ 消费者
| 消费者 | Topic/Queue | 消费组 | 处理逻辑 | 关键风险 |
|--------|-------------|--------|----------|----------|
| OrderCreatedConsumer | order-created | order-group | 扣减库存 | 幂等靠 orderId 唯一索引 |
| PayResultConsumer | pay-result | order-group | 更新支付状态 | 需处理重复回调 |

### ⏰ 定时任务
| 任务 | 触发规则 | 职责 | 互斥/分布式锁 |
|------|----------|------|--------------|
| DailyReconcileJob | cron 0 2 * * * | 每日对账 | Redisson 锁 |
| CloseTimeoutOrderJob | cron */5 * * * * | 关闭超时订单 | Redisson 锁 |

### 🎪 事件监听 & 📂 其他
{同理列出应用内事件监听、Webhook 回调、CLI 命令等}
```

**规则**：
- 入口全景是"数据流入口"的 SSOT，`capabilities`、`contracts`、模块聚合文档均引用它
- 入口协议的变更（新增/删除/参数变化）触发增量更新（见映射规则表）

---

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
║    • 入口全景:       HTTP 28 / RPC 3 / MQ 6 / 定时 2          ║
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

> 📖 INDEX.md 的结构规范与完整模板见 [docs/templates.md](./docs/templates.md) 的「INDEX.md 规范」章节（含快速导航、全局上下文、分类条目表、**模块维度索引**）。

##### 5.2 写入所有知识文档

按照标准目录结构写入所有生成的文档。

##### 5.3 输出构建报告

```
✅ 知识库全量构建完成!

📁 输出目录: .aisdd/knowledges/
📄 文档总数: 27 个
   • business/: 6 个文档
   • tech/:    15 个文档 (含 4 个可视化图谱 + 入口全景)
   • manual/:   6 个文档 (🆕 工程使用手册)

⭐ 接口完整性 (必产物, 缺口非零则本行必须写"未完成"):
   • 路由台账: 192 条 (tech/contracts/route-ledger.md)
   • 契约条目: 192 条 / 覆盖 Controller 30/30 个文件
   • 待补: 0 条 | validate exit=0 errors=0

📊 INDEX.md 已生成,包含:
   • 24 条业务术语
   • 28 个 API 能力
   • 6 个领域实体
   • 8 个核心模块索引
   • 4 项技术债务
   • 4 个可视化图谱 (🆕)
   • 1 份入口全景 (🆕)
   • 6 份工程手册文档 (🆕)

💡 后续操作:
   1. 查看 .aisdd/knowledges/INDEX.md 了解全貌
   2. 查看 .aisdd/knowledges/manual/quickstart.md 快速上手
   3. 执行 prd-generate 开始生成需求文档
   4. 定期执行 kb-update 保持同步
```

#### Phase 6: 工程使用手册生成 🆕

> **目标**: 生成面向**开发者和新成员**的工程使用手册，将隐性知识显性化，实现从"AI的上下文参考"到"人可阅读的项目百科"的双重覆盖。

所有手册文档存放在 `.aisdd/knowledges/manual/` 目录下。

---

##### 6.1 项目概述 (`manual/project-overview.md`)

整合技术指纹、架构概览、业务摘要，生成一份**宏观的项目一页纸**。

**输出示例**:

```markdown
---
uuid: kb-manual-overview-001
type: manual.project.overview
title: 项目概述
generated_from: [tech.fingerprint, tech.architecture.overview, business.glossary]
last_updated: YYYY-MM-DD
status: active
---

# {项目名称} 项目概述

> 本文档由 knowledge-init 自动生成，提供项目全貌的一页纸摘要。

## 📌 项目简介

{用 2-3 句话描述：项目是什么、解决什么问题、主要用户是谁}

**核心领域**: {领域1} / {领域2} / {领域3}
**主要角色**: {角色1}、{角色2}、{角色3}

## 🛠️ 技术栈

| 类别 | 技术选型 | 版本 |
|------|----------|------|
| 主语言 | Java | 17 |
| Web框架 | Spring Boot | 3.2.0 |
| ORM | MyBatis-Plus | 3.5.5 |
| 数据库 | MySQL | 8.0 |
| 缓存 | Redis | 7.x |
| 消息队列 | Kafka | 3.x |
| 权限 | Sa-Token | 1.37.0 |

## 🏗️ 架构速览

\```mermaid
graph LR
  Client[客户端] --> Gateway[API Gateway]
  Gateway --> OrderSvc[订单服务]
  Gateway --> UserSvc[用户服务]
  Gateway --> ProductSvc[商品服务]
  OrderSvc --> MySQL[(MySQL)]
  OrderSvc --> Redis[(Redis)]
  OrderSvc --> Kafka[Kafka]
\```

**架构模式**: {分层架构 / DDD / 微服务}
**API 风格**: RESTful | {GraphQL / gRPC}
**部署方式**: {Docker + K8s / 物理机 / 云函数}

## 📊 项目规模

| 指标 | 数值 |
|------|------|
| 源文件数 | ~{N} 个 |
| API 接口数 | {N} 个 |
| 核心业务模块 | {N} 个 |
| 测试覆盖率 | {N}% |
| 技术债务项 | {N} 项 |

## 🔗 重要链接

| 资源 | 链接 |
|------|------|
| 代码仓库 | {git remote url} |
| API 文档 | {Swagger/Postman URL} |
| 测试环境 | {test env url} |
| 监控看板 | {monitoring url} |
```

---

##### 6.2 快速开始 (`manual/quickstart.md`)

**扫描策略**:
1. 从 `pom.xml`/`package.json`/`go.mod` 提取运行时依赖和版本
2. 从 `application.yml`/`.env.example` 提取必填配置项
3. 从 `Dockerfile`/`Makefile`/`scripts/` 提取启动命令
4. 识别数据库初始化脚本（Flyway/Liquibase/init.sql）

**输出示例**:

```markdown
---
uuid: kb-manual-quickstart-001
type: manual.quickstart
title: 快速开始
last_updated: YYYY-MM-DD
status: active
---

# 快速开始 (Quick Start)

## 🔧 环境要求 (Prerequisites)

| 软件 | 最低版本 | 推荐版本 | 安装参考 |
|------|----------|----------|----------|
| JDK | 17 | 17.0.x | [adoptium.net](https://adoptium.net) |
| Maven | 3.8 | 3.9.x | `brew install maven` |
| MySQL | 8.0 | 8.0.x | Docker: `docker run -p 3306:3306 mysql:8.0` |
| Redis | 6.0 | 7.x | Docker: `docker run -p 6379:6379 redis:7` |
| Kafka | 3.0 | 3.x | 见 docker-compose.yml |

## 🚀 安装与启动

### 方式一: Docker Compose (推荐)

\```bash
# 1. 克隆仓库
git clone {仓库地址}
cd {项目名}

# 2. 启动基础设施 (MySQL + Redis + Kafka)
docker-compose up -d

# 3. 初始化数据库
mysql -h 127.0.0.1 -uroot -p{password} < scripts/init.sql

# 4. 构建并启动应用
mvn clean package -DskipTests
java -jar target/{项目名}.jar
\```

### 方式二: 本地开发环境

\```bash
# 1. 配置环境变量
cp src/main/resources/application-example.yml \
   src/main/resources/application-local.yml
# 编辑 application-local.yml，填入本地 DB/Redis 配置

# 2. 安装依赖并启动
mvn clean install
mvn spring-boot:run -Dspring-boot.run.profiles=local
\```

## ⚙️ 必填配置项

| 配置项 | 说明 | 示例值 |
|--------|------|--------|
| `spring.datasource.url` | 数据库连接 | `jdbc:mysql://localhost:3306/db_name` |
| `spring.datasource.password` | 数据库密码 | `your_password` |
| `spring.redis.host` | Redis 地址 | `localhost` |
| `spring.kafka.bootstrap-servers` | Kafka 地址 | `localhost:9092` |

## ✅ 验证安装

\```bash
# 健康检查
curl http://localhost:8080/actuator/health
# 预期: {"status":"UP"}

# 接口冒烟测试
curl -X POST http://localhost:8080/api/users/register \
  -H "Content-Type: application/json" \
  -d '{"username":"test","password":"Test@123"}'
\```

## 💡 基本使用示例

\```java
// 创建订单 - 最简示例
POST /api/orders
Authorization: Bearer {token}

{
  "items": [{"productId": 1, "skuId": 1, "quantity": 1}],
  "receiverName": "张三",
  "receiverPhone": "13800138000",
  "receiverAddress": "北京市朝阳区xxx"
}
// 响应: {"code":200,"data":{"orderId":123,"payQrCode":"..."}}
\```
```

---

##### 6.3 贡献指南 (`manual/contribution-guide.md`)

**扫描策略**:
1. 从 `.git/config` 获取远程仓库地址和分支策略（`gitState != ok` 时本节留痕"无法采集"，见步骤 0.3）
2. 从 `.commitlintrc`/`CONTRIBUTING.md` 获取提交规范
3. 从 `checkstyle.xml`/`.eslintrc`/`golangci.yml` 获取代码规范工具
4. 从 `.github/ISSUE_TEMPLATE/*`、`.gitlab/issue_templates/`、仓库 label 配置与 `PULL_REQUEST_TEMPLATE.md` 提取 Issue 流转口径；项目没有模板时，按下方"🎫 Issue 流转"表给出建议口径并标注 `confidence: low`（待团队确认）

**输出示例**:

```markdown
---
uuid: kb-manual-contribution-001
type: manual.contribution.guide
title: 贡献指南
last_updated: YYYY-MM-DD
status: active
---

# 贡献指南 (Contribution Guide)

## 🌿 分支策略

\```
main          ← 生产分支，只接受来自 release/* 的 PR
develop       ← 开发主干，日常集成
feature/*     ← 新功能开发，从 develop 切出
fix/*         ← Bug 修复，从 develop 切出
release/*     ← 发布准备，从 develop 切出
hotfix/*      ← 紧急修复，从 main 切出
\```

**命名规范**: `{type}/{ones-task-id}-{简短描述}`
- 示例: `feature/ONES-1234-add-refund-flow`
- 示例: `fix/ONES-5678-order-status-bug`

## 📝 提交信息规范 (Conventional Commits)

\```
{type}({scope}): {简短描述}

[可选: 详细描述]

[可选: 关联 Issue/任务]
\```

**type 枚举**:
| type | 说明 |
|------|------|
| `feat` | 新功能 |
| `fix` | Bug 修复 |
| `refactor` | 重构（不影响功能） |
| `perf` | 性能优化 |
| `test` | 增加/修改测试 |
| `docs` | 文档变更 |
| `chore` | 构建/工具变更 |
| `revert` | 回滚提交 |

## 🔍 代码规范

\```bash
# 运行代码检查
mvn checkstyle:check

# 运行单元测试
mvn test

# 运行集成测试
mvn verify -P integration-test
\```

**规范工具**: {Checkstyle / ESLint / golangci-lint}
**配置文件**: `{checkstyle.xml / .eslintrc.json}`

## 🔄 PR 提交流程

1. 从 `develop` 切出 `feature/*` 分支
2. 完成开发，保证本地测试通过
3. 执行 `git rebase develop` 保持提交历史整洁
4. 提交 PR，填写 PR 模板（背景/变更内容/测试方案/风险点）
5. 至少 **1 人** Code Review 通过
6. CI 检查全部绿色后合入

## ✅ PR 合入 Checklist

- [ ] 单元测试覆盖核心逻辑
- [ ] 不包含 System.out.println / console.log
- [ ] 无硬编码密钥/密码
- [ ] API 变更已更新接口文档
- [ ] DB Schema 变更已添加 Migration 脚本

## 🎫 Issue 流转

| 阶段 | 谁做 | 动作 | 判定口径 |
|------|------|------|---------|
| 建单 | 需求方/发现者 | 按模板写"现象 / 期望 / 影响面 / 复现步骤"，贴 `bug`/`feature`/`tech-debt` 标签 | 复现步骤缺失或影响面为空的单退回补充 |
| 分诊 | 模块 owner | 关联受影响模块（引用 `tech/modules/*.md` 与其 `kb_card`），设定优先级与里程碑 | 优先级只允许 P0/P1/P2，P0 必须写清线上影响 |
| 拆解 | 开发者 | 由 Issue 生成任务清单，任务粒度=可独立验收 | 跨模块 Issue 必须按模块拆子单，不得一单改多域 |
| 实现 | 开发者 | 分支命名 `feature/{issue-id}-{slug}` / `fix/{issue-id}-{slug}`，提交引用 Issue 编号 | 无 Issue 编号的提交不得合入（`conventional commits` 的 scope 与 Issue 对齐） |
| 评审 | Reviewer | 检查是否触碰 SSOT 知识页；接口变更须同批改台账/契约 | 接口文档未同步 → `validate` 失败，CI 直接拦 |
| 关闭 | 提出人 | 验证通过后关闭，并写"结论/后续动作" | 关闭前必须回填排障手册或 FAQ（见 §6.9） |

**Issue 与知识库的绑定规则**：
- 每个 Issue 的验收标准必须能指向至少一个知识页（模块页 / 契约页 / 规则页），保证"改的是有据可查的东西"
- 修 bug 类 Issue 关闭时，把根因与修复模式沉淀到 `manual/troubleshooting.md`（四要素格式），不要只留在 Issue 里
- 同一 Issue 若涉及接口新增/删除，台账与契约页的改动必须在同一 PR 内完成
```

---

##### 6.4 FAQ & 最佳实践 (`manual/faq.md`)

> 这是沉淀**隐性知识**的关键文档。初次生成时基于代码模式推断，后续由团队持续补充。

**生成策略**:
1. 从 `tech.code.patterns` 的技术债务中推断常见问题
2. 从 `tech.test.coverage` 的缺失测试中推断易错场景
3. 从架构特征推断最佳实践
4. 🆕 持续沉淀：cause-review/test-feedback 输出的「知识沉淀段」由 delivery-archive 归档时自动汇入「🧠 经验沉淀」区（格式见 docs/templates.md §13）

**输出示例**:

```markdown
---
uuid: kb-manual-faq-001
type: manual.faq
title: FAQ & 最佳实践
confidence: medium
last_updated: YYYY-MM-DD
status: active
---

# FAQ & 最佳实践

> ⚠️ 本文档初始内容由 AI 从代码推断生成，置信度为中等。
> 团队成员请在此基础上补充真实踩坑经验。

## ❓ 常见问题 (FAQ)

### Q1: 启动时报 "Cannot connect to Redis"
**A**: 检查 `application.yml` 中 `spring.redis.host` 配置，确认 Redis 服务已启动。
本地开发可使用 `docker run -d -p 6379:6379 redis:7`。

### Q2: 下单接口返回 "库存不足" 但商品有库存
**A**: 库存使用 Redis 分布式锁，可能存在缓存与 DB 不一致。
执行 `StockService.syncFromDB(productId)` 可强制同步。

### Q3: 支付回调收不到通知
**A**: 检查 `PayCallbackController` 的白名单配置，测试环境需将支付网关 IP 加入白名单。
配置位置: `application.yml → pay.callback.allowed-ips`

### Q4: 单元测试跑不起来，报 ApplicationContext 加载失败
**A**: 使用 `@SpringBootTest(webEnvironment = NONE)` + MockBean 替代完整启动。
参考: `OrderServiceTest.java` 的测试写法。

### Q5: 如何本地调试 Kafka 消息
**A**: 在测试环境可用 `@MockBean KafkaTemplate<...>` 跳过实际发送。
或使用 `docker-compose` 启动本地 Kafka，配置 `spring.kafka.bootstrap-servers=localhost:9092`。

## 💡 最佳实践 (Best Practices)

### 1. 订单模块不要直接调用 PaymentService 的同步接口
支付结果应通过 **Kafka 回调事件** 异步处理，避免因网络超时导致订单状态不一致。

### 2. 所有跨服务调用必须设置超时和降级
使用 `@HystrixCommand(fallbackMethod = "...")` 或 Resilience4j，
超时时间默认 2s，重要接口最长不超过 5s。

### 3. 禁止在 Service 层直接捕获 RuntimeException
统一抛出 `BizException(ErrorCode, message)`，由全局异常处理器统一响应，
避免各处 catch 导致错误日志丢失。

### 4. Entity 变更必须同步更新 Migration 脚本
新增/修改字段请在 `resources/db/migration/` 添加 Flyway 脚本，
命名格式: `V{版本号}__{描述}.sql`，如 `V20260420__add_refund_reason.sql`。

### 5. 单元测试覆盖核心分支，而不是 getter/setter
优先为 `OrderService.create()`、`RefundService.apply()` 等核心方法补充测试，
避免为 getter/setter 刷覆盖率。
```

---

##### 6.5 外部系统集成视图 (`manual/external-integrations.md`)

**扫描策略**:
1. 扫描 HTTP 客户端调用（`RestTemplate`/`WebClient`/`HttpClient`/`Feign`）
2. 扫描 `application.yml` 中的 `url`、`host`、`endpoint` 等配置项
3. 识别第三方 SDK 依赖（支付宝、微信、阿里云等）

**输出示例**:

```markdown
---
uuid: kb-manual-external-integrations-001
type: manual.external.integrations
title: 外部系统集成视图
last_updated: YYYY-MM-DD
status: active
---

# 外部系统集成视图

\```mermaid
graph LR
  App["{项目名称}"] -->|HTTP REST| AliPay[支付宝 OpenAPI]
  App -->|HTTP REST| WechatPay[微信支付 API]
  App -->|gRPC| LogService[日志服务]
  App -->|MQ Event| EmailService[邮件通知服务]
  App -->|HTTP REST| SMSGateway[短信网关]
  App -->|JDBC| MySQL[(MySQL)]
  App -->|TCP| Redis[(Redis)]
  App -->|TCP| Kafka[(Kafka)]
\```

## 外部依赖清单

| 系统名称 | 调用方式 | 配置项 | 超时设置 | 降级策略 | 负责人 |
|----------|----------|--------|----------|----------|--------|
| 支付宝 OpenAPI | HTTP + 私钥签名 | `pay.alipay.*` | 5s | 返回失败，等待回调 | 支付组 |
| 微信支付 API | HTTP + HMAC | `pay.wechat.*` | 5s | 返回失败，等待回调 | 支付组 |
| 短信网关 | HTTP REST | `sms.gateway.url` | 2s | 忽略，不影响主流程 | 基础平台 |
| 邮件服务 | Kafka 事件 | `kafka.topic.email` | 异步 | Kafka 重试 3 次 | 基础平台 |

## 各集成详情

### 支付宝 OpenAPI

**用途**: 创建支付会话、查询支付结果、退款申请

**调用入口**: `PaymentService.createAlipaySession()`

**关键配置**:
\```yaml
pay:
  alipay:
    app-id: {appId}
    private-key: {RSA私钥}
    public-key: {支付宝公钥}
    gateway: https://openapi.alipay.com/gateway.do
    notify-url: https://{your-domain}/api/pay/callback/alipay
\```

**错误码映射**:
| 支付宝错误码 | 含义 | 系统处理方式 |
|------------|------|------------|
| ACQ.SYSTEM_ERROR | 系统繁忙 | 重试 3 次，间隔 1s |
| ACQ.TRADE_NOT_EXIST | 交易不存在 | 标记订单为支付失败 |
```

---

##### 6.6 架构决策记录 (`manual/adr/`)

ADR（Architecture Decision Record）沉淀重要的架构决策，**防止知识流失**。

**生成策略**:
1. 从 `tech.stack.decision` 文档提炼为标准 ADR 格式
2. 从代码中识别明显的设计选择（如"为什么用 Kafka 而不是 RabbitMQ"）
3. 标记置信度为 `low`，需用户确认和补充

**输出示例**:

```markdown
---
uuid: kb-manual-adr-001
type: manual.adr
adr_id: ADR-001
title: 选择 Kafka 作为消息队列
status: accepted
date: YYYY-MM-DD
confidence: low
deciders: ["架构师", "后端负责人"]
---

# ADR-001: 选择 Kafka 作为消息队列

> ⚠️ 本 ADR 由 AI 从代码推断生成，置信度低，请团队成员确认并补充决策背景。

## 状态

`accepted`

## 背景

系统需要支持订单创建后的异步通知（邮件、短信、库存扣减）。
备选方案: RabbitMQ、RocketMQ、Kafka、Redis Pub/Sub。

## 决策

选择 **Kafka** 作为消息队列中间件。

## 理由

- **高吞吐**: 系统峰值 QPS 预估 5000+，Kafka 可支撑百万级消息/秒
- **消息持久化**: 支持消息回放，便于问题排查和数据补偿
- **团队熟悉度**: 团队已有 Kafka 运维经验
- **生态**: Spring Kafka 集成成熟

## 权衡与代价

- 运维复杂度高于 RabbitMQ（需要 ZooKeeper/KRaft）
- 不支持复杂的路由规则（适合简单的发布/订阅模式）
- 消费延迟略高于 RabbitMQ（毫秒级 vs 微秒级）

## 后续

- 考虑 KRaft 模式替代 ZooKeeper（Kafka 3.x 支持）
- 监控消费者 lag，超过阈值时告警

## 相关 ADR

- [ADR-002: 选择 MySQL 作为主数据库](./ADR-002-mysql.md)
```

---

##### 6.7 仓库演进历史 (`manual/repository-history.md`) 🆕

把 Git 当作**项目演进的事实来源**，每次初始化与增量更新都重新生成。字段取自 `scan` 写出的 `manifest.git`（HEAD、分支、tag、远程、最近 20 条提交、工作区脏状态）；Git 不可用时按**步骤 0.3** 降级，绝不允许跳过这一页。

**生成策略**:
1. 先读 `manifest.gitState`；`ok` 时用 `manifest.git` 填充，`no-commits` / `no-git` 时只写可证实部分并列出缺口
2. 远程 URL 必须脱敏（去掉内嵌 token/密码），只保留主机名与仓库路径
3. 演进结论只能来自提交主题/标签；"为什么这么改"若提交信息没写，标记"待确认"，不得由 Agent 推测
4. 未提交变更只写"工作区存在 N 个未提交变更"，不展开内容，不自动提交

**输出示例**:

```markdown
---
uuid: kb-manual-repo-history-001
type: manual.repository.history
title: 仓库演进历史
source_files: [".git/HEAD", ".git/refs/heads/main"]
git_state: ok
last_updated: YYYY-MM-DD
status: active
---

# 仓库演进历史

## 当前基线

| 项 | 值 |
|----|----|
| HEAD | `{sha}` |
| 当前分支 | `main` |
| 指向 HEAD 的 tag | `v1.4.0` |
| 远程 | `github.example.com/org/repo`（凭据已脱敏） |
| 工作区 | 干净 / N 个未提交变更（不纳入历史结论） |

## 本地分支

| 分支 | HEAD |
|------|------|
| main | `{sha}` |

## 最近提交（{数量} 条）

| SHA | 日期 | 作者 | 主题 |
|-----|------|------|------|
| `{sha}` | YYYY-MM-DD | {作者} | feat: … |

## 可证实的演进节点

- {从 tag/提交主题能直接证实的版本节点}
- 待确认：{提交主题无法解释的动机}

<!-- KB-GIT-CHECK -->
git_state: ok
collectable: {HEAD, branch, tags, remotes, recentCommits, worktree}
missing: {无}
status: active
```

**`git_state: no-git` 时的写法**（`status` 必须为 `stale`）:

```markdown
## 缺口清单

- 目标目录不是 Git 工作树（`git rev-parse --is-inside-work-tree` 非 `true`），HEAD、分支、tag、提交历史、工作区状态均不可采集。
- 恢复条件：在 Git 仓库内重跑 `node .aisdd/bin/knowledge-engine.js scan` + `validate`，或将本目录初始化并提交后重跑。
- 本页其余结论仅为文件层面（目录结构、依赖清单），不代表演进事实。

<!-- KB-GIT-CHECK -->
git_state: no-git
collectable: {}
missing: {HEAD, branch, tags, remotes, recentCommits, worktree}
status: stale
```

---

##### 6.8 部署与运行拓扑 (`manual/deployment.md`) 🆕

**条件必产物**：项目里存在部署/发布证据文件时，这一页必须生成，且 `source_files` 必须**逐个穷举**所有证据文件——`validate` 按同一套识别规则对账，缺一个文件就报 error（与接口覆盖缺口同款门禁）。

引擎识别的证据文件（`manual.deployment.topology` 的分母）：

| 类别 | 路径特征 |
|------|---------|
| 镜像 | `Dockerfile`、`Dockerfile.*`、`*.Dockerfile` |
| 编排（本地/单机） | `docker-compose*.yml/yaml`、`compose.yml/yaml` |
| Helm | `Chart.yaml`、`values*.yaml`、`kustomization.yaml`，以及 `helm/`、`charts/` 目录下的 yaml |
| K8s 清单 | `k8s/`、`kubernetes/`、`deploy/`、`deployment/`、`manifests/` 目录下的 `*.yml/*.yaml` |
| CI/CD | `.github/workflows/*.yml`、`.gitlab-ci.yml`、`Jenkinsfile`、`.circleci/config.yml`、`.travis.yml`、`azure-pipelines.yml` |
| PaaS/平台 | `Procfile`、`fly.toml`、`vercel.json`、`netlify.toml` |
| IaC | `*.tf` |

`Makefile` / `justfile` / 构建脚本常含 `docker build`、`deploy` 目标：它们是发布命令的线索，但**不计入**上面的对账分母（否则任何 C/Go 项目都会被迫生成部署手册），需要在正文里作为"构建入口"引用。

**扫描策略**：
1. 镜像：基础镜像与版本、多阶段构建的最终阶段、`EXPOSE`、`ENTRYPOINT`/`CMD`、构建参数
2. 编排：服务清单、依赖顺序（`depends_on`）、端口映射、挂载卷、环境变量注入方式（指向 `application-*.yml` 或 secret）
3. 平台清单：副本/资源限制/探针（liveness/readiness）/滚动策略；**没有清单文件就写"平台侧未知"，禁止编造副本数与集群拓扑**
4. CI：触发条件、构建与测试步骤、制品产出与发布目标环境、失败即中止的门禁在哪里
5. 环境差异：以配置文件/profile 为证据（`spring.profiles.active`、`.env.example`），标注哪些值只存在于运行环境

**输出示例**：

```markdown
---
uuid: kb-manual-deployment-001
type: manual.deployment.topology
title: 部署与运行拓扑
source_files: ["Dockerfile", "docker-compose.yml", ".github/workflows/ci.yml", "k8s/order-deployment.yaml"]
last_updated: YYYY-MM-DD
status: active
---

# 部署与运行拓扑

## 制品与镜像

| 制品 | 构建来源 | 基础镜像 | 暴露端口 | 启动命令 |
|------|----------|----------|----------|----------|
| order-service | `Dockerfile` | eclipse-temurin:17 | 8080 | `java -jar app.jar` |

## 运行编排

\```mermaid
graph LR
  Ingress[Ingress] --> Svc[order-service:8080]
  Svc --> MySQL[(MySQL)]
  Svc --> Kafka[[Kafka]]
\```

## CI/CD 链路

| 阶段 | 触发 | 命令/动作 | 失败后果 |
|------|------|-----------|----------|
| build | push to main | `mvn -B package` | 不出制品 |

## 配置注入

| 配置 | 来源文件 | 覆盖方式 | 是否含敏感值 |
|------|----------|----------|--------------|
| 数据库连接 | `application-prod.yml` | 环境变量 | 是（值不入库，只写键名） |

## 待确认

- 生产副本数与滚动策略：仓库内无 K8s 清单证据，需运维确认
```

**规则**：
- 只写证据能支撑的链路；推测项一律进「待确认」并使页面保持 `status: stale`
- 与 `quickstart.md` 的分工：quickstart 讲"开发者本地怎么跑起来"，本页讲"系统如何构建/发布/运行"，命令重复时以引用代替复制
- 敏感值只写键名与来源文件，禁止把 token/密码写进知识库（`validate` 对明显私钥报错）

---

##### 6.9 故障排查手册 (`manual/troubleshooting.md`) 🆕

**条件必产物**：满足任一条件即必须生成——静态 HTTP 路由 > 0、`service-map.json` 有流程、或 FAQ 里已出现「🧠 经验沉淀」条目（机器口径：`manual/faq.md` 正文出现 `### 🧠 ` 开头的小节标题）。三者都可被 `validate` 检测，缺页即 error，报告 `deployment.troubleshootingRequired` 会回显判定结果。

**与 FAQ 的分工**：FAQ 是高频问题的短答；本页是**按入口与依赖组织的定位手册**，回答"出现 X 现象时按什么顺序查、查哪条证据"。

**素材来源**：
1. `tech/entrypoints.md` 与路由台账：逐个入口列出失败面（超时、鉴权、限流、参数校验）
2. `service-map.json` 的 flows：每条流程的同步/异步节点与外部依赖（DB、缓存、MQ、第三方）对应症状
3. `manual/external-integrations.md`：第三方回调/证书/签名类故障
4. `manual/faq.md` 的「🧠 经验沉淀」区与 cause-review 复盘：已发生过的真实故障（四要素原文引用，不重复维护）

**输出示例**：

```markdown
---
uuid: kb-manual-troubleshooting-001
type: manual.troubleshooting
title: 故障排查手册
source_files: ["docker-compose.yml", "src/main/resources/application.yml"]
related: [tech/entrypoints.md, manual/faq.md, service-map.json]
last_updated: YYYY-MM-DD
status: active
---

# 故障排查手册

## T-001 下单接口 5xx

| 维度 | 内容 |
|------|------|
| 现象 | `POST /api/orders` 返回 500，QPS 上升时集中出现 |
| 定位顺序 | ① 网关日志按 traceId 收敛 ② `OrderService.create` 耗时分布 ③ DB 连接池 active/idle ④ Kafka lag |
| 判定证据 | `logs/app.log` 出现 `HikariPool-1 - Connection is not available` |
| 常见根因 | 连接池上限低于并发；事务内同步调用第三方 |
| 临时缓解 | 提升池上限并观察；限流入口 |
| 永久修复 | 拆出第三方调用为异步（见 [RETRO-007](../review/RETRO-007.md)） |
| 关联知识 | [订单模块](../tech/modules/order.md) · [POST /api/orders](../tech/contracts/order.md) |
```

**规则**：
- 每条排障项必须给出**可执行的定位顺序与判定证据**（日志关键字、指标名、命令），只写"检查配置"的条目视为无效条目
- 经验沉淀四要素（现象/根因/修复模式/适用边界）保持单一来源：正文引用 FAQ 条目链接，不在两处重复维护全文
- 新增/删除入口时（`impact-report.requiresLedgerUpdate: true`），同批检查本页是否需要增删条目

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

| 变更文件类型 | 影响的知识库条目 | 操作 | 优先级 |
|-------------|-----------------|------|--------|
| `*/entity/*.java` / `*/model/*.go` | 领域模型文档 + **类图** + **引用关系图** | 更新实体字段、类图 | 🔴 高 |
| `*/controller/*.java` / `*/handler/*.go` | **路由台账** + API 契约文档 + **时序图** + **入口全景** | 先增删台账行，再补/删对应 `### {METHOD} {path}` 小节 | 🔴 高 |
| `*.proto` / `*GrpcService.java` / `*Provider.java`(Dubbo) | **入口全景** + 时序图 | 更新 RPC 入口 | 🟡 中 |
| `*Listener.java` / `*Consumer.java` / `*Handler.java`(MQ) | **入口全景** + 时序图 | 更新 MQ/事件入口 | 🟡 中 |
| `*Job.java` / `*Task.java` / `@Scheduled` / cron 配置 | **入口全景** | 更新定时任务入口 | 🟡 中 |
| `*/service/*.java` / `*/service/*.go` | 模块功能清单 + **时序图** + **组件图** | 更新方法签名和描述 | 🔴 高 |
| `*/mapper/*.java` 或 `*.xml` | 领域模型文档 | 更新字段映射 | 🟡 中 |
| `application*.yml` / `*.env` | 业务规则配置文档 + **快速开始手册** | 更新配置值 | 🟡 中 |
| `*Test.java` / `*_test.go` / `*.spec.ts` | 测试覆盖报告 | 更新覆盖率数据 | 🟡 中 |
| `docs/*.md` / `README.md` | 业务知识文档 | 重新解析/新增 | 🟡 中 |
| `pom.xml` / `package.json` / `go.mod` | 技术指纹文档 + **快速开始手册** | 更新依赖版本 | 🟡 中 |
| `Dockerfile` / `docker-compose.yml` / `k8s/**` / `helm/**` / `.github/workflows/*` | **部署与运行拓扑** + **快速开始手册** | 更新构建/发布/运行链路；新增或删除证据文件时必须同批改 `deployment.md` 的 `source_files`（`validate` 按 §6.8 分母对账） | 🟡 中 |
| `Makefile` / `justfile` / `scripts/*` | **部署与运行拓扑**（构建入口章节）+ **快速开始手册** | 更新发布命令；不计入部署证据分母，不单独触发部署页生成 | 🟢 低 |
| `*.sql` / Flyway/Liquibase 迁移脚本 | 领域模型文档 + **引用关系图** | 更新 DB Schema | 🟡 中 |
| `.commitlintrc` / `CONTRIBUTING.md` / `.github/PULL_REQUEST_TEMPLATE.md` / `.github/ISSUE_TEMPLATE/*` | **贡献指南**（含 🎫 Issue 流转身） | 更新规范说明与 Issue 模板口径 | 🟢 低 |
| 中间件/依赖配置变更（连接池、超时、重试、MQ） | **故障排查手册** | 更新受影响入口的定位顺序与判定证据 | 🟡 中 |
| 大规模重构 (≥10 个文件) | **引用关系图** + **组件图** + **类图** | 全量重生成图谱 | 🔴 高 |
| 主树知识页被改写（`.aisdd/knowledges/**` 且无 `content_language`） | 语言树对应页 `knowledges/{lang}/**` | 同批把语言页置 `translation_status: pending` + `status: stale`，翻译回填后改回 `done`（`validate` 比对 `###` 小节数与契约 `entry_count`，见一致性保障 §5） | 🔴 高 |

**接口相关补充规则**：
- **先读 `impact-report.factChanges` 再动笔**：接口事实以 `ROUTE {METHOD} {path}` 出现，其他入口以 `{KIND} {value}` 出现（`SCHEDULED` / `MQ_CONSUMER` / `MQ_PRODUCER` / `RPC` / `RPC_METHOD` / `EVENT_LISTENER`），符号事实以 `{kind} {name}` 出现。`requiresLedgerUpdate: true` 表示这批变更里有接口/入口增删——**必须同批改路由台账与契约小节**，不得只刷新模块页就交付
- 只改注释、格式化等"事实无变化"的文件也会进 `changed`（按整文件哈希）；此时以 `factChanges` 为空为准，不必动接口页
- `source_files` 必须是精确相对路径的**文件清单**（引擎 `diff` 按精确路径 + 目录前缀 + glob 匹配，但目录与通配会掩盖遗漏，仍要求逐文件穷举）；含路由的 Controller 文件必须至少出现在一页契约里
- 路由删除：台账行与契约小节必须同批删除，不得只删其一（`validate` 会以差集报错）
- 只改路由前缀（类级 `@RequestMapping`）也算接口变更：所有拼接路径都要重算

### 增量更新触发示例

**示例 1: 新增一个退款 Service 方法**

```diff
# Git Diff 摘要: 1 file changed
+ src/main/java/com/example/service/impl/RefundServiceImpl.java

  + public RefundVO applyRefund(Long orderId, RefundApplyDTO dto) { ... }
```

→ 触发更新: `tech/code_blocks/refund-service.md` (方法清单) + `tech/diagrams/sequence-diagrams.md` (可能新增时序图)

**示例 2: 修改数据库表结构(Flyway 迁移)**

```diff
# Git Diff 摘要: 1 file changed
+ src/main/resources/db/migration/V20_add_refund_reason_column.sql

  + ALTER TABLE refund ADD COLUMN reason VARCHAR(255) COMMENT '退款原因';
```

→ 触发更新: `business/domain-model.md` (更新 Refund 实体字段) + `tech/diagrams/class-diagram.md` (更新类图) + `tech/diagrams/reference-graph.md` (引用关系图)

**示例 3: 依赖升级**

```diff
# Git Diff 摘要: pom.xml
- <spring-boot.version>3.1.0</spring-boot.version>
+ <spring-boot.version>3.2.0</spring-boot.version>
```

→ 触发更新: `tech/fingerprint.md` (技术指纹版本) + `manual/quickstart.md` (更新 Spring Boot 版本说明)

**示例 4: 大型重构(微服务拆分, 15 个文件变更)**

```diff
# Git Diff 摘要: 15 files changed
M src/main/java/com/example/service/OrderService.java
D src/main/java/com/example/service/PaymentService.java  ← 迁移到独立服务
+ src/main/java/com/example/client/PaymentServiceClient.java ← 新增 HTTP 客户端
...
```

→ 触发: **图谱全量重建** (组件图 + 时序图 + 类图 + 引用关系图) + 建议记录 ADR

---

## 知识库一致性保障 ⭐

> 解决知识库"信息重复、过期无人管、手写被覆盖"三大问题。所有生成/更新必须遵守本节。

### 1. 单一事实来源（SSOT）

**每个信息只能有一个"权威定义处"，其他文档通过引用或标注 `generated_from` 关联，禁止重复维护。**

| 信息 | 单一事实来源（SSOT） | 派生/引用处 |
|------|---------------------|-------------|
| 架构分层与依赖方向 | `tech/architecture/overview.md` | 组件图、manual/project-overview 引用它 |
| 技术栈与依赖版本 | `tech/fingerprint.md` | manual/project-overview、quickstart 引用它 |
| 实体与字段定义 | `business/domain-model.md` | ER 图、contracts 引用它 |
| 接口契约（逐接口，必产物） | `tech/contracts/*.md`（小节标题 `### {METHOD} {path}`） | capabilities、modules 聚合引用它 |
| 路由分母台账 | `tech/contracts/route-ledger.md` | 入口全景、契约页对账引用它 |
| 项目入口全景(HTTP/RPC/MQ/定时器/事件) | `tech/entrypoints.md` | capabilities、contracts、模块聚合引用它 |
| 业务规则 | `business/rules-config.md` | domain-model 状态机引用它 |

**规则**：
- 派生文档写"见 `tech/architecture/overview.md`"，不复制内容
- 更新时只改 SSOT，派生处通过增量更新同步，禁止多头维护
- 违反 SSOT（重复定义且不一致）的条目标记 `status: stale` 并提示合并

### 2. 机器 Staleness 检测（不依赖 LLM 自觉）⭐

**增量更新时用 Git 时间戳与文件哈希做确定性过期判断，而非仅靠 LLM 感觉。**

```bash
# 对每个知识条目，比较"其关联源文件最近修改时间" 与 "条目 last_updated"
SOURCE_MTIME=$(git log -1 --format=%ct -- <source_file>)   # 源文件最近提交时间戳
ENTRY_UPDATED=$(<条目的 last_updated 时间戳>)

if SOURCE_MTIME > ENTRY_UPDATED; then
  # 源文件比条目新 → 条目过期
  mark stale "<source_file> 已更新，知识条目过期，需重写"
fi

# 或使用文件哈希：源文件 hash 变化但条目 hash 未变 → 过期
```

**规则**：
- 过期条目自动标记 `status: stale`，且必须在增量更新报告中列出
- `stale` 条目在下次更新时**优先重写**，不得跳过
- `deprecated`（源已删除）条目进入 `archive/` 或删除，并记录原因

### 3. 人工编辑保护 ⭐

**自动生成/更新时，必须保留人工编辑过的内容段，禁止整体覆盖。**

**约定**：人工补充/修改的段落用标记包裹，自动更新时原样保留：

```markdown
<!-- KB-HUMAN-START: 人工维护段，自动更新不得覆盖 -->
这里是人补充的业务背景、踩坑记录、历史决策，自动生成跳过此段。
<!-- KB-HUMAN-END -->
```

**规则**：
- frontmatter 增加 `manual_edited: true`（如存在人工维护段）
- 自动更新流程：先识别并暂存 `KB-HUMAN-*` 段，再重写其余部分，最后回填人工段
- 删除人工段需用户确认，禁止自动删除

### 4. 人工干预命令（kb-edit）🆕

> 对齐 Qoder Repo Wiki 的 Generate/Modify/Supplement/Rewrite 人工干预能力。用户在 AI 生成基础上直接下达编辑指令。

```yaml
kb-edit 命令族:
  kb-edit --modify --target=<知识库路径> "<修改说明>"
  kb-edit --supplement --target=<知识库路径> "<补充内容>"
  kb-edit --rewrite --target=<知识库路径> "<重写说明>"
```

**执行规则**：
- 修改/补充内容自动包裹 `KB-HUMAN-START/END` 标记（见 §3），后续自动更新不得覆盖
- frontmatter 设置 `manual_edited: true`
- 更新 INDEX.md 变更日志，操作者记为 `user`
- `--rewrite` 会重写全文但保留所有 `KB-HUMAN-*` 段
- （未来）修改同步到 knowledge cards 向量索引，保证检索一致性

### 5. 多语言知识树（zh / en）与翻译对账 🆕

> 对齐 Repo Wiki 的中/英独立目录。**主树（无 `content_language`）是唯一事实来源**，语言树是它的派生物；翻译不是"再写一遍知识"，而是结构对齐的转写，因此必须有机器对账。

**触发条件**（默认只生成中文主树，禁止自动复制语言树）：
- 用户明确要求英文/双语知识库，或 `wiki_plan.yaml` 声明了目标语言；
- 团队里有非中文使用者需要直接阅读知识页（否则多语言只增加维护面与漂移风险）。

**生成与回填流程**：

```bash
# 1) 建待翻译树：逐页复制主树，注入 4 个字段并把 status 置为 stale
node .aisdd/bin/knowledge-engine.js language-init . --language en
node .aisdd/bin/knowledge-engine.js language-init . --language en --dry-run   # 只看计划，不写文件

# 2) Agent 逐页翻译回填（见下表规则），完成后
node .aisdd/bin/knowledge-engine.js validate .
```

`language-init` 写入的字段：

| 字段 | 值 | 说明 |
|------|-----|------|
| `content_language` | `en` | 标记这是语言页；`validate` 的接口对账与 Git 对账只统计无此字段的**主树**页，避免双语重复计数 |
| `translation_status` | `pending` → 翻译后改 `done` | `pending` 期间 `status` 必须是 `stale`（引擎建树时已置为 `stale`） |
| `source_document` | 相对 `knowledges/` 的主树路径 | 例 `tech/modules/order.md`；翻译期间不得改写 |
| `uuid` | 主页 uuid + `-{lang}` | 保证全局唯一，卡片与索引不会与主页撞 id |

**翻译回填规则**（Agent 必须逐条遵守）：
- `INDEX.md` 也会被复制进语言树，但它没有 frontmatter，`validate` 只校验带元数据的知识页；回填时同样要翻译语言树内 INDEX 的标题与说明，链接路径保持相对同一语言树
- 结构一一对应：标题层级与数量、表格行数、Mermaid/代码块数量保持一致；不得合并、删减或"顺手补充"主树没有的事实
- 契约页的 `### {METHOD} {path} - {标题}`：`METHOD` 与 `path` **原样保留**（机器按它们对账），只翻译标题与其后正文
- `entry_count`、`contract_ledger`、`denominator`、`source_files` 一律与主页相同，不得重算
- `KB-HUMAN-START/END` 人工段必须保留，翻译其内容而不是删除标记
- 每页翻译完成才把 `translation_status` 改为 `done` 并更新 `last_updated`；`pending` 页保持 `status: stale`
- 主树页面过期（`status: stale`）时，对应译页不得标 `done`；先更新主树，再重译

**机器对账**（`validate` 的 `translation` 汇总，违反即 error 并 `exit=2`）：

| 检查 | 判定 |
|------|------|
| 溯源 | 语言页的 `source_document` 必须存在且指向主树页面 |
| 状态一致 | `translation_status: pending` ⇒ `status: stale`；`translation_status: done` ⇒ 主页 `status` 不是 `stale` |
| 结构一致 | 译页 `###` 小节数 == 主页 `###` 小节数；契约页额外要求 `entry_count` 相等且 `### {METHOD} {path}` 条目集合相等 |
| 标识唯一 | 全库 `uuid` 不得重复（含主树与语言树之间） |


---

## 知识检索加载策略（下游消费约定）🆕

> 统一规定下游 Skill（task-planner / task-executor / tech-generate 等）如何按需加载知识，避免"整库读入"造成 token 浪费与噪音。

**三档加载策略**:

| 档位 | 适用问题 | 加载路径 | 加载内容 |
|------|----------|----------|----------|
| L1 全局 | "项目做什么/技术栈是什么/架构如何" | `INDEX.md` 全局上下文 + `manual/project-overview.md` | 一页纸级 |
| L2 模块 | "某模块职责/API/流程是什么" | `INDEX.md` 模块维度索引 → `tech/modules/*.md` 聚合文档 | 先读 `kb_card` 摘要段，不够再读正文 |
| L3 细节 | "方法签名/实体字段/规则值" | `INDEX.md` 类型维度 → 对应条目 UUID → 精准切片 | 只加载目标条目，不得加载整文件 |

**加载原则**：
- **先索引后文档**：任何检索先从 `INDEX.md` 出发，禁止盲目枚举文件
- **先聚合后细节**：模块问题优先读聚合文档（含 kb_card），细节缺失才下沉到 code_blocks/contracts
- **先 kb_card 后正文**：模块聚合文档的 `kb_card` 段（200 字内）可满足大部分规划决策，正文按需加载
- **manual/ 默认跳过**：人读手册仅在生成人读内容（文档/回复）时加载；AI 决策检索默认跳过
- **引用不复制**：跨文档信息一律走 SSOT 引用，下游加载时遵循"读到引用 → 按需跳转"

**依赖图一跳扩展（`search` 的 `related`）**🆕：
- `search --query` 先按路径/符号/入口/依赖打分得到种子文件，再对**分数最高的 10 个种子**沿 manifest 解析出的 import 边取**一跳**邻居；邻居条目带 `from`（命中种子）、`via`（import 标识符末段）、`direction`（`imports` = seed 依赖该文件 / `imported-by` = 该文件依赖 seed）与 `symbols`/`entrypoints`/`sha256`
- `score` 为种子分数的半值（向上取整），`related` 按分数降序、最多 20 条；`graph.expanded` 给出本次扩展出的邻居数
- 邻居只收录**能被唯一解析到具体文件**的 import（符号名或同名文件在项目中唯一命中）；解析不到或多义的一律不进 `related`，避免把标准库/三方包当项目邻居
- 用途是"改 X 会影响谁"的影响面初筛：`related` 是候选清单而不是结论，下游（tech-generate / task-planner）据此再读对应文件确认，禁止只凭 `related` 下判断
- 跨跳需求（A→B→C）由调用方以邻居为新 query 再跑一次 `search`，引擎不做无限扩散，防止返回集合失控

---


## 知识库文档规范

> 📖 完整文档规范与模板见: [docs/templates.md](./docs/templates.md)
>
> 包含所有文档类型定义、通用元数据规范、各类型 Markdown 模板（业务术语表、领域模型、API契约、入口全景、经验沉淀条目等共13种）以及 INDEX.md 完整模板。

---

## 输出产物

> 📋 完整输出产物列表见: [docs/outputs.md](./docs/outputs.md)
>
> 包含业务知识库、技术知识库、可视化图谱、工程使用手册所有产物的路径、说明及适用模式。

---

## 使用场景 & 注意事项

> 🚀 典型使用场景与注意事项见: [docs/scenarios.md](./docs/scenarios.md)
>
> 包含旧项目首次接入、新项目初始化、日常增量更新、可视化图谱查看、ADR记录、工程手册刷新、人工干预、wiki_plan 配置等10个场景示例，以及质量保证、性能优化、版本控制等注意事项。

---

## 相关 Skill

- **前置 Skill**: [init](../init/SKILL.md) - 必须先完成项目初始化
- **后续 Skill**: 
  - [prd-generate](../prd-generate/SKILL.md) - 使用知识库辅助 PRD 生成
  - [prd-review](../prd-review/SKILL.md) - 使用知识库辅助 PRD 评审
  - [tech-generate](../tech-generate/SKILL.md) - 使用知识库辅助技术设计
  - [tech-review](../tech-review/SKILL.md) - 使用知识库辅助技术评审
  - [task-planner](../task-planner/SKILL.md) - 使用知识库理解上下文进行任务拆解
  - [task-executor](../task-executor/SKILL.md) - 使用知识库指导代码实现
  - [delivery-archive](../delivery-archive/SKILL.md) - 交付时更新知识库
  - [cause-review](../cause-review/SKILL.md) - 复盘输出知识沉淀段，归档时汇入 FAQ
  - [test-feedback](../test-feedback/SKILL.md) - 测试问题反馈，沉淀测试经验
