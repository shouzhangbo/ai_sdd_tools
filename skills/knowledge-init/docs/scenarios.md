# 知识库使用场景与注意事项

> 本文件是 `knowledge-init` Skill 的使用场景子模块，包含典型使用场景示例和注意事项。

---

## 使用场景

### 场景 1: 旧项目首次接入 (推荐 ⭐)

```bash
# 1. 先执行 init
> init
✅ 初始化完成

# 2. 自动触发 knowledge-init (检测到无 knowledges/)
> knowledge-init --mode=codebase-full
🔍 正在进行旧项目全量构建...
   Phase 1: 项目指纹采集... ✅
   Phase 2: 业务知识逆向工程... ✅ (发现 24 个术语, 28 个 API)
   Phase 3: 技术知识深度索引... ✅ (8 个模块, 67% 覆盖率)
   Phase 4: 用户验证与补充... ✅
   Phase 5: Agent 自动校验、生成 Card、服务运行图与导出... ✅
   
   📊 发现 4 项技术债务,请确认:
   > [用户确认/修正]
   
✅ 知识库构建完成! 共 18 个文档
   • .engine/manifest.json 已刷新
   • .engine/cards.json 已生成
   • visualizations/service-runtime-map.html 已生成
   • export.html 已生成
```

### 场景 2: 新项目初始化

```bash
# 1. 执行 init
> init
✅ 初始化完成

# 2. 触发 knowledge-init (检测到代码稀少,走新项目模式)
> knowledge-init --mode=fresh-init
📝 新项目模式 - 请提供以下信息:
   > 项目名称? 电商订单系统
   > 核心领域? 订单,支付,库存,用户
   > 技术栈偏好? Go + Gin
   
✅ 新项目知识库初始化完成!
   💡 代码产生后请执行: kb-update --mode=codebase-full
```

### 场景 3: 日常增量更新

```bash
# Git 提交后自动触发
git commit -m "feat: add refund flow"

# 或者手动触发
> kb-update
🔍 检测到 3 个文件变更...
   • internal/order/refund.go (修改) → 更新 order-service 模块文档
   • internal/order/refund_test.go (新增) → 更新测试覆盖报告
📝 已更新 2 个知识库条目
✅ 知识库已同步
   • Agent 已执行 validate / scan / cards / render / export
   • 如有无法确认的跨服务流程，已在 service-map.json 标记 discovered
```

### 场景 4: 全量重建

```bash
# 当知识库严重滞后或损坏时
> kb-update --full
🔄 正在全量重建知识库...
   (同场景1的完整流程)
✅ 知识库已重建
```

### 场景 5: 查看系统架构可视化图谱 🆕

适用于：新同学快速了解系统架构、Code Review 前了解全局、架构评审准备

```bash
# 全量构建后，查阅已生成的可视化图谱
> kb-view --diagrams

📊 可视化图谱列表:
   • tech/entrypoints.md              (🆕 7类入口: HTTP 28 / RPC 3 / MQ 6 / 定时 2)
   • tech/diagrams/component-diagram.md  (8个组件, 3个外部依赖)
   • tech/diagrams/sequence-diagrams.md  (5个核心流程时序图)
   • tech/diagrams/class-diagram.md      (12个核心类)
   • tech/diagrams/reference-graph.md   (6个模块, 高风险: OrderService, PaymentService)

# 打开宏观引用关系图谱
> kb-view --file=tech/diagrams/reference-graph.md

🗺️ 宏观模块引用关系图:
   ┌─────────────────────────────────────────┐
   │  OrderController ───→ OrderService      │
   │  OrderService ────→ [UserService x3]    │  ← 高度被依赖
   │  OrderService ────→ [PaymentService x5] │  ← 高度被依赖
   │  RefundService ───→ OrderService        │
   │  AfterSaleService → OrderService        │
   └─────────────────────────────────────────┘
   
   ⚠️  高风险模块(被依赖>3): OrderService(5), PaymentService(4)
   💡 建议: 为高风险模块增加集成测试覆盖
```

### 场景 6: 记录架构决策(ADR) 🆕

适用于：记录技术选型决策、微服务拆分决定、重要设计变更等隐性知识

```bash
# 手动新增架构决策记录
> kb-adr --new "引入 Saga 模式替代分布式事务"

📝 正在生成 ADR 草稿...

系统检测到以下相关代码信息:
   • 发现 @Transactional(rollbackFor) 跨 Service 调用 (3处)
   • 发现 MQ 补偿逻辑注释提及 "事务消息"

📋 ADR-003-saga-pattern.md 草稿已生成:
   - 背景: 当前使用本地事务+MQ补偿,存在数据一致性隐患
   - 方案: 引入 Saga 编排模式
   - 权衡: [待用户补充]
   - 状态: proposed

❓ 请补充以下内容:
   1. 为什么选择 Saga 而不是 2PC?
   2. 预期的技术风险?
   
> [用户补充内容...]

✅ ADR-003-saga-pattern.md 已保存至 manual/adr/
   INDEX.md 已更新(架构决策记录: 3条)
```

### 场景 7: 生成/刷新工程使用手册 🆕

适用于：新人入职引导、开源项目维护、CI 后自动更新 README

```bash
# 单独生成/刷新工程手册(不重建完整知识库)
> kb-manual --refresh

🔄 正在刷新工程使用手册...
   
   📦 检测到以下变更影响手册:
   • pom.xml 更新 (Spring Boot 3.1→3.2) → 刷新快速开始
   • Dockerfile 新增 (新增容器化支持) → 刷新快速开始
   • CONTRIBUTING.md 缺失 → 从代码规范推断生成贡献指南
   
   正在生成:
   ✅ manual/quickstart.md    (新增 Docker 启动步骤)
   ✅ manual/project-overview.md  (更新 Spring Boot 版本)
   ✅ manual/contribution-guide.md  (从 .commitlintrc 生成)
   
✅ 工程手册已刷新! (3 个文件更新)
```

### 场景 8: 大型重构后刷新图谱 🆕

适用于：微服务拆分、模块重组、引入 DDD 等大型重构完成后

```bash
# 大型重构(>10个文件变更)后,自动触发全量图谱重建
git commit -m "refactor: 拆分 order-service 为独立微服务"

# 系统自动检测到大规模变更
🔍 检测到大规模变更(14 个文件修改), 触发图谱全量重建...

   Phase 3.6: 可视化图谱生成 (全量模式)
   ├── 组件图重建... ✅ (新增 OrderMicroService 独立组件)
   ├── 时序图刷新... ✅ (更新跨服务调用为 HTTP/gRPC 方式)
   ├── 类图重建...   ✅ (OrderService 抽取为独立包)
   └── 引用关系图重建... ✅
   
   ⚠️  检测到架构变化,建议记录 ADR:
   💡 运行 kb-adr --new "拆分 order-service 为微服务" 保存决策记录
   
📝 已自动更新 INDEX.md
✅ 可视化图谱已全量重建 (4 个图表文件)
```

### 场景 9: 人工干预知识内容 (kb-edit) 🆕

适用于：AI 生成的知识不准确/不完整、人工补充踩坑经验、指定重写某篇文档

```bash
# 1. 修改某篇文档的局部内容
> kb-edit --modify --target=tech/modules/order-service.md "订单状态机新增『部分退款』状态"

✅ 已修改 tech/modules/order-service.md:
   - 变更内容已包裹 KB-HUMAN-START/END 标记
   - frontmatter 已设置 manual_edited: true
   - INDEX.md 变更日志已记录(操作者: user)

# 2. 补充业务背景(自动生成时会被保留)
> kb-edit --supplement --target=business/rules-config.md "补充：退款规则在大促期间临时放宽至 30 天"

# 3. 指定重写(保留所有人工维护段)
> kb-edit --rewrite --target=tech/architecture/overview.md "按微服务现状重写，保留 KB-HUMAN 段"

✅ 重写完成，已保留 2 个 KB-HUMAN 人工维护段
```

### 场景 10: 配置 wiki_plan 控制生成范围 🆕

适用于：大型项目只想先生成核心文档、控制生成粒度与成本

```bash
# 1. 创建预生成配置
> 编辑 .aisdd/knowledges/wiki_plan.yaml

documents:
  - title: "系统架构总览"
  - title: "退款模块"
scope:
  include: ["src/main/java/com/example/refund/**"]

# 2. 执行 knowledge-init（自动读取 wiki_plan）
> kb-update --full

📋 检测到 wiki_plan.yaml，按白名单生成:
   ✅ tech/architecture/overview.md  (系统架构总览)
   ✅ tech/modules/refund.md         (退款模块聚合)
   ✅ tech/contracts/route-ledger.md (⭐必产物，白名单不能排除)
   ✅ tech/contracts/refund.md       (⭐逐接口契约，必产物)
   ✅ INDEX.md
   ⏭️  跳过 22 个非白名单文档

# 增量更新同样遵循白名单（但接口契约与台账始终随路由变更刷新）
```

---

### 场景 11: 接口文档完整性验收与补缺 🆕

适用于：怀疑接口文档只有"按域分组目录"、缺接口级参数；或新增 Controller 后契约没变

```bash
# 0. 只读体检（不写任何文件，适合接手已有知识库时先摸底）
$ node .aisdd/bin/knowledge-engine.js scan --dry-run . > /tmp/manifest.json
#    /tmp/manifest.json → files[].routes 即静态路由分母（已拼接类级前缀、剔除注释行）

# 1. 固定分母：先看台账是否逐条枚举（行数 == 真实路由数）
> 打开 .aisdd/knowledges/tech/contracts/route-ledger.md
> 交叉验证：grep -rE "@(Get|Post|Put|Delete|Patch)Mapping" src --include="*.java" | wc -l
#    注意 raw 计数含被注释掉的路由，引擎会剔除；差值逐条核对再判定谁错

# 2. 机器对账（真实项目实测输出，引擎 v0.4.0）
$ node .aisdd/bin/knowledge-engine.js validate .
{
  "gitState": "ok",
  "documents": 29,
  "contract": { "denominator": "static", "httpRoutes": 192, "ledgerDocuments": 0, "ledgerRows": 0,
                "contractEntries": 0, "knownGaps": 0, "uncoveredRouteFiles": 34 },
  "translation": { "languages": [], "pages": 0, "pending": 0, "done": 0, "mismatches": 0 },
  "deployment": { "evidenceFiles": 0, "byKind": {}, "deploymentDocuments": 0, "uncoveredEvidenceFiles": 0,
                  "troubleshootingRequired": true, "troubleshootingDocuments": 0 },
  "errors": [
    ".aisdd/knowledges/INDEX.md: INDEX frontmatter missing index_version",
    ".aisdd/knowledges/INDEX.md: INDEX frontmatter missing project_name",
    ".aisdd/knowledges/manual/repository-history.md: 必须声明 git_state（ok / no-commits / no-git），与 manifest.gitState 对应",
    "必产物缺失: tech/contracts/route-ledger.md —— 静态扫描发现 192 条 HTTP 路由，但没有路由台账（接口分母）",
    ".aisdd/knowledges/tech/contracts/api-contract.md: 契约页必须声明 entry_count（等于本页接口小节数），当前缺失",
    "接口契约缺口: 静态路由 192 条 / 契约条目 0 条 / 待补 0 条 —— 缺少台账，无法证明逐接口覆盖",
    "接口覆盖缺口: 34 个含路由的文件未被任何台账/契约页的 source_files 精确列出，例如 src/main/java/.../AbxController.java",
    ".aisdd/knowledges/tech/contracts/api-contract.md: 台账存在 0 条待补、34 个文件未覆盖，status 不得为 active，应设为 stale 并在完成报告中列为未完成项",
    "必产物缺失: manual/troubleshooting.md —— 触发条件命中（静态 HTTP 路由 192 条 / service-map 流程 5 条），但缺少故障排查手册 (type: manual.troubleshooting)"
  ],
  "warnings": [],
  "valid": false
}
→ exit=2，禁止宣告知识库完成（一次运行同时暴露接口、Git 留痕、索引字段、排障手册四类缺口）

# 3. 补缺：按台账逐条写 `### {METHOD} {path} - 标题`，无法从源码确定的在该行标 待补:<原因>
# 4. 补 source_files：把本页覆盖的 Controller 全部用精确相对路径列出（禁止通配符）
# 5. 重跑 validate 直到 exit=0，并在页尾更新 KB-CONTRACT-CHECK 状态行
```

**常见错法**：
- 交一页"域 → Controller → 代表操作"的汇总表就标 `type: tech.api.contract` → 契约条目数为 0，validate 直接报错
- `source_files: ["src/.../controller/*.java"]` 通配写法 → `diff` 永不把契约页判为受影响，接口页冻结在首次快照
- 类级前缀未拼接（写成 `@GetMapping` 里的 `/list` 而不是 `/api/orders/list`）→ 与台账路径集合不等，报差集

---

### 场景 12: 非 Git 目录 / 零提交仓库的降级留痕 🆕

适用于：解压的源码包、只读镜像、SVN 迁移中的目录、刚 `git init` 还没提交的仓库

```bash
$ node .aisdd/bin/knowledge-engine.js scan --dry-run . | head -20
{ "gitState": "no-git", "git": null, ... }     # 或 "no-commits"（是仓库但没有提交）

$ node .aisdd/bin/knowledge-engine.js validate .
{ "gitState": "no-git", "errors": [], "warnings": [ "gitState=no-git 且缺少 manual/repository-history.md：..." ] }
```

**Agent 处置**：
1. 仍然生成 `manual/repository-history.md`，写 `git_state: no-git` + `status: stale`，正文只保留文件层面事实并列出缺口与恢复条件（见 SKILL 步骤 0.3 / §6.7）
2. 不得执行 `hook`（非 Git 目录会被引擎拒绝），增量更新依赖 `manifest.json` 文件指纹
3. 谎报后果：写 `git_state: ok` 或留 `status: active` → `validate` 报 error 并 `exit=2`

---

### 场景 13: 多语言知识库翻译与漂移对账 🆕

适用于：团队要求英文知识库；或主树更新后英文页疑似没跟改

```bash
# 1) 建待翻译树（不翻译正文，只打标记）
$ node .aisdd/bin/knowledge-engine.js language-init . --language en
{ "language": "en", "copied": [".aisdd/knowledges/en/tech/modules/order.md", "..."], "status": "pending-translation" }
#    copied 是逐页清单（含 INDEX.md）；每页注入 content_language / translation_status: pending / source_document，uuid 追加 -en，status 置 stale

# 2) Agent 逐页翻译，保留结构与 KB-HUMAN 段；契约小节的 METHOD 与 path 原样不译
#    译完一页 → translation_status: done + last_updated

# 3) 机器对账
$ node .aisdd/bin/knowledge-engine.js validate .
{ "translation": { "languages": ["en"], "pages": 4, "pending": 4, "done": 0, "mismatches": 0 } }

# 4) 主树后续变更导致漂移时（validate 报 error，exit=2）：
#    ".aisdd/knowledges/en/tech/contracts/order.md: entry_count 须与主树相同（主树 3，本页 2）"
#    ".aisdd/knowledges/en/tech/contracts/order.md: `###` 小节数 2 与主树 3 不一致（翻译不得增删小节）"
→ 回到第 2 步重译该页；主树自身为 stale 时英文页不得标 done
```

---

### 场景 14: 部署证据与排障手册对账 🆕

适用于：仓库里有 Dockerfile/compose/K8s/CI 却没有部署文档；或接口/流程文档齐了但没有定位手册

```bash
# 0. 只读摸底：validate 的 deployment 段即分母与缺口
$ node .aisdd/bin/knowledge-engine.js validate .
```

**引擎实测输出（4 个证据文件 + FAQ 已含经验沉淀，两页都缺）**：

```json
{
  "deployment": {
    "evidenceFiles": 4,
    "byKind": { "ci": 1, "image": 1, "k8s": 1, "compose": 1 },
    "deploymentDocuments": 0,
    "uncoveredEvidenceFiles": 0,
    "troubleshootingRequired": true,
    "troubleshootingDocuments": 0
  },
  "errors": [
    "必产物缺失: manual/deployment.md —— 静态扫描发现 4 个部署/发布证据文件（例如 .github/workflows/ci.yml, Dockerfile, deploy/api.yaml），但没有部署与运行拓扑页 (type: manual.deployment.topology)",
    "必产物缺失: manual/troubleshooting.md —— 触发条件命中（静态 HTTP 路由 0 条 / service-map 流程 0 条 / FAQ 含「🧠 经验沉淀」条目），但缺少故障排查手册 (type: manual.troubleshooting)"
  ]
}
→ exit=2
```

补了 `manual/deployment.md` 但 `source_files` 只写了 `["Dockerfile"]` → 同一对账继续报错，且页面 `status` 被判为不可 active：

```json
{
  "uncoveredEvidenceFiles": 3,
  "errors": [
    "部署证据覆盖缺口: 3 个证据文件未被部署页的 source_files 精确列出，例如 .github/workflows/ci.yml, deploy/api.yaml, docker-compose.yml（source_files 必须逐个穷举全部证据文件）",
    ".aisdd/knowledges/manual/deployment.md: 仍有 3 个证据文件未覆盖，status 不得为 active，应设为 stale"
  ]
}
```

**修复顺序**：
1. 按 SKILL §6.8 表清点证据文件，`source_files` 逐个穷举（新增证据文件与部署页同批改）
2. 无平台清单（K8s/Helm）时，正文写"平台侧未知"并进「待确认」，页面保持 `status: stale`——不得编造副本数
3. 按 SKILL §6.9 生成 `manual/troubleshooting.md`：每条给出定位顺序 + 判定证据，经验四要素只引用 FAQ 条目
4. 重跑 `validate` 直到 `deployment.evidenceFiles == source_files 覆盖数` 且 `troubleshootingDocuments >= 1`，exit=0

**常见错法**：
- 把 `Makefile`/`justfile` 也塞进 `source_files` 凑数：它们不计入分母，漏了别的文件照样报错，作为"构建入口"写进正文即可
- 只补部署页不补排障页：`troubleshootingRequired` 由路由数/流程数/FAQ 经验沉淀三者任一决定，与部署证据无关
- 用 `deploy/*.yaml` 通配写法：`validate` 按精确路径比对覆盖，通配等于没覆盖

---

## 注意事项

### 1. 质量保证

- **置信度标记**: 所有从代码逆向的知识都应标记 `confidence` 字段，`low` 置信度的内容必须经用户确认后才可用于 PRD 生成等关键环节
- **用户验证环节**: 旧项目全量构建后**必须**经过用户验证，不能跳过
- **渐进式完善**: 首次构建不追求完美，后续通过增量更新持续优化

### 2. 性能优化

- **大型项目**(>1000 源文件): 采用采样策略，优先分析核心目录
- **增量更新的优势**: 仅处理变更文件，避免全量扫描
- **并行分析**: 不同模块可以并行分析，提高效率

### 3. 版本控制

口径以 SKILL.md「本地生命周期规则 / 团队共享」为唯一真源，此处只给执行要点：

- **默认不提交**：`init` 已把 `.aisdd/` 写进 `.gitignore`，Agent 不得 `git add .aisdd`
- 要共享时**由用户选路径**：① 收窄 `.gitignore` 后提交 `.aisdd/knowledges/` 正文与 `wiki_plan.yaml` ② 同步到独立文档仓库 ③ 交付 `export.html`
- 无论哪条路径，都不提交 `.aisdd/knowledges/.engine/`（全项目路径与符号事实）、`.aisdd/workspaces/`（临时产物）、`.aisdd/bin/`（`init` 可重装）

### 4. 冲突处理

（仅在用户选择"纳入 Git"路径时适用）

- 多人协作时，不同分支的知识库更新可能冲突
- 建议在 PR 合并前执行 `kb-update` 解决冲突
- 以 main 分支的知识库为准

### 5. 隐私保护

- 扫描时自动跳过 `.env`、`secrets`、`credentials` 等敏感文件
- 不提取密码、密钥、Token 等敏感信息
- 配置中可指定额外的排除路径
