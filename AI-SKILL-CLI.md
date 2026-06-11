# ai-skill CLI 使用手册

## 一、简介

`ai-skill` 是一个 Node.js 命令行工具，用于将 **AI Pipeline Skill 集合**一键安装到项目的开发 Agent 目录下（Claude Code / Cursor / CatPaw），让 AI 编程助手在任意项目中都能使用标准化的 SDD/TDD 编程规范。

### 核心特性

- **Git 风格子命令**：`ai-skill <command>` 操作直观
- **多 Agent 支持**：同时安装到 `.claude/skills/`、`.cursor/skills/`、`.catpaw/skills/`、`.codex/skills/`
- **Shell 兼容**：支持 Bash 和 Zsh
- **全局可用**：注册后可在任意目录下执行

---

## 二、安装与配置

### 2.1 环境要求

- **Node.js** >= 14（macOS 通常已自带）
- **操作系统**：macOS / Linux

### 2.2 全局命令注册

工具已自动注册到你的 Shell 配置文件中：

| Shell | 配置文件 | 注册状态 |
|-------|---------|---------|
| Bash | `~/.bash_profile` | ✅ 已添加 |
| Zsh | `~/.zshrc` | ✅ 已添加 |

注册内容：

```bash
# AI Pipeline Skill - 全局管理命令（子命令模式）
alias ai-skill='/Users/houzhangbo/workspace/ai_pipline_skill/ai-skill'
```

### 2.3 生效方式

**打开一个新的终端窗口**即可自动生效。或在当前终端手动执行：

```bash
# 如果使用 Bash
source ~/.bash_profile

# 如果使用 Zsh
source ~/.zshrc
```

### 2.4 验证安装

```bash
ai-skill -h
```

如果看到帮助信息输出，说明配置成功。

---

## 三、命令一览

### 3.1 所有子命令

| 命令 | 别名 | 说明 |
|------|------|------|
| **`ai-skill init`** | `setup` | 初始化项目（安装全部 Skills + 创建 `.aisdd` 配置） |
| **`ai-skill install`** | `add` | 安装 Skills 到项目（默认命令，可省略） |
| **`ai-skill uninstall`** | `remove`, `rm` | 卸载已安装的 Skills |
| **`ai-skill list`** | `ls` | 列出所有可用的 Skill |
| **`ai-skill status`** | `check` | 查看项目的 Skills 安装状态 |
| **`ai-skill update`** | `upgrade` | 更新已安装的 Skills 到最新版本 |

> 💡 **不输入子命令时默认执行 `install`**，即 `ai-skill` 等同于 `ai-skill install`。

### 3.2 全局选项（适用于所有命令）

| 选项 | 缩写 | 说明 |
|------|------|------|
| `--targets <列表>` | — | 指定安装目标，逗号分隔。可选值：`claude`, `cursor`, `catpaw`, `codex`。默认全部 |
| `--skills <列表>` | — | 指定 Skill 名称，逗号分隔。默认全部 |
| `--dry-run` | — | 模拟运行，不实际修改任何文件 |
| `-f, --force` | — | 强制覆盖已有文件 / 静默确认删除 |
| `-v, --verbose` | — | 显示详细输出（每个文件的复制过程） |
| `-h, --help` | — | 显示帮助信息 |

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

# 2. 一键初始化（安装所有 Skills + 创建配置文件）
ai-skill init

# 3. 查看安装状态
ai-skill status
```

执行后你的项目结构会变成：

```
your-project/
├── .aisdd                          # 初始化生成的配置文件
├── .claude/skills/                 # Claude Code Skills ← 新增
│   ├── delivery-archive/
│   ├── e2e-generator/
│   ├── git-diff-review/        # ← 分支 diff 代码评审
│   ├── init/
│   ├── knowledge-init/
│   ├── pr-review/              # ← GitHub PR 评审建议
│   ├── prd-generate/
│   ├── prd-review/
│   ├── task-executor/
│   ├── task-planner/
│   ├── tech-generate/
│   └── tech-review/
├── .cursor/skills/                 # Cursor Skills ← 新增（同上结构）
├── .catpaw/skills/                 # CatPaw Skills ← 新增（同上结构）
├── .codex/skills/                  # OpenAI Codex Skills ← 新增（从 .claude/skills 复制）
└── ...                             # 你原有的项目代码
```

### 4.2 日常使用

```bash
# 查看 Skills 列表
ai-skill list

# 检查当前项目的安装状态
ai-skill status

# 更新到最新版本（当 Skill 源码有更新时）
ai-skill update

# 卸载所有 Skills
ai-skill uninstall
```

---

## 五、详细命令说明

### 5.1 `ai-skill init` — 初始化项目 ⭐推荐

**这是最常用的命令**，适合首次在新项目中启用 AI Pipeline Skill。

```bash
# 基本用法：初始化当前项目
ai-skill init

# 初始化指定项目
ai-skill init /path/to/project

# 只初始化 Claude Code
ai-skill init --targets claude

# 只安装指定的 Skills
ai-skill init --skills task-planner,knowledge-init

# 预览模式（不实际操作）
ai-skill init --dry-run -v
```

**执行效果**：
1. 将所有 Skills 复制到 `.claude/skills/`、`.cursor/skills/`、`.catpaw/skills/`、`.codex/skills/`
2. 在项目根目录生成 `.aisdd` JSON 配置文件，记录版本和安装信息

`.aisdd` 配置文件示例：

```json
{
  "version": "1.0.0",
  "initializedAt": "2026-04-20T05:30:38.759Z",
  "source": "/Users/houzhangbo/workspace/ai_pipline_skill/skills",
  "targets": ["claude", "cursor", "catpaw", "codex"],
  "skills": [
    { "name": "task-planner", "version": "2.0.0", "installedAt": "..." },
    { "name": "knowledge-init", "version": "2.0.0", "installedAt": "..." }
  ]
}
```

---

### 5.2 `ai-skill install` — 安装 Skills

```bash
# 安装到当前目录（默认行为）
ai-skill install

# 可简写为（省略 install）
ai-skill

# 安装到指定项目
ai-skill install /path/to/project

# 只安装到 Claude Code
ai-skill install --targets claude

# 只安装指定的 Skills
ai-skill install --skills task-planner,knowledge-init,prd-generate

# 强制覆盖已有文件
ai-skill install -f

# 详细输出
ai-skill install -v
```

**与 `init` 的区别**：
- `install` 只复制 Skill 文件，不创建 `.aisdd` 配置
- `init` = `install` + 创建 `.aisdd` 配置文件（默认 force 模式）

---

### 5.3 `ai-skill uninstall` — 卸载 Skills

```bash
# 卸载当前目录的所有 Skills
ai-skill uninstall

# 卸载指定项目的 Skills
ai-skill uninstall /path/to/project

# 只卸载 Claude Code 的 Skills
ai-skill uninstall --targets claude

# 只卸载指定的 Skills
ai-skill uninstall --skills task-planner

# 预览模式
ai-skill uninstall --dry-run

# 静默确认（不显示警告提示）
ai-skill uninstall -f
```

---

### 5.4 `ai-skill list` — 列出可用 Skills

```bash
ai-skill list
```

**输出示例**：

```
📋 可用的 AI Pipeline Skills

  delivery-archive
    名称: 交付与知识库归档
    版本: 1.0.0
    描述: 规范提交、创建PR,并将本次所有有效产出回写知识库,完成闭环
    文件数: 1

  task-planner
    名称: 任务拆分与执行计划
    版本: 2.0.0
    描述: V3.0架构的核心。将锁定后的技术文档拆分为极细粒度...
    文件数: 1

  ... (共 10 个 skill)
```

---

### 5.5 `ai-skill status` — 查看安装状态

```bash
# 查看当前目录的安装状态
ai-skill status

# 查看指定项目的安装状态
ai-skill status /path/to/project
```

**输出示例**：

```
📊 AI Pipeline Skill 安装状态

ℹ️  目标项目: /path/to/your/project
ℹ️  找到配置文件: .aisdd (初始化于 2026-04-20T...)

──────────────────────────────────────────────────

▶ Claude Code (.claude/skills/)
  ✔ delivery-archive
  ✔ task-planner
  ✔ knowledge-init
  ... (10 个已安装)

▶ Cursor IDE (.cursor/skills/)
  ✔ delivery-archive
  ...

▶ CatPaw (.catpaw/skills/)
  ✔ delivery-archive
  ...

▶ OpenAI Codex (.codex/skills/)
  ✔ delivery-archive
  ...
```

状态标识：
- `✔` 已安装
- `✘` 未安装
- `?` 额外存在（不在源中的目录）

---

### 5.6 `ai-skill update` — 更新 Skills

当 `ai_pipline_skill/skills/` 目录下的 Skill 源码有更新时，用此命令同步：

```bash
# 更新当前目录的所有 Skills
ai-skill update

# 更新指定项目
ai-skill update /path/to/project

# 只更新指定的 Skills
ai-skill update --skills task-planner,knowledge-init

# 预览
ai-skill update --dry-run
```

> **注意**：`update` 内部等同于 `install --force`，会用最新的源文件覆盖已安装的版本。

---

## 六、可用的 Skill 列表

| Skill 名称 | 版本 | 说明 |
|-----------|------|------|
| `init` | 1.0.0 | 项目初始化，建立 `.aisdd` 环境 |
| `knowledge-init` | 2.0.0 | 知识库生成与维护，建立项目"大脑" |
| `prd-generate` | 2.0.0 | 需求澄清与 PRD 生成 |
| `prd-review` | 2.0.0 | PRD 多维度深度评审 |
| `tech-generate` | 2.0.0 | 技术方案设计文档生成 |
| `tech-review` | 2.0.0 | 技术设计评审 |
| `task-planner` | 2.0.0 | 任务拆分与执行计划（V3.0 核心） |
| `task-executor` | 2.0.0 | 并行调度子 Agent 执行任务 |
| `e2e-generator` | 1.0.0 | 端到端测试用例生成 |
| `git-diff-review` | 1.0.0 | 分支 diff 代码评审，默认当前分支 vs master |
| `pr-review` | 1.0.0 | GitHub PR 评审建议，通过 gh CLI 拉取并提交建议 |
| `delivery-archive` | 1.0.0 | 规范提交、创建 PR、知识库归档 |

---

## 七、常见场景

### 场景 1：新项目首次接入

```bash
cd /path/to/new-project
ai-skill init          # 一键搞定
```

### 场景 2：只给 Claude Code 安装

```bash
cd /your/project
ai-skill init --targets claude
```

### 场景 3：只需要部分 Skill

```bash
cd /your/project
ai-skill init --skills task-planner,task-executor,knowledge-init
```

### 场景 4：Skill 源码更新后同步

```bash
# 在任意项目目录下
ai-skill update
```

### 场景 5：查看某个项目是否已安装

```bash
ai-skill status /path/to/some-project
```

### 场景 6：完全移除

```bash
ai-skill uninstall -f
```

### 场景 7：先预览再操作

```bash
ai-skill init --dry-run -v    # 先看会做什么
# 确认无误后
ai-skill init                  # 真实执行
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
ai_pipline_skill/              # 工具根目录
├── install.js                 # 核心逻辑（Node.js，动态扫描 skills/ 目录）
├── ai-skill                   # Shell 入口脚本（全局命令）
├── skills/                    # Skill 源码目录（共 12 个）
│   ├── delivery-archive/SKILL.md
│   ├── e2e-generator/SKILL.md
│   ├── git-diff-review/SKILL.md   # 分支 diff 代码评审
│   ├── init/SKILL.md + rules/
│   ├── knowledge-init/SKILL.md
│   ├── pr-review/SKILL.md         # GitHub PR 评审建议
│   ├── prd-generate/SKILL.md
│   ├── prd-review/SKILL.md
│   ├── task-executor/SKILL.md
│   ├── task-planner/SKILL.md
│   ├── tech-generate/SKILL.md
│   └── tech-review/SKILL.md
├── specification/             # 规范文档模板
└── AI-SKILL-CLI.md            # 本使用手册
```

### 安装后的目标文件

```
your-project/                  # 你的项目
├── .aisdd                     # 配置文件（init 时生成）
├── .claude/skills/            # Claude Code 读取此目录
├── .cursor/skills/            # Cursor 读取此目录
├── .catpaw/skills/            # CatPaw 读取此目录
└── .codex/skills/             # OpenAI Codex 读取此目录（从 .claude/skills 复制）
```

---

## 九、故障排查

### 问题：命令找不到

```
bash: ai-skill: command not found
```

**解决**：
1. 确认已打开新终端窗口（或执行 `source ~/.bash_profile` / `source ~/.zshrc`）
2. 确认 `/Users/houzhangbo/workspace/ai_pipline_skill/ai-skill` 文件存在
3. 手动执行完整路径测试：`/Users/houzhangbo/workspace/ai_pipline_skill/ai-skill -h`

### 问题：跳过已存在文件

```
⚠️ 跳过已存在: .claude/skills/task-planner/SKILL.md
```

**解决**：加 `-f` 参数强制覆盖：

```bash
ai-skill install -f
```

### 问题：只想更新某个 Skill

```bash
ai-skill update --skills task-planner -f
```

### 问题：Zsh 下不生效

确保 `~/.zshrc` 中包含以下内容：

```bash
alias ai-skill='/Users/houzhangbo/workspace/ai_pipline_skill/ai-skill'
```

然后执行 `source ~/.zshrc` 或重启终端。
