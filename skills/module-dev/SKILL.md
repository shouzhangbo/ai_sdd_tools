---
skillId: module-dev
name: 指定模块/接口开发
version: 1.1.0
description: 针对已有项目中"指定的某个 HTTP 接口、RPC 接口或单个业务模块"直接编程。输入为接口契约（api-contract.yaml 中的 endpoint / 用户描述的接口 / 模块范围），在既有代码库内按既定分层（Controller/Handler → Service → Repository）生成代码并强制 TDD。跳过 MRD/PRD/技术评审，但**编码前必须全文加载对应语言编程模板（java_ai_constraints / python_specification / node_specification）到生成上下文**，逐条执行其强制约束（清晰架构/不过度编程/不过度抽象/每个函数中文注释/敏感操作日志），编码完成后必须逐条通过模板"提交前自查"并输出合规声明。适用于接口契约已明确、不需要完整正式流程的场景。
trigger:
  - 用户要求实现某个 HTTP 接口（如 "实现 POST /order/refund 接口"）
  - 用户要求实现某个 RPC 接口或 RPC 服务方法
  - 用户要求开发/补齐某个业务模块（如 "实现订单模块"）
  - 用户指定 api-contract.yaml 或 tech-design 中的某个入口（EP-xxx）要求实现
  - 用户执行 module-dev
dependencies:
  - constitution
  - knowledge-init
  - tech-generate
  - task-executor
  - task-verify
  - test-feedback
output:
  - 接口层/业务层/数据层实现代码（已暂存）
  - 单元测试文件（已暂存，覆盖率 ≥ 80%）
  - .aisdd/workspaces/session_xxx/test_report.md（单测结果）
  - .aisdd/workspaces/session_xxx/task_verify_report.md（验收报告）
tags: [module, api, http, rpc, controller, service, repository, tdd, no-prd, no-review, targeted-dev]
---

# 指定模块 / 接口开发 Skill（module-dev）

## 概述

`module-dev` 用于**在已有项目中实现指定的接口或模块**：用户给出接口契约（HTTP/RPC）或模块范围，Skill 直接在该项目的既定架构与编码规范约束下生成**接口层 → 业务层 → 数据层**代码，并通过 TDD 完成单测与验收。

> **定位**：介于 `quick-dev`（独立工具/脚本，无既有代码）与完整正式流程（MRD→PRD→技术评审）之间。核心特征是**必须与既有代码融合**：读项目知识库、遵守既定分层与 api-contract.yaml 契约、参考既有代码风格。

**适用场景**：
- ✅ 接口契约已明确（api-contract.yaml 中已有定义，或用户给出完整接口描述）
- ✅ 在既有项目中新增/补齐一个 HTTP 接口、RPC 接口、Service 方法或业务模块
- ✅ 技术方案已定、不需要重新评审

**不适用场景**：
- ❌ 需求模糊、接口契约不完整 → 走 `prd-generate` / `mrd-generate` 澄清
- ❌ 独立工具/脚本（无既有代码上下文）→ 走 `quick-dev`
- ❌ 涉及核心业务的大功能、需要多方案选型 → 走完整正式流程

### 与其它流程对比

| 对比项 | 正式流程 | quick-dev | **module-dev** |
|--------|---------|-----------|----------------|
| 输入 | 一句话需求 | 一句话需求 | 接口契约/模块范围 |
| 需求澄清 | MRD+PRD 多轮 | 轻量澄清 | 契约缺失时标注 TODO[AI] |
| 技术评审 | 有 | 跳过 | 跳过（契约既定） |
| 代码融合 | 知识库 RAG | 独立实现 | **读既有代码 + 遵循既有分层** |
| TDD | 强制 | 强制 | **强制** |
| 产物 | 全链路 | 独立工具 | **接口/模块代码 + 单测** |

---

## 核心流程

```
用户: "实现 POST /order/refund 接口" / "实现订单模块"
        │
        ▼
  Phase 0: 解析接口/模块契约 ⭐
        │  ① 定位契约来源（api-contract.yaml / 用户描述 / tech-design EP-xxx）
        │  ② 提取: 方法/路径、请求/响应模型、鉴权、依赖服务与数据
        │  ③ 缺失信息 → 标注 TODO[AI] 待确认，禁止自行假设
        ▼
  Phase 1: 既有代码与规范融合检查 ⭐
        │  ① 读取知识库: 项目分层、既有接口风格、错误码、统一响应结构
        │  ② 加载语言编程模板（.aisdd/rules/）获取全部强制约束
        │  ③ 确认不破坏宪法与架构分层
        ▼
  Phase 2: 分层代码生成（强制遵循编程模板）⭐
        │  HTTP: Controller → Service → Repository (+ DTO/Converter)
        │  RPC:  Provider/Handler → Service → Repository
        │  模块: 按模块聚合，先列"需求两栏清单"只实现明确要求
        │  每个函数中文注释；敏感操作（写库/写缓存/发消息）打印日志
        ▼
  Phase 3: TDD 单测
        │  Service 层单测（红灯 ❌ → 绿灯 ✅）
        │  覆盖核心场景 + 边界 + 异常，覆盖率 ≥ 80%
        │  结果写入 test_report.md
        ▼
  Phase 4: 本地验证
        │  编译/静态检查通过 + 单测全绿
        │  可起服务则对接口做冒烟验证（curl）
        ▼
  Phase 5: Git 提交
        │  git commit（conventional commits）
        ▼
  🎉 完成（代码 + 单测已暂存）
```

---

## 执行流程详解

### Phase 0：解析接口/模块契约

#### 0.0 Git 强制前置校验（硬性门禁）⭐

> **编码前必须通过 Git 强制校验**，校验规则统一参考 [git-opt](../git-opt/SKILL.md) 的"Git 强制前置校验"；不通过立即停止，禁止继续。

```bash
# 校验 1: 必须是 Git 仓库（存在 .git 目录）
if ! git rev-parse --git-dir > /dev/null 2>&1; then
  echo "❌ 停止: 当前目录不是 Git 仓库（缺少 .git）"
  echo "   解决: 在项目根目录执行 git init 并配置远程仓库后，重新执行本流程"
  exit 1
fi

# 校验 2: 必须有远程仓库地址（origin）
if ! git remote -v | grep -qE '^origin[[:space:]]+.*\(push\)'; then
  echo "❌ 停止: 未配置远程仓库地址"
  echo "   解决: 执行 git remote add origin <仓库地址> 后，重新执行本流程"
  exit 1
fi
echo "✅ Git 强制校验通过"
```

#### 0.1 契约来源定位

按以下优先级解析接口/模块定义：

```yaml
优先级:
  1. .aisdd/workspaces/session_xxx/contracts/api-contract.yaml  # 既有契约（推荐）
     → 定位目标 endpoint / pathItem / operationId
  2. tech-design 文档中的 EP-xxx 入口定义
  3. 用户直接给出的接口描述（方法/路径/请求/响应/鉴权）
```

#### 0.2 契约信息提取

必须提取以下信息，缺失项一律标注 `TODO[AI]` 待确认，**禁止自行假设**：

| 信息 | 说明 | 缺失处理 |
|------|------|---------|
| 方法/路径（HTTP）或服务/方法（RPC） | 接口定位 | 缺失 → 终止，请用户补充 |
| 请求参数/请求体 | 入参模型与校验规则 | 缺失 → TODO[AI] |
| 响应结构 | 统一响应封装、错误码 | 缺失 → 参考项目既有 Result 结构 |
| 鉴权/权限 | 是否需要登录态、角色 | 缺失 → TODO[AI]，不自行加权限 |
| 依赖服务与数据 | 需要调用哪些 Repository/外部服务 | 缺失 → TODO[AI] |
| 幂等/并发要求 | 是否要求幂等、防重 | 需求未提 → 不实现，标 TODO[AI] |

> **强制**：接口契约不完整的部分，先标注 `// TODO[AI]: 待确认...` 再实现确定部分，禁止"顺手补齐"。

### Phase 1：既有代码与规范融合检查

#### 1.1 读取知识库与参考代码

```yaml
必须读取:
  - .aisdd/knowledges/INDEX.md           # 定位项目架构、既有接口、数据模型
  - 同模块既有 Controller/Service/Repository 各 1 个      # 对齐代码风格
  - 项目统一响应结构 / 错误码 / 分页/脱敏工具             # 复用而非新造
  - .aisdd/rules/ 下对应语言的编程模板                    # 强制约束来源
```

**融合规则**：
- 新增代码**必须复用**项目既有的：统一响应封装、错误码枚举、异常处理、日志框架、分页/脱敏工具；禁止另起一套
- 命名与包/目录结构**对齐既有模块**（如 `com.xxx.order.controller`）
- 接口路径、参数风格与既有接口保持一致

#### 1.2 规范模板强制全文加载（严格约束）⭐

**编码前必须将对应语言的编程模板全文作为生成上下文加载，禁止仅凭章节号或摘要编码。** 模板中的判定规则、反例、自查清单是硬约束，不是参考建议。

| 语言 | 必须全文加载的模板 | 模板内硬约束章节 |
|------|-------------------|-----------------|
| Java | `.aisdd/rules/java_basic_specification.md` + `.aisdd/rules/java_ai_constraints.md` + `.aisdd/rules/java_logging_specification.md`（按栈追加：`java_springboot_specification.md` / `java_concurrency_specification.md` / `java_webflux_specification.md` / `java_spring_specification.md` / `java_middleware_specification.md`） | 清晰架构 / 2.1 不过度编程 / 2.2 不过度抽象 / 2.3 提交前自查 / 六 中文注释 / 七 敏感日志 |
| Python | `.aisdd/rules/python_specification.md` | 9.1 清晰架构 / 9.2 不过度编程 / 9.3 不过度抽象 / 9.4 中文注释 / 9.5 敏感日志 / 9.6 TODO |
| Node.js | `.aisdd/rules/node_specification.md` | 二 清晰架构 / 三 不过度编程 / 四 不过度抽象 / 五 中文注释 / 六 敏感日志 / 八 TODO |

**加载方式（必须执行其一）**：

```yaml
方式 A: 若当前上下文已含模板全文 → 直接使用
方式 B: 若走子 Agent / 新 Context → 将对应模板 .md 文件全文注入子 Agent 上下文
        （等价于 task-executor 的 load_specifications 机制）
方式 C: 直接读取 .aisdd/rules/{模板文件} 全文，逐条对照后编码
禁止: 只读章节号、只参考摘要、凭记忆编码
```

**加载后必须执行**：从模板中提取【强制】约束形成本任务的"编码红线清单"（含判定规则与自查清单原文），并在生成代码时逐条对照。

### Phase 2：分层代码生成（强制遵循编程模板）

#### 2.1 HTTP 接口分层模板

```
Controller（接口层）
  ├─ 职责: 参数校验 + 调 Service + 统一响应封装
  ├─ 禁止: 直接操作 Repository/数据库、拼 SQL、写业务逻辑
  └─ 代码约束: 每个方法中文注释、入口打印 INFO 日志
        ↓
Service（业务层）
  ├─ 职责: 业务规则、事务、幂等、调用 Repository 与外部服务
  ├─ 禁止: 跨层直接访问数据源；不新增需求未要求的抽象
  └─ 代码约束: 核心逻辑中文行注释；敏感操作前后打印日志
        ↓
Repository（数据层）
  ├─ 职责: 数据访问（单表/聚合 SQL）
  └─ 代码约束: 复用既有 Repository 风格；写操作日志
```

#### 2.2 RPC 接口分层模板

```
Provider/Handler（服务暴露层）
  ├─ 职责: 反序列化入参、调 Service、包装响应/错误码
  └─ 约束: 与 HTTP Controller 等价，禁止塞业务逻辑
        ↓
Service（业务层）  →  Repository（数据层）
  └─ 与 HTTP 共用同一 Service/Repository（同一业务域）
```

#### 2.3 模块开发模板

按业务模块聚合生成，**先列"需求两栏清单"**（明确要求 / 未提及），只实现明确要求：

```
modules/{module}/
├── {module}.controller.js / {module}Controller.java    # 接口层
├── {module}.service.js     / {module}Service.java      # 业务层
├── {module}.repository.js  / {module}Repository.java   # 数据层
├── {module}.model.js       / {module}DTO.java          # 数据模型/DTO
├── {module}.validator.js                              # 入参校验（如项目有约定）
└── {module}.*_test.*                                  # 单测
```

#### 2.4 编码强制约束（红线，违反视为任务失败）

编码时**逐条对照 Phase 1.2 加载的模板全文**执行（以下为红线摘要，具体判定规则/反例以模板原文为准）：

- [ ] **清晰架构**：遵守 2.1/2.2/2.3 分层，无跨层调用，一方法一职责
- [ ] **不过度编程**：只实现契约要求的功能，无缓存/重试/通知/埋点等越界代码
- [ ] **不过度抽象**：不新增无 ≥2 个真实实现/调用方的接口与抽象层，不自造分层
- [ ] **每个函数中文注释**：函数注释说明职责/参数/返回，核心逻辑中文行注释
- [ ] **敏感操作日志**：写库/写缓存/发消息/调用外部服务，执行前后打印日志
- [ ] **日志脱敏**：禁止打印密码、银行卡号、Token
- [ ] **不引入未声明依赖**：新增依赖必须在契约/技术设计中有依据
- [ ] **不确定需求**：契约缺失部分标注 `TODO[AI]`，禁止自行假设

#### 2.5 模板提交前自查（编码完成后必须逐条通过）⭐

编码完成后，必须**打开对应语言模板的"提交前自查"章节**（Java `2.3`、Python `9.2/9.3`、Node 三/四），逐条核验本任务代码，不通过即视为任务失败，先修后交：

```
模板自查逐条对照（以模板原文为准）:
  需求原文出现过"缓存"吗？没有 → 删除所有缓存代码
  需求原文出现过"通知/重试/埋点/统计/定时任务"吗？没有 → 删除对应代码
  每个新增依赖都能指出它在契约/技术设计中的出处吗？指不出 → 删除
  我创建的每个接口/基类/抽象方法，当前有 ≥2 个真实实现吗？没有 → 删除抽象，直接实现
  我提取的每个公共函数，有 ≥2 处真实调用吗？没有 → 撤销提取
  我使用的每个设计模式，在契约/技术设计中有出处吗？没有 → 移除
  每个函数都有中文注释吗？没有 → 补齐
  敏感操作前后都有日志吗？没有 → 补齐
  删除/修改越界代码后，是否已重跑单测且全部通过？
```

#### 2.6 模板合规声明（必须输出）⭐

Phase 3 之前，将模板合规核验结果写入 `test_report.md`：

```markdown
## 模板合规核验（module-dev）
- 加载模板: {语言模板文件名}
- 清晰架构: ✅/❌（证据: file:line）
- 不过度编程: ✅/❌（证据: file:line）
- 不过度抽象: ✅/❌（证据: file:line）
- 中文注释: ✅/❌（抽查 file:line）
- 敏感操作日志: ✅/❌（证据: file:line）
- 模板提交前自查: 全部通过 / 未通过（列出未通过项）
```

任何一项 ❌ 或自查未通过 → 不得进入验收与提交，回到 Phase 2 修复。

### Phase 3：TDD 单测

#### 3.1 单测范围

| 层级 | 单测重点 | 是否必须 |
|------|---------|---------|
| Service | 业务规则、边界、异常、幂等 | **必须**（核心） |
| Repository | 简单 CRUD 可由 Service 测试覆盖 | 可选 |
| Controller | 参数校验与响应封装（Mock Service） | 建议 |

#### 3.2 单测要求

```
Step 1 — 先写 Service 单测骨架（红灯 ❌）
Step 2 — 实现代码直至测试通过（绿灯 ✅）
Step 3 — 实际运行测试命令，禁止声称"测试通过"而未执行
Step 4 — 覆盖率 ≥ 80%，结果写入 .aisdd/workspaces/session_xxx/test_report.md
```

> 单测必须覆盖：正常路径、参数非法/对象不存在、边界条件、异常分支。Mock 外部依赖（Repository/HTTP/消息），不依赖真实中间件。

### Phase 4：本地验证

```bash
# 编译/静态检查（按语言）
mvn -q compile           # Java
python -m py_compile ... # Python
node --check ...         # Node.js

# 运行单测
mvn test / pytest / npm test

# 冒烟（如可本地起服务）
启动服务 → curl -X POST /order/refund ... 验证返回结构
```

**通过标准**：编译通过 + 单测全绿 + 覆盖率 ≥ 80%；能冒烟则接口返回符合契约。

### Phase 5：Git 提交

```bash
git add .
git commit -m "feat({scope}): 实现 {接口/模块名}

- {接口层/业务层/数据层} 实现
- 单元测试，覆盖率 {coverage}%
- 遵循 {语言} 编程模板强制约束

Refs: {需求ID 或 EP-xxx}"
```

---

## 质量门禁

编码完成后执行 `task-verify` 的 6 项检查（EX/FE/FN/TR/TP/CV），并补充语义复核：

| 检查 | 说明 |
|------|------|
| EX | 实现任务状态 success |
| FE | 三层代码文件存在且非空 |
| FN | 契约中的方法/接口签名存在 |
| TR/TP | test_report.md 有记录且测试全绿 |
| CV | 覆盖率 ≥ 80% |
| 语义复核 | 架构分层无越层调用；无过度编程/过度抽象；函数有中文注释；敏感操作有日志 |

**质量门禁结论**：
- `fail_count == 0` → ✅ PASSED，可交付
- `fail_count > 0` → ❌ FAILED，修复后重新验证（可走 `test-feedback`）

---

## 输出产物

| 产物 | 路径 | 说明 |
|------|------|------|
| 接口层代码 | 项目模块目录 | Controller/Provider |
| 业务层代码 | 项目模块目录 | Service |
| 数据层代码 | 项目模块目录 | Repository |
| 单测文件 | 与实现同目录 | 覆盖率 ≥ 80% |
| 单测报告 | `.aisdd/workspaces/session_xxx/test_report.md` | 追加写入 |
| 验收报告 | `.aisdd/workspaces/session_xxx/task_verify_report.md` | 质量门禁 |

---

## 相关 Skill

- **前置**：
  - [tech-generate](../tech-generate/SKILL.md) — 提供 api-contract.yaml 契约
  - [knowledge-init](../knowledge-init/SKILL.md) — 提供项目知识库
  - [constitution](../constitution/SKILL.md) — 全局约束
- **并行/降级**：
  - [quick-dev](../quick-dev/SKILL.md) — 独立工具/脚本场景
  - [task-executor](../task-executor/SKILL.md) — 接口/模块较复杂时转为任务化执行
- **后续**：
  - [task-verify](../task-verify/SKILL.md) — 质量门禁
  - [test-feedback](../test-feedback/SKILL.md) — 测试失败修复
  - [delivery-archive](../delivery-archive/SKILL.md) — 交付归档
