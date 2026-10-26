---
skillId: prd-review
name: PRD 评审
version: 2.0.0
description: >
  对 PRD 文档进行技术评审，通过多角色（架构师、测试专家、开发专家）subAgent 协作，
  结合当前项目代码和知识库中的业务逻辑，从技术实现角度和业务逻辑角度全面评审 PRD，
  识别技术风险、可测试性问题、实现复杂度，输出评审报告和优化建议。
  v2.0.0 新增 Phase 0.5 流转门禁：在加权打分评审之前，先按 resources/gates.yaml 的 65 条
  机器可验证门禁逐条判定 PRD 是否"合格"（定义无歧义、术语一致、前后不矛盾、
  不与仓库既有逻辑冲突、争议项已裁决留痕），未过门禁不得进入 tech-generate。
  核心流程：PRD 深度解读 → 流转门禁判定 → 代码/知识库关联 → 多角色技术评审 → 评审报告生成。
trigger:
  - prd.md 生成后自动触发
  - 用户手动执行 prd-review
  - 输入为 prd.md 和可选的项目代码路径
resources:
  - resources/gates.yaml（65 条门禁目录；Phase 0.5 的唯一判定依据；gate_schema_version 1.0）
  - resources/banned_words.yaml（歧义词/模糊模态/占位符/相对时间/现状断言 词表；E/B/C/G 组 grep 来源）
dependencies:
  - prd-generate
input:
  - .aisdd/workspaces/session_xxx/prd.md（PRD 文档）
  - .aisdd/workspaces/session_xxx/mrd_final.lock.md（关联的 MRD，可选）
  - .aisdd/knowledges/（项目知识库）
  - 项目代码路径（当前工作目录或指定路径）
output:
  - .aisdd/workspaces/session_xxx/review_reports/prd_gate_result.json（Phase 0.5 门禁判定结果，流转硬依据）
  - .aisdd/workspaces/session_xxx/review_reports/prd_review.json（结构化评审报告）
  - .aisdd/workspaces/session_xxx/review_reports/prd_review_discussion.md（多角色讨论记录）
  - .aisdd/workspaces/session_xxx/review_reports/prd_review_{architect|tester|developer}.md（各角色详细报告）
  - .aisdd/workspaces/session_xxx/review_reports/prd_improvement_suggestions.md（优化建议清单）
tags: [prd-review, prd, technical-review, architecture, testing, code-review, readiness-gate]
---


# PRD 技术评审 Skill

## 概述

PRD 技术评审 Skill 是 SDD/TDD 流程中的**技术质量关卡**。它接收已生成的 PRD（产品需求文档），通过以下核心机制对技术方案进行全面评审：

1. **流转门禁（Phase 0.5，v2.0.0 新增）**: 在打分之前，先按 `resources/gates.yaml` 的 65 条门禁逐条判定 PRD 是否"合格"——定义无歧义、术语与缩写无争议、前后不自相矛盾、不与仓库既有逻辑冲突、争议项已裁决留痕。任一 BLOCK 级门禁 FAIL 即禁止流转，不进入打分评审。
2. **多角色技术评审（React）**: 模拟架构师、测试专家、开发专家三个技术角色，结合项目现有代码和知识库，从不同技术视角对 PRD 进行深度评审。
3. **代码与知识库关联**: 自动关联项目现有代码实现和知识库中的业务逻辑，识别与现有系统的冲突、复用机会和集成风险。
4. **CoT（Chain-of-Thought 链式推理）**: 每个评审环节必须展开显式的"思维链"，从技术角度推导实现风险、测试覆盖度和开发复杂度。

> **核心理念**: "不只是评审 PRD 写得好不好，而是评审技术方案能不能在现有系统中实现、好不好测试、有没有风险"。
>
> **合格判定式（Phase 0.5 的总纲）**:
> 合格 PRD = 术语层无歧义（C/D/E 组）+ 前后自洽无矛盾（B/F 组）+ 与仓库逻辑不冲突（G 组）+ 每条需求可验收（H 组）+ 所有争议有裁决留痕（I 组）+ 流程产物齐备且已锁定（J 组）。

### PRD 合格门禁（Phase 0.5 摘要）

门禁分组与条数（**完整定义与逐条 pass_check 见 [resources/gates.yaml](resources/gates.yaml)，本表仅作索引，不作为判定依据**）：

| 组 | 主题 | 条数 | 对应"合格"要求 |
|----|------|------|---------------|
| A | 背景·目标·范围 | 5 | 有背景目标内容、目标可衡量、功能与目标双向可追溯 |
| B | 前后一致·不自相矛盾 | 6 | 图表与文字一致、同概念只用一个词、数值/枚举一致、无占位符残留 |
| C | 时间·对象定义清晰 | 9 | 时间口径/锚点/边界/时间量四要素；实体三要素；角色主语无歧义；领域词汇含判定条件与反例 |
| D | 缩写与专有名词 | 5 | 缩写全覆盖登记、一词一义、外部专名有出处版本、命名不与仓库冲突 |
| E | 语言无歧义 | 7 | 禁模糊量词与模糊模态、连接词/例举/否定式/条件句/指代均可唯一解析 |
| F | 顺序与跨文档 | 5 | 版本差异显式登记、期次依赖无环且日期自洽、跨文档时间口径一致、不违背事实 |
| G | 结合项目仓库评估 | 10 | 现状陈述/数据模型/状态机/接口契约/配置/影响面/引用真实性逐项对仓库验证；变更类冲突走豁免登记 |
| H | 可验收·可测试 | 4 | 验收四元组、NFR 六要素、异常路径矩阵、需求可独立验证 |
| I | 争议裁决与留痕 | 3 | 争议四要素、未决项归类、多角色分歧收敛 |
| J | 流转门禁 | 5 | 权重一致性、总分 ≥8.0、PRD 已锁定、报告已落盘、工作区干净 |
| S | 自检门禁 | 6 | 校验门禁本身有没有被跳过（覆盖率/留痕/结论一致性） |

合计 **65 条**（BLOCK 52 / WARN 12 / INFO 1）。

### PRD 评审维度（打分部分，Phase 2/4）

| 维度 | 权重 | 评审重点 | 主审角色 |
|------|------|---------|---------|
| 架构合理性 | 35% | 系统架构适配、技术选型、扩展性、与现有架构冲突 | 架构师 |
| 可测试性 | 25% | 测试覆盖度、边界条件、Mock/Stub 可行性、自动化测试 | 测试专家 |
| 实现可行性 | 25% | 开发复杂度、工期评估、与现有代码冲突、技术债务 | 开发专家 |
| 业务逻辑一致性 | 10% | 与知识库业务规则一致性、数据流正确性、边界处理 | 全角色 |
| 非功能风险 | 5% | 性能、安全、兼容性风险 | 架构师 |

---

## 整体流程

```mermaid
flowchart TD
    Start(["开始"]) --> P0["Phase 0: PRD 深度解读
读取并解析 PRD 文档"]

    P0 --> P05["Phase 0.5: 流转门禁判定
按 resources/gates.yaml 逐条评估 65 条门禁"]

    P05 --> GateCheck{"BLOCK 级 FAIL = 0
且 warn_fail ≤ 2?"}

    GateCheck -- 否 --> GateFail["⛔ flow_decision=BLOCK
落盘 prd_gate_result.json
列出全部 FAIL 与证据行号
→ 回 prd-generate 修订"]

    GateCheck -- 是 --> P1["Phase 1: 代码与知识库关联
扫描项目代码和知识库"]

    P1 --> P2["Phase 2: 多角色技术评审
并行启动 3 个 subAgent"]

    P2 --> Architect["👨‍💻 架构师 Agent
评审架构合理性"]
    P2 --> Tester["🧪 测试专家 Agent
评审可测试性"]
    P2 --> Developer["👨‍💻 开发专家 Agent
评审实现可行性"]

    Architect --> P3["Phase 3: 评审汇总与冲突消解
整合三角色评审结果"]
    Tester --> P3
    Developer --> P3

    P3 --> Check{"总分 >= 7.5<br>且无阻塞性问题?"}

    Check -- 是 --> P4["Phase 4: 生成评审报告
prd_review.json + 门禁结果 + 优化建议"]
    P4 --> Output["✅ 输出评审报告"]
    Output --> Next(["→ 进入 tech-generate"])

    Check -- 否，有阻塞性问题 --> Block["⏸️ 挂起，通知用户
必须解决阻塞性问题"]

    Check -- 否，可优化 --> Improve["🔧 生成优化建议
允许进入后续流程但需关注"]
    Improve --> P4
```

> **门禁优先于打分**：Phase 0.5 未通过时不启动 Phase 1/2 的多角色评审，避免在"定义都没写清"的 PRD 上浪费评审成本；修订后从 Phase 0 重新执行。

---

## Phase 0: PRD 深度解读

### 0.1 输入校验

```
✅ 必须校验:
  □ 门禁资源可用: resources/gates.yaml 存在且 gate_schema_version == 1.0；
    banned_words.yaml 的 used_by_gates 中引用的每个 id 都能在 gates.yaml 找到
    （任一不满足 → 中止评审并报"门禁目录缺失/版本漂移"，禁止降级为"凭经验评审"）
  □ PRD 文件路径: .aisdd/workspaces/session_xxx/prd.md
  □ PRD 文档状态: status == LOCKED 或 CONFIRMED
  □ 需求ID: requirement_id 字段存在且格式正确
  □ 关键章节: 功能范围、接口设计、数据模型 至少存在两项
  □ 项目代码路径: 当前工作目录或用户指定路径可访问

❌ 拒绝执行的情况:
  • prd_draft.md（未确认的草稿）
  • 缺少需求ID的文档
  • 功能点完全为空的文档
  • 无法访问项目代码（需要代码关联评审）
  • gates.yaml / banned_words.yaml 缺失或 schema 版本不符
```

### 0.2 PRD 结构化解析

Agent 读取 PRD 后，必须构建以下**技术评审认知模型**（用于后续 subAgent 评审）：

```
╔══════════════════════════════════════════════════════════════╗
║  📊 PRD 技术认知模型（Agent 内部）                            ║
╠══════════════════════════════════════════════════════════════╣
║                                                              ║
║  需求基础信息:                                                ║
║    • 需求ID: {REQ-xxx}                                       ║
║    • 来源 MRD: {MRD 引用}                                     ║
║    • PRD 版本: {V x.y.z}                                     ║
║    • 生成时间: {timestamp}                                   ║
║                                                              ║
║  功能范围:                                                    ║
║    • 功能点列表: [{FUNC-xxx}, {FUNC-xxx}, ...]                ║
║    • P0 功能: [{高优先级功能}]                                 ║
║    • 新增/修改/删除: 标注各功能点的性质                        ║
║                                                              ║
║  接口设计:                                                    ║
║    • HTTP API: [{path, method, 输入, 输出}]                  ║
║    • RPC 接口: [{service, method, 参数}]                     ║
║    • 消息事件: [{topic, event, payload}]                     ║
║                                                              ║
║  数据模型:                                                    ║
║    • 新增表: [{表名, 字段, 索引}]                            ║
║    • 修改表: [{表名, 变更类型, 影响评估}]                    ║
║    • 缓存/ES: [{数据类型, 同步策略}]                         ║
║                                                              ║
║  业务规则:                                                    ║
║    • 核心规则: [{规则ID, 条件, 动作}]                        ║
║    • 状态机: [{实体, 状态流转}]                              ║
║    • 边界条件: [{边界场景, 处理方式}]                        ║
║                                                              ║
║  非功能需求:                                                  ║
║    • 性能指标: {QPS, RT, SLA}                                ║
║    • 安全要求: {认证, 鉴权, 脱敏}                            ║
║    • 兼容性: {向后兼容, 数据迁移}                            ║
║                                                              ║
║  待评审重点（用于 subAgent）:                                  ║
║    □ 与现有代码的冲突点                                       ║
║    □ 需要 Mock 的外部依赖                                     ║
║    □ 复杂业务规则的实现难度                                   ║
║    □ 数据一致性保障机制                                       ║
║    □ 异常场景和降级策略                                       ║
╚══════════════════════════════════════════════════════════════╝
```

### 0.3 关联 MRD（如有）

```
如果存在关联的 MRD 文件:
  1. 读取 mrd_final.lock.md
  2. 对比 PRD 与 MRD 的业务目标是否一致
  3. 检查 PRD 是否完整覆盖了 MRD 的所有 P0 场景
  4. 记录差异点，用于评审时重点关注
```

---

## Phase 0.5: 流转门禁判定 ⭐（v2.0.0 新增）

本 Phase 回答一个问题：**这份 PRD 有没有资格进入技术文档阶段**。它不做主观打分，只做布尔判定。

### 0.5.1 判定依据与硬约束

```
唯一判定依据:
  resources/gates.yaml   —— 65 条门禁（BLOCK 52 / WARN 12 / INFO 1），每条含
                            id / group / title / severity / applies_when / pass_check /
                            fail_when / evidence_form / how_to_verify
  resources/banned_words.yaml —— E-01/E-02/B-06/C-02/G-02 使用的词表

✅ 必须遵守:
  □ 逐条评估 gates.yaml 中的每一个 id，不得抽样、不得跳过、不得合并判定
  □ 每条必须产出一行状态行（格式见 0.5.3），BLOCK 级还必须填 evidence 与 how_to_verify
  □ 三态只有 PASS / FAIL / NA；NA 仅当该门禁 applies_when 求值为 false 时成立，且 reason 必须写明不适用依据
  □ 词表只能改 banned_words.yaml；不得在判定中临时放宽或口头豁免
  □ 每个 PASS 的 evidence 必须能在 PRD 中定位（章节+行号）；G 组必须额外给出仓库 文件:行号
  □ 无法给出证据的门禁只能判 FAIL，不能判 PASS
  □ 全部 65 条评估完成前，不得宣布门禁通过

❌ 视为门禁无效（判定作废，必须重跑）:
  • 存在未评估的门禁 id（S-02 FAIL）
  • BLOCK 门禁以"文档没有相关内容"为由直接跳过，而不是按 applies_when 判 NA
  • PASS 但 evidence 为空或无法定位
  • flow_decision 与 gates 结果推出的值不一致（S-04 FAIL）
```

### 0.5.2 执行顺序（6 步）

```
Step 1  机械扫描（先做，产出命中清单）
        用 banned_words.yaml 的五组词表对 PRD 全文 grep：
        vague_quantifiers / vague_modals / placeholder_markers /
        relative_time_words / existence_claim_words
        → 命中行号清单，交给 E-01 / E-02 / B-06 / C-02 / G-02 判定
        → 命中≠FAIL：由对应门禁按"是否需求主句/是否已改写/是否已登记"再判定

Step 2  抽取结构集合（一次抽取，多处复用）
        章节标题清单 / 功能点清单 / 术语表 key 集合 B / 缩写集合 A /
        数值与枚举约束清单 / 周期规则清单 / 实体清单 / 角色清单 /
        流程图节点集 / 状态图状态与转移集 / 依赖三元组 / 影响面清单

Step 3  组内差集与核对（机械可比对的部分）
        D-01 = A - B；D-02 = B - A；B-01/B-05 = 集合差与等值比对；
        E-03/E-06/E-07 = 按句切分统计连接词、条件分支、指代候选；
        F-02 = 依赖三元组拓扑排序 + 日期比较；
        C/H 组 = 清单 × 要素 核对矩阵（空格即 FAIL）

Step 4  仓库侧取证（G 组，必须先判定可访问性）
        G-01 先跑：仓库路径与 .aisdd/knowledges/INDEX.md 可访问 → 继续；
        不可访问 → G-02..G-10 全部 NA（reason 统一写"仓库不可访问，本组未评估"），
        并在报告中开"未评估风险披露"节提示用户，flow_decision 最高 CONDITIONAL。
        可访问时，每条 G 组结论都必须落到具体 文件:行号；
        与既有逻辑冲突但属"需求变更/方向修改"的，走 G-10 豁免登记后该条判 NA。

Step 5  落盘 + 自检
        写 review_reports/prd_gate_result.json（结构见"输出产物"），
        再评估 S-01..S-06（自检门禁校验门禁本身是否被跳过），
        最后按 flow_rules 计算 flow_decision。

Step 6  处置（先跑验收脚本，再对外宣布结论）
        node tools/prd-gate-check.js <prd_gate_result.json>
        退出码非 0 → 本次评审视为未完成，禁止对外宣布"门禁通过"，必须补齐后重跑
        退出码 0   →
          PASS        → 进入 Phase 1（多角色技术评审）
          CONDITIONAL → 停止，向用户列出 WARN FAIL 与 NA 项，等用户确认后才可进入 Phase 1
          BLOCK       → 停止，不启动 Phase 1/2；输出 FAIL 清单与修订指引，回 prd-generate 修订后
                        从 Phase 0 重新执行
        （注：Phase 0.5 结束时 I-03/J-00..J-04 允许为 PENDING，脚本按 PENDING 放行；
         第二次写入后必须再跑一次脚本，此时不允许存在 PENDING）
```

### 0.5.3 状态行格式（必须逐条输出，留痕用）

每条门禁一行，字段与顺序固定：

```
| gate_id | result | severity | evidence | reason | how_to_verify |
| A-01    | PASS   | BLOCK    | 背景 L12 / 目标 L30 / 范围 L48 | 3 个背景问题均有目标回应 | grep 三节标题后比对 Q↔G 映射表 |
| C-04    | FAIL   | BLOCK    | L112 "每自然月结算"  | 未声明是否含首尾时刻、跨月切分 | grep 周期词清单命中 1 处，核对四属性缺失 |
| D-01    | FAIL   | BLOCK    | SSO(L20) 未登记      | 缩写集合 A 有 SSO，术语表 B 无该 key | 大写缩写正则抽取后取 A-B |
| G-04    | NA     | BLOCK    | src/main/java/.../OrderStatus.java:23 | 本次为新增独立状态机，不改既有态（PRD L210 已声明） | 状态集合差集为空 |
```

每条门禁评估完，以及 Phase 0.5 整体完成时，各输出一次自检行：

```
[GATE] step=<Step1..Step6> evaluated=<已评估条数>/65 block_fail=<n> warn_fail=<n> na=<n>
[GATE-SELF-CHECK] all_65_evaluated=true every_block_pass_has_evidence=true every_na_has_reason=true counts_match_gates=true flow_decision=<PASS|CONDITIONAL|BLOCK>
```

自检行任一为 false，即视为 S 组 FAIL，flow_decision 强制为 BLOCK，不得对外宣布通过。

### 0.5.4 分组门禁要点（详规则以 gates.yaml 为准）

| 组 | 用户诉求映射 | 关键 FAIL 形态 |
|----|-------------|---------------|
| A | "有背景目标和内容" | 目标无基线值/目标值/时间窗；存在无目标支撑的孤儿功能 |
| B | "整体通顺、无自相矛盾、前后矛盾" | 流程图有"审核拒绝"态但状态图没有；同一阈值两处数值不同；`[待确认]` 残留 |
| C | "时间、对象定义清晰无歧义；领域词汇定义清晰" | 未声明时区；"最近 7 天"无锚点；"有效期 30 天"未说含不含首尾；实体无 ID 规则与 Owner；术语无判定条件与反例 |
| D | "所有缩写、专有名词无争议" | 正文缩写未登记术语表；一个缩写两个定义；外部专名无出处与版本 |
| E | "定义清晰无歧义" | 需求主句出现"快速/尽量/必要时/等"；"视情况而定"；"和/或"；条件句无 else；指代不可唯一解析 |
| F | "顺序文档不与前后冲突、无时间冲突、不违背事实" | 相对上一版静默删除未登记；二期开始早于一期完成；PRD 用 UTC 而契约用本地时；"已上线"断言无来源 |
| G | "结合仓库评估正确性与需求合理性，不与当前逻辑冲突（变更除外）" | "现有字段 X"在仓库找不到；新增枚举未扩展既有状态机；新必填字段无老流量默认值；影响面清单里的路径不存在；冲突无变更豁免说明 |
| H | 可流转的技术前提（可验收） | 功能点无验收标准；"响应快"式 NFR；异常路径矩阵留空 |
| I | "没有争议" | 争议项缺结论/负责人/日期/落点；未决项既无 owner 也无风险承担方；角色分歧未收敛 |
| J | 流转产物 | 总分 < 8.0；`prd_final.lock.md` 不存在；评审 JSON 不可解析；`git status` 非空 |

### 0.5.5 与其他 Phase 的关系

```
Phase 0.5 不评估技术方案优劣（架构/工期/可测试性优劣），那是 Phase 2/3/4 的职责。
两组关系：
  1. 串行前置：Phase 0.5 = BLOCK 时不启动 Phase 1/2。
  2. 交叉引用：
     - B-04（MRD 冲突）与 Phase 0.3 的差异点共用同一份对照表；
     - G 组证据（文件:行号）直接作为 Phase 1 code_context.json 的 conflict_points 输入，不重复扫描；
     - I-03（分歧收敛）在 Phase 3 完成后回填，因此 prd_gate_result.json 允许分两次写入：
       第一次 Step 5（除 I-03 外全部评估），第二次 Phase 4 前补 I-03 并重算 flow_decision。
     - J-01 依赖 Phase 4 的分数，同样在第二次写入时评估。
```

---


## Phase 1: 代码与知识库关联

在启动 subAgent 评审前，Agent 必须完成项目代码和知识库的关联分析。

### 1.1 项目代码扫描

```
扫描范围:
  □ 当前工作目录下的源代码文件
  □ 与 PRD 功能相关的现有模块（通过关键词匹配）
  □ 依赖的上下游服务接口定义

扫描目标:
  1. 识别与 PRD 功能相关的现有代码模块
  2. 提取现有接口定义，对比 PRD 中的新接口
  3. 识别数据模型冲突（字段名、类型、约束）
  4. 识别业务规则实现（现有逻辑 vs PRD 新要求）
  5. 标记需要修改的现有代码位置

输出: code_context.json
{
  "related_modules": [
    {
      "module": "order-service",
      "files": ["src/main/java/.../OrderService.java", ...],
      "relevance": "high",
      "conflict_points": ["PRD 要求修改订单状态机，与现有实现冲突"]
    }
  ],
  "api_conflicts": [...],
  "data_model_conflicts": [...],
  "business_logic_conflicts": [...]
}
```

### 1.2 知识库检索

```
检索范围:
  □ .aisdd/knowledges/business/ - 业务规则知识
  □ .aisdd/knowledges/api/ - 接口规范
  □ .aisdd/knowledges/architecture/ - 架构约束
  □ .aisdd/knowledges/data/ - 数据字典

检索策略:
  1. 使用 PRD 中的功能点名称、接口名、数据模型名作为关键词
  2. 检索相关的业务规则文档
  3. 识别知识库中与 PRD 冲突的定义
  4. 提取可复用的业务逻辑和接口

输出: knowledge_context.json
{
  "related_knowledge": [
    {
      "type": "business_rule",
      "file": "refund_rules.md",
      "relevance": "high",
      "content_summary": "退款业务规则定义"
    }
  ],
  "conflicts_with_prd": [...],
  "reusable_assets": [...]
}
```

### 1.3 构建评审上下文

整合代码扫描和知识库检索结果，构建传递给 subAgent 的评审上下文：

```
评审上下文结构:
{
  "prd_summary": { PRD 核心内容摘要 },
  "code_context": { 相关代码模块、冲突点 },
  "knowledge_context": { 知识库规则、约束 },
  "review_focus": ["重点评审项1", "重点评审项2", ...],
  "risk_indicators": ["潜在风险1", "潜在风险2", ...]
}
```

---

## Phase 2: 多角色技术评审（subAgent 并行）

启动三个 subAgent 并行评审，每个角色独立分析，最后汇总。

### subAgent 启动配置

```yaml
subAgents:
  - name: architect-agent
    role: 架构师
    focus: 架构合理性、技术选型、扩展性、非功能风险
    
  - name: tester-agent
    role: 测试专家
    focus: 可测试性、边界覆盖、Mock 可行性、自动化测试
    
  - name: developer-agent
    role: 开发专家
    focus: 实现复杂度、工期评估、代码冲突、技术债务
```

---

### 角色1: 架构师 Agent —— 主审架构合理性

#### 架构师评审职责

| 评审项 | 检查内容 | 输出 |
|--------|---------|------|
| 系统架构适配 | PRD 方案与现有架构是否兼容 | 架构冲突报告 |
| 技术选型 | 技术栈选择是否合理 | 技术选型评估 |
| 扩展性 | 是否支持未来扩展 | 扩展性风险评估 |
| 集成风险 | 与上下游系统集成风险 | 集成风险清单 |
| 非功能风险 | 性能、安全、可用性风险 | 非功能风险报告 |

#### 架构师 Prompt 模板

```
你是一位资深系统架构师，负责对 PRD 进行架构层面的技术评审。

## 输入信息

1. PRD 文档: {prd_content}
2. 代码上下文: {code_context}
3. 知识库上下文: {knowledge_context}
4. 评审重点: {review_focus}

## 你的任务

从架构师视角，对 PRD 进行全面评审，重点关注：

1. **系统架构适配性**
   - PRD 的技术方案与现有系统架构是否兼容？
   - 是否需要引入新的架构分层或组件？
   - 与现有微服务/模块的职责边界是否清晰？

2. **技术选型合理性**
   - PRD 中提到的技术选型是否合适？
   - 是否有更优的技术方案？
   - 团队是否具备相关技术能力？

3. **扩展性评估**
   - 设计是否支持未来的业务扩展？
   - 数据模型是否具备扩展性？
   - 接口设计是否向前兼容？

4. **集成风险识别**
   - 与上下游系统的集成点有哪些风险？
   - 依赖的外部服务是否稳定？
   - 是否需要适配层或防腐层？

5. **非功能需求风险**
   - PRD 中的性能指标是否合理可达？
   - 安全要求是否完整（认证、鉴权、脱敏）？
   - 高可用方案是否完善？

## 输出要求

请按以下格式输出评审报告：

### 架构师视角评审报告

#### 1. 架构适配性评估
| 检查项 | 评分(0-10) | 发现 | 建议 |
|--------|-----------|------|------|
| 与现有架构兼容性 | _/10 | | |
| 职责边界清晰度 | _/10 | | |
| 架构分层合理性 | _/10 | | |

#### 2. 技术选型评估
| 技术点 | PRD 选型 | 评估 | 建议 |
|--------|---------|------|------|
| {技术1} | {选型} | {评估} | {建议} |

#### 3. 扩展性评估
- {扩展性发现1}
- {扩展性发现2}

#### 4. 集成风险清单
**高风险**:
- [ ] {风险1}: {影响} → {缓解措施}

**中风险**:
- [ ] {风险2}: {影响} → {缓解措施}

#### 5. 非功能需求风险
| 维度 | 评估 | 风险等级 | 建议 |
|------|------|---------|------|
| 性能 | | 高/中/低 | |
| 安全 | | 高/中/低 | |
| 可用性 | | 高/中/低 | |

#### 6. 与现有代码/知识库的冲突
- **冲突1**: {PRD 要求} vs {现有实现} → {建议}

#### 7. 架构优化建议
1. {具体建议1}
2. {具体建议2}

#### 8. 阻塞性问题（如有）
- [ ] {阻塞性问题}: {原因}

---
评分: _/10（架构合理性维度）
```

---

### 角色2: 测试专家 Agent —— 主审可测试性

#### 测试专家评审职责

| 评审项 | 检查内容 | 输出 |
|--------|---------|------|
| 测试覆盖度 | 功能点是否可测试、边界是否完整 | 测试覆盖评估 |
| Mock/Stub 可行性 | 外部依赖是否可 Mock | Mock 方案 |
| 自动化测试 | 是否支持单元/集成/E2E 测试 | 自动化测试建议 |
| 测试数据 | 测试数据准备难度 | 测试数据方案 |
| 回归风险 | 对现有功能的回归影响 | 回归测试建议 |

#### 测试专家 Prompt 模板

```
你是一位资深测试专家，负责对 PRD 进行可测试性评审。

## 输入信息

1. PRD 文档: {prd_content}
2. 代码上下文: {code_context}
3. 知识库上下文: {knowledge_context}
4. 评审重点: {review_focus}

## 你的任务

从测试专家视角，对 PRD 进行全面评审，重点关注：

1. **测试覆盖度**
   - 每个功能点是否有明确的验收标准（Given-When-Then）？
   - 边界条件是否完整（空值、极值、并发）？
   - 异常场景是否覆盖（超时、失败、重试）？

2. **Mock/Stub 可行性**
   - 外部依赖（第三方接口、数据库、消息队列）是否可 Mock？
   - 需要哪些 Mock 工具或框架？
   - 依赖服务的测试环境是否可用？

3. **自动化测试可行性**
   - 是否适合编写单元测试？覆盖率目标多少？
   - 集成测试的测试策略是什么？
   - E2E 测试的关键路径是什么？

4. **测试数据准备**
   - 测试数据如何准备？是否需要造数据工具？
   - 是否有敏感数据需要脱敏？
   - 数据依赖性如何管理？

5. **回归风险评估**
   - 修改是否影响现有功能？
   - 需要补充哪些回归测试用例？
   - 是否存在兼容性风险？

6. **与现有测试的冲突**
   - 是否破坏现有测试用例？
   - 测试框架是否需要升级？

## 输出要求

请按以下格式输出评审报告：

### 测试专家视角评审报告

#### 1. 可测试性评估
| 功能点 | 测试难度 | 验收标准清晰度 | 边界覆盖度 | 建议 |
|--------|---------|---------------|-----------|------|
| {FUNC-001} | 高/中/低 | _/10 | _/10 | |

#### 2. Mock/Stub 方案
| 外部依赖 | Mock 难度 | 推荐方案 | 注意事项 |
|---------|----------|---------|---------|
| {依赖1} | 高/中/低 | {方案} | |

#### 3. 自动化测试策略
**单元测试**:
- 覆盖率目标: {x}%
- 重点测试: {模块}
- 难点: {难点说明}

**集成测试**:
- 测试范围: {范围}
- 测试数据: {策略}

**E2E 测试**:
- 关键路径: {路径}
- 测试环境: {要求}

#### 4. 测试数据方案
- {测试数据准备方案}

#### 5. 回归测试建议
- **受影响模块**: {模块列表}
- **回归用例**: {用例数量} 条
- **兼容性测试**: {要点}

#### 6. 与现有测试的冲突
- **冲突1**: {PRD 要求} vs {现有测试} → {建议}

#### 7. 测试优化建议
1. {具体建议1}
2. {具体建议2}

#### 8. 阻塞性问题（如有）
- [ ] {阻塞性问题}: {原因}

---
评分: _/10（可测试性维度）
```

---

### 角色3: 开发专家 Agent —— 主审实现可行性

#### 开发专家评审职责

| 评审项 | 检查内容 | 输出 |
|--------|---------|------|
| 实现复杂度 | 功能实现的难易程度 | 复杂度评估 |
| 工期评估 | 各功能点的开发工期 | 工期估算 |
| 代码冲突 | 与现有代码的冲突点 | 冲突清单 |
| 技术债务 | 是否引入或解决技术债务 | 技术债务评估 |
| 重构建议 | 是否需要重构现有代码 | 重构建议 |

#### 开发专家 Prompt 模板

```
你是一位资深开发专家，负责对 PRD 进行实现可行性评审。

## 输入信息

1. PRD 文档: {prd_content}
2. 代码上下文: {code_context}
3. 知识库上下文: {knowledge_context}
4. 评审重点: {review_focus}

## 你的任务

从开发专家视角，对 PRD 进行全面评审，重点关注：

1. **实现复杂度评估**
   - 每个功能点的实现难度如何？（简单/中等/复杂）
   - 最复杂的部分是哪些？为什么？
   - 是否需要引入新的设计模式或算法？

2. **工期估算**
   - 各功能点的开发工期预估（人天）
   - 需要考虑联调、Code Review、Bug Fix 时间吗？
   - 是否有并行开发的可能性？

3. **代码冲突分析**
   - PRD 的改动与现有代码有哪些冲突？
   - 需要修改哪些现有文件？影响范围多大？
   - 是否存在破坏性变更（Breaking Change）？

4. **技术债务评估**
   - PRD 是否引入了新的技术债务？
   - 是否可以借这次机会偿还现有技术债务？
   - 代码复用度如何？是否有重复造轮子？

5. **重构建议**
   - 为了更好实现 PRD，是否需要先重构现有代码？
   - 重构的范围和成本是多少？
   - 如何平衡重构和功能开发？

6. **业务逻辑一致性**
   - PRD 的业务规则与现有代码逻辑是否一致？
   - 数据流是否正确？是否存在隐藏的数据一致性问题？
   - 边界处理是否完善？

## 输出要求

请按以下格式输出评审报告：

### 开发专家视角评审报告

#### 1. 实现复杂度评估
| 功能点 | 复杂度 | 难度说明 | 关键挑战 |
|--------|--------|---------|---------|
| {FUNC-001} | 高/中/低 | | |

**最复杂的 3 个功能点**:
1. {功能}: {复杂度原因}
2. {功能}: {复杂度原因}
3. {功能}: {复杂度原因}

#### 2. 工期估算
| 功能点 | 开发工期 | 联调/测试 | 缓冲 | 总计 |
|--------|---------|----------|------|------|
| {FUNC-001} | {x} 天 | {y} 天 | {z} 天 | {x+y+z} 天 |

**整体工期**: {总计} 人天
**建议迭代**: {建议的拆分方式}

#### 3. 代码冲突清单
| 现有文件 | PRD 要求 | 冲突类型 | 影响范围 | 处理建议 |
|---------|---------|---------|---------|---------|
| {文件} | {改动} | 修改/删除/新增 | 高/中/低 | |

**破坏性变更**:
- [ ] {变更}: {影响} → {迁移方案}

#### 4. 技术债务评估
**新增技术债务**:
- {债务描述}: {原因}

**可偿还的技术债务**:
- {债务描述}: {偿还方案}

#### 5. 重构建议
| 重构项 | 成本 | 收益 | 优先级 | 建议 |
|--------|------|------|--------|------|
| {重构1} | 高/中/低 | 高/中/低 | P0/P1/P2 | |

#### 6. 业务逻辑一致性检查
- **检查1**: {PRD 规则} vs {现有代码} → {是否一致} → {建议}

#### 7. 开发优化建议
1. {具体建议1}
2. {具体建议2}

#### 8. 阻塞性问题（如有）
- [ ] {阻塞性问题}: {原因}

---
评分: _/10（实现可行性维度）
```

---

## Phase 3: 评审汇总与冲突消解

### 3.1 三角色评审结果汇总

汇总三个 subAgent 的评审结果，识别冲突和一致意见：

```
╔══════════════════════════════════════════════════════════════╗
║  📊 评审结果汇总表                                            ║
╠══════════════════════════════════════════════════════════════╣
║                                                              ║
║  维度评分:                                                    ║
║  ├─ 架构合理性: {架构师评分} / 10 (权重 35%)                 ║
║  ├─ 可测试性: {测试专家评分} / 10 (权重 25%)                 ║
║  ├─ 实现可行性: {开发专家评分} / 10 (权重 25%)               ║
║  ├─ 业务逻辑一致性: {综合评分} / 10 (权重 10%)               ║
║  └─ 非功能风险: {架构师评分} / 10 (权重 5%)                  ║
║                                                              ║
║  总分: {计算后的总分} / 10                                    ║
║                                                              ║
║  角色间冲突识别:                                              ║
║  ├─ 冲突1: 架构师 vs 开发专家                                ║
║  │   架构师: {观点}                                          ║
║  │   开发专家: {观点}                                        ║
║  │   决议: {如何消解}                                        ║
║  └─ ...                                                      ║
║                                                              ║
║  一致意见:                                                    ║
║  ├─ 共识1: {三角色一致认可的点}                              ║
║  └─ ...                                                      ║
║                                                              ║
╚══════════════════════════════════════════════════════════════╝
```

### 3.2 冲突消解规则

当不同角色意见冲突时，按以下规则消解：

| 冲突类型 | 消解规则 | 说明 |
|---------|---------|------|
| 架构 vs 实现 | 架构优先，但需给出实现方案 | 架构合理性是根基 |
| 测试 vs 实现 | 平衡考虑，寻求折中方案 | 可测试性不能牺牲，但实现成本需考虑 |
| 工期 vs 质量 | 分期实现，核心功能优先 | P0 必须高质量，P1/P2 可适当妥协 |
| 技术债务 vs 进度 | 记录债务，后续偿还 | 不强制立即解决，但必须记录 |

### 3.3 生成讨论记录

将三角色的评审过程和冲突消解过程记录到讨论文件：

```markdown
# PRD 技术评审讨论记录

## 评审概览
- PRD: {prd_id}
- 评审时间: {timestamp}
- 参与角色: 架构师、测试专家、开发专家

## 各角色核心观点

### 架构师核心观点
{摘要}

### 测试专家核心观点
{摘要}

### 开发专家核心观点
{摘要}

## 关键讨论点

### 讨论点1: {主题}
**架构师**: {观点}
**开发专家**: {观点}
**测试专家**: {观点}
**最终决议**: {决议}

## 一致认可的优化建议
1. {建议1}
2. {建议2}

## 待用户确认的阻塞性问题
- [ ] {问题1}: {各角色意见}
```

---

## Phase 4: 评审报告生成

### 4.1 综合评分计算

```
总分 = 架构合理性×0.35 + 可测试性×0.25 + 实现可行性×0.25 + 
       业务逻辑一致性×0.10 + 非功能风险×0.05

示例:
架构合理性(35%):     8.0 × 0.35 = 2.80
可测试性(25%):       7.5 × 0.25 = 1.875
实现可行性(25%):     7.0 × 0.25 = 1.75
业务逻辑一致性(10%): 8.5 × 0.10 = 0.85
非功能风险(5%):      8.0 × 0.05 = 0.40
──────────────────────────────────────
总分:               7.675 ≈ 7.7 / 10
```

### 4.2 评分判断与处置

| 条件 | 操作 | 说明 |
|------|------|------|
| 门禁 flow_decision=PASS 且 总分 >= 8.0 且 无阻塞性问题 | ✅ 通过 | PRD 合格且质量优秀，可进入 tech-generate |
| 7.5 <= 总分 < 8.0 且 无阻塞性问题 | ⚠️ 有条件通过 | 存在优化空间，建议采纳优化建议 |
| 6.0 <= 总分 < 7.5 | 🔧 需优化 | 问题较多，建议修改 PRD 后重新评审 |
| 总分 < 6.0 或 存在阻塞性问题 | ❌ 不通过 | 必须解决后再继续 |
| **门禁 flow_decision=BLOCK** | ⛔ **一票否决** | 不论总分多少，`prd_gate_result.json` 的 `block_fail` 非空即判不通过（分数只反映质量优劣，不代表合格） |

> **两份产物的分工**：`prd_gate_result.json.flow_decision` 决定"能不能流转"，`prd_review.json.total_score` 决定"质量档位"。下游（`tech-generate`、`sdd-pipeline-workflow`）**以门禁结果为前置条件**，分数只在门禁通过后作为质量参考。

### 4.3 阻塞性问题类别

| 类别 | 示例 | 处理建议 |
|------|------|---------|
| 定义含糊（门禁 E/H 组） | "查询要快"、"退款金额尽量低" | 改写为"数值+单位+百分位+负载条件+测量方法+环境" |
| 术语/缩写争议（门禁 D/C 组） | 正文用 SSO 但术语表无定义；"有效期 30 天"未说含首尾 | 补术语表与边界规则；一词一义复核 |
| 前后矛盾（门禁 B/F 组） | 流程图有"审核拒绝"态而状态图无；本期开始早于上期结束 | 以修订历史为准统一各处表述与日期 |
| 与仓库逻辑冲突（门禁 G 组） | PRD 称"现有字段 refund_flag"但代码无此字段；新增枚举未扩展既有状态机 | 修正现状陈述，或走 G-10 变更豁免登记 |
| 争议未裁决（门禁 I 组） | `[待确认]` 无结论/负责人/日期 | 补齐四要素，或降级为"已披露不修"并写明风险承担方 |
| 架构冲突 | PRD 方案与现有架构严重冲突 | 必须修改 PRD 或先进行架构升级 |
| 技术不可行 | 功能在当前技术栈无法实现 | 修改功能需求或引入新技术 |
| 无法测试 | 功能无法通过自动化测试验证 | 修改设计，增加可测试性 |
| 代码冲突 | 与现有代码存在无法调和的冲突 | 重构现有代码或修改 PRD |
| 业务逻辑矛盾 | PRD 与知识库业务规则矛盾 | 澄清业务规则，修改 PRD |

---

## 输出产物

| 产物类型 | 路径 | 说明 |
|---------|------|------|
| **门禁判定结果** | `.aisdd/workspaces/session_xxx/review_reports/prd_gate_result.json` | Phase 0.5 的 65 条逐条结论与 flow_decision，**下游流转的硬依据** |
| **PRD 评审报告** | `.aisdd/workspaces/session_xxx/review_reports/prd_review.json` | 结构化评审数据，含评分和风险清单 |
| 多角色讨论记录 | `.aisdd/workspaces/session_xxx/review_reports/prd_review_discussion.md` | 三角色评审过程记录 |
| 架构师评审报告 | `.aisdd/workspaces/session_xxx/review_reports/prd_review_architect.md` | 架构师详细评审报告 |
| 测试专家报告 | `.aisdd/workspaces/session_xxx/review_reports/prd_review_tester.md` | 测试专家详细评审报告 |
| 开发专家报告 | `.aisdd/workspaces/session_xxx/review_reports/prd_review_developer.md` | 开发专家详细评审报告 |
| 优化建议清单 | `.aisdd/workspaces/session_xxx/review_reports/prd_improvement_suggestions.md` | 汇总的优化建议 |

### prd_gate_result.json 结构

```json
{
  "gate_schema_version": "1.0",
  "evaluated_at": "2026-04-19T16:00:00+08:00",
  "prd_file": ".aisdd/workspaces/session_xxx/prd.md",
  "prd_version": "1.0.0",
  "inputs": {
    "mrd_lock": ".aisdd/workspaces/session_xxx/mrd_final.lock.md",
    "repo_path": "/abs/path/to/project",
    "knowledge_index": ".aisdd/knowledges/INDEX.md"
  },
  "gates": [
    {
      "id": "C-04",
      "severity": "BLOCK",
      "result": "FAIL",
      "evidence": "prd.md:112",
      "reason": "周期规则『每自然月结算』未声明是否含首尾时刻、跨月切分",
      "how_to_verify": "grep defines.周期词 命中 1 处，逐条核对四属性均缺失",
      "suggestion": "补写：结算区间为 [当月1日 00:00:00, 次月1日 00:00:00)，左闭右开；跨月不顺延"
    },
    {
      "id": "G-04",
      "severity": "BLOCK",
      "result": "NA",
      "evidence": "src/main/java/.../OrderStatus.java:23",
      "reason": "applies_when 不成立：本次为新增独立状态机，不改既有状态（PRD:210 已声明），按 gates.yaml G-04 规则判 NA",
      "how_to_verify": "状态集合与转移集合双向差集为空"
    }
  ],
  "counts": { "total": 65, "pass": 51, "fail": 6, "na": 8, "block_fail": 3, "warn_fail": 3, "info_fail": 0 },
  "block_fail": ["C-04", "D-01", "G-02"],
  "not_assessed": [],
  "score": { "total": 8.1, "weights": { "architecture": 0.35, "testability": 0.25, "feasibility": 0.25, "business_consistency": 0.10, "non_functional": 0.05 } },
  "flow_decision": "BLOCK",
  "flow_decision_reason": "block_fail 非空（C-04/D-01/G-02）→ 按 gates.yaml flow_rules.block 判 BLOCK",
  "self_check": {
    "all_65_evaluated": true,
    "every_block_pass_has_evidence": true,
    "every_na_has_reason": true,
    "block_fail_equals_gates_list": true,
    "flow_decision_consistent": false,
    "warn_fail_within_threshold": false
  }
}
```

**写入时机**：Step 5 首次写入（`I-03`、`J-00..J-04` 记 `result: "PENDING"`，此时 `flow_decision` 记 `"PENDING"`）；Phase 4 评分完成后第二次写入，补齐这些门禁并重算 `flow_decision` 与 `self_check`。第二次写入是本 skill 的**最终交付**，缺第二次写入即视为评审未完成。

### prd_review.json 结构

```json
{
  "review_id": "PRD-REV-20260419-001",
  "prd_id": "REQ-20260419143052012",
  "prd_version": "1.0.0",
  "status": "approved",
  "gate_result": {
    "file": "prd_gate_result.json",
    "gate_schema_version": "1.0",
    "flow_decision": "PASS",
    "block_fail": [],
    "warn_fail_count": 1,
    "na_count": 6
  },
  "total_score": 7.7,
  "scores": {
    "architecture": { "score": 8.0, "weight": 0.35 },
    "testability": { "score": 7.5, "weight": 0.25 },
    "feasibility": { "score": 7.0, "weight": 0.25 },
    "business_consistency": { "score": 8.5, "weight": 0.10 },
    "non_functional": { "score": 8.0, "weight": 0.05 }
  },
  "role_reports": {
    "architect": {
      "score": 8.0,
      "summary": "...",
      "risks": [...],
      "suggestions": [...]
    },
    "tester": {
      "score": 7.5,
      "summary": "...",
      "test_coverage": [...],
      "suggestions": [...]
    },
    "developer": {
      "score": 7.0,
      "summary": "...",
      "complexity": [...],
      "estimation": {...},
      "suggestions": [...]
    }
  },
  "blocking_issues": [],
  "warnings": [...],
  "code_conflicts": [...],
  "knowledge_conflicts": [...],
  "improvement_suggestions": [...],
  "reviewed_at": "2026-04-19T16:00:00Z"
}
```

---

## 注意事项

1. **门禁先行**: Phase 0.5 未通过（`flow_decision=BLOCK`）时，不得启动 Phase 1/2；不得用高分掩盖不合格的定义。
2. **门禁逐条留痕**: 65 条门禁必须逐条输出状态行与 JSON 记录；抽样、合并、口头通过都判为 S 组 FAIL，评审产物作废。
3. **无证据即 FAIL**: 任何 PASS 结论都必须能在 PRD 或仓库中定位到具体行号；G 组无仓库证据一律 FAIL。
4. **代码关联必须**: PRD 评审必须结合项目实际代码，不能脱离代码空谈技术方案。
5. **知识库对齐**: 必须对照知识库中的业务规则，确保 PRD 与既有业务逻辑一致。
6. **subAgent 独立性**: 三个 subAgent 必须独立运行，不能相互干扰，最后才汇总结果。
7. **量化评估**: 所有评分必须基于明确的检查项，避免主观臆断。
8. **阻塞性问题优先**: 发现阻塞性问题时，必须立即标记并通知用户。
9. **可操作建议**: 所有问题和建议都必须给出具体的、可操作的处理方案（门禁 FAIL 项必须给 `suggestion`）。
10. **工期评估务实**: 工期估算要基于实际开发经验，留有余量。
11. **变更不判冲突**: G 组与既有逻辑冲突时，若属"需求变更/方向修改"，走 G-10 豁免登记（原因+决策人+日期+影响范围），豁免成立后该条判 NA，不算不合格。

---

## 门禁资源文件

| 文件 | 作用 | 修改约定 |
|------|------|---------|
| [resources/gates.yaml](resources/gates.yaml) | 65 条门禁的**唯一判定依据**（severity / applies_when / pass_check / fail_when / evidence_form / how_to_verify / core_gates / score_weights / flow_rules） | 新增门禁只加 `gates[]` 条目；若是 BLOCK 必须同步加入 `core_gates`（S-01 会校验两者一致）；改权重必须同步改本文件 4.1 的算式 |
| [resources/banned_words.yaml](resources/banned_words.yaml) | 歧义/模糊/占位/相对时间/现状断言 五组词表 | 增删词只改这里，不改 SKILL.md 与 gates.yaml；每组用 `used_by_gates` 标明生效门禁 |
| [../../tools/prd-gate-check.js](../../tools/prd-gate-check.js) | 门禁产物**验收脚本**，复跑校验 `prd_gate_result.json` 的形式合法性与结论一致性 | 无需 Agent 配合，直接重跑即可复现结论 |

```bash
# 宣布门禁通过之前必须跑，退出码非 0 时禁止对外说"门禁通过"
node tools/prd-gate-check.js .aisdd/workspaces/session_xxx/review_reports/prd_gate_result.json
# 校验项：门禁覆盖率(S-01/S-02)、留痕与枚举合法(S-05)、BLOCK PASS 证据可定位、
#        block_fail 集合一致(S-03)、counts 实算一致(S-06)、
#        flow_decision 按 flow_rules 重算一致(S-04)、目录自身 core==BLOCK
```

词表命中不等于 FAIL：是否计入 FAIL 由对应门禁的 `pass_check` 判定（是否需求主句、是否已改写为量化表达、是否已登记为已裁决争议、是否在 `exempt_contexts` 白名单内）。

---

## 相关 Skill

- **前置 Skill**:
  - [prd-generate](../prd-generate/SKILL.md) - 生成 PRD 文档
  - [knowledge-init](../knowledge-init/SKILL.md) - 初始化项目知识库
- **后续 Skill**:
  - [tech-generate](../tech-generate/SKILL.md) - 基于评审后的 PRD 生成技术设计
  - [git-diff-review](../git-diff-review/SKILL.md) - 代码评审（开发阶段）
  - [delivery-archive](../delivery-archive/SKILL.md) - 交付时归档评审报告

---

## 评审后 PRD 版本升级流程 ⭐

### 触发 PRD 版本升级

当 PRD 评审产生以下结果时，需要触发 PRD 版本升级：

| 评审结果 | 处理方式 | 版本变化 |
|---------|---------|---------|
| **门禁 BLOCK（定义/术语/矛盾/仓库冲突不合格）** | 必须：按 `prd_gate_result.json.block_fail` 逐条修订 PRD → 从 Phase 0 重新评审 | v1 → v2（必须） |
| **评审通过（无修改建议）** | 直接进入 tech-generate | 版本不变 |
| **评审通过（有非阻塞性建议）** | 可选：根据建议修改 PRD → 生成 V2 | v1 → v2（可选） |
| **评审有条件通过（需修改）** | 必须：根据评审意见修改 → 生成 V2 | v1 → v2（必须） |
| **评审不通过（阻塞性问题）** | 必须：解决问题后重新评审 → 生成 V2 | v1 → v2（必须） |

> 门禁 BLOCK 与评审不通过的区别：前者是"文档没写清楚/前后矛盾/与仓库冲突"，修订对象是**表述与事实**；后者是"技术方案有风险"，修订对象是**方案本身**。两者的修订输入都是 `prd_gate_result.json` + `prd_review.json`。

### 版本升级流程

```
PRD 评审完成
    │
    ▼
门禁 flow_decision = BLOCK？（prd_gate_result.json）
    │
    ├── 是 ──▶ 整理 block_fail 清单（每条含 gate_id/证据行号/缺失要素/建议）
    │           │
    │           ▼
    │      通知用户确认修订方案 → prd-generate 生成 V2 → 从 Phase 0 重新评审
    │
    └── 否 ──▶ 继续 ↓

评审报告中有需要修改的内容？
    │
    ├── 是 ──▶ 整理修改意见
    │           │
    │           ▼
    │      通知用户确认修改方案
    │           │
    │           ▼
    │      触发 prd-generate 重新生成
    │           │
    │           ▼
    │      生成 prd_v2.md（标注变更）
    │           │
    │           ▼
    │      更新 prd_versions.json
    │           │
    │           ▼
    │      使用 prd_v2.md 继续后续流程
    │
    └── 否 ──▶ 使用当前版本继续后续流程
```

### 修改意见整理格式

```markdown
# PRD 评审修改意见汇总

## 来源
- 门禁结果: prd_gate_result.json（flow_decision: BLOCK）
- 评审报告: prd_review.json
- 评审时间: 2024-01-20

## 修改意见分类

### ⛔ 门禁 FAIL（必须修订，阻塞流转）
1. **C-04 周期边界未声明**
   **位置**: prd.md:112
   **缺失**: 是否含首尾时刻 / 跨月切分 / 闰年 2/29 归属 / 月末天数
   **建议**: 补写"结算区间 [当月1日 00:00:00, 次月1日 00:00:00)，左闭右开；跨月不顺延"

2. **D-01 缩写未登记**
   **位置**: prd.md:20（正文首现 `SSO`）
   **建议**: 术语表补 `SSO = Single Sign-On，单点登录；不含扫码登录`

3. **G-02 现状陈述与代码不符**
   **位置**: prd.md:88（"现有字段 refund_flag"）
   **仓库证据**: src/main/java/.../Order.java:132 无该字段
   **建议**: 改为"新增字段"，或按实际字段名修正；若确属既有能力需给出正确出处

### 🔴 必须修改（阻塞性问题）
1. **问题**: 退款金额上限未定义边界条件
   **位置**: 二、3.2 节
   **建议**: 添加最大退款金额限制为 10000 元
   **原因**: 防止资金风险

2. **问题**: 缺少退款超时处理逻辑
   **位置**: 三、业务规则
   **建议**: 添加 72 小时自动关闭机制
   **原因**: 避免长期挂起的退款单占用资源

### 🟡 建议修改（优化建议）
1. **问题**: 退款原因枚举值过多
   **位置**: 附录 A
   **建议**: 将 15 个原因合并为 5 个主要类别
   **原因**: 简化用户选择，提高数据质量

## 修改确认
用户确认以上修改方案？ (y/n)
- 如确认，将生成 PRD V2
- 如不确认，请说明调整意见
```

### 触发 prd-generate 重新生成

```bash
# 使用评审报告作为输入，重新生成 PRD
# 自动检测当前版本为 V1，生成 V2

prd-generate --revision \
  --input-review-report .aisdd/workspaces/session_xxx/review_reports/prd_review.json \
  --previous-version prd_v1.md \
  --upgrade-reason "根据 prd-review 评审意见修订"

# 输出: prd_v2.md（自动标注变更内容）
```

### PRD V2 变更标注示例

```markdown
# 产品需求文档 (PRD) V2

> **版本信息**
> - 当前版本: V2
> - 上一版本: V1 (prd_v1.md)
> - 升级原因: 根据 prd-review 评审意见修订
> - 升级时间: 2024-01-20

## 版本变更摘要

### 🔴 必须修改项（已处理）
1. ✅ 【新增】二、3.2 节：添加了退款金额上限 10000 元
2. ✅ 【新增】三、5.4 节：添加了 72 小时超时自动关闭机制

### 🟡 建议修改项（已处理）
3. 🔄 【修改】附录 A：将退款原因从 15 个合并为 5 个

---

## 正文

### 二、功能范围

#### 2.3 退款金额限制 ✅【新增】

> **变更说明**: V2 新增，根据评审意见添加金额上限

- **规则**: 单笔退款金额不得超过 10000 元
- **原因**: 防止资金风险
- **异常处理**: 超过上限时提示用户联系客服

...
```

---

## 下一步引导

PRD 评审完成后，先读 `prd_gate_result.json.flow_decision` 决定能不能流转，再看评审分数决定质量档位：

```
flow_decision=BLOCK        → 只修订，不进 tech-generate（情况 2）
flow_decision=CONDITIONAL  → 列给用户确认 WARN/NA 项，用户同意后再走情况 1
flow_decision=PASS 且总分≥8.0 且无阻塞性问题 → 情况 1，直接 tech-generate
flow_decision=PASS 但总分<8.0               → 情况 2，先修订
```

### 情况 1: 评审通过（无需修改）

直接进入 **tech-generate**：

```bash
# 使用当前版本 PRD 生成技术设计
tech-generate --input prd_v1.md
```

### 情况 2: 评审后需要修改 PRD

1. **先执行 prd-generate 生成新版本**：

```bash
# 根据评审意见生成 PRD V2
prd-generate --revision \
  --review-report prd_review.json \
  --output prd_v2.md
```

2. **然后执行 tech-generate**（自动使用最新版本）：

```bash
# 自动检测并使用最新版本（prd_v2.md）
tech-generate
```

### 情况 3: 用户后续主动修改需求

任何时候用户说"我要修改需求"：

```bash
# 进入需求澄清 → 生成新版本
prd-generate --revision \
  --user-request "修改需求：添加 XXX 功能" \
  --output prd_v3.md
```

> ⚠️ **重要**: 所有后续流程自动使用最新版本 PRD，无需手动指定版本号。

```bash
# 执行技术设计生成
# 注意：确保已创建 design/ 分支
tech-generate
```

**tech-generate 将执行：**
- 加载 PRD 和项目知识库
- 创建 `design/{需求ID}-tech-design` 分支
- 生成技术调研报告（如有新技术）
- 生成三份技术设计文档：
  - `tech-design.md` - 整体架构、入口清单、数据流
  - `contracts/api-contract.yaml` - OpenAPI 3.1 接口契约
  - `data-model/data-model.md` - E-R 图、DDL、数据模型

**预期产出：**
- 完整的技术设计文档套件
- Git 提交到 design 分支

> ⚠️ **重要**: 技术设计生成后，建议执行 **tech-review** 进行技术评审，确保设计质量。
