---
skillId: init
name: 项目初始化
version: 1.0.0
description: 在项目根目录建立 `.aisdd` 环境，初始化 SDD/TDD AI 编程规范所需的目录结构和配置文件
trigger: 
  - 首次在项目中启用 AI 编程助手
  - 用户手动执行 `init` 命令
dependencies: []
output:
  - 完整的 `.aisdd/` 目录骨架
  - 规范模板文件
  - 默认配置文件
tags: [initialization, setup, infrastructure, constitution]
---

# 项目初始化 Skill

## 概述

项目初始化 Skill 是整个 SDD/TDD AI 编程流程的起点。它负责在项目根目录下创建标准的 `.aisdd/` 目录结构，并拷贝必要的规范模板文件，为后续的 AI 辅助开发工作奠定基础。

## 执行步骤

### 1. 环境检测

首先检测当前项目根目录是否已存在 `.aisdd/` 文件夹：

- **如果存在**：输出提示 "✅ 环境已存在，跳过初始化"，并终止流程。
- **如果不存在**：继续执行初始化步骤。

### 2. 创建目录结构

创建以下标准目录结构：

```
.aisdd/
├── rules/                    # 规范文档（只读模板）
│   ├── prd_specification.md      # AI Agent PRD 文档生成规范
│   ├── tech_specification.md     # 面向 AI Agent 的技术设计文档规范
│   ├── java_specification.md     # Java + Spring + Spring Boot + MyBatis 综合开发规范
│   ├── python_specification.md   # Python + FastAPI + Flask 综合开发规范
│   ├── js_specification.md       # 阿里巴巴前端规约完整开发规范
│   ├── mysql_specification.md    # Redis 与 MySQL 开发规范
│   ├── ui_specification.md       # AI Agent UI 文档生成规范
│   └── research_specification.md # 调研文档（PRD）规范
├── knowledges/               # 知识库（持久化索引与内容）
│   ├── INDEX.md
│   ├── business/
│   │   ├── requirements/
│   │   └── domain/
│   └── tech/
│       ├── architecture/
│       ├── code_blocks/
│       ├── contracts/
│       └── tests/
├── workspaces/               # 临时工作区（单次 Pipeline 产物）
├── config.md               # 项目级配置
└── Constitution.md         # 项目宪法（由 constitution skill 生成）
```

### 3. 写入规范模板

将 Skill 内置的规范文档文件复制到项目的 `.aisdd/rules/` 目录。这些规范文件是整个 SDD/TDD 流程的核心参考依据，后续所有 Skill（PRD 生成、技术设计、代码实现、评审等）都将依赖这些规范。

#### 3.1 规范文件清单

从 Skill 内置目录复制以下文件到 `.aisdd/rules/`：

| 文件名 | 用途 | 被依赖的 Skill |
|--------|------|----------------|
| `prd_specification.md` | AI Agent PRD 文档生成规范 | prd-generate, prd-review |
| `tech_specification.md` | 面向 AI Agent 的技术设计文档规范 | tech-design-generate, tech-design-review |
| `java_specification.md` | Java + Spring + Spring Boot + MyBatis 综合开发规范 | task-executor |
| `python_specification.md` | Python + FastAPI + Flask 综合开发规范 | task-executor |
| `js_specification.md` | 阿里巴巴前端规约完整开发规范 | task-executor |
| `mysql_specification.md` | Redis 与 MySQL 开发规范 | task-executor |
| `ui_specification.md` | AI Agent UI 文档生成规范 | prd-generate, tech-design-generate |
| `research_specification.md` | 调研文档（PRD）规范 | prd-generate |

#### 3.2 复制执行逻辑

```
# 执行步骤:
1. 读取 Skill 内置的 rules/ 目录下的所有 .md 文件
2. 逐个复制到 <项目根目录>/.aisdd/rules/ 目录
3. 验证每个文件复制成功
4. 输出已复制的文件列表
```

**示例输出**：
```
📋 正在初始化规范文件...
   ✅ prd_specification.md → .aisdd/rules/
   ✅ tech_specification.md → .aisdd/rules/
   ✅ java_specification.md → .aisdd/rules/
   ✅ python_specification.md → .aisdd/rules/
   ✅ js_specification.md → .aisdd/rules/
   ✅ mysql_specification.md → .aisdd/rules/
   ✅ ui_specification.md → .aisdd/rules/
   ✅ research_specification.md → .aisdd/rules/
📦 共计 8 个规范文件已写入 .aisdd/rules/
```

### 4. 生成默认配置文件

创建 `config.md` 文件，内容如下：

```markdown
# 项目配置

## 基本信息
- **项目名称**: （待用户填写）
- **编程语言**: Go / Java / Python / TypeScript 等（待用户填写）
- **开发框架**: Gin / Spring Boot / FastAPI / React 等（待用户填写）

## 评审配置
- **评审通过阈值**: 8.0
- **React 最大循环次数**: 5
- **子 Agent 模式**: isolated / mock

## Pipeline 配置
- **跳过的 Skill**: []
```

### 5. 初始化知识库索引

创建初始的 `knowledges/INDEX.md` 文件：

```markdown
# 知识库索引

## 版本信息
- **版本**: 1.0
- **创建时间**: （自动填充）
- **最后更新**: （自动填充）

## 全局上下文
- **语言**: null
- **框架**: null
- **领域术语**: []

## 文档列表
[]

## 代码块列表
[]
```

### 6. 触发 Constitution 生成

初始化完成后，**立即自动触发 constitution skill**，为项目生成宪法文档。

- 如果是**新项目**（无代码库），进入新项目模式，通过多轮提问收集项目信息。
- 如果是**已有项目**（代码库存在），进入已有项目模式，自动分析代码库生成宪法草案。

> **注意**：若用户希望跳过宪法生成，可在 `config.md` 中设置 `skip_constitution: true`。
> 但强烈建议不要跳过——没有宪法的项目，AI Agent 将缺乏方向约束。

### 7. 完成提示

输出提示信息：
```
✅ 初始化完成！

请完成以下配置：
1. 编辑 `.aisdd/config.md` 填写项目基本信息
2. 确认或完善 `.aisdd/Constitution.md` 项目宪法
3. 将现有的业务文档放入 `.aisdd/knowledges/business/` 目录
4. 运行 kb-manager skill 构建知识库

目录结构：
.aisdd/
├── rules/             # 规范模板
├── knowledges/        # 知识库
├── workspaces/        # 工作区
├── config.md          # 配置文件
└── Constitution.md    # 项目宪法 ⭐
```

## 输出产物

| 产物类型 | 路径 | 说明 |
|---------|------|------|
| 目录结构 | `.aisdd/` | 完整的 SDD/TDD 工作目录 |
| 规范模板 | `.aisdd/rules/*.md` | 8 个内置规范文件(见上方清单) |
| 配置文件 | `.aisdd/config.md` | 项目级配置（待填写） |
| 知识库索引 | `.aisdd/knowledges/INDEX.md` | 初始索引文件 |
| 项目宪法 | `.aisdd/Constitution.md` | 项目最高约束文档（由 constitution skill 生成） |

## 注意事项

1. **幂等性**：重复执行 `init` 命令不会覆盖已有配置，保护用户已修改的内容。
2. **路径规范**：所有路径均相对于项目根目录，确保跨平台兼容性。
3. **规范来源**：规范文件来自 Skill 内置目录，确保所有项目使用统一的标准。
4. **Git 忽略**：建议在 `.gitignore` 中添加 `.aisdd/workspaces/` 以排除临时工作区。

## 相关 Skill

- **自动触发**：[constitution](../constitution/SKILL.md) - 初始化后立即触发，生成项目宪法
- **后续 Skill**：[kb-manager](../kb-manager/SKILL.md) - 初始化后应立即执行知识库构建
- **配置依赖**：所有后续 Skill 均依赖 `config.md` 中的项目配置，并受 `Constitution.md` 约束
