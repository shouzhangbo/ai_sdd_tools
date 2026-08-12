# ai-sdd CLI 使用手册

## 一、简介

`ai-sdd` 是一个 Node.js 命令行工具，用于将 **AI Pipeline Skill 集合**一键安装到项目的开发 Agent 目录下（Claude Code / Cursor / CatPaw / Codex），让 AI 编程助手在任意项目中都能使用标准化的 SDD/TDD 编程规范。

### 核心特性

- **Git 风格子命令**：`ai-sdd <command>` 操作直观
- **多 Agent 支持**：同时安装到 `.claude/skills/`、`.cursor/skills/`、`.catpaw/skills/`、`.codex/skills/`
- **Shell 兼容**：支持 Bash 和 Zsh
- **全局可用**：注册后可在任意目录下执行

---

## 二、安装与配置

### 2.1 环境要求

- **Node.js** >= 14（macOS 通常已自带）
- **操作系统**：macOS / Linux

### 2.2 全局命令注册

在 `ai_sdd_tools` 仓库目录下执行安装脚本：

```bash
cd /Users/houzhangbo/workspace/ai_sdd_tools
./install.sh          # 安装到 ~/.local/bin（推荐）
```

脚本会向 PATH 写入 `ai-sdd` shim，并自动完成安装验证。检查状态：

```bash
./install.sh --check  # 查看安装状态
./install.sh --uninstall  # 卸载全局命令
```

> **历史命令名**：旧版文档中的 `ai-skill` 命令（指向 `ai_pipline_skill` 目录）已废弃，请统一使用 `ai-sdd`。

### 2.3 生效方式

**打开一个新的终端窗口**即可自动生效。或在当前终端手动执行：

```bash
# 如果使用 Bash
hash -r

# 如果使用 Zsh
rehash
```

### 2.4 验证安装

```bash
ai-sdd -V
ai-sdd -h
```

如果看到帮助信息输出，说明配置成功。

---

## 三、命令一览

### 3.1 所有子命令

| 命令 | 别名 | 说明 |
|------|------|------|
| **`ai-sdd init`** | `setup` | 初始化项目（安装全部 Skills + 创建 `.aisdd` 配置） |
| **`ai-sdd install`** | `add` | 安装 Skills 到项目（默认命令，可省略） |
| **`ai-sdd uninstall`** | `remove`, `rm` | 卸载已安装的 Skills |
| **`ai-sdd list`** | `ls` | 列出所有可用的 Skill |
| **`ai-sdd status`** | `check` | 查看项目的 Skills 安装状态 |
| **`ai-sdd update`** | `upgrade` | 更新已安装的 Skills 到最新版本 |

> 💡 **不输入子命令时默认执行 `install`**，即 `ai-sdd` 等同于 `ai-sdd install`。

### 3.2 全局选项（适用于所有命令）

| 选项 | 缩写 | 说明 |
|------|------|------|
| `--targets <列表>` | — | 指定安装目标，逗号分隔。可选值：`claude`, `cursor`, `catpaw`, `codex`。默认全部 |
| `--skills <列表>` | — | 指定 Skill 名称，逗号分隔。默认全部 |
| `--dry-run` | — | 模拟运行，不实际修改任何文件 |
| `-f, --force` | — | 强制覆盖已有文件 / 静默确认删除 |
| `-v, --verbose` | — | 显示详细输出（每个文件的复制过程） |
| `-V, --version` | — | 显示版本号 |
| `-h, --help` | — | 显示帮助信息 |
| `位置参数 agent 名` | — | 所有命令的位置参数可直接写 agent 名（逗号分隔），如 `ai-sdd init codex`。详见下方说明 |

> 💡 **位置参数 agent 名说明**：
> - `ai-sdd init <agent>`：**仅生成该 agent 的 skills 目录**（如 `init codex` 只生成 `.codex/skills/`），不创建 `.aisdd/` 脚手架，适合"已初始化项目追加 agent"或"只装某 agent"场景
> - `ai-sdd install/update/status/uninstall <agent>`：等价于 `--targets <agent>`
> - agent 名与项目目录同名冲突时，目录请写 `./codex` 形式

### 3.3 安装目标说明

| 目标标识 | 安装路径 | 对应的 AI 编程助手 |
|---------|---------|------------------|
| `claude` | 项目/.claude/skills/ | Claude Code (Anthropic) |
| `cursor` | 项目/.cursor/skills/ | Cursor IDE |
| `catpaw` | 项目/.catpaw/skills/ | CatPaw IDE |
| `codex` | 项目/.codex/skills/ | OpenAI Codex CLI |

---

## 四、快速上手

### 4.1 推荐流程（首次使用）

```bash
# 1. 进入你的项目目录
cd /path/to/your/project

# 2. 一键初始化（安装所有 Skills + 创建 .aisdd 配置）
ai-sdd init

# 3. 查看安装状态
ai-sdd status
```

执行后你的项目结构会变成：

```
your-project/
├── .aisdd                          # 初始化生成的配置目录
│   ├── config.json                 # 项目配置（版本/安装信息）
│   ├── INDEX.md                    # 全局文档索引
│   ├── rules/                      # 规范文档（从 specification/ 复制）
│   ├── knowledges/                 # 知识库
│   └── workspaces/                 # 临时工作区
├── .claude/skills/                 # Claude Code Skills ← 新增
├── .cursor/skills/                 # Cursor Skills ← 新增（同上结构）
├── .catpaw/skills/                 # CatPaw Skills ← 新增（同上结构）
├── .codex/skills/                  # OpenAI Codex Skills ← 新增（从 .claude/skills 复制）
└── ...                             # 你原有的项目代码
```

### 4.2 日常使用

```bash
# 查看 Skills 列表
ai-sdd list

# 检查当前项目的安装状态
ai-sdd status

# 更新到最新版本（当 Skill 源码有更新时）
ai-sdd update

# 卸载所有 Skills
ai-sdd uninstall
```

---

## 五、详细命令说明

### 5.1 `ai-sdd init` — 初始化项目 ⭐推荐

**这是最常用的命令**，适合首次在新项目中启用 AI Pipeline Skill。

```bash
# 基本用法：初始化当前项目
ai-sdd init

# 初始化指定项目
ai-sdd init /path/to/project

# 只初始化 Claude Code
ai-sdd init --targets claude

# 按 agent 名初始化 skill 集合（仅生成 .codex/skills/ 目录，不创建 .aisdd 脚手架）
ai-sdd init codex

# 同时初始化多个 agent
ai-sdd init codex,cursor

# 指定项目 + 指定 agent
ai-sdd init codex /path/to/project

# 只安装指定的 Skills
ai-sdd init --skills task-planner,knowledge-init

# 预览模式（不实际操作）
ai-sdd init --dry-run -v
```

**执行效果**：
1. 将所有 Skills 复制到 `.claude/skills/`、`.cursor/skills/`、`.catpaw/skills/`、`.codex/skills/`
2. 在项目根目录创建 `.aisdd/` 目录结构（`rules/`、`knowledges/`、`workspaces/`）
3. 将 `specification/` 下的规范文档复制到 `.aisdd/rules/`
4. 生成 `.aisdd/config.json` 配置文件和 `.aisdd/INDEX.md` 全局文档索引

> ⚠️ **按 agent 名初始化（`init <agent>`）例外**：仅生成该 agent 的 skills 目录（强制覆盖），**不创建 `.aisdd/` 脚手架**。
> knowledge-init、constitution 等 Skill 依赖 `.aisdd/`，新项目请先执行 `ai-sdd init` 完整初始化，再用 `ai-sdd init <agent>` 追加其他 agent。

`.aisdd/config.json` 配置文件示例：

```json
{
  "version": "1.0.0",
  "initializedAt": "2026-04-20T05:30:38.759Z",
  "source": "/Users/houzhangbo/workspace/ai_sdd_tools/skills",
  "targets": ["claude", "cursor", "catpaw", "codex"],
  "skills": [
    { "name": "task-planner", "version": "3.0.0", "installedAt": "..." },
    { "name": "knowledge-init", "version": "3.1.0", "installedAt": "..." }
  ]
}
```

---

### 5.2 `ai-sdd install` — 安装 Skills

```bash
# 安装到当前目录（默认行为）
ai-sdd install

# 可简写为（省略 install）
ai-sdd

# 安装到指定项目
ai-sdd install /path/to/project

# 只安装到 Claude Code
ai-sdd install --targets claude

# 按 agent 名安装（等价于 --targets codex）
ai-sdd install codex

# 只安装指定的 Skills
ai-sdd install --skills task-planner,knowledge-init,prd-generate

# 强制覆盖已有文件
ai-sdd install -f

# 详细输出
ai-sdd install -v
```

**与 `init` 的区别**：
- `install` 只复制 Skill 文件，不创建 `.aisdd` 配置
- `init` = `install`（默认 force 模式）+ 创建 `.aisdd` 目录与配置

---

### 5.3 `ai-sdd uninstall` — 卸载 Skills

```bash
# 卸载当前目录的所有 Skills
ai-sdd uninstall

# 卸载指定项目的 Skills
ai-sdd uninstall /path/to/project

# 只卸载 Claude Code 的 Skills
ai-sdd uninstall --targets claude

# 只卸载指定的 Skills
ai-sdd uninstall --skills task-planner

# 预览模式
ai-sdd uninstall --dry-run

# 静默确认（不显示警告提示）
ai-sdd uninstall -f
```

---

### 5.4 `ai-sdd list` — 列出可用 Skills

```bash
ai-sdd list
```

**输出示例**：

```
📋 可用的 AI Pipeline Skills

  task-planner
    名称: 任务拆分与执行计划
    版本: 3.0.0
    描述: V3.0架构的核心。将锁定后的技术文档拆分为极细粒度...
    文件数: 1

  ... (共 27 个 skill)
```

---

### 5.5 `ai-sdd status` — 查看安装状态

```bash
# 查看当前目录的安装状态
ai-sdd status

# 查看指定项目的安装状态
ai-sdd status /path/to/project
```

**输出示例**：

```
📊 AI Pipeline Skill 安装状态

ℹ️  目标项目: /path/to/your/project
ℹ️  找到配置文件: .aisdd (初始化于 2026-04-20T...)

──────────────────────────────────────────────────

▶ Claude Code (.claude/skills/)
  ✔ task-planner
  ✔ knowledge-init
  ... (27 个已安装)

▶ Cursor IDE (.cursor/skills/)
  ...

▶ CatPaw (.catpaw/skills/)
  ...

▶ OpenAI Codex (.codex/skills/)
  ...
```

状态标识：
- `✔` 已安装
- `✘` 未安装
- `?` 额外存在（不在源中的目录）

---

### 5.6 `ai-sdd update` — 更新 Skills

当 `ai_sdd_tools/skills/` 目录下的 Skill 源码有更新时，用此命令同步：

```bash
# 更新当前目录的所有 Skills
ai-sdd update

# 更新指定项目
ai-sdd update /path/to/project

# 只更新指定的 Skills
ai-sdd update --skills task-planner,knowledge-init

# 预览
ai-sdd update --dry-run
```

> **注意**：`update` 内部等同于 `install --force`，会用最新的源文件覆盖已安装的版本。

---

## 六、可用的 Skill 列表（27 个）

### 核心管线（18 个）

| Skill 名称 | 版本 | 阶段 | 说明 |
|-----------|------|------|------|
| `init` | 1.1.0 | 基建 | 项目初始化，建立 `.aisdd` 环境；支持 `init <agent>` 按 agent 名只安装 skill 集合 |
| `constitution` | 1.0.0 | 基建 | 项目宪法生成与约束（全局最高约束） |
| `knowledge-init` | 3.1.0 | 基建 | 知识库生成与维护，建立项目"大脑" |
| `mrd-generate` | 3.0.0 | 需求 | 需求澄清与 MRD 生成（可选前置） |
| `mrd-review` | 4.0.0 | 评审 | MRD 评审 |
| `prd-generate` | 1.1.0 | 需求 | PRD 生成，需求澄清与技术转化 |
| `prd-review` | 1.0.0 | 评审 | PRD 技术评审 |
| `tech-research` | 1.0.0 | 设计 | 技术调研，提供选型事实依据 |
| `tech-generate` | 3.4.0 | 设计 | 技术方案设计文档生成 |
| `tech-review` | 2.0.0 | 评审 | 技术设计评审 |
| `adr-generate` | 1.0.0 | 设计 | ADR 架构决策记录生成 |
| `task-planner` | 3.0.0 | 执行 | 任务拆分与执行计划（V3.0 核心） |
| `task-executor` | 2.0.0 | 执行 | 并行调度子 Agent 执行任务（TDD 强制） |
| `task-verify` | 1.0.0 | 执行 | 任务验收质量门禁（6 项检查） |
| `change-request` | 1.0.0 | 变更 | 需求/任务变更管理（版本化 + 修改点标记 + 级联询问） |
| `e2e-generate` | 2.0.0 | 测试 | 端到端测试用例生成 |
| `e2e-executor` | 2.1.0 | 测试 | E2E 测试执行，含覆盖率采集 |
| `delivery-archive` | 1.0.0 | 交付 | 规范提交、创建 PR、知识库归档 |

### 目标化开发（1 个）

| Skill 名称 | 版本 | 说明 |
|-----------|------|------|
| `module-dev` | 1.0.0 | 针对已有项目中的指定 HTTP/RPC 接口或单个模块编程，强制全文加载语言编程模板 |

### 快速通道（1 个）

| Skill 名称 | 版本 | 说明 |
|-----------|------|------|
| `quick-dev` | 1.0.0 | 工具/脚本快速研发，跳过正式评审，50 分钟内交付 |

### 辅助与质量（7 个）

| Skill 名称 | 版本 | 说明 |
|-----------|------|------|
| `git-opt` | 1.0.0 | Git 分支/提交/推送操作 |
| `git-diff-review` | 1.0.0 | 分支 diff 代码评审，默认当前分支 vs master |
| `pr-review` | 1.0.0 | GitHub PR 评审建议，通过 gh CLI 拉取并提交建议 |
| `github-pr-workflow` | 1.0.0 | GitHub PR 创建与审核流转 |
| `test-feedback` | 1.0.0 | 测试结果反馈与修复 |
| `cause-review` | 1.0.0 | 问题复盘与根因分析（5Why） |
| `ui-designer` | 1.0.0 | UI 设计生成 |

---

## 七、常见场景

### 场景 1：新项目首次接入

```bash
cd /path/to/new-project
ai-sdd init          # 一键搞定
```

### 场景 2：只给 Claude Code 安装

```bash
cd /your/project
ai-sdd init --targets claude

# 或使用位置参数（仅生成 .claude/skills/，不创建 .aisdd 脚手架）
ai-sdd init claude
```

### 场景 3：只需要部分 Skill

```bash
cd /your/project
ai-sdd init --skills task-planner,task-executor,knowledge-init
```

### 场景 4：Skill 源码更新后同步

```bash
# 在任意项目目录下
ai-sdd update
```

### 场景 5：查看某个项目是否已安装

```bash
ai-sdd status /path/to/some-project
```

### 场景 6：完全移除

```bash
ai-sdd uninstall -f
```

### 场景 7：先预览再操作

```bash
ai-sdd init --dry-run -v    # 先看会做什么
# 确认无误后
ai-sdd init                  # 真实执行
```

### 场景 8：当前分支对比 master 的代码评审

```bash
# 安装完成后，在 AI 助手中直接说：
# "帮我 review 当前分支"
# → 触发 git-diff-review Skill，自动以当前分支 vs master 执行 diff 评审

# 或指定分支：
# "review --source feature/my-branch --target develop"
```

### 场景 9：GitHub PR 评审

```bash
# 前提：gh CLI 已登录
gh auth status

# 在 AI 助手中说：
# "帮我 review PR #42"
# → 触发 pr-review Skill，自动拉取 PR、分析、生成建议并提交 Review Comments
```

---

## 八、文件结构说明

### 工具自身文件

```
ai_sdd_tools/                  # 工具根目录
├── sdd-install.js             # 核心逻辑（Node.js，动态扫描 skills/ 目录）
├── ai-sdd                     # Shell 包装脚本（全局命令 shim 的调用目标）
├── install.sh                 # 全局命令安装脚本
├── skills/                    # Skill 源码目录（共 27 个）
│   ├── init/SKILL.md
│   ├── constitution/SKILL.md
│   ├── knowledge-init/SKILL.md
│   ├── mrd-generate/SKILL.md
│   ├── mrd-review/SKILL.md
│   ├── prd-generate/SKILL.md
│   ├── prd-review/SKILL.md
│   ├── tech-research/SKILL.md
│   ├── tech-generate/SKILL.md
│   ├── tech-review/SKILL.md
│   ├── adr-generate/SKILL.md
│   ├── task-planner/SKILL.md
│   ├── task-executor/SKILL.md
│   ├── task-verify/SKILL.md
│   ├── change-request/SKILL.md
│   ├── e2e-generate/SKILL.md
│   ├── e2e-executor/SKILL.md
│   ├── quick-dev/SKILL.md
│   ├── module-dev/SKILL.md
│   ├── git-opt/SKILL.md
│   ├── git-diff-review/SKILL.md
│   ├── pr-review/SKILL.md
│   ├── github-pr-workflow/SKILL.md
│   ├── test-feedback/SKILL.md
│   ├── cause-review/SKILL.md
│   ├── ui-designer/SKILL.md
│   └── delivery-archive/SKILL.md
├── specification/             # 规范文档模板
├── research/                  # 调研与对比文档
└── AI-SKILL-CLI.md            # 本使用手册
```

### 安装后的目标文件

```
your-project/                  # 你的项目
├── .aisdd                     # init 时生成的配置目录（config.json / INDEX.md / rules/）
├── .claude/skills/            # Claude Code 读取此目录
├── .cursor/skills/            # Cursor 读取此目录
├── .catpaw/skills/            # CatPaw 读取此目录
└── .codex/skills/             # OpenAI Codex 读取此目录（从 .claude/skills 复制）
```

---

## 九、故障排查

### 问题：命令找不到

```
bash: ai-sdd: command not found
```

**解决**：
1. 执行 `./install.sh` 完成全局安装（或 `./install.sh --check` 检查状态）
2. 重新打开终端，或执行 `hash -r`（bash）/ `rehash`（zsh）
3. 手动执行完整路径测试：`/Users/houzhangbo/workspace/ai_sdd_tools/ai-sdd -h`

### 问题：跳过已存在文件

```
⚠️ 跳过已存在: .claude/skills/task-planner/SKILL.md
```

**解决**：加 `-f` 参数强制覆盖：

```bash
ai-sdd install -f
```

### 问题：只想更新某个 Skill

```bash
ai-sdd update --skills task-planner -f
```

### 问题：安装目录不在 PATH

`install.sh` 优先选择 `~/.local/bin`（默认已在 PATH），若选择兜底目录，需手动将目录加入 `PATH`：

```bash
export PATH="$HOME/.local/bin:$PATH"
```
