#!/usr/bin/env node

/**
 * AI Pipeline Skill 管理工具
 *
 * Git 风格子命令 CLI：
 *   ai-sdd install [路径] [选项]   安装 skills 到目标项目
 *   ai-sdd uninstall [路径] [选项] 卸载已安装的 skills
 *   ai-sdd list                     列出所有可用的 skill
 *   ai-sdd init [路径] [选项]    初始化项目（安装全部 + 创建配置）
 *   ai-sdd status [路径]           查看项目安装状态
 *   ai-sdd update [路径] [选项]    更新已安装的 skills
 *
 * 位置参数可直接写 agent 名（claude|cursor|catpaw|codex，逗号分隔）：
 *   ai-sdd init codex          仅生成 .codex/skills/（不创建 .aisdd 脚手架）
 *   ai-sdd install codex       等价于 install --targets codex
 *
 * 全局选项:
 *   --targets <列表>  指定目标 (claude,cursor,catpaw,codex)，默认全部
 *   --skills <列表>   指定 skill 名称，逗号分隔
 *   -f, --force       强制覆盖 / 静默确认
 *   -v, --verbose     详细输出
 *   --dry-run         模拟运行
 *   -V, --version     显示版本号
 *   -h, --help        帮助信息
 */

const fs = require('fs');
const path = require('path');

const CLI_VERSION = '1.1.0';

// ============================================================
// 配置
// ============================================================

// 脚本所在目录（即 ai_sdd_tools 项目根目录）
const ROOT_DIR = path.resolve(__dirname);
const SKILLS_SOURCE_DIR = path.join(ROOT_DIR, 'skills');
const SPECIFICATION_SOURCE_DIR = path.join(ROOT_DIR, 'specification');
const KNOWLEDGE_ENGINE_SOURCE = path.join(ROOT_DIR, 'tools', 'knowledge-engine.js');
const KNOWLEDGE_ENGINE_VERSION = '0.4.0';
const IMPLEMENTATION_MAP_CHECK_SOURCE = path.join(ROOT_DIR, 'tools', 'implementation-map-check.js');

// 规范文件元数据：用于复制到 .aisdd/rules/ 后生成 INDEX.md 索引条目
const SPECIFICATION_META = [
  { file: 'prd_specification.md',       docId: 'rule-prd',      desc: 'PRD 结构、字段、版本与评审规范',               skills: ['prd-generate', 'prd-review'],                       loadWhen: '生成或评审需求文档时' },
  { file: 'tech_specification.md',     docId: 'rule-tech',     desc: '技术设计文档结构与内容规范',                   skills: ['tech-generate', 'tech-review', 'task-planner'],     loadWhen: '编写或评审技术方案时' },
  { file: 'java_basic_specification.md',     docId: 'rule-java-basic',       desc: 'Java 基础规范：命名/集合/异常/类型/变量/方法/类/注释（并发细则见 rule-java-concurrency）',         skills: ['task-executor', 'quick-dev', 'test-feedback'],                          loadWhen: '编写 Java 代码时（基础语法与编码规范）' },
  { file: 'java_logging_specification.md',    docId: 'rule-java-logging',      desc: 'Java 日志打印规范：日志级别/核心模块/敏感操作/格式与脱敏',        skills: ['task-executor', 'quick-dev', 'test-feedback', 'tech-review'],         loadWhen: '编写 Java 代码涉及日志打印时' },
  { file: 'java_spring_specification.md',     docId: 'rule-java-spring',      desc: 'Spring/Spring MVC 规范：DI/事务/控制器/拦截器/配置',    skills: ['task-executor', 'quick-dev', 'tech-generate', 'tech-review'],           loadWhen: '编写 Spring/Spring MVC 代码时' },
  { file: 'java_middleware_specification.md', docId: 'rule-java-middleware',  desc: 'Spring 集成中间件规范：Redis/MyBatis/Kafka/HTTP',              skills: ['task-executor', 'quick-dev', 'tech-generate'],                          loadWhen: '编写 Java 代码涉及 Redis/MyBatis/Kafka/HTTP 调用时' },
  { file: 'java_concurrency_specification.md',   docId: 'rule-java-concurrency',  desc: 'Java 并发与线程池规范：线程池七参数与提交顺序/有界队列与选型/拒绝策略/优雅停机与 K8s 预算/CompletableFuture/锁与并发容器/ThreadLocal 与 MDC 传播/虚拟线程', skills: ['task-executor', 'quick-dev', 'tech-generate', 'tech-review', 'test-feedback'], loadWhen: '编写 Java 并发、线程池、队列或异步任务代码时' },
  { file: 'java_springboot_specification.md',    docId: 'rule-java-springboot',   desc: 'Spring Boot 工程规范：starter 与依赖治理/配置绑定与密钥外部化/自动配置/Bean 与循环依赖/Web 层 Controller 精简与统一响应/全局异常与 ProblemDetail/数据层与事务/Actuator 与探针/优雅停机/外部调用超时与熔断重试/测试分层/安全/容器化构建', skills: ['task-executor', 'quick-dev', 'tech-generate', 'tech-review'], loadWhen: '项目为 Spring Boot 或编写 Boot 应用配置、分层与运行时治理代码时' },
  { file: 'java_webflux_specification.md',       docId: 'rule-java-webflux',      desc: 'Spring WebFlux 响应式规范：选型判定/禁止阻塞事件循环/Scheduler 与 boundedElastic/BlockHound/Mono-Flux 契约与背压/错误处理/Reactor Context/R2DBC/StepVerifier 测试/资源安全', skills: ['task-executor', 'quick-dev', 'tech-generate', 'tech-review'], loadWhen: '使用 Spring WebFlux / Reactor 编写响应式代码时' },
  { file: 'java_ai_constraints.md',              docId: 'rule-java-ai',          desc: 'AI Agent 代码生成核心约束：清晰架构/避免过度编程与抽象/每个函数中文注释/敏感操作与核心逻辑日志/TODO伪代码', skills: ['task-executor', 'quick-dev', 'task-planner', 'prd-generate'],           loadWhen: 'AI 生成 Java 代码时（最高优先级约束）' },
  { file: 'python_specification.md',   docId: 'rule-python',   desc: 'Python 代码实现、.venv、日志、运行与测试规范，含 AI 代码生成核心约束（清晰架构/避免过度编程与抽象/中文注释/敏感操作日志）、SQL 操作专项规范、Redis 操作专项规范', skills: ['task-executor', 'quick-dev', 'test-feedback', 'tech-generate'],      loadWhen: '项目语言为 Python 或修改 Python 代码时' },
  { file: 'langgraph_specification.md',        docId: 'rule-langgraph',    desc: 'LangGraph Agent 开发规范：StateGraph/State Schema/ToolNode/Checkpoint/中断与人工反馈/Subgraph/错误处理/观测性',                  skills: ['tech-generate', 'task-executor', 'quick-dev'],                      loadWhen: '构建或修改 LangGraph Agent 项目时' },
  { file: 'flask_specification.md',            docId: 'rule-flask',         desc: 'Flask Web 框架规范：应用工厂/Blueprint/扩展/配置分层/请求响应/错误处理/鉴权/安全头部/Jinja2/生产部署 Gunicorn',                skills: ['task-executor', 'quick-dev'],                                       loadWhen: '使用 Flask 构建 Web 后端时' },
  { file: 'fastapi_specification.md',          docId: 'rule-fastapi',       desc: 'FastAPI 异步框架规范：项目结构/依赖注入/Pydantic v2/异步 SQLAlchemy/异常处理/中间件/OpenAPI/StreamingResponse/生产部署', skills: ['task-executor', 'quick-dev'],                                       loadWhen: '使用 FastAPI 构建异步 Web 后端时' },
  { file: 'http_restful_specification.md',     docId: 'rule-http-restful',  desc: 'HTTP RESTful API 设计规范：资源命名/方法语义/状态码/统一响应/分页/排序/幂等键/限流头部/缓存控制/CORS/OpenAPI',                skills: ['tech-generate', 'task-executor', 'quick-dev'],                       loadWhen: '设计或评审对外 HTTP RESTful API 时' },
  { file: 'python_mysql_specification.md',     docId: 'rule-python-mysql',  desc: 'Python MySQL 规范：驱动选型/连接池/参数化查询/SQLAlchemy 2.0/事务边界/N+1/批量化/Alembic 迁移/慢查询',                       skills: ['task-executor', 'quick-dev', 'tech-generate'],                       loadWhen: 'Python 项目访问 MySQL 或设计数据访问层时' },
  { file: 'python_redis_specification.md',     docId: 'rule-python-redis',  desc: 'Python Redis 规范：redis-py/连接池/Key 命名/数据结构选型/Cache Aside/分布式锁/Pipeline/Lua/SCAN 迭代/集群',                skills: ['task-executor', 'quick-dev', 'tech-generate'],                       loadWhen: 'Python 项目访问 Redis 或使用分布式锁/限流/排行榜时' },
  { file: 'python_mq_specification.md',        docId: 'rule-python-mq',     desc: 'Python MQ 规范：confluent-kafka/aiokafka/Producer 幂等/Consumer 手动 offset/幂等消费/重试队列与死信/消息落地表',             skills: ['task-executor', 'quick-dev', 'tech-generate'],                       loadWhen: 'Python 项目使用 Kafka/RocketMQ/RabbitMQ 时' },
  { file: 'js_specification.md',       docId: 'rule-js',       desc: '前端 / JavaScript 开发规范',                   skills: ['task-executor', 'quick-dev'],                        loadWhen: '项目含前端代码或修改 JS 代码时' },
  { file: 'node_specification.md',     docId: 'rule-node',     desc: 'Node.js 后端规范：清晰架构/避免过度编程与抽象/中文注释/敏感操作与核心逻辑日志/异步错误处理', skills: ['task-executor', 'quick-dev', 'test-feedback'],       loadWhen: '项目语言为 Node.js 或编写 Node.js 后端代码时' },
  { file: 'mysql_specification.md',    docId: 'rule-mysql',    desc: 'MySQL / Redis 数据访问与存储规范',             skills: ['tech-generate', 'task-executor'],                    loadWhen: '涉及数据库设计或数据访问代码时' },
  { file: 'redis_specification.md',    docId: 'rule-redis',    desc: 'Redis 开发规范：开发规范/缓存与DB一致性/索引与数据结构设计/分布式锁/落地表SQL与索引', skills: ['task-executor', 'quick-dev', 'test-feedback', 'tech-generate'], loadWhen: '涉及 Redis 缓存/分布式锁/计数等代码时' },
  { file: 'mq_specification.md',       docId: 'rule-mq',       desc: 'MQ 消息队列开发规范：Topic与消息设计/Producer与Consumer/幂等重试死信/落地表SQL与索引设计/事务消息', skills: ['task-executor', 'quick-dev', 'test-feedback', 'tech-generate'], loadWhen: '涉及 Kafka/RocketMQ/RabbitMQ 消息代码时' },
  { file: 'logging_specification.md',  docId: 'rule-logging',  desc: '通用日志设计、日志级别与敏感信息约束',          skills: ['task-executor', 'test-feedback', 'tech-review'],    loadWhen: '涉及日志实现或问题排查时' },
  { file: 'ui_specification.md',       docId: 'rule-ui',       desc: 'UI 文档生成与界面约束规范',                    skills: ['prd-generate', 'tech-generate'],                    loadWhen: '生成 UI 文档或设计界面时' },
  { file: 'research_specification.md', docId: 'rule-research', desc: '调研类文档产出规范',                           skills: ['tech-research', 'prd-generate'],                     loadWhen: '执行技术调研或产出调研文档时' },
];

const TARGET_DIRS = {
  claude: '.claude/skills',
  cursor: '.cursor/skills',
  catpaw: '.catpaw/skills',
  codex: '.codex/skills',
};
const DEFAULT_TARGETS = Object.keys(TARGET_DIRS);

const TARGET_LABELS = {
  claude: 'Claude Code (.claude/skills/)',
  cursor: 'Cursor IDE (.cursor/skills/)',
  catpaw: 'CatPaw (.catpaw/skills/)',
  codex: 'OpenAI Codex (.codex/skills/)',
};

const COLORS = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
  green: '\x1b[32m',
  cyan: '\x1b[36m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
  magenta: '\x1b[35m',
};

// ============================================================
// 工具函数
// ============================================================

function log(message, color = 'reset') {
  process.stdout.write(COLORS[color] + message + COLORS.reset + '\n');
}

function success(msg) { log('✅  ' + msg, 'green'); }
function info(msg) { log('ℹ️  ' + msg, 'cyan'); }
function warn(msg) { log('⚠️  ' + msg, 'yellow'); }
function error(msg) { log('❌  ' + msg, 'red'); }
function bold(msg) { log(msg, 'bold'); }
function divider(char = '─', width = 50) { log(char.repeat(width), 'dim'); }

function ensureAisddIgnored(targetRoot) {
  if (!fs.existsSync(path.join(targetRoot, '.git'))) return false;
  const gitignore = path.join(targetRoot, '.gitignore');
  const content = fs.existsSync(gitignore) ? fs.readFileSync(gitignore, 'utf-8') : '';
  if (content.split(/\r?\n/).some((line) => line.trim() === '.aisdd/' || line.trim() === '.aisdd')) return false;
  fs.writeFileSync(gitignore, `${content}${content && !content.endsWith('\n') ? '\n' : ''}.aisdd/\n`, 'utf-8');
  return true;
}

/**
 * 递归复制目录
 */
function copyRecursive(src, dest, options = {}) {
  const stat = fs.statSync(src);

  if (stat.isDirectory()) {
    if (!fs.existsSync(dest)) {
      fs.mkdirSync(dest, { recursive: true });
      if (options.verbose) {
        log(`    📁 创建目录: ${path.relative(options.baseDest || dest, dest) || path.basename(dest)}`, 'dim');
      }
    }
    const entries = fs.readdirSync(src);
    for (const entry of entries) {
      copyRecursive(path.join(src, entry), path.join(dest, entry), options);
    }
  } else {
    if (fs.existsSync(dest) && !options.force) {
      warn(`跳过已存在: ${path.relative(options.baseDest || process.cwd(), dest)}`);
      return;
    }
    fs.copyFileSync(src, dest);
    if (options.verbose) {
      log(`    📄 复制: ${path.basename(dest)}`, 'dim');
    }
  }
}

/**
 * 递归删除目录
 */
function removeRecursive(dir) {
  if (!fs.existsSync(dir)) return;
  const stat = fs.statSync(dir);
  if (stat.isDirectory()) {
    const entries = fs.readdirSync(dir);
    for (const entry of entries) {
      removeRecursive(path.join(dir, entry));
    }
    fs.rmdirSync(dir);
  } else {
    fs.unlinkSync(dir);
  }
}

/**
 * 获取所有可用的 skill 列表
 */
function listSkills() {
  if (!fs.existsSync(SKILLS_SOURCE_DIR)) {
    error(`Skills 源目录不存在: ${SKILLS_SOURCE_DIR}`);
    process.exit(1);
  }

  return fs.readdirSync(SKILLS_SOURCE_DIR, { withFileTypes: true })
    .filter(d => d.isDirectory())
    .map(d => {
      const skillDir = path.join(SKILLS_SOURCE_DIR, d.name);
      const skillFile = path.join(skillDir, 'SKILL.md');
      let meta = {};

      if (fs.existsSync(skillFile)) {
        const content = fs.readFileSync(skillFile, 'utf-8');
        const match = content.match(/^---\n([\s\S]*?)\n---/);
        if (match) {
          for (const line of match[1].split('\n')) {
            const m = line.match(/^(\w+):\s*(.+)$/);
            if (m) meta[m[1]] = m[2];
          }
        }
      }

      let fileCount = 0;
      function countFiles(dir) {
        try {
          const entries = fs.readdirSync(dir, { withFileTypes: true });
          for (const e of entries) {
            if (e.isFile()) fileCount++;
            else if (e.isDirectory()) countFiles(path.join(dir, e.name));
          }
        } catch (_) {}
      }
      countFiles(skillDir);

      return { name: d.name, meta, fileCount };
    });
}

/**
 * 解析命令行参数（子命令模式）
 * 格式: ai-sdd <command> [path] [options]
 */
function parseArgs(argv) {
  // 默认值
  const args = {
    command: null,     // install | uninstall | list | init | status | update
    targetDir: null,
    targets: [...DEFAULT_TARGETS],
    skills: null,
    dryRun: false,
    force: false,
    verbose: false,
    help: false,
    version: false,
    agentArg: false,   // 位置参数直接指定 agent 名（如 ai-sdd init codex）
  };

  let targetsExplicit = false; // 是否通过 --targets 显式指定过目标

  let i = 2; // 跳过 node 和脚本路径
  while (i < argv.length) {
    const arg = argv[i];

    switch (arg) {
      case 'install':
      case 'add':
        args.command = 'install';
        break;
      case 'uninstall':
      case 'remove':
      case 'rm':
        args.command = 'uninstall';
        break;
      case 'list':
      case 'ls':
        args.command = 'list';
        break;
      case 'init':
      case 'setup':
        args.command = 'init';
        break;
      case 'status':
      case 'check':
        args.command = 'status';
        break;
      case 'update':
      case 'upgrade':
        args.command = 'update';
        break;
      case '--targets':
        targetsExplicit = true;
        args.targets = argv[++i]?.split(',').map(t => t.trim()) || args.targets;
        break;
      case '--skills':
        args.skills = argv[++i]?.split(',').map(s => s.trim()) || null;
        break;
      case '--dry-run':
        args.dryRun = true;
        break;
      case '-f':
      case '--force':
        args.force = true;
        break;
      case '-v':
      case '--verbose':
        args.verbose = true;
        break;
      case '-V':
      case '--version':
        args.version = true;
        break;
      case '-h':
      case '--help':
        args.help = true;
        break;
      default:
        if (!arg.startsWith('-')) {
          // 位置参数优先识别 agent 名（支持逗号分隔），如: ai-sdd init codex
          // 注意：若 --targets 已显式指定，则位置参数一律按项目路径处理
          if (!targetsExplicit) {
            const agentList = arg.split(',').map(t => t.trim()).filter(Boolean);
            if (agentList.length > 0 && agentList.every(name => Object.prototype.hasOwnProperty.call(TARGET_DIRS, name))) {
              if (!args.agentArg) {
                args.targets = [];
                args.agentArg = true;
              }
              for (const name of agentList) {
                if (!args.targets.includes(name)) args.targets.push(name);
              }
              break;
            }
          }
          if (!args.command) {
            // 第一个位置参数如果是已知子命令，已在上面处理
            // 否则作为目标路径
            if (!args.targetDir && !['install', 'uninstall', 'list', 'init', 'status', 'update',
                'add', 'remove', 'rm', 'ls', 'setup', 'check', 'upgrade'].includes(arg)) {
              args.targetDir = arg;
            }
          } else {
            args.targetDir = arg;
          }
        } else {
          warn(`未知参数: ${arg}`);
        }
        break;
    }
    i++;
  }

  // 如果没有指定子命令，默认为 install
  if (!args.command && !args.help && !args.version) {
    args.command = 'install';
  }

  return args;
}

/**
 * 显示帮助信息
 */
function showHelp(command = null) {
  if (command === 'init' || command === 'setup') {
    console.log(`
${COLORS.bold}ai-sdd init${COLORS.reset} — 初始化项目

${COLORS.cyan}用法:${COLORS.reset}
  ai-sdd init [项目路径] [选项]
  ai-sdd init <agent> [项目路径] [选项]   # agent: claude|cursor|catpaw|codex，逗号分隔

${COLORS.cyan}说明:${COLORS.reset}
  在目标项目中初始化 AI Pipeline Skill 环境：
  1. 安装所有 skills 到 .claude/skills/, .cursor/skills/, .catpaw/skills/, .codex/skills/
  2. 创建 .aisdd 配置文件（记录版本和安装信息）

${COLORS.cyan}按 Agent 初始化（位置参数）:${COLORS.reset}
  ai-sdd init codex           # 仅生成 .codex/skills/ 目录，不创建 .aisdd 脚手架
  ai-sdd init codex,cursor    # 仅生成 .codex/skills/ 与 .cursor/skills/
  ai-sdd init codex ./myproj  # 在指定项目中仅生成 .codex/skills/

  ⚠️  按 Agent 初始化只安装 skill 集合，不创建 .aisdd/ 脚手架；
  knowledge-init、constitution 等 Skill 依赖 .aisdd，
  需要完整项目初始化时请执行 ai-sdd init（不带 agent 名）。

${COLORS.cyan}选项:${COLORS.reset}
  --targets <列表>    指定安装目标 (claude,cursor,catpaw,codex)，默认全部
  --skills <列表>     只安装指定的 skill，逗号分隔
  --dry-run           模拟运行，不实际写入文件
  -f, --force         强制覆盖已有文件
  -v, --verbose       显示详细安装过程
  -V, --version       显示版本号
  -h, --help          显示帮助信息

${COLORS.cyan}示例:${COLORS.reset}
  ai-sdd init                           # 初始化当前目录项目
  ai-sdd init /path/to/project          # 初始化指定路径项目
  ai-sdd init codex                     # 只初始化 Codex（仅 .codex/skills/）
  ai-sdd init --targets claude          # 只初始化 Claude Code（含 .aisdd 脚手架）
  ai-sdd init --targets claude,cursor   # 初始化多个目标
  ai-sdd init --targets claude,codex    # 同时初始化 Claude 和 Codex（Codex 会从 Claude 复制 skills）
  ai-sdd init --skills task-planner,kb-manager  # 只安装指定 skill
  ai-sdd init --dry-run                 # 预览将要安装的内容
  ai-sdd init -v                        # 显示详细安装过程
`);
    return;
  }

  if (command === 'install' || command === 'add') {
    console.log(`
${COLORS.bold}ai-sdd install${COLORS.reset} — 安装 Skills

${COLORS.cyan}用法:${COLORS.reset}
  ai-sdd install [项目路径] [选项]
  ai-sdd install <agent> [项目路径] [选项]  # agent: claude|cursor|catpaw|codex

${COLORS.cyan}说明:${COLORS.reset}
  将 AI Pipeline Skills 安装到目标项目的开发 agent 目录下。

${COLORS.cyan}选项:${COLORS.reset}
  --targets <列表>    指定安装目标 (claude,cursor,catpaw,codex)，默认全部
  --skills <列表>     只安装指定的 skill，逗号分隔
  --dry-run           模拟运行，不实际写入文件
  -f, --force         强制覆盖已有文件
  -v, --verbose       显示详细安装过程
  -h, --help          显示帮助信息

${COLORS.cyan}示例:${COLORS.reset}
  ai-sdd install                        # 安装到当前目录
  ai-sdd install /my/project            # 安装到指定项目
  ai-sdd install codex                  # 只安装 Codex（等价于 --targets codex）
  ai-sdd install --targets claude       # 只安装 Claude Code
  ai-sdd install --targets claude,codex # 安装到 Claude 和 Codex（Codex 会从 Claude 复制）
  ai-sdd install --skills task-planner,kb-manager
  ai-sdd install --dry-run -v           # 预览+详细输出
`);
    return;
  }

  if (command === 'uninstall' || command === 'remove' || command === 'rm') {
    console.log(`
${COLORS.bold}ai-sdd uninstall${COLORS.reset} — 卸载 Skills

${COLORS.cyan}用法:${COLORS.reset}
  ai-sdd uninstall [项目路径] [选项]

${COLORS.cyan}说明:${COLORS.reset}
  从目标项目中卸载已安装的 AI Pipeline Skills。

${COLORS.cyan}选项:${COLORS.reset}
  --targets <列表>    指定要卸载的目标 (claude,cursor,catpaw,codex)
  --skills <列表>     只卸载指定的 skill
  --dry-run           模拟运行，不实际删除文件
  -f, --force         静默确认删除，跳过提示
  -v, --verbose       显示详细卸载过程
  -h, --help          显示帮助信息

${COLORS.cyan}示例:${COLORS.reset}
  ai-sdd uninstall                      # 卸载当前目录的所有 skills
  ai-sdd uninstall /my/project          # 卸载指定项目的 skills
  ai-sdd uninstall --skills task-planner  # 只卸载指定的 skill
  ai-sdd uninstall -f                   # 静默强制删除
`);
    return;
  }

  if (command === 'list' || command === 'ls') {
    console.log(`
${COLORS.bold}ai-sdd list${COLORS.reset} — 列出可用 Skills

${COLORS.cyan}用法:${COLORS.reset}
  ai-sdd list

${COLORS.cyan}说明:${COLORS.reset}
  列出所有可用的 AI Pipeline Skill，包含名称、版本、描述等信息。
`);
    return;
  }

  if (command === 'status' || command === 'check') {
    console.log(`
${COLORS.bold}ai-sdd status${COLORS.reset} — 查看安装状态

${COLORS.cyan}用法:${COLORS.reset}
  ai-sdd status [项目路径]

${COLORS.cyan}说明:${COLORS.reset}
  查看目标项目中各 agent 目录的 skills 安装状态。

${COLORS.cyan}示例:${COLORS.reset}
  ai-sdd status                  # 查看当前目录
  ai-sdd status /my/project      # 查看指定项目
`);
    return;
  }

  if (command === 'update' || command === 'upgrade') {
    console.log(`
${COLORS.bold}ai-sdd update${COLORS.reset} — 更新已安装的 Skills

${COLORS.cyan}用法:${COLORS.reset}
  ai-sdd update [项目路径] [选项]

${COLORS.cyan}说明:${COLORS.reset}
  用最新的 skills 覆盖更新已安装的版本（等同于 install --force）。

${COLORS.cyan}选项:${COLORS.reset}
  --targets <列表>    指定更新的目标
  --skills <列表>     只更新指定的 skill
  --dry-run           模拟运行
  -v, --verbose       显示详细更新过程
  -h, --help          显示帮助信息

${COLORS.cyan}示例:${COLORS.reset}
  ai-sdd update                   # 更新当前目录
  ai-sdd update /my/project       # 更新指定项目
  ai-sdd update --skills task-planner  # 只更新指定 skill
`);
    return;
  }

  // 主帮助
  console.log(`
${COLORS.bold}${COLORS.magenta}🚀 AI SDD Pipeline Skill 管理工具 v${CLI_VERSION}${COLORS.reset}

${COLORS.cyan}用法:${COLORS.reset}
  ai-sdd <命令> [参数] [选项]

${COLORS.bold}命令:${COLORS.reset}
  ${COLORS.green}init${COLORS.reset}       ⭐ 初始化项目（安装全部 skills + 创建配置文件）
  ${COLORS.green}install${COLORS.reset}    安装 skills 到项目（默认命令，可省略）
  ${COLORS.green}uninstall${COLORS.reset}  卸载已安装的 skills
  ${COLORS.green}list${COLORS.reset}       列出所有可用的 skill
  ${COLORS.green}status${COLORS.reset}     查看项目的 skills 安装状态
  ${COLORS.green}update${COLORS.reset}     更新已安装的 skills 到最新版

${COLORS.bold}别名:${COLORS.reset}
  install → add | uninstall → remove, rm | list → ls
  init → setup | status → check | update → upgrade

${COLORS.cyan}全局选项:${COLORS.reset}
  --targets <列表>    指定目标 (claude,cursor,catpaw,codex)，默认全部
  --skills <列表>     指定 skill 名称，逗号分隔
  --dry-run           模拟运行，不实际修改文件
  -f, --force         强制覆盖已有文件
  -v, --verbose       显示详细输出
  -V, --version       显示版本号
  -h, --help          显示帮助信息

${COLORS.cyan}安装目标:${COLORS.reset}
  claude  → 项目/.claude/skills/   (Claude Code)
  cursor  → 项目/.cursor/skills/   (Cursor IDE)
  catpaw  → 项目/.catpaw/skills/   (CatPaw IDE)
  codex   → 项目/.codex/skills/    (OpenAI Codex)

${COLORS.cyan}快速上手:${COLORS.reset}
  ${COLORS.dim}# 在你的项目目录下执行：${COLORS.reset}
  cd your-project
  ai-sdd init              ${COLORS.dim}# 一键初始化（推荐）${COLORS.reset}
  ai-sdd init codex        ${COLORS.dim}# 只初始化 Codex（仅 .codex/skills/）${COLORS.reset}
  ai-sdd status            ${COLORS.dim}# 查看安装状态${COLORS.reset}
  ai-sdd list              ${COLORS.dim}# 查看可用 skill${COLORS.reset}
  ai-sdd update            ${COLORS.dim}# 更新到最新版${COLORS.reset}
  ai-sdd uninstall         ${COLORS.dim}# 卸载全部 skills${COLORS.reset}

${COLORS.cyan}更多帮助:${COLORS.reset}
  ai-sdd <命令> -h         ${COLORS.dim}# 查看某命令的详细帮助${COLORS.reset}
  ai-sdd -V                ${COLORS.dim}# 查看版本号${COLORS.reset}
`);
}

// ============================================================
// 子命令实现
// ============================================================

/**
 * cmd: install — 安装 skills
 */
function cmdInstall(args) {
  const targetRoot = path.resolve(args.targetDir || '.');

  if (!fs.existsSync(targetRoot)) {
    error(`目标目录不存在: ${targetRoot}`);
    process.exit(1);
  }

  const allSkills = listSkills();
  const skillsToInstall = args.skills
    ? allSkills.filter(s => args.skills.includes(s.name))
    : allSkills;

  if (args.skills) {
    const missing = args.skills.filter(s => !allSkills.find(a => a.name === s));
    if (missing.length > 0) warn(`以下 skill 未找到: ${missing.join(', ')}`);
  }

  if (skillsToInstall.length === 0) {
    error('没有可安装的 skill');
    process.exit(1);
  }

  bold('\n🚀 AI Pipeline Skill 安装\n');

  info(`源目录: ${SKILLS_SOURCE_DIR}`);
  info(`目标项目: ${targetRoot}`);
  info(`安装目标: ${args.targets.map(t => TARGET_LABELS[t] || t).join(', ')}`);
  info(`待安装 Skill (${skillsToInstall.length}): ${skillsToInstall.map(s => s.name).join(', ')}`);

  if (args.dryRun) warn('\n🔍 DRY-RUN 模式\n');
  if (args.force) info('强制模式: 已存在文件将被覆盖\n');

  let totalInstalled = 0;
  let totalSkipped = 0;

  const validTargets = args.targets.filter(targetName => {
    if (Object.prototype.hasOwnProperty.call(TARGET_DIRS, targetName)) return true;
    warn(`未知目标: ${targetName}`);
    return false;
  });
  const shouldCopyCodexFromClaude =
    validTargets.includes('codex') && validTargets.includes('claude');

  for (const targetName of validTargets) {
    if (targetName === 'codex' && shouldCopyCodexFromClaude) {
      continue;
    }

    const targetPath = path.join(targetRoot, TARGET_DIRS[targetName]);
    const relTarget = TARGET_DIRS[targetName];

    bold(`\n▶ 安装到: ${TARGET_LABELS[targetName]}`);
    divider();

    for (const skill of skillsToInstall) {
      const srcDir = path.join(SKILLS_SOURCE_DIR, skill.name);
      const destDir = path.join(targetPath, skill.name);

      if (args.dryRun) {
        info(`  [模拟] ${skill.name}/ (${skill.fileCount} 个文件)`);
        totalInstalled++;
        continue;
      }

      try {
        copyRecursive(srcDir, destDir, {
          force: args.force,
          verbose: args.verbose,
          baseDest: targetPath,
        });
        success(`${skill.name}/ (${skill.fileCount} 个文件)`);
        totalInstalled++;
      } catch (err) {
        error(`安装失败 ${skill.name}: ${err.message}`);
        totalSkipped++;
      }
    }
  }

  // 默认 init/install 同时安装 Claude 与 Codex 时，Codex 复用 Claude 目录中的同一批 skill。
  if (shouldCopyCodexFromClaude) {
    const claudePath = path.join(targetRoot, TARGET_DIRS.claude);
    const codexPath = path.join(targetRoot, TARGET_DIRS.codex);

    bold(`\n▶ 从 .claude/skills 复制到 .codex/skills`);
    divider();

    for (const skill of skillsToInstall) {
      const claudeSkillDir = path.join(claudePath, skill.name);
      const codexSkillDir = path.join(codexPath, skill.name);

      if (args.dryRun) {
        info(`  [模拟] 复制 ${skill.name}/ 从 .claude/skills 到 .codex/skills`);
        totalInstalled++;
        continue;
      }

      if (!fs.existsSync(claudeSkillDir)) {
        warn(`Claude skill 不存在，跳过 Codex 复制: ${skill.name}`);
        totalSkipped++;
        continue;
      }

      try {
        copyRecursive(claudeSkillDir, codexSkillDir, {
          force: args.force,
          verbose: args.verbose,
          baseDest: codexPath,
        });
        success(`${skill.name}/ (从 .claude/skills 复制)`);
        totalInstalled++;
      } catch (err) {
        warn(`从 .claude/skills 复制 ${skill.name} 失败: ${err.message}`);
        totalSkipped++;
      }
    }
  }

  if (validTargets.length === 0) {
    warn('没有有效的安装目标');
  } else if (shouldCopyCodexFromClaude) {
    log('');
    info(`Codex 已通过 .claude/skills 同步，目标路径: ${TARGET_DIRS.codex}`);
  }

  divider('═');
  bold('📊 安装摘要');
  info(`  已处理: ${totalInstalled} 个 skill 安装项`);
  if (totalSkipped > 0) warn(`  失败: ${totalSkipped}`);

  if (args.dryRun) {
    warn('\n⚠️  模拟结果，未实际修改。去掉 --dry-run 执行真实安装。');
  } else {
    success('\n安装完成！✨');
  }
}

/**
 * cmd: uninstall — 卸载 skills
 */
function cmdUninstall(args) {
  const targetRoot = path.resolve(args.targetDir || '.');

  if (!fs.existsSync(targetRoot)) {
    error(`目标目录不存在: ${targetRoot}`);
    process.exit(1);
  }

  let skillsToRemove = args.skills;
  if (!skillsToRemove) {
    skillsToRemove = [];
    for (const targetName of args.targets) {
      if (!Object.prototype.hasOwnProperty.call(TARGET_DIRS, targetName)) continue;
      const targetPath = path.join(targetRoot, TARGET_DIRS[targetName]);
      if (!fs.existsSync(targetPath)) continue;
      const installed = fs.readdirSync(targetPath, { withFileTypes: true })
        .filter(d => d.isDirectory())
        .map(d => d.name);
      for (const name of installed) {
        if (!skillsToRemove.includes(name)) skillsToRemove.push(name);
      }
    }
  }

  if (skillsToRemove.length === 0) {
    warn('未找到已安装的 skill，无需卸载');
    return;
  }

  bold('\n🗑️  AI Pipeline Skill 卸载\n');

  info(`目标项目: ${targetRoot}`);
  info(`卸载目标: ${args.targets.map(t => TARGET_LABELS[t] || t).join(', ')}`);
  info(`待卸载 Skill (${skillsToRemove.length}): ${skillsToRemove.join(', ')}`);

  if (args.dryRun) warn('\n🔍 DRY-RUN 模式\n');
  if (!args.force && !args.dryRun) warn('\n⚠️  此操作将删除文件！使用 -f 静默确认。\n');

  let totalRemoved = 0;
  let totalNotFound = 0;

  for (const targetName of args.targets) {
    if (!Object.prototype.hasOwnProperty.call(TARGET_DIRS, targetName)) continue;

    const targetPath = path.join(targetRoot, TARGET_DIRS[targetName]);
    const relTarget = TARGET_DIRS[targetName];

    bold(`\n▶ 从 ${TARGET_LABELS[targetName]} 卸载`);
    divider();

    for (const skillName of skillsToRemove) {
      const destDir = path.join(targetPath, skillName);

      if (!fs.existsSync(destDir)) {
        info(`  [不存在] ${relTarget}/${skillName}/`);
        totalNotFound++;
        continue;
      }

      if (args.dryRun) {
        info(`  [模拟] 删除 ${relTarget}/${skillName}/`);
        totalRemoved++;
        continue;
      }

      try {
        removeRecursive(destDir);
        success(`已删除: ${relTarget}/${skillName}/`);
        totalRemoved++;
      } catch (err) {
        error(`删除失败 ${skillName}: ${err.message}`);
      }
    }

    // 清理空目录
    if (!args.dryRun && fs.existsSync(targetPath)) {
      try {
        if (fs.readdirSync(targetPath).length === 0) {
          fs.rmdirSync(targetPath);
          info(`  🧹 清理空目录`, 'dim');
        }
      } catch (_) {}
    }
  }

  divider('═');
  bold('📊 卸载摘要');
  info(`  已删除: ${totalRemoved} 个 skill`);
  if (totalNotFound > 0) info(`  不存在: ${totalNotFound} 个`);

  if (args.dryRun) {
    warn('\n⨡拟结果，未实际删除。');
  } else {
    success('\n卸载完成！✨');
  }
}

/**
 * cmd: list — 列出可用 skills
 */
function cmdList() {
  bold('\n📋 可用的 AI Pipeline Skills\n');

  const skills = listSkills();
  if (skills.length === 0) {
    warn('未找到任何 skill');
    return;
  }

  for (const skill of skills) {
    const name = skill.meta.name || skill.name;
    const version = skill.meta.version || '-';
    const desc = (skill.meta.description || '').slice(0, 60) +
      ((skill.meta.description || '').length > 60 ? '...' : '');

    bold(`  ${COLORS.cyan}${skill.name}${COLORS.reset}`);
    log(`    名称: ${name}`, 'dim');
    log(`    版本: ${version}`, 'dim');
    log(`    描述: ${desc}`, 'dim');
    log(`    文件数: ${skill.fileCount}`, 'dim');
    log('');
  }

  info(`共 ${skills.length} 个 skill`);
}

/**
 * 生成 .aisdd/INDEX.md 全局文档索引内容
 */
function generateIndexMd() {
  const lines = [];
  lines.push('# .aisdd 全局文档索引');
  lines.push('');
  lines.push('## 使用说明');
  lines.push('- 本文件是后续 Skill 的首选加载入口');
  lines.push('- 先查索引，再按需读取目标文档，避免一次性加载全部规则文档');
  lines.push('- `.aisdd/knowledges/INDEX.md` 是知识库子索引，聚焦业务与技术知识，不替代本文件');
  lines.push('');
  lines.push('## 文档索引');
  lines.push('| doc_id | path | category | description | recommended_skills | load_when |');
  lines.push('|--------|------|----------|-------------|--------------------|-----------|');

  for (const meta of SPECIFICATION_META) {
    const skillList = meta.skills.map(s => '`' + s + '`').join(', ');
    lines.push(`| ${meta.docId} | \`.aisdd/rules/${meta.file}\` | rule | ${meta.desc} | ${skillList} | ${meta.loadWhen} |`);
  }

  // 非规范类条目
  lines.push(`| constitution | \`.aisdd/Constitution.md\` | governance | 项目最高约束文档 | \`all\` | 任何设计、开发、评审任务开始前 |`);
  lines.push(`| project-config | \`.aisdd/config.json\` | config | 项目基础配置与 Pipeline 参数 | \`all\` | 需要读取项目配置时 |`);
  lines.push(`| knowledge-index | \`.aisdd/knowledges/INDEX.md\` | knowledge-index | 知识库子索引，定位业务/技术知识文档 | \`knowledge-init\`, \`tech-research\`, \`cause-review\` | 需要追溯业务背景或技术知识时 |`);
  lines.push('');

  return lines.join('\n') + '\n';
}

/**
 * cmd: init — 初始化项目
 */
function cmdInit(args) {
  const targetRoot = path.resolve(args.targetDir || '.');

  if (!fs.existsSync(targetRoot)) {
    error(`目标目录不存在: ${targetRoot}`);
    process.exit(1);
  }

  bold('\n🏗️  初始化 AI Pipeline Skill 环境\n');
  info(`目标项目: ${targetRoot}`);

  // 🆕 位置参数直接指定 agent 名时（如 `ai-sdd init codex`）：
  // 仅生成该 agent 的 skills 目录，不创建 .aisdd 脚手架
  if (args.agentArg) {
    bold('\n📦 按 Agent 初始化 Skill 集合\n');
    args.force = true; // init 语义：强制覆盖
    cmdInstall(args);

    if (!fs.existsSync(path.join(targetRoot, '.aisdd'))) {
      warn('\n⚠️  未创建 .aisdd/ 脚手架：knowledge-init、constitution 等 Skill 依赖它。');
      info('如需完整项目初始化（.aisdd 脚手架 + 规范 + 索引），请执行: ai-sdd init');
    }
    success('\nSkill 集合初始化完成！✨');
    return;
  }

  // 1. 执行安装
  args.force = true; // init 默认强制覆盖
  cmdInstall(args);

  // 2. 创建 .aisdd/ 目录结构
  const aisddDir = path.join(targetRoot, '.aisdd');
  const rulesDir = path.join(aisddDir, 'rules');
  const knowledgesDir = path.join(aisddDir, 'knowledges');
  const binDir = path.join(aisddDir, 'bin');
  const workspacesDir = path.join(aisddDir, 'workspaces');
  const configPath = path.join(aisddDir, 'config.json');
  const indexPath = path.join(aisddDir, 'INDEX.md');
  const knowledgeIndexPath = path.join(knowledgesDir, 'INDEX.md');

  const allSkills = listSkills();
  const installedSkills = args.skills
    ? allSkills.filter(s => args.skills.includes(s.name))
    : allSkills;

  const config = {
    version: '1.0.0',
    initializedAt: new Date().toISOString(),
    source: SKILLS_SOURCE_DIR,
    targets: args.targets,
    skills: installedSkills.map(s => ({
      name: s.name,
      version: s.meta.version || 'unknown',
      installedAt: new Date().toISOString(),
    })),
    knowledgeEngine: { version: KNOWLEDGE_ENGINE_VERSION, path: '.aisdd/bin/knowledge-engine.js' },
    implementationMapCheck: { version: '1.0.0', path: '.aisdd/bin/implementation-map-check.js' },
  };

  if (!args.dryRun) {
    // 2.1 创建目录结构
    for (const [dirPath, dirLabel] of [
      [aisddDir, '.aisdd/'],
      [rulesDir, '.aisdd/rules/'],
      [knowledgesDir, '.aisdd/knowledges/'],
      [binDir, '.aisdd/bin/'],
      [workspacesDir, '.aisdd/workspaces/'],
    ]) {
      if (!fs.existsSync(dirPath)) {
        fs.mkdirSync(dirPath, { recursive: true });
        success(`目录已创建: ${dirLabel}`);
      } else {
        info(`目录已存在: ${dirLabel}`);
      }
    }

    // 2.2 写入配置文件
    fs.writeFileSync(configPath, JSON.stringify(config, null, 2), 'utf-8');
    success(`配置文件已写入: .aisdd/config.json`);

    // 知识库是本地辅助产物，不默认进入项目提交历史。
    if (ensureAisddIgnored(targetRoot)) success('已将 .aisdd/ 写入目标项目 .gitignore（知识库保持本地）');

    // 2.3 写入 knowledge-init 的可执行证据层。它不生成或覆盖知识正文。
    if (fs.existsSync(KNOWLEDGE_ENGINE_SOURCE)) {
      const engineTarget = path.join(binDir, 'knowledge-engine.js');
      fs.copyFileSync(KNOWLEDGE_ENGINE_SOURCE, engineTarget);
      fs.chmodSync(engineTarget, 0o755);
      success(`知识引擎已写入: .aisdd/bin/knowledge-engine.js`);
    } else {
      warn(`知识引擎源文件不存在，跳过: ${KNOWLEDGE_ENGINE_SOURCE}`);
    }

    if (fs.existsSync(IMPLEMENTATION_MAP_CHECK_SOURCE)) {
      const checkerTarget = path.join(binDir, 'implementation-map-check.js');
      fs.copyFileSync(IMPLEMENTATION_MAP_CHECK_SOURCE, checkerTarget);
      fs.chmodSync(checkerTarget, 0o755);
      success(`实现映射校验器已写入: .aisdd/bin/implementation-map-check.js`);
    } else {
      warn(`实现映射校验器源文件不存在，跳过: ${IMPLEMENTATION_MAP_CHECK_SOURCE}`);
    }

    // 3. 复制规范文档到 .aisdd/rules/
    bold('\n📋 初始化规范文件...');
    let copiedCount = 0;
    if (fs.existsSync(SPECIFICATION_SOURCE_DIR)) {
      for (const meta of SPECIFICATION_META) {
        const srcFile = path.join(SPECIFICATION_SOURCE_DIR, meta.file);
        const destFile = path.join(rulesDir, meta.file);
        if (fs.existsSync(srcFile)) {
          fs.copyFileSync(srcFile, destFile);
          success(`  ${meta.file} → .aisdd/rules/`);
          copiedCount++;
        } else {
          warn(`  源文件不存在，跳过: ${meta.file}`);
        }
      }
      info(`📦 共计 ${copiedCount} 个规范文件已写入 .aisdd/rules/`);
    } else {
      warn(`规范源目录不存在: ${SPECIFICATION_SOURCE_DIR}，跳过规范复制`);
    }

    // 3.5 复制全部 skills 到 .qoder/skills/
    bold('\n📦 复制 Skills 到 .qoder/skills/...');
    const qoderSkillsDir = path.join(targetRoot, '.qoder', 'skills');
    if (!fs.existsSync(path.join(targetRoot, '.qoder'))) {
      fs.mkdirSync(path.join(targetRoot, '.qoder'), { recursive: true });
    }
    if (!fs.existsSync(qoderSkillsDir)) {
      fs.mkdirSync(qoderSkillsDir, { recursive: true });
    }
    let skillCopiedCount = 0;
    if (fs.existsSync(SKILLS_SOURCE_DIR)) {
      const skillDirs = fs.readdirSync(SKILLS_SOURCE_DIR, { withFileTypes: true })
        .filter(d => d.isDirectory());
      for (const skillDir of skillDirs) {
        const srcSkillPath = path.join(SKILLS_SOURCE_DIR, skillDir.name);
        const destSkillPath = path.join(qoderSkillsDir, skillDir.name);
        copyRecursive(srcSkillPath, destSkillPath, { force: true });
        skillCopiedCount++;
      }
      success(`  ${skillCopiedCount} 个 skill 已复制到 .qoder/skills/`);
    } else {
      warn(`Skills 源目录不存在: ${SKILLS_SOURCE_DIR}，跳过`);
    }

    // 4. 生成 .aisdd/INDEX.md 全局索引
    bold('\n🗂️  生成全局文档索引...');
    const indexContent = generateIndexMd();
    fs.writeFileSync(indexPath, indexContent, 'utf-8');
    success(`全局索引已生成: .aisdd/INDEX.md`);

    // 5. 生成 .aisdd/knowledges/INDEX.md 知识库子索引
    const now = new Date().toISOString();
    const knowledgeIndexContent = `# 知识库索引

## 版本信息
- **版本**: 1.0
- **创建时间**: ${now}
- **最后更新**: ${now}

## 全局上下文
- **语言**: null
- **框架**: null
- **领域术语**: []

## 文档列表
[]

## 代码块列表
[]
`;
    fs.writeFileSync(knowledgeIndexPath, knowledgeIndexContent, 'utf-8');
    success(`知识库子索引已生成: .aisdd/knowledges/INDEX.md`);
  } else {
    info(`[模拟] 将创建目录: ${aisddDir}（含 rules/、knowledges/、workspaces/）`);
    info(`[模拟] 将写入配置: ${configPath}`);
    info(`内容预览:\n${JSON.stringify(config, null, 2)}`);
    info(`[模拟] 将复制 ${SPECIFICATION_META.length} 个规范文件到 .aisdd/rules/`);
    info(`[模拟] 将复制全部 skills 到 .qoder/skills/`);
    info(`[模拟] 将生成 .aisdd/INDEX.md 全局索引`);
    info(`[模拟] 将生成 .aisdd/knowledges/INDEX.md 知识库子索引`);
    info(`[模拟] 将写入 .aisdd/bin/knowledge-engine.js`);
  }

  success('\n初始化完成！✨');
  info('提示: 使用 ai-sdd status 查看安装状态，ai-sdd update 更新 skills');
  log('');
  log(`${COLORS.bold}📋 产物清单:${COLORS.reset}`);
  log(`  ${COLORS.dim}.aisdd/INDEX.md            ← 全局文档索引入口⭐${COLORS.reset}`);
  log(`  ${COLORS.dim}.aisdd/rules/*.md          ← ${SPECIFICATION_META.length} 个规范文件${COLORS.reset}`);
  log(`  ${COLORS.dim}.qoder/skills/             ← 全部 skills 副本${COLORS.reset}`);
  log(`  ${COLORS.dim}.aisdd/config.json         ← 项目配置${COLORS.reset}`);
  log(`  ${COLORS.dim}.aisdd/knowledges/INDEX.md← 知识库子索引${COLORS.reset}`);
  log(`  ${COLORS.dim}.aisdd/bin/knowledge-engine.js ← 知识证据、校验与影响分析${COLORS.reset}`);
  log(`  ${COLORS.dim}.aisdd/workspaces/         ← 临时工作区${COLORS.reset}`);
  log('');
  log(`${COLORS.bold}📋 后续步骤:${COLORS.reset}`);
  log(`  1. 在 AI 助手中执行 ${COLORS.cyan}constitution${COLORS.reset} skill，生成项目宪法`);
  log(`     ${COLORS.dim}→ 宪法将约束所有后续 AI 设计和开发工作${COLORS.reset}`);
  log(`  2. 执行 ${COLORS.cyan}knowledge-init${COLORS.reset} skill，构建项目知识库`);
  log(`  3. 开始开发！执行 ${COLORS.cyan}prd-generate${COLORS.reset} 描述你的需求`);
  log('');
  log(`  ${COLORS.dim}宪法文件路径: .aisdd/Constitution.md${COLORS.reset}`);
}

/**
 * cmd: status — 查看安装状态
 */
function cmdStatus(args) {
  const targetRoot = path.resolve(args.targetDir || '.');

  if (!fs.existsSync(targetRoot)) {
    error(`目标目录不存在: ${targetRoot}`);
    process.exit(1);
  }

  bold('\n📊 AI Pipeline Skill 安装状态\n');
  info(`目标项目: ${targetRoot}`);

  // 检查 .aisdd/ 目录及配置文件
  const aisddDir = path.join(targetRoot, '.aisdd');
  const configPath = path.join(aisddDir, 'config.json');
  if (fs.existsSync(configPath)) {
    try {
      const config = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
      success(`找到配置文件: .aisdd/config.json (初始化于 ${config.initializedAt})`);
    } catch (_) {
      warn('.aisdd/config.json 存在但格式异常');
    }
  } else if (fs.existsSync(aisddDir)) {
    warn('.aisdd/ 目录已存在，但缺少 config.json（可通过 ai-sdd init 重新初始化）');
  } else {
    info('未找到 .aisdd/ 目录（可通过 ai-sdd init 初始化）');
  }

  const allSkills = listSkills();

  divider();

  for (const targetName of args.targets) {
    if (!Object.prototype.hasOwnProperty.call(TARGET_DIRS, targetName)) continue;

    const targetPath = path.join(targetRoot, TARGET_DIRS[targetName]);
    const relTarget = TARGET_DIRS[targetName];

    bold(`\n${TARGET_LABELS[targetName]} (${relTarget})`);

    if (!fs.existsSync(targetPath)) {
      warn(`  目录不存在 — 未安装`);
      continue;
    }

    const installedDirs = fs.readdirSync(targetPath, { withFileTypes: true })
      .filter(d => d.isDirectory())
      .map(d => d.name);

    if (installedDirs.length === 0) {
      warn(`  目录为空 — 未安装`);
      continue;
    }

    let installedCount = 0;
    let missingCount = 0;

    for (const skill of allSkills) {
      const isInstalled = installedDirs.includes(skill.name);
      if (isInstalled) {
        log(`  ${COLORS.green}✔${COLORS.reset} ${skill.name}`, 'dim');
        installedCount++;
      } else {
        log(`  ${COLORS.red}✘${COLORS.reset} ${skill.name} (未安装)`, 'dim');
        missingCount++;
      }
    }

    // 检查是否有额外的（不在源中的）目录
    const extraDirs = installedDirs.filter(d => !allSkills.find(s => s.name === d));
    if (extraDirs.length > 0) {
      for (const extra of extraDirs) {
        log(`  ${COLORS.yellow}?${COLORS.reset} ${extra} (额外)`, 'dim');
      }
    }

    info(`  小计: ${installedCount} 已安装, ${missingCount} 未安装` +
      (extraDirs.length > 0 ? `, ${extraDirs.length} 额外` : ''));
  }

  divider('═');
  info('提示: ai-sdd install   安装缺失的 skills');
  info('      ai-sdd update    更新到最新版本');
  info('      ai-sdd init      重新初始化');
}

/**
 * cmd: update — 更新已安装的 skills
 */
function cmdUpdate(args) {
  bold('\n🔄 更新 AI Pipeline Skills\n');
  args.force = true; // update 就是 force install
  cmdInstall(args);
}

// ============================================================
// 主入口
// ============================================================

function main() {
  const args = parseArgs(process.argv);

  // version 优先处理
  if (args.version) {
    console.log(`ai-sdd v${CLI_VERSION}`);
    return;
  }

  // help 优先处理
  if (args.help) {
    showHelp(args.command);
    return;
  }

  switch (args.command) {
    case 'install':
    case 'add':
      cmdInstall(args);
      break;
    case 'uninstall':
    case 'remove':
    case 'rm':
      cmdUninstall(args);
      break;
    case 'list':
    case 'ls':
      cmdList();
      break;
    case 'init':
    case 'setup':
      cmdInit(args);
      break;
    case 'status':
    case 'check':
      cmdStatus(args);
      break;
    case 'update':
    case 'upgrade':
      cmdUpdate(args);
      break;
    default:
      error(`未知命令: ${args.command}`);
      info('运行 ai-sdd -h 查看帮助');
      process.exit(1);
  }
}

main();
