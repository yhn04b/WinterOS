#!/usr/bin/env bash
# Winter OS Rust 实验版独立启动脚本（RUST-000）。
# 与 V1 严格隔离：
# - 只读取实验专属环境变量 WINTER_RUST_HOST / WINTER_RUST_PORT /
#   WINTER_RUST_DATA_DIR，绝不继承 V1 的 WINTER_HOST / WINTER_PORT /
#   WINTER_DATA_DIR（脚本内部显式覆盖后才传给后端进程）。
# - 默认且强制仅监听 127.0.0.1（非回环地址直接拒绝）。
# - 默认端口 8766，默认数据目录 ~/.local/share/winter-os-rust/。
# - 启动前校验数据目录真实路径（解析符号链接）与 V1 数据目录
#   不相同、不重叠；无法确认隔离时拒绝启动。
# 用法：scripts/start-rust.sh [--check]
#   --check 仅执行隔离与环境校验后退出，不启动服务（供测试使用）。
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
[[ -x $py ]] || python3 -m venv backend/.venv
if ! "$py" -c 'import fastapi, uvicorn, pydantic' 2>/dev/null; then
    "$py" -m pip install -r backend/requirements.txt
fi

# 实验专属配置；V1 环境变量一律忽略。
host=${WINTER_RUST_HOST:-127.0.0.1}
port=${WINTER_RUST_PORT:-8766}
data_dir=${WINTER_RUST_DATA_DIR:-$HOME/.local/share/winter-os-rust}

if [[ $host != "127.0.0.1" && $host != "localhost" && $host != "::1" ]]; then
    echo "错误：实验版强制仅监听回环地址，拒绝 WINTER_RUST_HOST=$host" >&2
    exit 1
fi
host=127.0.0.1

# 校验数据目录真实路径与 V1 目录不重叠（含符号链接解析）。
# V1 候选目录：仓库 data/、~/.local/share/winter-os*（实验目录本身除外）、
# 以及当前环境中 V1 的 WINTER_DATA_DIR（仅用于比对，绝不使用其值启动）。
if ! "$py" - "$root" "$data_dir" <<'PYEOF'
import os
import sys
from pathlib import Path

root = Path(sys.argv[1]).resolve()
raw = Path(sys.argv[2]).expanduser()
if not raw.is_absolute():
    raw = root / raw
# resolve() 解析已存在的符号链接组件；目录尚不存在时解析父链。
experiment = raw.resolve()

v1_candidates = [root / "data"]
share = Path.home() / ".local" / "share"
if share.is_dir():
    for entry in share.glob("winter-os*"):
        if entry.name != "winter-os-rust":
            v1_candidates.append(entry)
inherited = os.environ.get("WINTER_DATA_DIR")
if inherited:
    v1_candidates.append(Path(inherited).expanduser())

def overlaps(a: Path, b: Path) -> bool:
    return a == b or a in b.parents or b in a.parents

for candidate in v1_candidates:
    resolved = candidate.resolve() if candidate.is_absolute() else (root / candidate).resolve()
    if overlaps(experiment, resolved):
        print(
            f"错误：实验数据目录 {experiment} 与 V1 数据目录 {resolved} "
            "相同或重叠，拒绝启动。",
            file=sys.stderr,
        )
        sys.exit(1)
print(experiment)
PYEOF
then
    exit 1
fi
data_dir=$("$py" -c 'import sys; from pathlib import Path; print(Path(sys.argv[1]).expanduser().resolve())' "$data_dir")
mkdir -p "$data_dir"

# Rust 扩展缺失时明确报错，禁止静默降级。
if ! "$py" -c 'import winter_rust' 2>/dev/null; then
    echo "错误：Rust 扩展 winter_rust 未构建，实验版拒绝启动。" >&2
    echo "构建方法：$py -m pip install maturin && VIRTUAL_ENV=$root/backend/.venv $py -m maturin develop --locked --manifest-path rust/winter-rust/Cargo.toml" >&2
    exit 1
fi
"$py" -c 'import winter_rust; print("winter_rust bridge:", winter_rust.bridge_info(), winter_rust.add(2, 3))'

# 端口占用检查。
if "$py" - "$host" "$port" <<'PYEOF'
import socket, sys
sock = socket.socket()
try:
    sock.bind((sys.argv[1], int(sys.argv[2])))
except OSError:
    sys.exit(0)  # occupied
else:
    sock.close()
    sys.exit(1)  # free
PYEOF
then
    echo "错误：端口 $port 已被占用，实验版拒绝启动（可设置 WINTER_RUST_PORT 更换）。" >&2
    exit 1
fi

echo "实验隔离校验通过：http://$host:$port 数据目录 $data_dir"
if ((check_only)); then
    echo "check-only：校验完成，未启动服务。"
    exit 0
fi

# 前端构建产物缺失时先构建（不修改前端源码）。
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

# 显式覆盖 V1 变量后才传给后端，杜绝继承污染。
export WINTER_HOST=$host
export WINTER_PORT=$port
export WINTER_DATA_DIR=$data_dir
echo "Winter OS Rust 实验版 http://$host:$port"
echo "实验数据目录：$data_dir（与 V1 隔离）"
exec "$py" -m uvicorn backend.app.main:app --host "$host" --port "$port"
