import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DIST = ROOT / "frontend/dist"
HOST = os.getenv("WINTER_HOST", "127.0.0.1")
PORT = int(os.getenv("WINTER_PORT", "8000"))


def data_dir():
    return Path(os.getenv("WINTER_DATA_DIR") or ROOT / "data")
