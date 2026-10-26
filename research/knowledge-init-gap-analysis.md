# knowledge-init 缺口分析 — 对标 Qoder Repo Wiki

> **背景**：本文件在 [repowiki.md](./repowiki.md) 调研基础上，补充 2026-07 官方文档与内部演讲的最新信息，并针对当前 `skills/knowledge-init/`（v3.0.0）逐项盘点缺口。
> **调研时间**：2026-08
> **配套图表**：[diagrams/knowledge-init-architecture.gif](./diagrams/knowledge-init-architecture.gif)（动画全景）、[diagrams/knowledge-init-information-flow.svg](./diagrams/knowledge-init-information-flow.svg)（信息流）、[diagrams/knowledge-init-data-flow.svg](./diagrams/knowledge-init-data-flow.svg)（数据流）

---

## 一、Qoder Repo Wiki 最新调研补充（2026-08）

基于 [Qoder 官方文档](https://docs.qoder.com/zh/user-guide/repo-wiki)（2026-07 更新）与 Qoder 工程师公开演讲（《Qoder 如何构建代码库理解能力》），在 repowiki.md 基础上新增确认以下事实：

| # | 新确认能力 | 详情 |
|---|-----------|------|
| 1 | **检索引擎四路融合** | 语义向量检索 + 关键字检索 + **图检索** + RepoWiki 知识检索，结果智能融合。Repo Wiki 不只是"文档展示"，而是**参与问答与 Agent 任务**（新增功能、修复漏洞、代码定位） |
| 2 | **/knowledge-plan 命令** | 对话中输入 `/knowledge-plan` 即可创建/编辑 `wiki_plan.yaml`，无需手写 YAML |
| 3 | **wiki_plan.yaml 增加 hints 字段** | 除 template/notes/documents/scope 外，每个页面白名单条目支持 `hints`（额外写作提示）与 `parent`（父页面） |
| 4 | **人工修改 → 知识卡反向同步** | `/knowledge` 的修改/补充/重写会被标记保护，且**反向同步到对应的 Knowledge Card**——"人的判断真正嵌入知识资产" |
| 5 | **企业版 10 万文件** | 2026-07 企业版将代码库分析上限提升至 100,000 文件（个人版仍为 10,000） |
| 6 | **专有总结模型** | Repo Wiki 背后有专门训练的总结模型做"隐性知识显性化"，非通用 LLM 直出 |
| 7 | **共享/编辑/导出** | 2025-12 起支持 Wiki 共享（Teams 同步）、人工编辑、导出 |
| 8 | **三种更新触发确认** | ① 首次一键生成 ② 代码变更检测（签名/类/端点不一致 → 只重生成受影响部分）③ Git 目录同步（直接编辑 Markdown 后 Sync） |

---

## 二、knowledge-init 已对齐的能力（无需再补）

先盘点 v3.0.0 已具备、与 Qoder 对齐的部分，避免重复建设：

| Qoder 能力 | knowledge-init 对应实现 | 状态 |
|-----------|------------------------|------|
| 代码变更增量更新 | 增量更新管线：Git Diff 分析 → 变更文件→知识条目映射表 → 重写/归档 | ✅ 已对齐 |
| 人工编辑保护 | `KB-HUMAN-START/END` 标记段 + `manual_edited` frontmatter | ✅ 已对齐（方向一致） |
| 机器 staleness 检测 | Git 时间戳 + 文件哈希确定性过期判断 | ✅ 已对齐（Qoder 未公开此机制细节） |
| 文件上限与排除路径 | 引擎：`DEFAULT_IGNORES` 目录剪枝 + 敏感路径过滤 + 单文件 1 MiB 阈值 + `wiki_plan.scope`（.gitignore 语义子集，v3.7）；`knowledge_include/exclude`（config.yaml）**从未被引擎实现**，10000/2000 文件阈值仅 Agent 自查 | ⚠️ 部分对齐（范围配置口径已于 v3.7 收敛到 `wiki_plan.scope`，见 §八） |
| 模块聚合文档 | `tech/modules/*.md`（tech.module.aggregate，对齐"每模块一份文档"） | ✅ 已对齐 |
| 可视化图表 | 组件图/时序图/类图/ER 图/引用关系图（5 类 Mermaid） | ✅ 已对齐 |
| 工程手册 | manual/：概述/快速开始/贡献/FAQ/外部集成/ADR | ✅ 已对齐 |
| 团队共享 | `init` 把 `.aisdd/` 写入目标项目 `.gitignore`（知识库默认**本地生成物**）；共享需用户显式选择三条路径之一（收窄 ignore 提交正文 / 独立文档仓 / `export` 导出物），见 SKILL v3.5 | ⚠️ 原记"✅ 纳入 Git push/pull"为虚报：与 `init` 行为直接矛盾，v3.6 已改写（不存在自动提交知识库的代码） |
| SSOT 单一事实来源 | 架构分层/技术栈/实体/契约/规则各有权威定义处 | ✅ 超出（Qoder 未强调） |

---

## 三、缺口总表（按优先级）

> ⚠️ 本表是 **2026-08 调研快照**，"现状"列描述当时的 v3.0.0；每项的落地情况见 §五、§七与 §八，落地后暴露出的新口径差异集中在 §八。

| 优先级 | 缺口 | 现状 | Qoder 对应 | 影响 |
|--------|------|------|-----------|------|
| **P0** | **目标项目入口盘点**（HTTP/RPC/MQ/定时器/事件） | 只覆盖 HTTP API 路由 | 模块文档覆盖全部入口 | 知识库对非 HTTP 系统（RPC/消息驱动/定时任务系统）认知盲区 |
| **P0** | **预生成配置 wiki_plan** | 仅有扫描范围 include/exclude | `wiki_plan.yaml`（页面白名单/scope/notes/hints） | 无法"按需定向生成"，内容粒度不可控 |
| **P1** | **知识卡分层** | 只有文档层，无高密度知识单元 | Knowledge Card（AI 直读） | 下游 skill 每次都要读整篇文档，token 成本高 |
| **P1** | **对话经验自动沉淀** | 依赖 delivery-archive/cause-review 手动回写 | Conversation Memory 自动提取 | 踩坑经验流失，FAQ 靠"推断"起步 |
| **P1** | **人工干预命令（kb-edit）** | 有 KB-HUMAN 保护但无 Modify/Supplement/Rewrite 命令 | `/knowledge` 四操作 | 人工修订无标准入口，靠手工改文件 |
| **P2** | **检索策略文档化 / embedding 索引** | 靠 INDEX.md + LLM 读文件，无检索策略说明 | embedding 索引 + 四路融合检索 | 大项目检索成本高；下游 skill 检索行为不统一 |
| **P2** | **交付后自动同步闭环** | 靠 prompt 约定触发 kb-update，无 git hook 实体 | 代码变更自动检测 + Update | 遗忘更新时知识库悄悄过期 |
| **P3** | **多语言** | 固定中文 | zh/ en/ 独立目录 | 国际化团队不可用 |
| **P3** | **导出能力** | 无 | Wiki 导出 | 对外交付/交接不便 |

---

## 四、重点缺口详解

### 缺口 1（P0）：目标项目入口全景盘点 ⭐ 本次调研最关键发现

**问题**：knowledge-init 对"项目有哪些入口"的覆盖是**单通道的**——只扫描 HTTP Controller 路由（Phase 2.2 业务能力 + Phase 3.3 API 契约）。对于：

- **RPC 服务**：gRPC service/`*.proto`、Dubbo Provider、Thrift
- **MQ 入口**：Kafka/RabbitMQ/RocketMQ 的 @KafkaListener、消费者 Topic、生产者投递点
- **定时任务**：@Scheduled、XXL-Job/Elastic-Job 处理器、系统 crontab 脚本
- **事件监听器**：Spring EventListener、消息回调（支付回调等）是**被动 HTTP 入口**但未单独归类
- **其他通道**：WebSocket/SSE 端点、CLI 子命令

这些入口在知识库中**没有任何结构化清单**——而这正是理解"数据从哪进来、往哪出去"的第一入口。Qoder Repo Wiki 的模块文档天然覆盖这些（因为它按模块全量分析），我们的知识库却存在系统性盲区。

**落地建议**：新增产物 `tech/entrypoints.md`（`tech.entrypoint.catalog` 类型），输出**入口全景表**：

| 入口类型 | 检测依据 | 示例 |
|---------|---------|------|
| HTTP/REST | @RestController / @RequestMapping / router 注册 | POST /api/orders |
| RPC | *.proto、@DubboService、gRPC server | OrderService.GetOrder |
| MQ 生产者 | KafkaTemplate.send / MQ Producer API | topic: order.created |
| MQ 消费者 | @KafkaListener / Consumer 注册 | consumer group: order-svc |
| 定时任务 | @Scheduled / XXL-Job / cron | 订单超时关闭（每 1min） |
| 事件监听 | @EventListener / 回调 Controller | 支付回调 /api/pay/callback |
| 其他 | WebSocket/SSE/CLI | /ws/chat |

同时把该表挂入 INDEX.md 快速导航、增量更新映射表（新增 `*Listener.java`、`*Job.java`、`*.proto` 的变更映射）。

### 缺口 2（P0）：预生成配置 wiki_plan.yaml

**问题**：knowledge-init 目前是"全量泛生成"——生成什么文档由 SKILL.md 的固定管线决定，用户无法在生成前指定"只生成订单模块的 3 个页面"或"文档面向新工程师、聚焦业务流程"。`.aisdd/config.yaml` 的 `knowledge_include/exclude` 只控制了**扫描范围**，没控制**输出结构**。

**Qoder 做法**：`wiki_plan.yaml` 的 `documents` 白名单（title/goal/parent/hints）严格决定页面结构，`notes` 注入生成引导。

**落地建议**：
1. knowledge-init 步骤 0 增加检查 `.aisdd/knowledges/wiki_plan.yaml`，存在则：
   - `documents` 白名单 → 严格按列表生成对应文档（映射到 business//tech//manual/ 路径）
   - `scope.include/exclude` → 与现有 knowledge_include/exclude 合并
   - `notes` → 注入 Phase 2/3 的生成提示
2. 增量更新同样遵循该配置（新增文件不在白名单 → 不生成条目）

### 缺口 3（P1）：知识卡（Knowledge Card）分层

**问题**：Qoder 把知识拆成三层：**Wiki 文档（人读）→ Knowledge Card（AI 直读的高密度知识单元）→ Memory（对话经验）**。knowledge-init 目前只有文档层。`tech.module.aggregate` 是向"模块聚合"迈的一步，但仍是 Markdown 长文档，下游消费时（task-planner 的 `knowledge_snippets`）按 UUID 整篇加载，token 成本与 Qoder 的"知识卡精准加载"差距明显。

**落地建议**（分两步）：
1. **轻量起步**：在模块聚合文档 frontmatter 增加 `kb_card` 摘要段（200 字内职责+入口+依赖+风险），task-planner 只加载 card 即可完成大部分规划决策；
2. **完整形态**：新增 `knowledges/cards/*.yaml` 结构化知识卡（架构卡/模块卡/Spec 卡），由 knowledge-init 在生成文档时同步提取，供 task-executor 按模块精准加载。

### 缺口 4（P1）：对话经验自动沉淀

**问题**：Qoder Memory 在**对话中自动提取**踩坑记录、决策依据、项目经验。ai-sdd 的 cause-review（5Why 复盘）与 test-feedback 能产出经验，但回写知识库（faq.md）是**手动约定**，没有自动提取与写入通道，闭环靠自觉。

**落地建议**：
1. cause-review/test-feedback 的输出模板增加"知识沉淀段"（标准格式：问题现象/根因/修复模式/适用边界）；
2. delivery-archive 归档时自动把该段写入 `manual/faq.md`（或 cards/ 经验卡）；
3. 对齐调研结论中"P1 对话经验沉淀"的落地路径。

### 缺口 5（P1）：人工干预命令 kb-edit

**问题**：KB-HUMAN 保护解决了"自动更新不覆盖人工修改"，但**人工修改本身没有标准入口**——Qoder 的 `/knowledge` 提供 Modify/Supplement/Rewrite 三个操作并反向同步知识卡。knowledge-init 的 kb-* 命令家族（kb-update/kb-view/kb-adr/kb-manual）缺一个"改知识"的命令。

**落地建议**：新增 `kb-edit --modify/--supplement/--rewrite --target=<路径>`，自动包裹 KB-HUMAN 标记段；待知识卡落地后增加"文档修改 → 卡片反向同步"。

### 缺口 6（P2）：检索策略文档化 / embedding 索引

**问题**：Qoder 的 embedding 索引（100k 文件）+ 四路融合检索是"几乎不调工具就能答架构问题"的地基。knowledge-init 是纯 Markdown + LLM 读取，且**未文档化检索策略**——下游 skill 何时读 INDEX、何时读聚合文档、何时读全库，全靠各 skill 自行约定（现状：tech-generate 读 INDEX、task-planner 读 INDEX→snippets、task-executor 按 UUID 加载），行为不统一。

**落地建议**：
1. **P2-1（低成本高收益）**：在 knowledge-init SKILL.md 增加"知识检索加载策略"章节，明确三档策略：全局问题→INDEX 全局上下文；模块问题→模块维度索引→聚合文档；实现细节→按 UUID 精准切片；
2. **P2-2（可选）**：为 `.aisdd/knowledges/` 生成 embedding 索引文件（如 `knowledges/.index/embeddings.json`），供 task-executor 语义检索。

### 缺口 7（P2）：交付后自动同步闭环的"实体化"

**问题**：触发增量更新目前是**prompt 约定**（"Git 提交/PR 合并后自动触发"），没有 git hook 或任务校验实体兜底。Qoder 是产品级持续监控代码变更并提示 Update。若 Agent 某次忘记执行 kb-update，知识库会悄悄过期（好在 staleness 检测能在下次运行时兜底发现）。

**落地建议**：二选一或组合：
1. `init` skill 可选项：安装 `.git/hooks/post-commit` 钩子（仅输出提醒文本，不自动执行）；
2. `task-verify` 验收清单增加"知识库 staleness 检查"项（读 INDEX 变更日志与最近提交时间比对）。

### 缺口 8（P3）：多语言与导出

- **多语言**：~~当前版本固定中文~~ → v3.3 提供 `language-init`（按语言目录复制主树并注入 `content_language`/`translation_status: pending`/`source_document`，`status` 强制 `stale`、`uuid` 追加语言后缀），v3.7 补 `validate` 翻译漂移对账与主树/语言树更新映射（见 SKILL 一致性保障 §5）。
- **导出**：~~无~~ → v3.3 起 `knowledge-engine.js export` 生成单文件离线 HTML Wiki，用于交接与对外交付。

---

## 五、行动优先级建议

| 批次 | 内容 | 理由 | 状态 |
|------|------|------|------|
| **第一批（立即）** | ① 入口全景表 `tech/entrypoints.md` ② wiki_plan.yaml ③ 检索加载策略文档化 | P0+P2 低成本项，直接消除"入口盲区"与"生成粒度不可控"两大硬伤 | ✅ 已落地 (2026-08-12) |
| **第二批（近期）** | ④ kb_card 轻量摘要段 ⑤ kb-edit 干预命令 ⑥ 经验沉淀模板 | P1 项，构建"文档+卡+经验"三层雏形 | ✅ 已落地 (2026-08-12) |
| **第三批（已实现）** | ⑦ 独立 Knowledge Card ⑧ 可选 embedding 索引 ⑨ 非破坏式 Git hook | `.engine/cards.json`、显式 Provider 向量、pre-commit validate | ✅ 已落地 (v3.3) |
| **第四批（已实现）** | ⑩ 多语言目录 ⑪ kb-export 导出 | v3.3 落地 `language-init`（生成待翻译树）与 `export`（单文件离线 HTML Wiki）；**翻译闭环到 v3.7 才补齐**：`validate` 对账 `source_document`/`translation_status`/`###` 小节数/契约 `entry_count` 与全库 `uuid` 唯一 | ⚠️ v3.3 仅"骨架已落地"，对账门禁 v3.7 落地 |

---

## 六、一句话结论

> knowledge-init v3.0 在"文档生成"维度已与 Qoder Repo Wiki 基本对齐（增量更新、人工保护、staleness、图谱、手册、SSOT 甚至部分超出）；真正的差距在 **"入口盲区"（只盘点 HTTP，缺 RPC/MQ/定时器/事件）**、**"生成前可引导"（wiki_plan）**、**"知识可分层消费"（知识卡+经验沉淀）** 三件事上——补上这三件，它就是完整的"知识引擎"而不仅是"文档生成器"。

---

## 七、落地状态（2026-08-12，第一批+第二批已完成）

knowledge-init 已升级 **v3.1.0**，六个缺口全部落地：

| # | 缺口 | 落地位置 | 说明 |
|---|------|----------|------|
| ① | 入口全景盘点 (P0) | SKILL.md Phase 3.7 + templates.md §12 + outputs.md + INDEX 模板 | 7 类入口扫描策略（HTTP/RPC/MQ生产/MQ消费/定时/事件/其他）+ `tech/entrypoints.md` 模板；增量映射表新增 proto/GrpcService/Listener/Consumer/Job 变更行；SSOT 表登记入口全景 |
| ② | wiki_plan.yaml (P0) | SKILL.md 步骤 0.2 + scenarios.md 场景 10 | `.aisdd/knowledges/wiki_plan.yaml` 模板（notes/documents/scope/hints）+ 标题→路径映射规则表 + 增量更新遵循白名单 |
| ③ | 检索加载策略 (P2-1) | SKILL.md「知识检索加载策略」章节 | 三档策略 L1 全局/L2 模块/L3 细节 + 五条加载原则（先索引后文档/先聚合后细节/先 kb_card 后正文/manual 默认跳过/引用不复制） |
| ④ | kb_card 摘要段 (P1 第一步) | templates.md §8.5 + 通用元数据 | 聚合文档 frontmatter `kb_card` 字段 + 正文「🧠 KB Card」四维表（职责/入口/依赖/风险） |
| ⑤ | kb-edit 命令 (P1) | SKILL.md 一致性保障 §4 + scenarios.md 场景 9 + INDEX 变更日志 | modify/supplement/rewrite 三操作，自动包裹 KB-HUMAN 段、设 manual_edited、记变更日志（操作者 user） |
| ⑥ | 经验沉淀联动 (P1) | templates.md §13 + cause-review 模板 §8.4 + delivery-archive §4.5 | 四要素格式（问题/根因/修复/边界）；复盘输出知识沉淀段 → 交付归档自动汇入 faq.md「🧠 经验沉淀」区，附来源回溯链接 |

**联动变更**：
- [cause-review](../../skills/cause-review/templates/cause-review-template.md) 模板新增 §8.4 知识沉淀段
- [delivery-archive](../../skills/delivery-archive/SKILL.md) 新增 §4.5 经验沉淀归档流程

**v3.3 已落地补充**：`.engine/cards.json` 独立卡片及来源哈希、可选 OpenAI-compatible embedding 索引、非破坏式 pre-commit 校验钩子、`zh/en` 待翻译目录初始化、单文件离线 Wiki 导出，以及独立服务定位/HTML 运行地图。向量能力默认关闭，须显式配置 Provider，且只发送已确认卡片摘要。

---

## 八、v3.4 → v3.7 修复轮（2026-10-21）

起因是在真实目标项目（`~/workspace/zaizai-native-server`，只读取证）上跑知识库初始化后接口文档不完整，进而把"规则 → 机器门禁"这条线整体重审一遍。执行顺序按**验收重跑代价**合批，每批都以 `node tools/knowledge-engine.test.js` 全绿 + 场景文档实测输出为交付口径。

| 批次 | 项 | 引擎落点 | 机器门禁 |
|------|----|---------|---------|
| 1 | `scope.exclude` 解析 | `readScope` | `manifest.scope` 原样回显规则，配错可核对 |
| 1 | 扫描范围补齐（`.md`/配置/多语言源码） | `TEXT_EXTENSIONS`/`SPECIAL_FILENAMES` | `validate` 不再把 `README.md`、`docs/*.md` 类引用判为"路径不存在" |
| 1 | 版本控制口径自相矛盾 | SKILL 0.3 + 本地生命周期 | 只保留三条团队共享路径，无"自动提交知识库"表述 |
| 2 | diff 到事实级 | `factKeys`/`diffFactSet` → `factChanges` | `requiresLedgerUpdate: true` 时台账与契约小节必须同批改 |
| 2 | Git 三态预检与降级 | `gitState()` + `manifest.gitState` | 页里 `git_state` 与实测不符、非 ok 却 `active` → error；缺页 → warning |
| 2 | scope 支持 .gitignore 语义子集 | `compileIgnoreRule`/`isInScope` | 裸名/仅目录/锚定/`**`/`!` 五类行为各有断言（测试 root4） |
| 3 | 多语言翻译闭环 | `languageInit` + `checkTranslations` | 溯源、`translation_status`、`###` 小节数、契约 `entry_count`/条目集合、全库 `uuid` 唯一 → error |
| 3 | search 依赖图一跳 + `parent` 语义 | `dependencyEdges` + `validate` 层级检查 | `related.direction/via/from`；parent 自指/缺失/成环 → error；INDEX.md 按索引字段校验 |
| 3 | 部署与排障手册对账 | `deploymentEvidenceKind` + `checkOpsManuals` | 证据文件即分母：缺页、`source_files` 漏列、谎报 `active` → error；`Makefile` 不计入分母 |

**收尾**：skill `3.6.0 → 3.7.0`，引擎 `ENGINE_VERSION` 与 `sdd-install.js` 的 `KNOWLEDGE_ENGINE_VERSION` 同步 `0.3.0 → 0.4.0`（安装清单记录的版本必须与二进制自报版本一致）。

### 仍缺的部分（本轮明确未实现，不得当作已对齐）

1. **扫描成本阈值不打算做成门禁（设计决定，非缺口）**：10000 文件总数、单目录 2000 文件、扫描超时都只是 Agent 侧的"先报告再动作"提示；引擎只强制单文件 1 MiB 阈值、`DEFAULT_IGNORES` 目录剪枝与敏感路径过滤。理由：合理上限随项目规模/技术栈差异极大，写成 `validate` 的 error 会让大项目首次初始化直接失败，也把"范围是否合适"这个只有用户能回答的问题伪装成机器结论。
2. **`wiki_plan` 的输出侧字段**：`repowiki.documents` 白名单、`parent`/`hints`、`notes` 注入全部是 Agent 侧约定；引擎 `readScope` 只读 `scope.include/exclude`。"按需定向生成"目前无机器保证。
3. **`kb-edit`**：modify/supplement/rewrite 三操作没有引擎实现，KB-HUMAN 段保留、`manual_edited` 与变更日志全靠 Agent 自觉。
4. **对话经验自动沉淀**：只有 cause-review → delivery-archive 的归档写入通道；`validate` 能检测 FAQ 出现 `### 🧠`（并据此要求排障手册），但"从对话中自动提取经验"仍缺，与 Qoder Conversation Memory 的差距未消除。
5. **四路融合检索**：`search` = 关键字打分 + 依赖图一跳 +（需显式配置 Provider 的）embedding，没有语义/知识检索的融合排序。
6. **部署证据分母的静态性**：按文件名与目录规则识别，CI 里 heredoc 生成的清单、外部仓库的 Helm values 扫不到——这类"证据在仓库外"的链路只能进「待确认」并保持 `status: stale`。
7. **知识卡反向同步**：人工编辑 Markdown 后不会回写 `.engine/cards.json` 以外的一致性保证，卡片只在 `scan`/`update`/`cards` 时重建。

