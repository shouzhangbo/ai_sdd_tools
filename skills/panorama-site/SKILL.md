---
skillId: panorama-site
name: 项目全景视图站点
version: 1.0.0
description: >
  在 knowledge-init 知识库之上做"入口驱动的副作用还原 + 全景渲染"。复用知识引擎已抽取的入口分母，
  补齐引擎没有的能力：每个入口读写哪张表哪些字段、缓存操作、MQ 生产消费、出站调用，
  并据此产出可交互的单文件 HTML+SVG 站点（接口定义视图、交互视图、数据流视图、信息流视图）
  与缺口清单。本 Skill 不重新扫描入口分母、不重画架构五视图。
  当用户提到"这个接口动了哪些表""数据从哪来到哪去""画数据流/信息流""入口全景站点""接手一个陌生项目要全景"时使用。
trigger:
  - knowledge-init 已生成知识库（至少含 tech/contracts/ 与 tech/diagrams/）后
  - 用户要求梳理接口副作用、数据流、信息流或生成交接用全景站点
  - 用户手动执行 panorama-site
commands:
  panorama-extract: 抽取事实（路由/SQL/缓存/MQ/出站）到 facts.json
  panorama-build: 逐个入口填充模型（entries/data-flow/info-flow）
  panorama-check: 跑门禁校验
  panorama-render: 模型渲染为单文件 HTML+SVG
dependencies:
  - knowledge-init
  - constitution
output:
  - .aisdd/knowledges/panorama/facts.json（工具产出，禁止手改）
  - .aisdd/knowledges/panorama/meta.json entries.json data-flow.json info-flow.json（Agent 填充）
  - .aisdd/knowledges/panorama/check-report.json（门禁结果，含 exit 语义）
  - .aisdd/knowledges/visualizations/panorama.html（单文件离线站点）
  - .aisdd/knowledges/panorama/findings.md（缺口与风险清单）
templates:
  - skills/panorama-site/templates/meta.template.json
  - skills/panorama-site/templates/entries.template.json
  - skills/panorama-site/templates/data-flow.template.json
  - skills/panorama-site/templates/info-flow.template.json
tags: [panorama, entry, side-effect, data-flow, info-flow, lineage, svg, html, handover]
---

# 项目全景视图站点 Skill

## 1. 定位

一句话：**把"这个接口动了什么数据"变成可查、可点、可验收的事实与图。**

架构五视图、路由台账、接口契约、ER/组件/时序图仍归 `knowledge-init` 所有，本 Skill 只引用不重画。

| 事实 | 拥有者 | 本 Skill 的关系 |
|---|---|---|
| 入口分母（路由/定时/MQ/RPC/事件） | `knowledge-init` + `knowledge-engine.js scan` | **只读引用**，不自扫；分母不一致即判 P0 |
| 接口契约（参数/响应/错误码） | `knowledge-init` `tech/contracts/` | 只读引用 |
| ER 图、组件图、时序图、五视图 | `knowledge-init` `tech/diagrams/`、`tech/architecture/` | 只读引用，站点内以链接指向 |
| **表/字段读写、缓存操作、MQ 生产、出站调用** | **本 Skill** | 新增事实层，落到 `facts.json` + `entries.json` |
| **数据流模型与信息流矩阵** | **本 Skill** | 仓库内此前无覆盖 |
| **交互式 HTML+SVG 站点** | **本 Skill** | 模型驱动生成，输出到 `visualizations/` |

**做**：入口副作用还原、表清单与分类、数据流/信息流建模、四视图渲染、一致性门禁、缺口识别。
**不做**：性能调优、代码质量评分、重构方案、业务正确性判断、架构五视图重绘、运行时数据自动采集。

**硬约束**
1. 每条结论带 `evidence`（`文件:行号`）与双轴置信度（见 §2.6）。
2. 填不出的字段只允许写 `unknown` 并声明 `availability`，**禁止**用推测值凑满模板（见 §2.7）。
3. 站点与图**一律由模型渲染生成**，禁止手写 SVG/HTML；模型改了必须重跑 render。
4. 产物不得含真实业务数据样例、密钥、内网地址、账号密码。

## 2. 术语（本 Skill 的语义基座）

### 2.1 四类节点，各有唯一前缀
| 前缀 | 含义 | 判定 |
|---|---|---|
| `EP-{KIND}-{NNN}` | 入口：执行起点 | 有稳定标识 + 有触发方 + 执行语义可界定。KIND ∈ HTTP/RPC/MQ/JOB/EVENT/WS/CLI/LIFECYCLE/SYNC |
| `OUT-{NNN}` | 出站依赖：第三方/下游 | **不是执行起点**，只有发起方与被调方，单独建档，不与 EP 混类 |
| `T-{NNN}` | 表（逻辑表） | 分片物理表归一到逻辑表并标 `sharded: true` |
| `CA-{NNN}` / `MSG-{NNN}` | 缓存键族 / MQ 主题 | 键族按去参化模式记录，如 `feed:{noteId}` |
| `N-{NNN}` | 数据流节点 | 带 `role` ∈ source/process/store/sink |
| `L-{NNN}` / `IF-{NNN}` / `FND-{NNN}` | 数据流边 / 信息项 / 缺口 | — |

图与模型一律引用 ID 而非中文名，便于机器对账。

### 2.2 入口四要素与分母
四要素缺一即视为内部调用，不建入口卡：稳定标识（路径/主题/任务名/方法签名）、明确触发方、可界定的执行语义、可寻址的代码位置。

"可被观测"**不作为建档前置条件**（小型项目普遍无 APM，否则大量入口漏档）；流量观测只作为生命周期标签的输入之一。

入口分母来源二选一，且必须写进 `meta.json.denominator.source`：
- `engine_scan`：取 `knowledge-engine.js scan` 的入口事实（默认）。
- `manual`：引擎识别不了该框架或路由为运行时动态注册时，人工登记并在 `meta.json` 声明，逐条带证据。

### 2.3 副作用（本 Skill 的核心产物）
每个入口的 `side_effects` 六类，全部来自代码证据：
`tables_read` / `tables_write`（表 + 字段 + 经由哪个 Mapper 语句）/ `cache`（op + 键族 + TTL）/ `mq_produce` / `mq_consume` / `external`（引用 `OUT-*`）。

一个入口确实无副作用时，必须写 `side_effect_none_reason`；空数组且无原因即判缺口。

### 2.4 逻辑层归属（允许合并，禁止虚构）
`L0 横切`（Filter/Interceptor/AOP/全局异常）、`L1 契约适配`、`L2 应用编排`、`L3 领域能力`、`L4 数据访问`、`L5 外部集成`。

按**职责**归属，不按包名。小型项目常见 `Controller → Service → Mapper` 三层，允许：

```json
{ "layers": [ { "layer": "L2=L3", "collapsed_in": "StyleNoteServiceImpl", "evidence": ["src/.../StyleNoteServiceImpl.java:120"] } ] }
```

**禁止**为填满六层而虚构类或方法；某层无独立承载时写 `collapsed`，不写空壳。

下钻停止条件：命中 L4/L5 即停（只记表字段/外部契约）；命中 `shared` 通用组件即停并标注；递归深度 > 8 记 `truncated: true`。

### 2.5 四视图（本 Skill 的产物，注意与架构五视图区分）
| 视图 | 回答 | 形态 | 完成判据 |
|---|---|---|---|
| 接口定义视图 | 有哪些入口、各自做什么、动什么数据 | 目录表 + 入口卡 | 分母 100% 建档；每卡有副作用或无副作用原因 |
| 交互视图 | 入口经过哪些组件，最终连到哪些存储/中间件/外部系统 | 分层静态连线图（SVG） | 无悬空节点；边全部可回溯到 `facts.json` |
| 数据流视图 | 数据从哪来、怎么变、存到哪、谁消费 | 四列 DFD（源/加工/存储/汇） | 核心实体字段血缘闭环或显式标 `partial` 并登记缺口 |
| 信息流视图 | 什么业务信息给谁用、断了会怎样 | 矩阵表（信息项 × 消费者）+ 三类差异标注 | 每个信息项的消费者来源标注为 代码/人工/待确认 三者之一 |

**交互图 ≠ 时序图**：交互图讲"连到什么"，无时间顺序；讲时间顺序的一律回 `knowledge-init` 的 `sequence-diagrams.md`，站点内链接过去，不重画。

时序/流程图分档规则（引用 knowledge-init 时同口径）：L1 系统级（10~20 节点）／L2 服务内（主干+关键分支+分支条件表）／L3 代码级（仅核心算法，或直接写 `文件:行号` 代替图）。

### 2.6 置信度拆成两轴，不许压成一个字母
- `confidence.source` ∈ `S`(静态代码) / `R`(运行时:trace/日志/监控) / `H`(人工确认) / `I`(推断)——**证据来源**
- `confidence.strength` ∈ `strong` / `medium` / `weak`——**推断强度**

关系推断强度基准：DDL 外键 → strong；SQL join 命中 → strong；代码显式关联 → medium；命名约定推断 → weak。
图上虚线/半透明只看 `strength`，不看 `source`。与 `knowledge-engine` 的 `code_confirmed/runtime_verified/partial/discovered` 四态保持映射：S→code_confirmed，R→runtime_verified，I→partial。

### 2.7 `unknown` 三态（决定"漏填"算不算缺口）
凡不一定能从代码得到的字段（`owner`、`callers`、`sla`、`rate_limit`、`idempotency.strategy` 等），只允许三种写法：

| 写法 | 含义 | 校验 |
|---|---|---|
| 具体值 + `evidence` | 代码/配置可证 | 通过 |
| `{ "value": "unknown", "availability": "no_input", "missing_input": "APM" }` | 缺输入源，非分析漏项 | 通过，计入待人工确认 |
| `{ "value": "unknown", "availability": "not_found", "reason": "全仓无重试配置" }` | 查过确认不存在 | 通过 |
| 字段缺失、空串、`"N/A"`、`"TBD"` | **漏填** | **P1 缺口，阻断** |

这条区分是本 Skill 所有覆盖率统计可信的前提：不区分就会逼出幻觉值。

### 2.8 数据流 vs 信息流（严格分离）
**数据流（物理）**：节点四元 role；边类型 `insert|read|update|delete|sync|subscribe|derive`；粒度三级 系统级/表级/字段级（字段级只对核心实体，默认 3~5 个）；每条边必标 同步异步、触发方式、幂等、失败处理；频率与量级允许按 §2.7 写 unknown。

**信息流（语义）**：要素为 信息项 / 生产者 / 消费者 / 载体 / 时效 / 准确性 / 决策用途 / 断供影响。表达用矩阵表，**不画连线图**。
消费者来源限定三种，其余一律进待确认：`代码可证`（本仓内的下游查询/导出/上报）、`用户确认`（标 H，带确认人）、`待确认`（不得当作结论）。

**三类差异必须显式标注（信息流的价值所在）**
| 类型 | 含义 | 判定档位 |
|---|---|---|
| `data_without_info` | 写了没人消费（僵尸表/僵尸列） | **机器可判**：facts 有写无读 / 有读无写 / DDL 列全仓零引用 |
| `info_without_data` | 靠文档、Excel、群消息、口头传递 | **仅人工**：仓内无证据，只能提问 |
| `semantic_drift` | 同字段被不同消费者读出不同含义 | **半自动**：同列在多入口且 `purpose` 文本不一致 → 只标"疑似"，不下结论；跨系统含义须人工确认 |

## 3. 输入
| 档位 | 内容 | 缺失时 |
|---|---|---|
| 必需 | 代码仓库 + 已初始化的 `knowledge-init` 知识库 | 知识库缺失则先跑 `knowledge-init`，本 Skill 不代劳 |
| 强建议 | DDL 或 `docs/` 建表脚本、`application*.yml` | 表分类退化为按命名推断，`strength` 降为 weak |
| 可选 | 网关访问日志、APM trace、调度平台配置、MQ 控制台、配置中心 | 列入 `待人工确认项`；按 §6 换用对应门槛档 |
| 明确不做 | 自动连接线上系统拉数据 | 任何需凭据的输入由人工放文件到 `.aisdd/knowledges/panorama/inputs/` |

## 4. 工作流

### S0 前置确认
读 `.aisdd/knowledges/.engine/manifest.json`；不存在则先跑 `node .aisdd/bin/knowledge-engine.js scan .`。
确认知识库已有契约页与图页；缺失即中止并请用户先跑 `knowledge-init`。

### S1 事实抽取（工具，可重跑）
```bash
node .aisdd/bin/panorama-extract.js .
```
产出 `panorama/facts.json`：路由（含类级前缀拼接与 `${}` 未解析标注）、MyBatis XML/注解 SQL 与 MyBatis-Plus `BaseMapper`+`@TableName` 的表字段与语句类型、动态 SQL 多分支表（`conditional: true`）、分片表族归一、缓存操作、MQ 主题、出站客户端、表引用计数。
**抽取器只做确定性事实**，不做跨方法调用链推断——链路绑定由 Agent 在 S2 完成并带证据。

### S2 模型填充（Agent 逐入口，分批交付）
以 `facts.json` 为唯一事实来源填 `entries.json`。批次与裁剪：
1. 按"调用方可确认 + 写副作用 + 变更频率"排序，先做 Top 10~20 入口的完整卡，其余先只填 `id/kind/identifier/purpose/side_effects`。
2. CRUD 读接口占比 > 70% 时，同构入口允许 `pattern_ref` 引用一份通用调用模式说明，逐卡只填差异字段（见 §7）。
3. 再做 `data-flow.json`（先表级，再对 3~5 个核心实体做字段级血缘）与 `info-flow.json`。
4. 每批结束写进度留痕（§4.S5 状态行），不得一次跑完再交付。

### S3 门禁校验
```bash
node .aisdd/bin/panorama-check.js .
```
规则见 §6。`exit=2` 表示存在 P0/P1，必须补全或降级声明后重跑，**不得**直接 render 交付。

### S4 渲染与交付
```bash
node .aisdd/bin/panorama-render.js .
```
写 `visualizations/panorama.html` 并在 HTML 内嵌模型指纹；`check` 会校验指纹，模型改而未重渲即 P0。

### S5 状态留痕（每阶段末尾原样写入报告）
```
分母: engine_scan | manual → 声明入口 {N} 条 | facts {M} 条 | 差集 {列出或 none}
建档: {已建档}/{分母} = {x}%（未深入 {K} 条，逐条列明）
副作用: 含写副作用 {a} 条 | 无副作用已给原因 {b} 条 | 空且无原因 {c}（c 必须为 0）
表归类: {已归类}/{facts 表总数}（未归类逐条列）
血缘: 核心实体 {n} 个，字段级闭环 {p} 个 | partial {q} 个（已登记缺口）
置信度: S {n1} / R {n2} / H {n3} / I {n4}；运行时证据状态: verified | unverified
门禁: P0 {x} / P1 {y} / P2 {z} → PASS | BLOCK
自检行: 站点 HTML 指纹与当前模型一致: yes|no；未手写 SVG: yes|no；无敏感数据: yes|no
```

## 5. 产物目录
```
.aisdd/knowledges/
  panorama/
    facts.json          # 工具产出，禁止手改
    meta.json           # 模式/分母/输入可得性/生成时间/提交号
    entries.json        # 入口卡与副作用
    data-flow.json      # 数据流节点/边/字段血缘
    info-flow.json      # 信息项矩阵 + 三类差异
    check-report.json
    findings.md
    inputs/             # 人工放入的日志/导出件（可选）
  visualizations/panorama.html
```
模型用 **JSON 而非 YAML**：本仓库校验器统一零依赖，`manifest.json`/`service-map.json`/`cards.json` 已是同一约定；YAML 需引解析器或写子集解析器，收益不抵风险。

## 6. 门禁规则（三档归属，只有"机器"档算硬阻断）

| ID | 规则 | 档位 | 级别 |
|---|---|---|---|
| P-01 | 悬空引用：模型引用的 `EP/OUT/T/CA/MSG/N/L/IF` ID 不存在 | 机器 | P0 |
| P-02 | 证据失效：`文件:行号` 不存在或行号越界 | 机器 | P0 |
| P-03 | 分母不一致：`entries` 数 ≠ `meta.denominator.entry_count` ≠ `facts` 入口数（`manual` 时须声明且逐条带证据） | 机器 | P0 |
| P-04 | 副作用与事实冲突：模型声明的表不在 `facts.tables` 内，或声明 `read` 而 facts 显示该语句为写 | 机器 | P0 |
| P-05 | 表未归类：`facts` 出现的表在 `tables` 清单外且未标 `unclassified` | 机器 | P0 |
| P-06 | 漏填：必填字段缺失/空串/`N/A`/`TBD`（`unknown` + `availability` 不算漏填） | 机器 | P1 |
| P-07 | 无副作用无原因：入口 `side_effects` 全空且缺 `side_effect_none_reason` | 机器 | P1 |
| P-08 | 有表无写入入口：表在 facts 有写语句但无任何入口声明写它 | 机器 | P1 |
| P-09 | 敏感数据：产物命中私钥/密码/内网地址模式 | 机器 | P0 |
| P-10 | 模型与站点不一致：HTML 内嵌指纹 ≠ 当前模型指纹 | 机器 | P0 |
| P-11 | 血缘未闭环：`partial/unknown` 的字段级血缘未在 `gaps` 登记 | 机器 | P1 |
| P-12 | 僵尸候选：表/列 facts 显示有写无读或有读无写 | 机器（判据机械，结论待确认） | P2 |
| P-13 | 疑似语义漂移：同列在多入口且 `purpose` 文本不一致 | 半自动 | P2 |
| P-14 | 分层违规：L4 反向依赖 L1、跨层直连 | 半自动（Agent 判，工具不阻断） | P1 |
| P-15 | 信息流消费者无来源标注 | 仅人工 | P1 |
| P-16 | 运行时对账差异：流量有静态无 → 抽漏；静态有流量无 → 僵尸 | 仅人工（需外部输入） | P0/P1 |

P0 未清零或未获用户显式接受，不得宣告完成。

## 7. 验收门槛（分子分母都要有来源）

**禁用指标**：`analysis_mode = static` 时不得使用"场景流量覆盖率""入口活跃度"等任何依赖运行时的门槛——没有分母就不要报百分比。

| 指标 | `static` | `static_manual_ledger` | `static_with_runtime` |
|---|---|---|---|
| 入口建档率 | 100% | 100% | 100% |
| 深入分析率（完整入口卡） | Top 20 或 ≥30% | Top 20 或 ≥30% | 按流量 Top 场景 ≥80% |
| 表归类率 | 100%（含 `unclassified` 显式声明） | 同 | 同 |
| 核心实体字段血缘 | 3~5 实体闭环或标 partial | 同 | ≥90% |
| 证据率（带 evidence 的结论） | ≥95% | ≥95% | ≥95% |
| P0 | 0 | 0 | 0 |

## 8. 渲染规范

- **模型驱动**：`panorama-render.js` 读四个模型 + `facts.json` 生成单文件 HTML；禁止任何手写 SVG。
- 布局：数据流图左→右四列（源/加工/存储/汇），同层按 `domain` 分组；节点 > 40 时自动按域聚合为域级节点并保留下钻。交互视图按 EP → 组件 → 资源三层。
- 视觉编码：写=实线粗、读=细线、sync=虚线、derive=点线；风险红角标；`strength=weak` 半透明；每图带图例。
- 必备交互四项：① 悬停高亮上下游完整血缘 ② 点击节点下钻到入口/字段级 ③ 按视图类型/置信度过滤 ④ 全局搜索（入口 ID、路径、表、列、信息项）。
- 工程性：节点带 `<title>` 与 `aria-label`；纯静态离线可开；页脚显示生成时间、提交号、模型指纹、`runtime_evidence` 声明。
- 信息流用矩阵表 + 热力标注，不画连线图。

## 9. 裁剪与降级

| 情况 | 处理 |
|---|---|
| 无 APM/网关日志 | `analysis_mode=static`，全站标 `runtime_evidence: unverified`，禁用运行时指标 |
| 框架抽取器识别不了（动态注册路由、非主流 ORM） | 走 `denominator: manual` + 人工登记；facts 缺口写进 findings，不猜测 |
| 无 DDL | 表分类按命名推断，`strength: weak`，并在 findings 声明"表分类未经 DDL 证实" |
| 项目规模大 | 只做 Top N 深入，其余仅入目录并标 `deep: false`；未深入清单必须可见 |
| 闭源依赖/外部黑盒 | 以契约建模，标 `blackbox: true` |
| 小型 App 后端（CRUD 为主） | 同构入口用 `pattern_ref` 指向通用调用模式（Controller→Service→Mapper，统一响应包装，鉴权走拦截器），逐卡只填差异；数据流图默认表级，字段级仅 3 个核心实体 |

增量：`git diff` 触达的文件在 `facts` 中命中哪些入口 → 只重填这些入口卡并重渲；`check` 的 P-10 保证不会残留旧站点。

## 10. 反模式自检（交付前逐条勾选）
- 是否重复扫了一遍入口分母，与 knowledge-init 台账形成两套事实？（必须否）
- 是否为了填满模板编造了 `owner`/`sla`/`callers`？（对照 §2.7 抽查 3 条）
- 是否把静态推断当事实（反射、动态路由、SPI 场景）？
- 交互图是否退化成了时序图（有时间顺序就该回知识库链接）？
- 信息流是否退化成数据流别名？消费者是否都有来源标注？
- 是否把全部表塞进一张图？
- 是否手写了 SVG？模型改动后是否重渲？
- 是否在没有运行时分母时报了流量覆盖率？
- 产物是否混入真实数据、密钥、内网地址？

## 11. 输出格式（findings.md）
```
① 概览与结论：规模数字（入口/表/MQ/出站）、Top 5 缺口、置信度与运行时声明
② 接口定义视图：入口明细表（ID/协议/标识/作用/鉴权/幂等/副作用/生命周期/置信度）
③ 交互视图：入口 → 组件 → 资源
④ 数据视图：表分类清单、核心实体字段血缘、数据流图
⑤ 信息视图：信息项矩阵 + 三类差异
⑥ 缺口清单：按 §6 规则 ID 分组，P0/P1/P2 + 建议动作 + owner
⑦ 附录：待人工确认项、未深入范围、证据索引、指向 knowledge-init 五视图的链接
```
