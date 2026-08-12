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
| API契约 | `.aisdd/knowledges/tech/contracts/api-contract.md` | 接口定义(请求/响应/错误码) | 📦 | Phase 3.3 |
| 代码规范 | `.aisdd/knowledges/tech/patterns.md` | 设计模式使用与技术债务 | 📦 | Phase 3.4 |
| 测试报告 | `.aisdd/knowledges/tech/tests/test-coverage.md` | 测试覆盖率分析 | 📦 | Phase 3.5 |
| 入口全景 🆕 | `.aisdd/knowledges/tech/entrypoints.md` | 7类入口盘点(HTTP/RPC/MQ/定时器/事件/任务/其他) | 📦 | Phase 3.7 |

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
| 架构决策 | `.aisdd/knowledges/manual/adr/ADR-*.md` | 架构决策记录(背景/方案/权衡/结论) | 🔄 | Phase 6 |
