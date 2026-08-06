# Qoder Repo Wiki 调研与知识库方案对比

> **调研对象**：阿里 Qoder（AI IDE）的 Knowledge Engine（含 Repo Wiki / Knowledge Card / Conversation Memory）
> **数据来源**：Qoder 官网（qoder.com）、官方文档（docs.qoder.com）、社区整理
> **调研时间**：2026-08
> **用途**：为 ai-sdd-tools 的 `knowledge-init` Skill 提供对标参考与改进输入

---

## 📑 目录

- [第一部分：Qoder Knowledge Engine 全景](#第一部分qoder-knowledge-engine-全景)
- [第二部分：Repo Wiki 能力详解](#第二部分repo-wiki-能力详解)
- [第三部分：生成提示词（更新版）](#第三部分生成提示词更新版)
- [第四部分：可执行 Skill（更新版）](#第四部分可执行-skill更新版)
- [第五部分：同类工具横向对比](#第五部分同类工具横向对比)
- [第六部分：调研结论与对 ai-sdd 的启示](#第六部分调研结论与对-ai-sdd-的启示)

---

# 第一部分：Qoder Knowledge Engine 全景

## 1. 知识引擎三源体系

Qoder 将知识管理定位为"核心能力"，由**三类知识源**自动积累，流入同一引擎，无需人工整理，Agent 按需自动调用：

| 知识源 | 形态 | 内容 | 来源 |
|--------|------|------|------|
| **Repo Wiki** | 结构化文档（人读 + AI 读） | 项目架构、模块关系、实现细节 | 代码库逆向生成 |
| **Knowledge Card** | 高密度知识单元（AI 直接消费） | 架构文档、代码规范（Spec）、技术栈 | 生成 Repo Wiki 时自动提取 |
| **Conversation Memory** | 对话记忆（持续积累） | 踩坑记录、决策理由、项目经验 | 与 Agent 对话中自动提取 |

**两条自动积累路径**：
- **代码侧**：生成 Repo Wiki 时，自动把代码意图、设计规划、上下文讨论提取为 Knowledge Card
- **对话侧**：对话中的踩坑、决策理由、项目经验自动沉淀为 Memory

> 💡 **启示**：Qoder 把"知识"拆成了**文档（Wiki）**、**结构化知识单元（Card）**、**经验（Memory）**三层。我们的 ai-sdd 目前只有 `knowledge-init` 生成的文档库，缺"高密度知识卡"和"对话经验沉淀"两层。

## 2. 底层支撑：Codebase Indexing（embedding 索引）

Repo Wiki / Knowledge Card 的检索能力依赖 Qoder 的代码库索引：

- **自动增量索引**：打开项目即对文件生成 embedding，新增/修改文件实时增量处理，无需手动
- **规模上限**：支持 **100,000 个文件**；默认对 <10,000 文件的项目自动索引，更大需手动开启
- **忽略规则**：默认忽略 `.gitignore` + `.qoderignore`，支持自定义模式（`dist/`、`*.log`、`**/logs`、`!app/` 反选）
- **隐私**：源代码不上传 Qoder 服务器

## 3. 关键数据

- 已生成 **400,000+** 个 Repo Wiki
- 代码库分析上限：**100,000** 文件

---

# 第二部分：Repo Wiki 能力详解

## 1. 内容维度

Repo Wiki 深入分析整个代码库，生成以下维度内容：

- **宏观工程架构分析**：整体架构图谱、引用关系图谱、模块间依赖关系文档
- **全面的技术模块文档**：按模块生成技术文档，附带含代码示例的 API 手册
- **丰富的项目支撑信息**：项目概述、技术栈、安装说明、贡献指南、FAQ
- **隐性的工程知识记录**：设计决策、深层依赖等"隐性知识"结构化沉淀
- **可视化图表**：Mermaid 架构图、组件图、时序图、类图、流程图、E-R 图

## 2. 生成机制与三种更新触发

Repo Wiki 不是一次性静态产物，而是与代码持续同步：

| 触发场景 | 机制 |
|---------|------|
| **① 首次生成** | 打开项目（默认无 Wiki），一键从零生成 |
| **② 代码变更检测** | 持续监控代码；当 Wiki 已记录的**函数签名/类定义/API 端点**等发生变更时，检测到不一致，点击 **Update** 只重生成受影响部分 |
| **③ Git 目录同步** | 直接编辑仓库中 Markdown 文件后，检测 Git 内容与 Wiki 不一致，点击 **Sync** 同步 |

## 3. 人工干预（`/knowledge` 命令）

Repo Wiki 支持**生成前引导**和**生成后修改**，且人工修改受保护：

| 操作 | 说明 |
|------|------|
| **Generate** | 首次生成 Wiki / Knowledge Card |
| **Modify** | 对已有知识内容做局部修改 |
| **Supplement** | 追加新内容 |
| **Rewrite** | 完全重写某个知识页面/卡片 |

> **关键机制**：人工修改的内容会被**标记并保护**，下次自动更新**不会覆盖**；还会**反向同步**到对应的 Knowledge Card——"人的判断真正嵌入知识资产"。

## 4. `wiki_plan.yaml` 预生成配置

在生成前注入引导意图，控制方向与范围。文件位于 `<project_root>/.qoder/repowiki/wiki_plan.yaml`，随 Git 共享给团队：

```yaml
version: 1

repowiki:
  template: ""           # 预设模板: architecture(全面技术分析) / product_requirement(产品需求格式)
  notes:                 # 规划阶段注入的引导提示词
    - text: "文档应聚焦业务流程而非代码细节，面向新工程师"
      author: "张三"
  documents:             # 页面白名单(提供后严格按列表输出)
    - title: "系统架构总览"
      goal: "描述整体架构、核心模块及其交互"
    - title: "订单系统"
      goal: "说明订单完整生命周期"
      parent: "系统架构总览"

knowledgecard:
  notes:                 # 知识卡规划的引导提示词
    - text: "聚焦支付与订单核心子系统建模"

scope:
  include: ["src/**"]    # 文件白名单(.gitignore 语法)
  exclude: ["**/test/**"] # 文件黑名单(.gitignore 语法)
```

**要点**：`documents` 白名单决定了 Wiki 的页面结构；`scope` 控制生成时可见的文件范围。修改配置后需手动触发生成/重新生成才生效。

## 5. 团队共享与多语言

- **自动团队共享**（Teams 计划）：管理端开启 Knowledge 开关后，成员生成的 Repo Wiki 自动同步到团队，同一分支打开点击 Generate 即可获取团队最新知识
- **Git 同步**：生成目录 `.qoder/repowiki` 提交推送即可，团队成员 `git pull` 直接获取，无需额外配置
- **多语言**：生成时可选中文/英文，自动创建独立子目录（`repowiki/zh/`、`repowiki/en/`）

## 6. 限制

- **文件上限**：Repo Wiki 单项目最大 **10,000** 文件；超过需在设置中排除非必要路径
- **项目类型**：仅支持至少包含一次提交记录的 Git 仓库
- **计费**：生成与更新 Wiki 消耗 Credits

---

# 第三部分：生成提示词（更新版）

在 AI 对话中生成类似 Repo Wiki 风格文档的提示词（在原版基础上增强：**模块聚合 + 增量 + 人工干预 + 配置引导**）：

```prompt
# Role
你是一名顶级的软件架构师和技术文档撰写专家，擅长分析复杂代码库并撰写结构清晰的技术文档。

# Task
模仿阿里 Qoder 的 "Repo Wiki"，为 `[项目名称]` 生成结构化的项目百科文档（Wiki）。
优先读取项目中已有的预生成配置文件 `wiki_plan.yaml`（页面白名单/范围/引导提示词），如存在则严格遵循其 documents 与 scope。

# 执行步骤
1. 宏观分析：识别技术栈（package.json/pom.xml/go.mod/requirements.txt）、目录结构与架构分层
2. 模块聚合：识别 3-5 个核心模块，为每个模块生成聚合文档（职责+核心类+对外 API+关键流程）
3. API 梳理：若为 Web 服务，提取路由（Controller/Handler），生成 API 端点表
4. 文档组装：按下方模板生成，Mermaid 图表确保语法正确
5. 变更处理（如已有旧版 Wiki）：对比 git diff 与旧文档，只更新受影响页面，人工修改段落（KB-HUMAN 标记）不得覆盖

# Output Requirements
## 1. 项目总览：项目简介 / 技术栈 / 架构概览(Mermaid)
## 2. 快速开始：环境要求 / 安装配置 / 基本使用示例
## 3. 核心模块详解：每个模块的功能描述 / 核心组件类 / 对外接口
## 4. API 参考手册：Method / Endpoint / Description / Request / Response
## 5. 依赖关系图谱：内部模块依赖 + 外部核心库依赖
## 6. 开发指南与贡献须知：贡献流程 / 代码风格 / 测试指南
## 7. FAQ 与最佳实践

# Constraints
- 语言专业客观；代码示例准确可运行；Mermaid 语法正确
- 信息不足时明确指出，不臆造
- 每个核心模块单独成节（模块聚合），便于按模块检索
- 存在人工编辑标记（KB-HUMAN-*）的段落原样保留
```

---

# 第四部分：可执行 Skill（更新版）

以下 Skill 定义在原版基础上增强：**模块聚合文档、wiki_plan 配置、增量更新、人工编辑保护、多语言目录**。

```markdown
---
name: repo-wiki-generator
description: 分析代码库自动生成结构化项目百科（Repo Wiki），支持增量更新、模块聚合文档、人工编辑保护与 wiki_plan.yaml 配置引导。
version: 2.0.0
author: ai-sdd-tools
tags: [documentation, code-analysis, architecture, onboarding, knowledge-base]
---

# Repo Wiki 生成器 Skill

## 1. 前置检查
1. 必须是 Git 仓库且至少有一次提交（`git log --oneline | head -1` 非空），否则停止
2. 读取 `<root>/.qoder/repowiki/wiki_plan.yaml`（或本项目约定的 `.aisdd/knowledges/wiki_plan.yaml`），存在则以其 documents/scope 为准
3. 确定输出目录与语言（`wiki/zh/`、`wiki/en/`），按用户选择生成

## 2. 工作流程
### 第一步：项目宏观分析
- 扫描 `package.json`/`pom.xml`/`go.mod`/`requirements.txt` 识别技术栈
- 分析顶级目录结构，构建架构认知

### 第二步：核心模块深度解析
- 按代码量/复杂度/被引用频率识别 3-5 个核心模块
- 每个模块提取：职责 / 核心类与函数 / 对外 API（签名+参数+返回）/ 关键依赖

### 第三步：API 接口梳理
- 定位路由文件，提取 Method/Endpoint/Handler
- 为每个端点撰写功能描述

### 第四步：模块聚合文档生成
- 每个核心模块生成独立文档（对应 tech.module.aggregate），聚合功能+API+类+流程
- 生成模块维度索引（模块 → 关联文档）

### 第五步：增量更新（如已有旧 Wiki）
- 对比 git diff 与旧文档，只更新受影响页面
- 保留 KB-HUMAN-* 人工编辑段落；新内容标注"更新于 {date}"

## 3. 输出结构
```
wiki/zh/
├── INDEX.md                 # 项目总览 + 模块维度索引
├── 00-project-overview.md   # 项目总览(简介/技术栈/架构图)
├── 01-quickstart.md         # 快速开始
├── modules/                 # 按模块聚合
│   ├── order.md
│   └── user.md
├── api-reference.md         # API 手册
├── dependency-graph.md      # 依赖图谱
├── contribution-guide.md    # 贡献指南
└── faq.md                   # FAQ & 最佳实践
```

## 4. 测试与验证
- 测试项目：标准 Flask Web 应用
- 预期：技术栈含 Python/Flask；安装含 pip install + flask run；API 表列出 / 或 /health；模块简单时注明"未划分复杂模块"
- 增量测试：修改一个 Service 方法签名 → 仅对应模块文档更新，其余页面不变
```

---

# 第五部分：同类工具横向对比

| 维度 | **Qoder Repo Wiki** | **GitHub Copilot docs** | **Sourcegraph Cody** | **GitBook AI** | **ai-sdd knowledge-init（我们）** |
|------|:---:|:---:|:---:|:---:|:---:|
| 定位 | 项目 Wiki + 知识引擎 | 代码内嵌文档（Chat-worthy） | 代码库问答/搜索 | 团队文档平台 + AI | 本地知识库 + RAG 索引 |
| 知识形式 | 文档 + 知识卡 + 记忆 | Markdown 文档 | 无文档，靠语义搜索 | 团队 Wiki | 三模文档（业务/技术/手册） |
| 增量更新 | ✅ 代码变更/Git 检测 | ✅ 随文档编辑 | ✅ 实时索引 | ✅ | ⚠️ Git diff 映射（LLM 驱动） |
| 人工编辑保护 | ✅ 标记且不覆盖 | ✅ | — | ✅ | ✅ KB-HUMAN（新增强化） |
| 预生成配置 | ✅ wiki_plan.yaml | ❌ | ❌ | ❌ | ⚠️ 无（可借鉴） |
| 多语言 | ✅ 中/英 | ✅ | ✅ | ✅ | ❌ 固定中文 |
| 团队共享 | ✅ Git / Teams 同步 | ✅ GitHub | ✅ | ✅ 内置 | ✅ Git 同步 |
| embedding 索引 | ✅ 100k 文件 | ✅ | ✅ | ✅ | ❌ 无（靠 LLM 检索） |
| 对话经验沉淀 | ✅ Memory | ❌ | ❌ | ❌ | ❌ |
| 结构化解耦（文档/知识卡/经验） | ✅ 三层 | ❌ | ❌ | ❌ | ⚠️ 单层文档 |

---

# 第六部分：调研结论与对 ai-sdd 的启示

## 1. 核心结论

1. **Qoder 知识体系最突出的是"三层知识"设计**：文档（Wiki，人读）+ 知识卡（Card，AI 直读）+ 经验（Memory，对话沉淀）。三者自动积累、统一检索。ai-sdd 目前只有文档层。
2. **"人工干预且不被覆盖"是 Repo Wiki 的关键机制**：`/knowledge` 命令的 Modify/Supplement/Rewrite + 自动更新保护人工修改，与我们刚在 knowledge-init 中加的 `KB-HUMAN` 保护方向一致，可进一步参考其"反向同步到知识卡"。
3. **预生成配置（wiki_plan.yaml）是重要差异化能力**：在生成前注入页面白名单、范围、引导提示词，让知识库"按需定向"而非全量泛生成——这能直接解决我们之前评估的"内容聚合粒度"问题。
4. **embedding 索引是 AI 高效检索的地基**：Qoder 靠 100k 文件的 embedding 索引支撑"几乎不调工具就能答架构问题"。我们目前是纯 Markdown + LLM 读取，检索成本高。

## 2. 对 ai-sdd knowledge-init 的改进启示

| 启示 | 落地建议 | 优先级 |
|------|---------|--------|
| **预生成配置** | 新增 `wiki_plan.yaml`（页面白名单 + scope + 引导提示词），knowledge-init 读取并遵循 | P0 |
| **知识卡分层** | 从 Repo Wiki 提取"知识卡"（架构/Spec/技术栈）独立存储，供 task-executor 精准加载 | P1 |
| **对话经验沉淀** | 借鉴 Memory：把评审、复盘、修复过程中的经验写入知识库（可对接 cause-review / test-feedback） | P1 |
| **embedding 索引** | 可选：为 `.aisdd/knowledges/` 生成 embedding 索引（对齐 task-executor 精准切片） | P2 |
| **多语言** | 知识文档支持中/英目录 | P3 |

## 3. 一句话总结

> **Qoder Repo Wiki 验证了"知识库是 AI 编程的核心资产"这一判断**。它的三层知识体系、预生成配置、人工编辑保护、embedding 索引，为 ai-sdd 的 knowledge-init 提供了清晰的对标方向：**从"单层文档库"升级为"配置可引导、分层可消费、经验可持续沉淀"的知识引擎**。
