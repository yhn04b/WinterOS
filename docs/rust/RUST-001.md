# RUST-001 · 文件哈希与完整性校验 Rust 迁移

## 原 Python 实现及调用链

- `backend/app/backup.py:digest(path)`：`hashlib.file_digest(stream, "sha256")`。
  调用方：`export()` 生成备份 manifest 的逐文件哈希；
  `extract()` 校验解包文件与 manifest 哈希一致（损坏即 `ValueError`）。
- `backend/app/backup.py:process()`：对上传备份流做 SHA-256，
  与用户确认的 `sha256` 比对后才允许 restore。

## Rust 实现及接入

- Rust：`sha2` crate（成熟实现，不自研密码学），128 KiB 流式缓冲，
  内存有界；`winter_rust.sha256_file(path)` 计算时释放 GIL；
  `winter_rust.Sha256Hasher` 增量接口对应 `hashlib.sha256()`。
- 异常语义：保留 errno，Python 侧得到与 `open()` 相同的
  `OSError` 子类（FileNotFoundError / IsADirectoryError /
  PermissionError 等）；目录显式拒绝。
- Python 接入：`backend/app/file_integrity.py` 为唯一入口，
  `backup.digest()` 与上传流哈希默认经 Rust（实验环境扩展必装）。
- 回退：原 Python 实现保留为差分基准与显式回退——
  `WINTER_RUST_HASH_BACKEND=python` 强制 Python，
  `=rust` 强制 Rust 且扩展缺失时明确报错，
  未设置时扩展可用则 Rust、不可用（纯 V1 环境）则 Python；
  Rust 运行时失败绝不静默回退掩盖缺陷。
- 哈希算法、manifest 格式、返回值、备份恢复机制均不变。

## 性能基准（2027-01-02 云端克隆，bench_hash.py 完整输出见 bench-rust001-output.txt）

环境：Python 3.12.3、rustc/cargo 1.101.0、Maturin 1.17.3，
Rust release 构建；双方相同输入，预热一次后多轮取中位数
（页缓存条件；1 GiB 本轮亦在缓存内，早期冷盘实测约 60 MiB/s
为磁盘瓶颈，双方同等受限）。

| 文件 | Python 中位数（范围） | Rust 中位数（范围） | Python 吞吐 | Rust 吞吐 | 峰值 RSS Py/Rust |
|---|---|---|---|---|---|
| 1 MiB | 0.0013 s（0.0012–0.0017） | 0.0013 s（0.0012–0.0015） | 770 MiB/s | 768 MiB/s | 19.8 / 19.8 MiB |
| 100 MiB | 0.1288 s（0.1274–0.1466） | 0.1290 s（0.1277–0.1373） | 776 MiB/s | 775 MiB/s | 20.7 / 20.7 MiB |
| 1 GiB | 1.2963 s（1.294–1.319） | 1.3135 s（1.295–1.337） | 790 MiB/s | 780 MiB/s | 120.6 / 120.6 MiB |

- 增量流哈希（上传路径）：1 MiB 双方中位数均 0.0014 s；
  100 MiB 双方均 0.1204 s，基本持平。
- 峰值 RSS 为子进程整体峰值（含解释器与导入），双方一致，
  哈希本身流式有界。
- 空文件调用开销（端到端，含 open/stat/read/close）：
  Rust 10.1 µs、Python 23.6 µs；这不是纯 FFI 开销——
  纯 FFI 调用（`winter_rust.add`）中位数约 0.21 µs，可忽略。
- 结论：`hashlib` 本身是 C 实现（OpenSSL），Rust 无显著性能
  优势。迁移的工程价值在于验证真实业务路径的 Rust 接入、
  GIL 释放与差分测试体系，为后续 CPU 密集迁移（RUST-002/003）
  提供可信基线；不应以性能为由扩大哈希相关 Rust 范围。

## 第一轮审查返修

- 强制验收：`WINTER_RUST_REQUIRE_BRIDGE=1` 时业务强制走 Rust，
  与 `WINTER_RUST_HASH_BACKEND=python` 冲突直接报错；显式回退测试
  通过清除强制标记与之区分；扩展缺失与 Rust 运行时异常均不静默回退。
- 异常语义：errno 与 filename 均与 Python 一致；EISDIR 经
  `libc::EISDIR`（Unix）/ `ErrorKind::IsADirectory`（非 Unix），无硬编码数值。
  权限异常已以 nobody 非 root 用户实测（root 环境下测试跳过并注明原因）。
- 流式边界：`chunk_size` 须为正整数；Rust reader 对 Interrupted 读取重试。
- 业务调用链：完整 HTTP 备份导出/验证（含合成 PDF）监测 Rust 调用，
  manifest 与上传流哈希均经 Rust，篡改与不匹配哈希仍按原规则拒绝。
- 基准脚本：`docs/rust/bench_hash.py` 可重复执行，分别记录双方峰值内存、
  波动范围、FFI 开销与增量流路径对比。

## 非阻断遗留风险

- 非 UTF-8 文件名：哈希计算本身经 surrogateescape 正常工作
  （实测一致）；但异常的 `filename` 属性经 Rust 侧
  `to_string_lossy` 后替换字符与 Python 的 surrogate 形式不同，
  仅影响错误信息展示，不影响异常类型/errno 与业务判断。
- 平台支持：当前仅 Linux 实测；EISDIR 等错误映射在非 Unix
  走 `ErrorKind` 分支，未在 Windows/macOS 验证。
- 用户 Ubuntu 本机工具链尚未实测；未来 PyO3 升级时
  `allow_threads` 需改 `detach`。

## 构建与回退

```bash
backend/.venv/bin/pip install maturin
VIRTUAL_ENV=$PWD/backend/.venv backend/.venv/bin/maturin develop --locked --release --manifest-path rust/winter-rust/Cargo.toml
# 显式回退到 Python 实现：
WINTER_RUST_HASH_BACKEND=python scripts/start-rust.sh
```
