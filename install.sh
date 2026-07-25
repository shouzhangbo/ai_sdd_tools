#!/bin/bash
# ============================================================
# ai-sdd 全局命令安装脚本 (macOS)
#
# 用法:
#   ./install.sh              # 安装到 ~/.local/bin（推荐）
#   ./install.sh --uninstall  # 卸载全局命令
#   ./install.sh --check      # 仅检查安装状态，不做修改
#
# 功能:
#   将 ai-sdd 包装脚本以 shim 形式写入 PATH 目录，使其可在任意目录执行。
# ============================================================

set -euo pipefail

# ---- 颜色 ----
GREEN='\033[0;32m'
YELLOW='\033[0;33m'
RED='\033[0;31m'
CYAN='\033[0;36m'
BOLD='\033[1m'
RESET='\033[0m'

ok()   { printf "${GREEN}✔${RESET} %s\n" "$1"; }
info() { printf "${CYAN}ℹ${RESET} %s\n" "$1"; }
warn() { printf "${YELLOW}⚠${RESET} %s\n" "$1"; }
err()  { printf "${RED}✘${RESET} %s\n" "$1"; }
hdr()  { printf "\n${BOLD}%s${RESET}\n" "$1"; }

# ---- 定位项目根目录（即本脚本所在目录） ----
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
WRAPPER="$SCRIPT_DIR/ai-sdd"
INSTALL_JS="$SCRIPT_DIR/sdd-install.js"

# ---- 解析参数 ----
ACTION="install"
for arg in "$@"; do
  case "$arg" in
    --uninstall|-u) ACTION="uninstall" ;;
    --check|-c)     ACTION="check" ;;
    -h|--help)
      sed -n '2,15p' "$0"
      exit 0
      ;;
    *) err "未知参数: $arg"; exit 1 ;;
  esac
done

# ---- 前置校验 ----
hdr "🔍 环境检查"

if [ ! -f "$WRAPPER" ]; then
  err "未找到 ai-sdd 包装脚本: $WRAPPER"
  exit 1
fi
ok "包装脚本存在: $WRAPPER"

if [ ! -f "$INSTALL_JS" ]; then
  err "未找到 sdd-install.js: $INSTALL_JS"
  exit 1
fi
ok "Node 入口存在: $INSTALL_JS"

if ! command -v node >/dev/null 2>&1; then
  err "未检测到 node，请先安装 Node.js (https://nodejs.org)"
  exit 1
fi
ok "Node 可用: $(command -v node) ($(node -v))"

# ---- 选择安装目录 ----
# 优先级：~/.local/bin（用户级且已默认在 PATH）> ~/bin > /usr/local/bin > /opt/homebrew/bin
pick_install_dir() {
  local candidate
  for candidate in "$HOME/.local/bin" "$HOME/bin" "/usr/local/bin" "/opt/homebrew/bin"; do
    if [ -d "$candidate" ] && [ -w "$candidate" ]; then
      # 必须已存在于 PATH，否则不选（避免静默修改 shell 配置）
      case ":$PATH:" in
        *":$candidate:"*) echo "$candidate"; return 0 ;;
      esac
    fi
  done

  # 兜底：创建 ~/.local/bin 并提示加入 PATH
  local fallback="$HOME/.local/bin"
  mkdir -p "$fallback"
  echo "$fallback"
}

INSTALL_DIR="$(pick_install_dir)"
LINK_PATH="$INSTALL_DIR/ai-sdd"

# ---- 执行 ----
case "$ACTION" in
  uninstall)
    hdr "🗑️  卸载 ai-sdd 全局命令"
    if [ -L "$LINK_PATH" ] || [ -f "$LINK_PATH" ]; then
      rm -f "$LINK_PATH"
      ok "已移除: $LINK_PATH"
    else
      info "未发现链接: $LINK_PATH，无需卸载"
    fi
    info "源文件未被修改: $WRAPPER"
    ;;

  check)
    hdr "📋 安装状态检查"
    if [ -L "$LINK_PATH" ]; then
      TARGET="$(readlink "$LINK_PATH")"
      ok "已链接: $LINK_PATH -> $TARGET"
    elif [ -f "$LINK_PATH" ]; then
      if grep -q "exec bash \"$WRAPPER\"" "$LINK_PATH" 2>/dev/null; then
        ok "shim 已安装: $LINK_PATH (调用 $WRAPPER)"
      else
        warn "$LINK_PATH 存在但不是本脚本生成的 shim"
      fi
    else
      warn "未安装: $LINK_PATH"
    fi
    if command -v ai-sdd >/dev/null 2>&1; then
      ok "命令可用: $(command -v ai-sdd)"
      ai-sdd -V 2>/dev/null || true
    else
      warn "当前 shell 中 ai-sdd 命令不可用（可能需要重新打开终端或 source rc 文件）"
    fi
    ;;

  install)
    hdr "📦 安装 ai-sdd 全局命令"
    info "安装目录: $INSTALL_DIR"

    # 若目标已存在
    if [ -L "$LINK_PATH" ]; then
      warn "发现旧的符号链接，将被替换: $LINK_PATH"
      rm -f "$LINK_PATH"
    elif [ -e "$LINK_PATH" ]; then
      if [ -f "$LINK_PATH" ] && grep -q "exec bash \"$WRAPPER\"" "$LINK_PATH" 2>/dev/null; then
        info "检测到旧版 shim，将被覆盖"
      else
        err "$LINK_PATH 已存在且不是本脚本生成的 shim，请手动处理后再试"
        exit 1
      fi
    fi

    # 注意：不能直接创建指向原包装脚本的符号链接。
    # 原包装脚本通过 BASH_SOURCE[0] 解析自身目录，符号链接场景下会拿到
    # PATH 目录的路径，导致找不到 sdd-install.js。因此改为写入一个 shim 脚本，
    # 由它按绝对路径调用真正的包装脚本。
    cat > "$LINK_PATH" <<EOF
#!/bin/bash
# Auto-generated shim. Do not edit by hand.
# Resolves to the real ai-sdd wrapper located at:
#   $WRAPPER
exec bash "$WRAPPER" "\$@"
EOF
    chmod +x "$LINK_PATH"
    ok "已生成 shim: $LINK_PATH (调用真实包装脚本 $WRAPPER)"

    # 确保源文件可执行
    if [ ! -x "$WRAPPER" ]; then
      chmod +x "$WRAPPER"
      ok "已添加可执行权限: $WRAPPER"
    fi

    # ---- 验证 ----
    hdr "🧪 安装验证"

    if [ ! -x "$LINK_PATH" ]; then
      err "shim 不可执行: $LINK_PATH"
      exit 1
    fi
    ok "shim 可执行"

    if ! command -v ai-sdd >/dev/null 2>&1; then
      err "ai-sdd 命令不在 PATH 中（安装目录 $INSTALL_DIR 未生效）"
      info "请执行: hash -r  或重新打开终端"
      exit 1
    fi
    RESOLVED="$(command -v ai-sdd)"
    if [ "$RESOLVED" != "$LINK_PATH" ]; then
      warn "PATH 中存在其他 ai-sdd: $RESOLVED (期望 $LINK_PATH)"
      warn "建议从 PATH 中移除旧版本，或调整 PATH 顺序"
    else
      ok "PATH 解析正确: $RESOLVED"
    fi

    # 测试版本输出
    if VERSION_OUTPUT="$(ai-sdd -V 2>&1)"; then
      ok "版本输出: $VERSION_OUTPUT"
    else
      err "ai-sdd -V 执行失败"
      echo "$VERSION_OUTPUT"
      exit 1
    fi

    # 测试帮助输出（额外冒烟测试）
    if HELP_OUTPUT="$(ai-sdd -h 2>&1 | head -n 5)"; then
      ok "帮助输出首 5 行:"
      echo "$HELP_OUTPUT" | sed 's/^/    /'
    fi

    # 测试 list 子命令（确认 sdd-install.js 可被正常加载）
    if LIST_OUTPUT="$(ai-sdd list 2>&1 | head -n 5)"; then
      ok "list 子命令输出首 5 行:"
      echo "$LIST_OUTPUT" | sed 's/^/    /'
    fi

    # 在其他目录执行一次，确认全局生效
    hdr "🌐 全局可用性测试"
    TMP_TEST_DIR="$(mktemp -d)"
    set +e
    GLOBAL_VERSION="$(cd "$TMP_TEST_DIR" && ai-sdd -V 2>&1)"
    GLOBAL_STATUS=$?
    set -e
    if [ "$GLOBAL_STATUS" -eq 0 ]; then
      ok "在临时目录 $TMP_TEST_DIR 中执行成功: $GLOBAL_VERSION"
    else
      err "在临时目录执行失败 (exit=$GLOBAL_STATUS): $GLOBAL_VERSION"
      rm -rf "$TMP_TEST_DIR"
      exit 1
    fi
    rm -rf "$TMP_TEST_DIR"

    hdr "✨ 安装成功"
    info "现在可以在任意目录使用 ai-sdd 命令"
    info "示例:"
    info "  ai-sdd init [项目路径]    # 初始化项目"
    info "  ai-sdd list               # 查看可用 skills"
    info "  ai-sdd status [项目路径]  # 查看安装状态"
    info ""
    info "如需卸载: ./install.sh --uninstall"
    ;;
esac