# 开发方法论对比：瀑布 vs 敏捷 vs SDD

> 整理对比三种主流软件开发方法论，分析各自适用场景、优劣势及核心流程。

---

## 一、流程对比总览

### 1.1 瀑布开发（Waterfall）

严格按阶段顺序推进，每个阶段完成后才能进入下一阶段，强调文档完备性和阶段评审。

```mermaid
flowchart TD
    A["📋 需求分析\nRequirements"] --> B["🏗️ 系统设计\nSystem Design"]
    B --> C["🔧 详细设计\nDetailed Design"]
    C --> D["💻 编码实现\nImplementation"]
    D --> E["🧪 测试验证\nTesting"]
    E --> F["🚀 部署上线\nDeployment"]
    F --> G["🔄 运维维护\nMaintenance"]

    style A fill:#4A90D9,color:#fff
    style B fill:#4A90D9,color:#fff
    style C fill:#4A90D9,color:#fff
    style D fill:#4A90D9,color:#fff
    style E fill:#4A90D9,color:#fff
    style F fill:#4A90D9,color:#fff
    style G fill:#4A90D9,color:#fff
```

**核心特点**：
- 阶段严格串行，前一阶段是后一阶段的前提
- 需求在开始时锁定，中途变更代价极高
- 每个阶段产出详细文档作为交接物
- 适合需求明确、稳定的大型工程项目（如航空、国防）

---

### 1.2 敏捷开发（Agile / Scrum）

以短迭代（Sprint）为核心，快速交付可用软件，持续响应变化。

```mermaid
flowchart LR
    PB["📦 Product Backlog\n产品待办列表"] --> SP["📅 Sprint Planning\nSprint 规划"]

    subgraph Sprint["🔁 Sprint 迭代（1~4周）"]
        direction TB
        DS["☀️ Daily Standup\n每日站会"] 
        DEV["💻 开发实现"]
        TEST["🧪 测试验证"]
        DS --> DEV --> TEST --> DS
    end

    SP --> Sprint
    Sprint --> SR["📊 Sprint Review\nSprint 评审"]
    SR --> RETRO["🔍 Retrospective\n回顾改进"]
    RETRO --> SP

    SR --> DEMO["✅ 可交付增量\nShippable Increment"]
    DEMO --> PB

    style PB fill:#27AE60,color:#fff
    style Sprint fill:#F0FFF0,stroke:#27AE60
    style DEMO fill:#27AE60,color:#fff
```

**核心特点**：
- 以 Sprint（1~4周）为节拍，每轮产出可交付增量
- 需求随时可以调整，拥抱变化
- 团队自组织，强调协作与沟通（每日站会、评审、回顾）
- 适合需求不确定、市场变化快的互联网产品

---

### 1.3 SDD（Spec-Driven Development / AI 辅助规范驱动开发）

以规范文档为核心驱动力，AI Agent 负责从需求到代码的全流程自动化生成与质量保障。

```mermaid
flowchart TD
    INPUT["💬 用户原始输入\n（一句话需求/草稿/语音转文字）"]

    subgraph Phase1["📋 Phase 1: 需求规范化"]
        PRD_GEN["Skill: prd-generate\n生成结构化 PRD 初稿"]
        PRD_REVIEW["Skill: prd-review\n多角色 CoT 评审\n达标分 ≥ 8.0"]
        PRD_LOCK["PRD Final Lock 📌\n需求 ID + Git Branch 创建"]
        PRD_GEN --> PRD_REVIEW --> PRD_LOCK
    end

    subgraph Phase2["🏗️ Phase 2: 技术设计"]
        TECH_GEN["Skill: tech-design-generate\n生成技术方案（架构/接口/数据）"]
        TECH_REVIEW["Skill: tech-design-review\n架构评审\n达标分 ≥ 8.0"]
        TECH_LOCK["Tech Design Final Lock 📌"]
        TECH_GEN --> TECH_REVIEW --> TECH_LOCK
    end

    subgraph Phase3["📦 Phase 3: 任务拆分"]
        TASK_PLAN["Skill: task-planner\n拆分为原子任务清单\n生成 task_manifest.json"]
    end

    subgraph Phase4["⚡ Phase 4: 并行执行（Sub Agent）"]
        direction LR
        SA1["Sub Agent 1\n任务 T01"]
        SA2["Sub Agent 2\n任务 T02"]
        SA3["Sub Agent N\n任务 T0N"]
        REPORT["📊 tester_report.md\n单测结果汇总"]
        SA1 & SA2 & SA3 --> REPORT
    end

    subgraph Phase5["✅ Phase 5: 质量保障"]
        E2E["Skill: e2e-generator\n生成 E2E 测试"]
        GITDIFF["Skill: git-diff-review\n代码 Diff 评审"]
        PRREVIEW["Skill: pr-review\nPR 评审建议"]
        E2E --> GITDIFF --> PRREVIEW
    end

    subgraph Phase6["📦 Phase 6: 交付归档"]
        DELIVERY["Skill: delivery-and-archive\n归档知识库\n更新 INDEX.yaml"]
    end

    INPUT --> Phase1
    Phase1 --> Phase2
    Phase2 --> Phase3
    Phase3 --> Phase4
    Phase4 --> Phase5
    Phase5 --> Phase6

    style Phase1 fill:#EBF5FB,stroke:#3498DB
    style Phase2 fill:#EAF7F0,stroke:#27AE60
    style Phase3 fill:#FEF9E7,stroke:#F39C12
    style Phase4 fill:#F9EBEA,stroke:#E74C3C
    style Phase5 fill:#F5EEF8,stroke:#8E44AD
    style Phase6 fill:#FDFEFE,stroke:#7F8C8D
```

**核心特点**：
- AI Agent 全程参与，从需求到代码无需人工切换工具
- 规范文档是一等公民（PRD Lock → Tech Design Lock → Task Manifest）
- 子任务强制 Sub Agent 并行执行，防止 Context 膨胀降智
- TDD 内建：编码任务强制生成并运行单测，测试报告作为交付物
- 知识库驱动：历史决策和领域知识持续积累，减少重复探索

---

## 二、三种方法论横向对比

| 维度 | 瀑布开发 | 敏捷开发 | SDD |
|------|---------|---------|-----|
| **核心驱动力** | 阶段文档 | 可交付软件 | AI 规范文档 |
| **迭代节拍** | 无（一次性交付） | Sprint（1~4周） | 任务级（小时~天） |
| **需求变更** | 代价极高 | 友好（下个 Sprint） | 友好（重新生成规范） |
| **人工介入** | 全程人工 | 全程人工 | 仅异常/关键节点 |
| **质量保障** | 测试阶段 | 持续集成 + 评审 | TDD + 自动化评审 + 知识库 |
| **并行能力** | 阶段内并行 | Sprint 内并行 | Sub Agent 强制并行 |
| **知识复用** | 文档归档（人工） | Backlog + Wiki | 知识库索引（AI 自动检索） |
| **上手门槛** | 低（流程清晰） | 中（需团队协作文化） | 高（需 AI 工具栈） |
| **适用规模** | 大型、稳定项目 | 中小型、快速迭代 | 任意规模（AI 扩展） |
| **最大风险** | 后期发现需求错误 | 技术债积累 | AI 幻觉 / 规范漂移 |

---

## 三、核心差异深度分析

### 3.1 需求处理方式

```mermaid
flowchart LR
    subgraph Waterfall["瀑布：需求锁定"]
        W1["需求文档\n（开始时完全确定）"] --> W2["🔒 冻结\n中途变更需走变更流程"]
    end

    subgraph Agile["敏捷：需求演化"]
        A1["Product Backlog\n（持续更新）"] --> A2["Sprint Backlog\n（每轮选取）"] --> A3["持续细化"]
        A3 --> A1
    end

    subgraph SDD["SDD：需求结构化 + AI 校验"]
        S1["模糊输入"] --> S2["AI 生成结构化 PRD"]
        S2 --> S3["多角色 CoT 评审\n(BA/架构师/QA)"]
        S3 -->|"分数 < 8.0"| S2
        S3 -->|"分数 ≥ 8.0"| S4["PRD Lock 📌"]
    end
```

### 3.2 执行并行能力

```mermaid
flowchart TD
    subgraph Waterfall["瀑布：严格串行"]
        WA["需求"] --> WB["设计"] --> WC["编码"] --> WD["测试"]
    end

    subgraph Agile["敏捷：Sprint 内并行"]
        direction LR
        AA["Story 1\n开发者 A"] 
        AB["Story 2\n开发者 B"]
        AC["Story 3\n开发者 C"]
    end

    subgraph SDD["SDD：Sub Agent 强制并行"]
        direction LR
        SA["Sub Agent 1\nT01（隔离 Context）"]
        SB["Sub Agent 2\nT02（隔离 Context）"]
        SC["Sub Agent N\nT0N（隔离 Context）"]
        SR["📊 结果汇总\ntester_report.md"]
        SA & SB & SC --> SR
    end
```

### 3.3 质量保障机制

| 阶段 | 瀑布 | 敏捷 | SDD |
|------|------|------|-----|
| 需求质量 | 人工评审 | PO 验收 | AI CoT 多角色评审（自动打分） |
| 设计质量 | 架构评审会 | 技术债 backlog | AI 技术评审（自动打分） |
| 代码质量 | Code Review | CI + 人工 Review | git-diff-review + pr-review（AI 辅助） |
| 测试覆盖 | 测试团队 | TDD + Sprint 测试 | **强制 TDD**，单测作为任务完成门槛 |
| 知识沉淀 | 项目文档 | Confluence/Wiki | 知识库自动归档（kb-manager） |

---

## 四、适用场景建议

```mermaid
quadrantChart
    title 开发方法论选型矩阵
    x-axis 需求稳定性低 --> 需求稳定性高
    y-axis 团队规模小 --> 团队规模大
    quadrant-1 SDD（AI 扩展）
    quadrant-2 敏捷 / SDD 混合
    quadrant-3 敏捷（轻量）
    quadrant-4 瀑布
    SDD大型项目: [0.75, 0.85]
    SDD小团队: [0.25, 0.2]
    敏捷Scrum: [0.3, 0.55]
    瀑布政府项目: [0.85, 0.75]
    瀑布嵌入式: [0.9, 0.4]
    敏捷创业团队: [0.2, 0.15]
```

| 场景 | 推荐方法论 | 原因 |
|------|-----------|------|
| 政府/军工/航空系统 | 瀑布 | 需求高度稳定，合规要求文档完备 |
| 互联网产品快速迭代 | 敏捷 | 市场变化快，需要持续交付和反馈 |
| 小团队 AI 辅助开发 | SDD | 人力有限，AI 弥补人力不足，规范驱动保证质量 |
| 大型系统从零搭建 | SDD + 敏捷混合 | SDD 负责规范和架构，敏捷负责迭代节拍 |
| 遗留系统重构 | 敏捷 / SDD | 渐进式重构，每轮可验证 |
| 个人开发者 | SDD | AI Agent 扮演团队多角色，补充缺失的评审和测试环节 |

---

## 五、SDD 相比传统方法的核心价值

```mermaid
mindmap
  root((SDD 核心价值))
    规范先行
      PRD 自动结构化
      技术设计自动生成
      需求-设计双向追溯
    质量内建
      强制 TDD 单测
      AI 多角色评审
      测试报告即交付物
    并行加速
      Sub Agent 并行
      独立 Context 隔离
      防止 AI 降智
    知识复用
      知识库自动归档
      历史决策检索
      减少重复探索
    人机协作
      AI 负责重复劳动
      人工聚焦关键决策
      异常时人工介入
```

---

## 六、总结

- **瀑布**：适合**确定性高**的场景，流程严谨但灵活性差，后期需求变更代价极高。
- **敏捷**：适合**快速迭代**的场景，拥抱变化但容易积累技术债，依赖团队协作文化。
- **SDD**：在敏捷的迭代思想基础上，引入 **AI Agent 全程介入**，将规范文档作为驱动力，通过强制评审、强制 TDD、Sub Agent 并行等机制保障质量，特别适合**小团队或个人开发者**借助 AI 以高质量交付复杂系统。

> 三者并非对立，实践中可以混合使用：用**SDD 做规范和架构设计**，用**敏捷做迭代节拍管理**，用**瀑布思维确保关键里程碑的文档完备性**。
