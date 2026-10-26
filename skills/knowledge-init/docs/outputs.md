# 知识库输出产物说明

> 本文件是 `knowledge-init` Skill 的输出产物子模块，列出所有生成文件的路径、说明及适用模式。

**说明**: "适用模式" 列: 🆕=仅新项目, 📦=仅旧项目codebase模式, 🔄=全模式可用; "生成阶段" 列对应旧项目全量构建的 Phase 序号。

---

## 📚 业务知识库

| 产物类型 | 路径 | 说明 | 适用模式 | 生成阶段 |
|---------|------|------|----------|----------|
| 索引文件 | `.aisdd/knowledges/INDEX.md` | 全局索引，项目知识入口 | 🔄 | Phase 5 |
| 业务术语 | `.aisdd/knowledges/business/glossary.md` | 业务术语统一定义 | 🔄 | Phase 2.1 |
| 业务能力 | `.aisdd/knowledges/business/capabilities.md` | API视角功能清单 | 📦 | Phase 2.2 |
| 领域模型 | `.aisdd/knowledges/business/domain-model.md` | 实体关系与状态机(ER图) | 🔄 | Phase 2.3 |
| 业务规则 | `.aisdd/knowledges/business/rules-config.md` | 可配置业务约束 | 📦 | Phase 2.4 |
| 需求文档 | `.aisdd/knowledges/business/requirements/*.md` | 业务需求记录 | 🆕 | 用户输入阶段 |

## 🔧 技术知识库

| 产物类型 | 路径 | 说明 | 适用模式 | 生成阶段 |
|---------|------|------|----------|----------|
| 技术指纹 | `.aisdd/knowledges/tech/fingerprint.md` | 技术栈全景(语言/框架/版本) | 📦 | Phase 1.1 |
| 架构概览 | `.aisdd/knowledges/tech/architecture/overview.md` | 架构模式与分层设计 | 📦 | Phase 1.2 |
| 依赖关系图 | `.aisdd/knowledges/tech/dependency-graph.md` | 模块间依赖与循环依赖检测 | 📦 | Phase 1.3 |
| 模块索引 | `.aisdd/knowledges/tech/code_blocks/*.md` | 各模块功能清单(方法签名/伪代码) | 📦 | Phase 3.2 |
| API契约 ⭐必产物 | `.aisdd/knowledges/tech/contracts/{domain}.md` | 逐接口契约(请求/响应/错误码/源码行)，标题格式 `### {METHOD} {path}` | 📦 | Phase 3.3.2 |
| 路由台账 🆕 | `.aisdd/knowledges/tech/contracts/route-ledger.md` | 接口分母，每条路由一行含 `文件:行号` 与契约链接/待补标记 | 📦 | Phase 3.3.1 |
| 代码规范 | `.aisdd/knowledges/tech/patterns.md` | 设计模式使用与技术债务 | 📦 | Phase 3.4 |
| 测试报告 | `.aisdd/knowledges/tech/tests/test-coverage.md` | 测试覆盖率分析 | 📦 | Phase 3.5 |
| 入口全景 🆕 | `.aisdd/knowledges/tech/entrypoints.md` | 7类入口盘点(HTTP/RPC/MQ/定时器/事件/任务/其他) | 📦 | Phase 3.7 |

## 🔎 知识证据层（v3.2）🆕

| 产物类型 | 路径 | 说明 | 适用模式 | 生成阶段 |
|---------|------|------|----------|----------|
| 源码清单 | `.aisdd/knowledges/.engine/manifest.json` | 文件 SHA-256、Git HEAD、轻量符号/入口事实及知识页来源映射 | 🔄 | 生成前/后 `scan` |
| 影响报告 | `.aisdd/knowledges/.engine/impact-report.json` | 与上次清单比较后的变更文件与受影响知识页 | 🔄 | PR/提交前 `diff` |
| 独立知识卡 | `.aisdd/knowledges/.engine/cards.json` | 从 `kb_card` 提取的结构化摘要，附来源文件哈希 | 🔄 | 知识正文确认后 `cards` |
| 语义向量索引 | `.aisdd/knowledges/.engine/embeddings.json` | 可选 Provider 对已确认 Knowledge Card 生成的向量；默认关闭 | 🔄 | 显式执行 `embed` |

> 证据层由 `.aisdd/bin/knowledge-engine.js` 生成；它不替代知识正文，也不会自动改写人工维护段。

## 🗺️ 服务定位与运行地图（v3.3）🆕

| 产物类型 | 路径 | 说明 | 适用模式 | 生成阶段 |
|---------|------|------|----------|----------|
| 服务定位草稿 | `.aisdd/knowledges/service-map.json` | 服务所属应用、责任边界、依赖和入口驱动流程；`discovered` 与 `confirmed` 明确区分 | 🔄 | `profile` 后人工确认 |
| 服务运行地图 | `.aisdd/knowledges/visualizations/service-runtime-map.html` | 可离线打开的服务定位、外部依赖及 HTTP/RPC/MQ/定时任务流程图 | 🔄 | `render` |

## 🎨 可视化图谱 🆕

| 产物类型 | 路径 | 说明 | 适用模式 | 生成阶段 |
|---------|------|------|----------|----------|
| 系统组件图 | `.aisdd/knowledges/tech/diagrams/component-diagram.md` | 系统组件与通信关系(C4模型) | 📦 | Phase 3.6 |
| 核心时序图 | `.aisdd/knowledges/tech/diagrams/sequence-diagrams.md` | 3-5个核心业务流程时序 | 📦 | Phase 3.6 |
| 核心类图 | `.aisdd/knowledges/tech/diagrams/class-diagram.md` | 领域核心类继承与依赖关系 | 📦 | Phase 3.6 |
| 引用关系图 | `.aisdd/knowledges/tech/diagrams/reference-graph.md` | 宏观模块引用热度图谱 | 📦 | Phase 3.6 |

## 📖 工程使用手册 🆕

| 产物类型 | 路径 | 说明 | 适用模式 | 生成阶段 |
|---------|------|------|----------|----------|
| 项目概述 | `.aisdd/knowledges/manual/project-overview.md` | 项目一页纸摘要(背景/技术栈/架构速览) | 🔄 | Phase 6 |
| 快速开始 | `.aisdd/knowledges/manual/quickstart.md` | 环境搭建与本地启动指南(含代码示例) | 📦 | Phase 6 |
| 贡献指南 | `.aisdd/knowledges/manual/contribution-guide.md` | 分支/提交规范/PR流程/Code Review标准 | 📦 | Phase 6 |
| FAQ | `.aisdd/knowledges/manual/faq.md` | 常见问题与最佳实践(来自技术债务和历史问题) | 🔄 | Phase 6 |
| 经验沉淀 🆕 | `.aisdd/knowledges/manual/faq.md` 内「🧠 经验沉淀」区 | 复盘经验四要素自动汇入(问题/根因/修复/边界) | 🔄 | 交付归档时 |
| 外部集成 | `.aisdd/knowledges/manual/external-integrations.md` | 第三方系统集成视图(接口/配置/认证) | 📦 | Phase 6 |
| 仓库演进历史 🆕 | `.aisdd/knowledges/manual/repository-history.md` | Git 基线与提交事实(HEAD/分支/tag/最近提交)；`git_state` 留痕降级 | 🔄 | Phase 6.7 |
| 部署与运行拓扑 🆕 | `.aisdd/knowledges/manual/deployment.md` | 构建/镜像/编排/CI 证据到部署链路的映射（存在部署证据即必产物，`validate` 对账覆盖度） | 📦 | Phase 6.8 |
| 故障排查手册 🆕 | `.aisdd/knowledges/manual/troubleshooting.md` | 按入口/依赖组织的失败路径与定位步骤，承接 cause-review 经验沉淀 | 🔄 | Phase 6.9 |
| 架构决策 | `.aisdd/knowledges/manual/adr/ADR-*.md` | 架构决策记录(背景/方案/权衡/结论) | 🔄 | Phase 6 |
