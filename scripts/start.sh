#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."
dev=0
build=0
for arg in "$@"; do
    case "$arg" in
        --dev) dev=1 ;;
        --build) build=1 ;;
        *) echo "用法: $0 [--dev] [--build]" >&2; exit 2 ;;
    esac
done
command -v python3 >/dev/null || { echo "请安装 python3 和 python3-venv" >&2; exit 1; }
py=backend/.venv/bin/python
stamp=backend/.venv/.requirements
req=backend/requirements.txt
[[ -x $py ]] || python3 -m venv backend/.venv
if ! cmp -s "$req" "$stamp" || ! "$py" -c 'import fastapi, uvicorn, pydantic, pytest, httpx' 2>/dev/null; then
    "$py" -m pip install -r "$req"
    cp "$req" "$stamp"
fi
if [[ -f frontend/package.json ]]; then
    if ((dev || build)) || [[ ! -f frontend/dist/index.html ]]; then
        command -v npm >/dev/null || { echo "请先安装 npm" >&2; exit 1; }
        (
            cd frontend
            if [[ ! -d node_modules || package.json -nt node_modules || package-lock.json -nt node_modules ]]; then
                if [[ -f package-lock.json ]]; then npm ci; else npm install; fi
            fi
            if ((build || !dev)); then npm run build; fi
        )
    fi
elif ((dev)); then
    echo "联调需要 frontend/package.json，当前可用默认模式启动后端。" >&2
    exit 1
fi
export WINTER_DATA_DIR="${WINTER_DATA_DIR:-$PWD/data}"
mkdir -p "$WINTER_DATA_DIR"
host=${WINTER_HOST:-127.0.0.1}
export WINTER_PORT="${WINTER_PORT:-8000}"
echo "Winter OS http://$host:$WINTER_PORT"
echo "私网示例 tailscale serve --bg http://127.0.0.1:$WINTER_PORT"
server=("$py" -m uvicorn backend.app.main:app --host "$host" --port "$WINTER_PORT")
if ((!dev)); then exec "${server[@]}"; fi

echo "Vite http://127.0.0.1:5173"
children=()
cleanup() {
    trap - EXIT INT TERM
    for pid in "${children[@]}"; do
        kill -TERM -- "-$pid" 2>/dev/null || true
    done
    wait || true
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
setsid "${server[@]}" --reload --reload-dir backend/app &
children+=("$!")
setsid npm --prefix frontend run dev &
children+=("$!")
wait -n
