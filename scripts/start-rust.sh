#!/usr/bin/env bash
# Winter OS Rust 实验版独立启动脚本（RUST-000）。
# 与 V1 严格隔离，安全边界不依赖目录名称猜测：
# - 只读取实验专属环境变量 WINTER_RUST_HOST / WINTER_RUST_PORT /
#   WINTER_RUST_DATA_DIR，绝不继承 V1 的 WINTER_* 配置。
# - 强制仅监听 127.0.0.1；端口须为 1-65535 整数。
# - 默认数据根目录 ~/.local/share/winter-os-rust/。
# - 自定义数据路径：目录不存在或为空时初始化并写入实验标记
#   .winter-rust-experiment；已存在且非空但无标记的目录一律拒绝
#   （视为可能的已有用户数据，含独立克隆/worktree/自定义 V1 路径）。
# - 检查数据根及内部已知路径（SQLite、uploads/pdfs、pdf、备份文件）
#   的符号链接，指向根目录外一律拒绝。
# - 保留与 V1 候选目录的重叠检查作为额外保护。
# - 无法确认隔离安全时拒绝启动；扩展缺失时明确报错。
# 用法：scripts/start-rust.sh [--check]
#   --check 只读校验：不安装依赖、不创建目录或标记、不启动服务。
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."
root=$PWD

check_only=0
for arg in "$@"; do
    case "$arg" in
        --check) check_only=1 ;;
        *) echo "用法: $0 [--check]" >&2; exit 2 ;;
    esac
done

command -v python3 >/dev/null || { echo "请安装 python3 和 python3-venv" >&2; exit 1; }
py=backend/.venv/bin/python
if [[ ! -x $py ]]; then
    if ((check_only)); then
        py=python3
    else
        python3 -m venv backend/.venv
    fi
fi
if ((!check_only)) && ! "$py" -c 'import fastapi, uvicorn, pydantic' 2>/dev/null; then
    "$py" -m pip install -r backend/requirements.txt
fi

host=${WINTER_RUST_HOST:-127.0.0.1}
port=${WINTER_RUST_PORT:-8766}
data_dir=${WINTER_RUST_DATA_DIR:-$HOME/.local/share/winter-os-rust}

if [[ $host != "127.0.0.1" && $host != "localhost" && $host != "::1" ]]; then
    echo "错误：实验版强制仅监听回环地址，拒绝 WINTER_RUST_HOST=$host" >&2
    exit 1
fi
host=127.0.0.1
if ! [[ $port =~ ^[0-9]+$ ]] || ((10#$port < 1 || 10#$port > 65535)); then
    echo "错误：WINTER_RUST_PORT 须为 1-65535 的整数，当前值：$port" >&2
    exit 1
fi
port=$((10#$port))  # 规范化前导零，避免八进制解释

# 数据隔离校验（只读部分在 --check 下同样执行，不写任何文件）。
if ! resolved_dir=$("$py" - "$root" "$data_dir" "$check_only" <<'PYEOF'
import os
import sys
from pathlib import Path

MARKER_CONTENT = "winter-os rust experiment data root\n"
try:
    root = Path(sys.argv[1]).resolve()
    raw = Path(sys.argv[2]).expanduser()
    if not raw.is_absolute():
        raw = root / raw
    check_only = sys.argv[3] == "1"

    def refuse(message):
        print(f"错误：{message}，拒绝启动。", file=sys.stderr)
        sys.exit(1)

    # 数据根自身不得是符号链接（resolve() 会掩盖它，须先检查）。
    if raw.is_symlink():
        refuse(f"实验数据根目录 {raw} 自身是符号链接")
    experiment = raw.resolve()
    marker = experiment / ".winter-rust-experiment"

    def valid_marker():
        return (
            marker.is_file()
            and not marker.is_symlink()
            and marker.read_text(encoding="utf-8") == MARKER_CONTENT
        )

    # 默认与自定义路径同一身份检查：非空且无有效标记一律拒绝。
    if experiment.is_dir() and any(experiment.iterdir()) and not valid_marker():
        refuse(
            f"实验数据目录 {experiment} 已存在且非空但无有效实验标记，"
            "无法确认其不是已有用户数据"
        )
    if marker.exists() and not valid_marker():
        refuse(f"实验标记 {marker} 无效（须为内容正确的普通文件）")
except SystemExit:
    raise
except Exception as exc:  # 检查异常时拒绝启动，绝不放行
    print(f"错误：数据目录检查失败（{exc}），拒绝启动。", file=sys.stderr)
    sys.exit(1)

# 内部符号链接：根内任何链接指向根外都拒绝（含 SQLite/PDF/备份路径）。
if experiment.is_dir():
    for dirpath, dirnames, filenames in os.walk(experiment):
        for name in dirnames + filenames:
            path = Path(dirpath) / name
            if path.is_symlink():
                target = path.resolve()
                if target != experiment and experiment not in target.parents:
                    refuse(f"实验目录内符号链接 {path} 指向根目录外 {target}")

# 额外保护：与 V1 候选目录重叠检查（名称猜测仅作附加防线）。
v1_candidates = [root / "data"]
share = Path.home() / ".local" / "share"
if share.is_dir():
    for entry in share.glob("winter-os*"):
        if entry.name != "winter-os-rust":
            v1_candidates.append(entry)
inherited = os.environ.get("WINTER_DATA_DIR")
if inherited:
    v1_candidates.append(Path(inherited).expanduser())

def overlaps(a, b):
    return a == b or a in b.parents or b in a.parents

for candidate in v1_candidates:
    resolved = candidate.resolve() if candidate.is_absolute() else (root / candidate).resolve()
    if overlaps(experiment, resolved):
        refuse(f"实验数据目录 {experiment} 与 V1 数据目录 {resolved} 相同或重叠")

if not check_only:
    experiment.mkdir(parents=True, exist_ok=True)
    if not valid_marker():
        marker.write_text(MARKER_CONTENT, encoding="utf-8")
print(experiment)
PYEOF
); then
    exit 1
fi
data_dir=$resolved_dir

# Rust 扩展缺失时明确报错，禁止静默降级。
if ! "$py" -c 'import winter_rust' 2>/dev/null; then
    echo "错误：Rust 扩展 winter_rust 未构建，实验版拒绝启动。" >&2
    echo "构建方法：backend/.venv/bin/pip install maturin && VIRTUAL_ENV=$root/backend/.venv backend/.venv/bin/maturin develop --locked --manifest-path rust/winter-rust/Cargo.toml" >&2
    exit 1
fi
"$py" -c 'import winter_rust; print("winter_rust bridge:", winter_rust.bridge_info(), winter_rust.add(2, 3))'

# 端口占用预检（实际绑定失败在启动阶段再次处理）。
if "$py" - "$host" "$port" <<'PYEOF'
import socket, sys
sock = socket.socket()
try:
    sock.bind((sys.argv[1], int(sys.argv[2])))
except OSError:
    sys.exit(0)
else:
    sock.close()
    sys.exit(1)
PYEOF
then
    echo "错误：端口 $port 已被占用，实验版拒绝启动（可设置 WINTER_RUST_PORT 更换）。" >&2
    exit 1
fi

echo "实验隔离校验通过：http://$host:$port 数据目录 $data_dir"
if ((check_only)); then
    echo "check-only：只读校验完成，未创建目录、未安装依赖、未启动服务。"
    exit 0
fi

if [[ ! -f frontend/dist/index.html ]]; then
    command -v npm >/dev/null || { echo "错误：frontend/dist 不存在且未找到 npm，无法构建前端。" >&2; exit 1; }
    echo "frontend/dist 不存在，正在构建前端……"
    (
        cd frontend
        if [[ ! -d node_modules ]]; then
            if [[ -f package-lock.json ]]; then npm ci; else npm install; fi
        fi
        npm run build
    )
fi

export WINTER_HOST=$host
export WINTER_PORT=$port
export WINTER_DATA_DIR=$data_dir
echo "正在启动 Winter OS Rust 实验版 http://$host:$port（数据目录 $data_dir）……"
"$py" -m uvicorn backend.app.main:app --host "$host" --port "$port" &
server_pid=$!
trap 'kill -TERM "$server_pid" 2>/dev/null || true' INT TERM

# 等待健康检查通过才宣称启动成功；进程提前退出则报告绑定/启动失败。
started=0
for _ in $(seq 1 50); do
    if ! kill -0 "$server_pid" 2>/dev/null; then
        status=1
        wait "$server_pid" || status=$?
        [[ $status -ne 0 ]] || status=1
        echo "错误：实验版服务启动失败（退出码 $status），可能为端口绑定失败。" >&2
        exit "$status"
    fi
    if "$py" - "$host" "$port" <<'PYEOF' 2>/dev/null
import sys, urllib.request
urllib.request.urlopen(f"http://{sys.argv[1]}:{sys.argv[2]}/api/v1/health", timeout=1)
PYEOF
    then
        started=1
        break
    fi
    sleep 0.2
done
if ((started)) && ! kill -0 "$server_pid" 2>/dev/null; then
    echo "错误：健康检查通过后服务进程已退出，启动确认无效。" >&2
    exit 1
fi
if ((!started)); then
    kill -TERM "$server_pid" 2>/dev/null || true
    echo "错误：实验版服务未能在预期时间内通过健康检查，已停止。" >&2
    exit 1
fi
echo "Winter OS Rust 实验版已启动：http://$host:$port（数据目录 $data_dir，与 V1 隔离）"
wait "$server_pid"
