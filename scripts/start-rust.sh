#!/usr/bin/env bash
# Winter OS Rust 实验版独立启动脚本（RUST-000）。
# 与 V1 严格隔离：端口 8766、仅监听 127.0.0.1、
# 数据目录 ~/.local/share/winter-os-rust/，不触碰 V1 用户数据。
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."

command -v python3 >/dev/null || { echo "请安装 python3 和 python3-venv" >&2; exit 1; }
py=backend/.venv/bin/python
[[ -x $py ]] || python3 -m venv backend/.venv
if ! "$py" -c 'import fastapi, uvicorn, pydantic' 2>/dev/null; then
    "$py" -m pip install -r backend/requirements.txt
fi

# Rust 扩展缺失时明确报错，禁止静默降级。
if ! "$py" -c 'import winter_rust' 2>/dev/null; then
    echo "错误：Rust 扩展 winter_rust 未构建，实验版拒绝启动。" >&2
    echo "构建方法：$py -m pip install maturin && $py -m maturin develop --manifest-path rust/winter-rust/Cargo.toml" >&2
    exit 1
fi
"$py" -c 'import winter_rust; print("winter_rust bridge:", winter_rust.bridge_info(), winter_rust.add(2, 3))'

export WINTER_HOST="${WINTER_HOST:-127.0.0.1}"
export WINTER_PORT="${WINTER_PORT:-8766}"
export WINTER_DATA_DIR="${WINTER_DATA_DIR:-$HOME/.local/share/winter-os-rust}"
mkdir -p "$WINTER_DATA_DIR"

if "$py" - "$WINTER_HOST" "$WINTER_PORT" <<'PYEOF'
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
    echo "错误：端口 $WINTER_PORT 已被占用，实验版拒绝启动（可设置 WINTER_PORT 更换）。" >&2
    exit 1
fi

echo "Winter OS Rust 实验版 http://$WINTER_HOST:$WINTER_PORT"
echo "实验数据目录：$WINTER_DATA_DIR（与 V1 隔离）"
exec "$py" -m uvicorn backend.app.main:app --host "$WINTER_HOST" --port "$WINTER_PORT"
