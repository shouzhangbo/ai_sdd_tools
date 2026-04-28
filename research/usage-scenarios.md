# ai-sdd-tools 使用场景指南

> 整理时间：2026-04-28  
> 本文档定义三种典型研发场景下 ai-sdd-tools 的使用模式，并配有完整流程图。

---

## 目录

1. [场景概览与对比](#一场景概览与对比)
2. [场景 A：全企业开发模式](#二场景-a全企业开发模式)
3. [场景 B：小型项目 SDD+TDD 模式](#三场景-b小型项目-sddtdd-模式)
4. [场景 C：工具类 / 快速研发模式](#四场景-c工具类--快速研发模式)
5. [场景选型决策树](#五场景选型决策树)

---

## 一、场景概览与对比

| 维度 | 场景 A：全企业开发 | 场景 B：小型项目 SDD+TDD | 场景 C：工具类/快速研发 |
|------|:----------------:|:--------------------:|:-------------------:|
| **适用规模** | 中大型团队 / 企业级 | 小团队 / 个人（1~5人） | 个人 / 快速验证 |
| **典型项目** | 核心业务系统、跨部门协作项目 | 独立服务、内部工具、MVP | 工具脚本、CLI 工具、小功能模块 |
| **需求来源** | 业务方提出，需要多轮澄清 | 开发者自己明确知道要做什么 | 输入即需求，无需澄清 |
| **质量门禁** | 全链路门禁（MRD评审 + 技术评审 + 任务验收） | 技术评审 + 任务验收 | 仅任务验收（可选） |
| **测试要求** | 强制 TDD + E2E 测试 | 强制 TDD 单测 | TDD 单测（推荐） |
| **产物完整度** | 全套（MRD/PRD/技术设计/知识库归档） | 中等（技术设计/任务/代码/单测） | 最简（技术文档/Plan/代码/单测） |
| **使用的 Skill 数** | 13 个 | 7 个 | 5 个 |
| **预估耗时** | 数小时~数天 | 1~4 小时 | 15 分钟~1 小时 |

---

## 二、场景 A：全企业开发模式

### 适用场景

- 需求来自业务方，边界模糊，需多轮澄清
- 跨团队协作，需要规范文档作为共识基础
- 有严格的交付质量要求，需要全链路可追溯
- 中大型系统，架构影响范围广

### 使用的 Skill

```
init → knowledge-init → mrd-generator → mrd-review
     → tech-generate → tech-review → task-planner
     → task-executor → task-verify → e2e-generator
     → e2e-executor → git-diff-review → pr-review
     → delivery-archive
（独立触发）cause-review
```

### 流程图

```mermaid
flowchart TD
    START(["👤 业务方提出需求（可能模糊）"])

    subgraph INFRA["🔧 基础设施（仅首次）"]
        I1["① init\n建立 .aisdd/ 环境\n生成 config.yaml + 模板"]
        I2["② knowledge-init\n扫描代码库\n构建知识库 + INDEX.yaml"]
        I1 --> I2
    end

    subgraph REQ["📋 需求阶段（人机协作）"]
        R1["③ mrd-generator\n多轮交互澄清需求\n生成结构化 MRD\n+ Mermaid 业务流程图"]
        R2{"⚠️ 人工确认\nMRD 内容是否准确？"}
        R3["mrd-confirm\n锁定 mrd_final.lock.md\n分配需求 ID + 创建 Git 分支"]
        R4["④ mrd-review\nReact + CoT 四角色评审\nBA / 架构师 / QA / PM"]
        R5{"🔴 评分 ≥ 8？"}
        R6["AI 自动修订\n（最多 3 轮）"]
        R7["生成 prd.md\n含接口时序图 + 错误码 + MRD 溯源"]

        R1 --> R2
        R2 -- "需要修改" --> R1
        R2 -- "确认无误" --> R3 --> R4 --> R5
        R5 -- "否" --> R6 --> R4
        R5 -- "是" --> R7
    end

    subgraph TECH["🏗️ 技术设计阶段"]
        T1["⑤ tech-generate\nRAG 检索知识库\n生成技术方案\n（API契约 / DDL / 时序图）"]
        T2["⑥ tech-review\n架构评审\n10 项维度 + CoT 循环"]
        T3{"🔴 评分 ≥ 8？"}
        T4["AI 自动修订"]
        T5["锁定 tech_design_final.lock.md 🔒"]

        T1 --> T2 --> T3
        T3 -- "否" --> T4 --> T2
        T3 -- "是" --> T5
    end

    subgraph EXEC["⚡ 并行执行阶段（Sub Agent）"]
        E1["⑦ task-planner\n拆分原子任务 DAG\n强制含 test_generation 定义\n输出 task_manifest.json"]
        E2["⑧ task-executor\nSub Agent 并行执行\n强制 TDD 三步流程"]

        subgraph TDD["🧪 TDD 三步（每个 Task）"]
            direction LR
            TDD1["Step 1\n代码生成"]
            TDD2["Step 2\n单测生成\n红灯 ❌"]
            TDD3["Step 3\n执行单测 + 上报\n绿灯 ✅\n→ test_report.md"]
            TDD1 --> TDD2 --> TDD3
        end

        E3["⑧.5 task-verify\n6项检查\n（执行状态/文件/函数/测试记录/测试结果/覆盖率）"]
        E4{"🔴 质量门禁\nPASSED？"}
        E5["修复并重新执行"]

        E1 --> E2 --> TDD --> E3 --> E4
        E4 -- "FAILED" --> E5 --> E3
        E4 -- "PASSED" --> E6["代码 + 单测已暂存 ✅"]
    end

    subgraph QA["🧪 质量保障阶段"]
        Q1["⑨ e2e-generator\n基于 API 契约生成 E2E 用例\n绑定 git commit 签名"]
        Q2["⑩ e2e-executor\n执行 E2E 测试\n采集覆盖率（JaCoCo/coverage.py）\n追加写入 test_report.md"]
        Q3["e2e-summary\n生成最终测试报告\nfinal-test-report.md\n（含需求ID + git branch）"]
        Q4{"🔴 质量门禁\n单测100% + E2E≥95% + 行覆盖≥80%？"}
        Q5["修复失败用例\n重新执行 e2e-execute"]

        Q1 --> Q2 --> Q3 --> Q4
        Q4 -- "FAIL" --> Q5 --> Q2
        Q4 -- "PASS" --> Q6["测试全部通过 ✅"]
    end

    subgraph REVIEW["🔍 代码评审阶段"]
        CR1["⑪ git-diff-review\n分支 diff 分析\n8 维度评审\n（架构/质量/安全/业务/测试/DB/API/配置）"]
        CR2["⑫ pr-review\n拉取 GitHub PR\n生成 Review Comments\n用户确认后提交"]

        CR1 --> CR2
    end

    subgraph ARCHIVE["📦 交付归档阶段"]
        A1["⑬ delivery-archive\n① 预检（Linter + Secret Scan）\n② 生成 Conventional Commit\n③ 创建 PR（含 MRD/PRD 摘要）\n④ 知识库回写 INDEX.yaml\n⑤ 清理临时工作区"]
    end

    subgraph RETRO["🔄 独立触发：问题复盘"]
        RT1["cause-review\n输入：错误堆栈/日志/告警\n5Why 根因分析\n需求/设计回溯"]
        RT2{"分类"}
        RT3["cause-fix\n转为 Bug Fix 子任务\n→ task-planner"]
        RT4["cause-feature\n转为新需求\n→ mrd-generator"]
        RT5["cause-archive\n归档复盘文档\n.aisdd/review/RETRO-{日期}.md"]

        RT1 --> RT2
        RT2 -- "Bug" --> RT3
        RT2 -- "新需求" --> RT4
        RT3 & RT4 --> RT5
    end

    START --> INFRA --> REQ --> TECH --> EXEC --> QA --> REVIEW --> ARCHIVE
    ARCHIVE --> DONE(["🎉 交付完成\nPR 已创建，知识库已更新"])
    DONE -.-> RETRO

    style INFRA fill:#EBF5FB,stroke:#3498DB
    style REQ fill:#FEF9E7,stroke:#F39C12
    style TECH fill:#EAF7F0,stroke:#27AE60
    style EXEC fill:#F9EBEA,stroke:#E74C3C
    style QA fill:#F5EEF8,stroke:#8E44AD
    style REVIEW fill:#FDFEFE,stroke:#7F8C8D
    style ARCHIVE fill:#EBF5FB,stroke:#3498DB
    style RETRO fill:#FFF3E0,stroke:#FF9800
    style TDD fill:#FFEBEE,stroke:#F44336
```

### 核心产物清单

| 阶段 | 产物 | 说明 |
|------|------|------|
| 需求 | `mrd_final.lock.md` 🔒 | 锁定 MRD，含需求 ID |
| 需求 | `prd.md` | 详细产品需求文档 |
| 技术 | `tech_design_final.lock.md` 🔒 | 锁定技术设计，含 API 契约/DDL |
| 执行 | `task_manifest.json` | 任务 DAG，含单测定义 |
| 测试 | `test_report.md` | 单测 + E2E 统一汇总报告 |
| 测试 | `final-test-report.md` | 最终测试报告（含需求ID + git branch）|
| 验收 | `task_verify_report.md` | 任务验收 6 项检查报告 |
| 交付 | Git PR | 含 MRD/PRD 摘要 + E2E 截图 |
| 知识库 | `INDEX.yaml` 更新 | 本次变更回写知识库 |

---

## 三、场景 B：小型项目 SDD+TDD 模式

### 适用场景

- 需求已经明确，不需要多轮澄清
- 小团队（1~5人）或个人开发者
- 需要规范的技术设计和强制单测保障
- 不需要企业级的 MRD 澄清流程和 E2E 完整测试

### 使用的 Skill

```
init → mrd-generator（可选，直接写 PRD）→ tech-generate
     → tech-review → task-planner → task-executor
     → task-verify → delivery-archive
```

> 💡 **可选项**：已有明确 PRD 的情况下，可以跳过 `mrd-generator` / `mrd-review`，直接从 `tech-generate` 开始。

### 流程图

```mermaid
flowchart TD
    START(["👤 开发者：需求已明确\n（功能边界清晰）"])

    subgraph INFRA["🔧 初始化（仅首次）"]
        I1["① init\n建立 .aisdd/ 环境"]
    end

    subgraph SPEC["📋 规范阶段"]
        S1{"需求是否已\n结构化？"}
        S2["mrd-generator（可选）\n将想法快速转为结构化 PRD\n（精简模式，无需多轮澄清）"]
        S3["直接编写或导入 prd.md\n（功能列表 + 验收标准）"]
        S4["tech-generate\nRAG 检索知识库\n生成技术方案\n（API 设计 / 数据结构）"]
        S5["tech-review\n技术评审\n🔴 评分 ≥ 8 锁定设计"]
        S6{"评分 ≥ 8？"}
        S7["AI 修订后重新评审"]

        S1 -- "否，需要整理" --> S2 --> S4
        S1 -- "是，已有文档" --> S3 --> S4
        S4 --> S5 --> S6
        S6 -- "否" --> S7 --> S5
        S6 -- "是" --> S8["tech_design_final.lock.md 🔒"]
    end

    subgraph EXEC["⚡ TDD 执行阶段"]
        E1["task-planner\n拆分原子任务\n每个任务强制含 test_generation\n（test_file / test_cases / coverage_target）"]
        E2["task-executor\nSub Agent 并行执行"]

        subgraph TDD["🧪 每个任务的 TDD 三步"]
            direction LR
            T1["Step 1\n生成实现代码"]
            T2["Step 2\n生成单测\n（先写骨架，红灯 ❌）"]
            T3["Step 3\n执行单测\n循环修复直到绿灯 ✅\n上报 → test_report.md"]
            T1 --> T2 --> T3
        end

        E3["task-verify\n6 项验收检查\n（不信任执行器自报状态）"]
        E4{"🔴 质量门禁\nPASSED？"}
        E5["修复 FAILED 项\n重新验收"]

        E1 --> E2 --> TDD --> E3 --> E4
        E4 -- "FAILED" --> E5 --> E3
        E4 -- "PASSED" --> E6["✅ 代码 + 单测已暂存"]
    end

    subgraph DELIVERY["📦 交付阶段"]
        D1["delivery-archive\n① Linter + 提交规范\n② 创建 PR\n③ 知识库更新"]
    end

    START --> INFRA --> SPEC --> EXEC --> DELIVERY
    DELIVERY --> DONE(["🎉 交付完成"])

    style INFRA fill:#EBF5FB,stroke:#3498DB
    style SPEC fill:#FEF9E7,stroke:#F39C12
    style EXEC fill:#F9EBEA,stroke:#E74C3C
    style DELIVERY fill:#EAF7F0,stroke:#27AE60
    style TDD fill:#FFEBEE,stroke:#F44336
```

### 精简 vs 全企业模式对比

| 阶段 | 全企业模式 | 小型项目模式 |
|------|:--------:|:----------:|
| init | ✅ 必须 | ✅ 必须 |
| knowledge-init | ✅ 必须 | ⚠️ 推荐（旧项目必须） |
| mrd-generator | ✅ 必须 | ⚠️ 可选 |
| mrd-review（→PRD） | ✅ 必须 | ⚠️ 可选 |
| tech-generate | ✅ 必须 | ✅ 必须 |
| tech-review | ✅ 必须 | ✅ 必须 |
| task-planner | ✅ 必须 | ✅ 必须 |
| task-executor（TDD） | ✅ 必须 | ✅ 必须 |
| task-verify | ✅ 必须 | ✅ 必须 |
| e2e-generator | ✅ 必须 | ⚠️ 推荐 |
| e2e-executor | ✅ 必须 | ⚠️ 推荐 |
| git-diff-review | ✅ 推荐 | ⚠️ 可选 |
| pr-review | ✅ 推荐 | ⚠️ 可选 |
| delivery-archive | ✅ 必须 | ✅ 必须 |
| cause-review | 🔄 随时触发 | 🔄 随时触发 |

### 核心产物清单

| 产物 | 说明 |
|------|------|
| `prd.md` | 产品需求文档（自行编写或 AI 生成） |
| `tech_design_final.lock.md` 🔒 | 锁定技术设计 |
| `task_manifest.json` | 任务 DAG，含单测定义 |
| `test_report.md` | 单测汇总报告（TDD 结果） |
| `task_verify_report.md` | 任务验收报告 |
| Git PR | 代码提交 |

---

## 四、场景 C：工具类 / 快速研发模式

### 适用场景

- 工具脚本、CLI 工具、小功能模块、实验性功能
- 输入即需求，开发者完全清楚要做什么
- 追求快速交付，15 分钟~1 小时内完成
- 不需要 MRD/PRD 等正式需求文档

### 使用的 Skill

```
tech-generate → task-planner → task-executor（TDD）→ task-verify
```

> 🚀 **最精简路径**：跳过所有需求、评审阶段，直接从技术文档开始。

### 流程图

```mermaid
flowchart TD
    START(["👤 开发者输入需求\n（一句话描述，目标明确）\n例：'写一个 CSV 解析工具，\n支持自动类型推断和空值处理'"])

    subgraph INPUT["📥 输入准备"]
        IN1["将需求描述作为输入\n（无需 MRD / PRD / 需求澄清）"]
    end

    subgraph TECH["📄 技术文档生成"]
        T1["tech-generate\n根据需求描述自动生成:\n① 技术方案概要\n② 核心接口/函数签名设计\n③ 数据结构定义\n④ 简要实现 Plan"]
        T2{"文档是否满足\n开发需求？"}
        T3["手动补充或让 AI 细化\n技术方案"]

        T1 --> T2
        T2 -- "需要调整" --> T3 --> T1
        T2 -- "满意" --> T4["技术文档确认 ✅"]
    end

    subgraph PLAN["📦 任务规划"]
        P1["task-planner\n将技术文档拆分为原子任务\n每个任务必须含:\n  test_generation.test_file\n  test_generation.test_cases\n  coverage_target ≥ 0.80"]
        P2["输出 task_manifest.json\n任务 DAG + 单测定义"]

        P1 --> P2
    end

    subgraph EXEC["⚡ 代码生成 + TDD 执行"]
        E1["task-executor\n并行执行所有任务"]

        subgraph TDD["🧪 每个任务的 TDD 三步（不可跳过）"]
            direction LR
            TDD1["Step 1 — 代码生成\n依据 precise_context 生成实现"]
            TDD2["Step 2 — 单测生成\n先写骨架（红灯 ❌）\n覆盖所有 must_handle_scenarios"]
            TDD3["Step 3 — 执行 + 上报\n实际运行测试命令\n循环修复直到绿灯 ✅\n写入 test_report.md"]
            TDD1 --> TDD2 --> TDD3
        end

        E2{"所有任务完成？"}
        E3["继续执行剩余任务"]

        E1 --> TDD --> E2
        E2 -- "否" --> E3 --> E1
        E2 -- "是" --> E4["代码 + 单测生成完毕"]
    end

    subgraph VERIFY["✅ 验收（可选但推荐）"]
        V1["task-verify\n快速验收:\n✓ 文件存在\n✓ 函数/接口存在\n✓ 单测通过\n✓ 覆盖率 ≥ 目标"]
        V2{"质量门禁\nPASSED？"}
        V3["修复不达标项"]

        V1 --> V2
        V2 -- "FAILED" --> V3 --> V1
        V2 -- "PASSED" --> V4["✅ 质量验收通过"]
    end

    START --> INPUT --> TECH --> PLAN --> EXEC --> VERIFY
    VERIFY --> DONE(["🎉 工具/功能完成\n代码可直接使用或提交"])

    style INPUT fill:#F8F9FA,stroke:#6C757D
    style TECH fill:#EAF7F0,stroke:#27AE60
    style PLAN fill:#FEF9E7,stroke:#F39C12
    style EXEC fill:#F9EBEA,stroke:#E74C3C
    style VERIFY fill:#F5EEF8,stroke:#8E44AD
    style TDD fill:#FFEBEE,stroke:#F44336
```

### 与其他场景的对比

```
场景 C（快速研发）路径：

 需求描述
     ↓
 tech-generate（5分钟）
     ↓
 task-planner（2分钟）
     ↓
 task-executor + TDD（10~40分钟）
     ↓
 task-verify（2分钟）
     ↓
 完成 ✅

总耗时：约 20~50 分钟
```

### 典型使用示例

```bash
# 在 AI 助手中直接输入：
"帮我生成一个 CSV 解析工具：
 - 支持自动类型推断（int/float/string/bool/date）
 - 空值处理（NULL 值默认为 None）
 - 支持自定义分隔符
 - 提供 Python API 和 CLI 两种调用方式
 请直接从技术文档开始，然后拆任务、写代码、写单测"
```

AI 会自动执行：
1. `tech-generate` → 生成技术方案文档
2. `task-planner` → 拆分 4~8 个原子任务
3. `task-executor` → 并行生成代码 + 单测
4. `task-verify` → 验收所有任务

### 核心产物清单

| 产物 | 说明 |
|------|------|
| 技术方案文档 | 接口设计 + 数据结构 + 实现 Plan |
| `task_manifest.json` | 任务 DAG，含单测定义 |
| 实现代码 | 已生成并暂存 |
| 单测文件 | TDD 驱动，覆盖率 ≥ 80% |
| `test_report.md` | 单测执行结果汇总 |

---

## 五、场景选型决策树

```mermaid
flowchart TD
    Q1(["🤔 我要开始一个新功能/项目，\n该用哪种场景模式？"])

    Q2{"需求是否来自业务方\n或需要多轮澄清？"}
    Q3{"是否需要企业级文档\n（MRD/PRD/技术评审报告）？"}
    Q4{"项目规模如何？"}
    Q5{"需要 E2E 端到端测试吗？"}

    A1["🏢 场景 A\n全企业开发模式\n\n完整 13 阶段流程\n需求→PRD→技术→执行→E2E→交付\n\n适合：企业核心业务系统\n质量门禁：MRD评审+技术评审+任务验收+E2E"]
    A2["🔬 场景 B\n小型项目 SDD+TDD 模式\n\n7 阶段流程\n技术→执行→单测→交付\n（跳过 MRD/E2E）\n\n适合：独立服务/内部工具/MVP\n质量门禁：技术评审+任务验收"]
    A3["🚀 场景 C\n工具类/快速研发模式\n\n4 阶段流程\n技术文档→计划→代码+单测→验收\n\n适合：工具脚本/CLI/小功能模块\n质量门禁：任务验收（可选）"]

    Q1 --> Q2
    Q2 -- "是，需求模糊\n来自业务方" --> Q3
    Q2 -- "否，需求明确\n我自己清楚要做什么" --> Q4

    Q3 -- "是，需要完整企业级流程" --> Q5
    Q3 -- "否，只需要代码质量保障" --> A2

    Q5 -- "是，需要 E2E 验收" --> A1
    Q5 -- "否，单测即可" --> A2

    Q4 -- "较大，有多个模块\n需要技术设计文档" --> A2
    Q4 -- "小，工具类或单一功能\n快速交付即可" --> A3

    style A1 fill:#EBF5FB,stroke:#3498DB,color:#1A5276
    style A2 fill:#EAF7F0,stroke:#27AE60,color:#1E8449
    style A3 fill:#FEF9E7,stroke:#F39C12,color:#784212
```

---

## 附录：三种场景 Skill 使用清单

| Skill | 场景 A | 场景 B | 场景 C |
|-------|:------:|:------:|:------:|
| `init` | ✅ 必须 | ✅ 必须 | ⚠️ 推荐 |
| `knowledge-init` | ✅ 必须 | ⚠️ 推荐 | ❌ 可跳过 |
| `mrd-generator` | ✅ 必须 | ⚠️ 可选 | ❌ 跳过 |
| `mrd-review` | ✅ 必须 | ⚠️ 可选 | ❌ 跳过 |
| `tech-generate` | ✅ 必须 | ✅ 必须 | ✅ 必须 |
| `tech-review` | ✅ 必须 | ✅ 必须 | ❌ 跳过 |
| `task-planner` | ✅ 必须 | ✅ 必须 | ✅ 必须 |
| `task-executor` | ✅ 必须（TDD） | ✅ 必须（TDD） | ✅ 必须（TDD） |
| `task-verify` | ✅ 必须 | ✅ 必须 | ⚠️ 推荐 |
| `e2e-generator` | ✅ 必须 | ⚠️ 推荐 | ❌ 跳过 |
| `e2e-executor` | ✅ 必须 | ⚠️ 推荐 | ❌ 跳过 |
| `git-diff-review` | ✅ 推荐 | ⚠️ 可选 | ❌ 跳过 |
| `pr-review` | ✅ 推荐 | ⚠️ 可选 | ❌ 跳过 |
| `delivery-archive` | ✅ 必须 | ✅ 必须 | ⚠️ 推荐 |
| `cause-review` | 🔄 随时触发 | 🔄 随时触发 | ❌ 一般不需要 |
| **合计 Skill 数** | **13** | **7~9** | **4~5** |

> ✅ 必须 | ⚠️ 推荐/可选 | ❌ 跳过 | 🔄 随时触发
