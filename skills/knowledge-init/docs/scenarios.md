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
   Phase 4: 等待用户验证...
   
   📊 发现 4 项技术债务,请确认:
   > [用户确认/修正]
   
✅ 知识库构建完成! 共 18 个文档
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
   ✅ INDEX.md
   ⏭️  跳过 24 个非白名单文档

# 增量更新同样遵循白名单
```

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

- `INDEX.md` 应纳入版本控制，便于团队共享知识库状态
- 建议将 `.aisdd/knowledges/` 整体纳入版本控制
- `.aisdd/workspaces/` 不纳入版本控制(临时产物)

### 4. 冲突处理

- 多人协作时，不同分支的知识库更新可能冲突
- 建议在 PR 合并前执行 `kb-update` 解决冲突
- 以 main 分支的知识库为准

### 5. 隐私保护

- 扫描时自动跳过 `.env`、`secrets`、`credentials` 等敏感文件
- 不提取密码、密钥、Token 等敏感信息
- 配置中可指定额外的排除路径
