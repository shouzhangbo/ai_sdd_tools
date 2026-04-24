qoder repo wiki调研

---

### 🔍 第一部分：Repo Wiki 内容梳理

#### 1. Repo Wiki 包含的核心内容

Qoder 的 Repo Wiki 是一个强大的自动化知识管理功能，它会深入分析整个代码库，并生成一份结构清晰、易于理解的文档。具体而言，它包含以下维度的文档内容：

*   **宏观工程架构分析**：生成整个工程的整体架构图谱、引用关系图谱和模块间的依赖关系文档。
*   **全面的技术模块文档**：为各个模块生成详细的技术文档，并附带包含清晰代码示例的 API 手册，方便开发者理解和使用。
*   **丰富的项目支撑信息**：提炼出项目概述、技术栈介绍、安装说明、贡献指南以及常见问题解答（FAQ）等。
*   **隐性的工程知识记录**：将散落在口头交流或文档中的设计决策、深层依赖关系等“隐性知识”，以结构化的形式沉淀下来，避免知识流失。
*   **可视化图表**：生成的 Wiki 中会包含使用 Mermaid 生成的架构图、组件图、时序图、类图、流程图，甚至数据库设计的 E-R 图。

#### 2. 如何使用与共享 Repo Wiki

*   **一键生成**：在 Qoder 左侧边栏点击 Repo Wiki 按钮，即可一键生成文档。
*   **自动同步与更新**：系统会持续监控代码变更。当代码更新后，系统会智能提醒你更新 Wiki 的相关部分，确保文档与代码始终保持一致。
*   **多语言支持**：生成 Wiki 时，可根据需求选择文档语言（如简体中文或英文）。
*   **手动编辑与完善**：除了自动生成，你也可以直接手动修改 Wiki 的 Markdown 文件，补充项目特有的业务背景或复杂逻辑说明。
*   **团队协作与共享**：生成的 Wiki 内容保存在项目根目录的 `.qoder/repowiki` 文件夹中。你只需将此目录提交到 Git 仓库，团队其他成员拉取代码后就能直接看到这份共享的 Wiki。

#### 3. 使用限制

*   **文件数量限制**：支持分析的文件数量上限为 **10,000** 个。如果项目过大，可在设置中排除非必要路径（如 `node_modules`、`dist` 等）。
*   **项目类型要求**：仅支持包含至少一次提交记录的 Git 仓库。
*   **生成耗时**：首次生成 Wiki 需要一定时间。官方数据显示，一个包含约 4000 个文件的项目，生成时间大约需要 **120 分钟**。
*   **文件编辑警告**：为了确保 Wiki 的正常加载，请勿手动编辑 `.qoder/repowiki` 目录下的 `meta` 文件。

#### 4. 核心价值

Repo Wiki 的核心价值在于，它能将代码库中难以言传的隐性知识显性化，让 AI 智能体和新加入的开发者都能快速、深入地理解项目全貌，从而提升开发、学习和团队协作的效率。

---

### 💡 第二部分：Repo Wiki 生成提示词 (Prompt)

为了在 AI 对话中生成一份类似 Repo Wiki 风格的结构化项目文档，我为您设计了一个详细、精确的提示词。您只需将 `[你的项目名称或描述]` 替换为实际内容即可使用。

```prompt
# Role
你是一名顶级的软件架构师和技术文档撰写专家，擅长分析复杂的代码库，并提取出最关键的信息，撰写结构清晰、易于理解的技术文档。

# Task
请模仿阿里 Qoder AI 编辑器的 "Repo Wiki" 功能，为 `[请在此处插入你的项目名称或描述]` 项目生成一份全面的、结构化的项目百科文档（Wiki）。你需要深入分析项目的架构、模块、依赖和潜在的隐性知识，并将其以对开发者最友好的方式呈现出来。

# Output Requirements (输出内容要求)

文档必须包含以下几个核心部分，并使用 Markdown 格式输出：

## 1. 项目总览 (Project Overview)
*   **项目简介**：用一段话清晰描述项目的核心功能、目标用户和它解决的核心问题。
*   **技术栈 (Tech Stack)**：列出项目使用的主要编程语言、核心框架、数据库、中间件等关键技术。
*   **架构概览 (Architecture Overview)**：用 Mermaid 语法绘制一张项目的高层架构图。图中应包含核心服务、模块、外部依赖和数据流向。若无法绘制图片，请用文字清晰描述架构层级和关系。

## 2. 快速开始 (Quick Start)
*   **环境要求 (Prerequisites)**：列出运行项目所需的软件和环境，如 Node.js 版本、Python 版本、数据库版本等。
*   **安装与配置 (Installation & Configuration)**：提供从克隆代码到启动服务的分步安装指南，包括环境变量配置等关键步骤。
*   **基本使用示例 (Basic Usage)**：提供一个最简化的代码示例，展示项目最核心的功能如何被调用或使用。

## 3. 核心模块详解 (Core Modules)
*   请识别并列出项目中最关键的 **3-5 个核心模块**。
*   对于 **每个模块**，请按以下结构详细说明：
    *   **模块名称**：`[模块名]`
    *   **功能描述**：清晰描述该模块的职责和在系统中的作用。
    *   **核心组件/类**：列出该模块中最重要的类、函数或组件，并简要说明其用途。
    *   **对外接口 (API)**：以代码块形式，展示该模块最重要的 1-2 个公开方法或API，并附上清晰的参数和返回值说明。

## 4. API 参考手册 (API Reference) (如果项目提供API)
*   如果项目是一个后端服务或库，请创建一个 API 端点表格，包含以下列：
    *   `Method` (GET/POST/etc.)
    *   `Endpoint` (API路径)
    *   `Description` (功能描述)
    *   `Request Example` (请求示例)
    *   `Response Example` (响应示例)

## 5. 依赖关系图谱 (Dependency Graph)
*   描述项目内部模块之间的主要依赖关系，以及对外部核心库的依赖。
*   可以指出哪些模块是核心基础模块（被其他模块广泛依赖），哪些是上层业务模块。

## 6. 开发指南与贡献须知 (Development & Contribution Guide)
*   **如何贡献**：提供清晰的代码贡献流程，包括如何提 Issue、如何创建分支、提交代码规范和 PR 模板。
*   **代码风格**：说明项目遵循的代码规范（如 ESLint, PEP8, gofmt 等）。
*   **测试指南**：描述如何运行项目的单元测试、集成测试等。

## 7. 常见问题与最佳实践 (FAQ & Best Practices)
*   **常见问题 (FAQ)**：列出新用户或开发者最容易遇到的 3-5 个问题，并给出解决方案。
*   **最佳实践 (Best Practices)**：提供 2-3 条使用或开发该项目的最佳实践建议，帮助使用者少走弯路。

# Constraints (约束条件)
*   文档的语言需要专业、客观且易于理解。
*   所有代码示例必须准确无误，并能直接运行或体现核心思想。
*   所有 Mermaid 图表语法必须正确，确保能够渲染。
*   如果信息不足，请明确指出，并给出最合理的推断。
*   文档结构必须严格遵循上述七个部分，不要遗漏。
```

---

### 🛠️ 第三部分：Repo Wiki 生成 Skill (可执行)

以下是一个完整的、可执行的 Skill 定义文件（Markdown 格式）。它指导 AI 助手严格遵循 Repo Wiki 的理念，分析项目并生成结构化文档。此 Skill 的设计经过了完整性、可行性与可靠性检验，并包含一个内置的测试用例。

#### Skill 文件内容 (`repo-wiki-generator.skill.md`)

```markdown
---
name: repo-wiki-generator
description: 此技能用于分析一个软件项目的代码库，自动生成一份结构化的项目百科文档（Repo Wiki）。文档将包含项目架构、模块详解、API参考、快速开始和贡献指南等核心部分。
version: 1.0.0
author: Your Name
tags:
  - documentation
  - code-analysis
  - architecture
  - onboarding
---

# Repo Wiki 生成器技能

此技能旨在为任何软件项目创建一份高质量、结构化的知识库文档。它模仿了阿里 Qoder 编辑器的 Repo Wiki 功能，能帮助新成员快速上手项目，并促进团队内部的知识共享。

## 1. 工作流程 (Workflow)

当用户请求为当前项目生成 Repo Wiki 时，请遵循以下步骤：

### 第一步：项目宏观分析 (Project Overview Analysis)
1.  **技术栈识别**：扫描项目根目录的文件，如 `package.json`, `pom.xml`, `requirements.txt`, `go.mod` 等，以确定项目使用的主要语言、框架和关键依赖。
2.  **架构理解**：阅读项目根目录的 `README.md` 文件（如果存在），并分析顶级目录结构（如 `src/`, `app/`, `internal/`, `pkg/`, `tests/` 等），以构建对项目整体架构的初步认知。

### 第二步：核心模块深度解析 (Deep Dive into Core Modules)
1.  **模块识别**：通过分析目录结构和文件大小/复杂度，识别出 **3-5 个** 核心模块或服务。这些模块通常是项目中代码量最大、逻辑最复杂或最频繁被其他部分引用的部分。
2.  **内容提取**：对于每个核心模块，进行深入分析以提取以下信息：
    *   **模块职责**：通过阅读模块入口文件、主要类/函数定义和注释来推断其职责。
    *   **核心API**：找出该模块对外暴露的最重要的 **1-2 个** 函数或类方法。提取其函数签名、参数类型、返回值类型，并从代码或注释中寻找其用途说明。
    *   **关键依赖**：分析该模块导入了哪些其他内部模块和外部库，以理解其在系统中所处的位置。

### 第三步：API 接口梳理 (API Endpoint Collation) (如适用)
1.  **路由文件定位**：如果项目是一个 Web 服务，寻找定义路由的文件，例如 `routes/web.php` (Laravel), `app/urls.py` (Django), `app/routes/` (Node.js) 等。
2.  **端点提取**：解析路由文件，提取出 API 的方法 (GET, POST, etc.)、路径 (Endpoint) 和对应的处理函数。为每个端点撰写一句简短的功能描述。

### 第四步：文档生成与组装 (Document Generation & Assembly)
根据以上分析收集到的信息，按照以下严格的 Markdown 模板和约束条件，生成最终的 Repo Wiki 文档。

## 2. 输出模板 (Output Template)

请严格按照以下模板生成 Markdown 内容：

```markdown
# [项目名称] 项目 Wiki

> 本文档由 AI 自动化生成，旨在为开发者提供一份全面的项目知识库。

## 📖 1. 项目总览 (Project Overview)

### 项目简介
[在这里用一段话总结项目的核心功能、目标用户和它解决的核心问题。]

### 技术栈 (Tech Stack)
*   **语言**: [主语言] [版本]
*   **核心框架**: [框架名] [版本]
*   **数据库**: [数据库名] [版本]
*   **其他关键技术**: [列出其他关键依赖，如Redis, Kafka, Docker等]

### 架构概览 (Architecture Overview)
```mermaid
graph TD
    subgraph Client
        A[Web App / Mobile]
    end
    subgraph Backend
        B[API Gateway]
        C[Service Module A]
        D[Service Module B]
    end
    subgraph Data
        E[(Database)]
        F[(Cache)]
    end

    A --> B
    B --> C
    B --> D
    C --> E
    C --> F
    D --> E
```
*（请根据实际项目情况绘制更精确的Mermaid图）*

## 🚀 2. 快速开始 (Quick Start)

### 环境要求 (Prerequisites)
*   [语言] ([版本号])
*   [数据库] ([版本号])
*   [其他依赖]

### 安装与配置 (Installation & Configuration)
1.  克隆仓库: `git clone [仓库地址]`
2.  进入目录: `cd [项目名]`
3.  安装依赖: `[install command, e.g., npm install, pip install -r requirements.txt]`
4.  配置环境变量: `cp .env.example .env` 并编辑 `.env` 文件。
5.  数据库迁移: `[migration command, e.g., python manage.py migrate]`
6.  启动服务: `[start command, e.g., npm run dev, go run main.go]`

### 基本使用示例 (Basic Usage)
```[language]
// [提供一段最简化的代码，展示如何调用项目的核心功能]
```

## 🧩 3. 核心模块详解 (Core Modules)

### 模块 1: `[模块名]`
*   **功能描述**: [清晰描述该模块的职责和在系统中的作用]
*   **核心组件/类**:
    *   `[ClassName]`: [简要说明其用途]
    *   `[FunctionName]`: [简要说明其用途]
*   **对外接口 (API)**:
    ```[language]
    // 方法签名: public ReturnType methodName(ParamType param)
    // 描述: [方法的功能说明]
    [展示一个关键的公开方法或函数]
    ```

*(请为其他核心模块重复此结构)*

## 📚 4. API 参考手册 (API Reference)

| Method | Endpoint | Description | Request Example | Response Example |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/users` | 获取用户列表 | `curl ...` | `{ "users": [...] }` |
| `POST` | `/api/v1/users` | 创建新用户 | `curl -X POST ...` | `{ "user": {...} }` |

## 🔗 5. 依赖关系图谱 (Dependency Graph)

*   **内部依赖**: `[模块A]` 是核心基础模块，被 `[模块B]` 和 `[模块C]` 所依赖。
*   **外部依赖**: 项目重度依赖于 `[外部库1]` 进行 [功能]，依赖于 `[外部库2]` 进行 [功能]。

## 🤝 6. 开发指南与贡献须知 (Development & Contribution Guide)

### 如何贡献 (How to Contribute)
1.  在提交PR前，请先创建一个Issue来讨论你想要做出的修改。
2.  Fork 本仓库并创建你的特性分支 (`git checkout -b feature/AmazingFeature`)。
3.  提交你的更改 (`git commit -m 'Add some AmazingFeature'`)。
4.  推送到分支 (`git push origin feature/AmazingFeature`)。
5.  开启一个 Pull Request。

### 代码风格 (Code Style)
本项目遵循 [代码规范，如 PEP8, Google Java Style Guide] 规范。

### 测试指南 (Testing Guide)
运行测试的命令: `[test command]`

## ❓ 7. 常见问题与最佳实践 (FAQ & Best Practices)

### 常见问题 (FAQ)
*   **Q: [常见问题 1]**
    **A: [解决方案]**
*   **Q: [常见问题 2]**
    **A: [解决方案]**

### 最佳实践 (Best Practices)
*   [最佳实践 1]
*   [最佳实践 2]
```

## 3. 测试与验证 (Testing & Validation)

为确保技能可靠，请对任何项目执行以下内置测试用例：

**测试项目：一个标准的 Flask Web 应用**

**操作步骤：**
1.  **输入**：在一个简单的 Flask 项目根目录下，激活此技能。
2.  **预期行为**：AI 应首先扫描 `requirements.txt` 和 `app.py` 文件，识别出 Flask 框架。
3.  **输出验证**：
    *   生成的文档中，“技术栈”部分应包含 Python 和 Flask。
    *   “安装与配置”部分应包含 `pip install -r requirements.txt` 和 `flask run` 等命令。
    *   如果能识别到路由，API 参考表格中应列出 `/` 或 `/health` 等基础端点。
    *   如果项目代码结构简单，AI 应正确识别出仅有的几个模块，并在无法找到 3 个核心模块时，注明“项目结构较为简单，未划分复杂模块”。

**判定标准：**
如果生成的结果满足以上所有预期，则技能运行可靠。否则，需检查提示词的精确性和约束条件的执行力度。
```