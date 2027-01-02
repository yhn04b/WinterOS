# RUST-004 备份归档 Rust 迁移

## 调用链分析

- 导出：`backup.export()` 用 SQLite `live.backup(copy)` 做一致性
  快照，校验行与附件清单（storage key 正则、5..50MiB、总数
  ≤10000、总载荷 ≤1GiB），然后写 ZIP 并生成 manifest。
- 格式：ZIP **stored（无压缩）**，成员 `winter_os.db`、
  `pdf/<key>`、`manifest.json`（version 1，逐文件 SHA-256）。
  恢复侧强制 stored、成员集合与 manifest 一致、逐文件哈希
  校验、路径白名单，全部保留未动。
- 原 Python 两遍：`zipfile.write` 流式复制+CRC（binascii C），
  manifest 哈希再逐文件重读（RUST-001 Rust 哈希）。无压缩
  计算可迁移；可迁移的是单遍复制+CRC+SHA-256。
- 恢复：上传流哈希、解包校验、事务安装、journal 回滚——
  按派单不迁移，未触碰。

## 迁移范围

- Rust `winter_rust.write_backup_archive(output, entries)`：
  stored 成员流式写入（128KiB 有界缓冲）、单遍 SHA-256、
  返回逐成员哈希；释放 GIL；无 unsafe；不访问 SQLite。
- Python `backend/app/backup_archive.py` 为入口
  （`WINTER_RUST_ARCHIVE_BACKEND=auto|rust|python`，强制模式
  冲突报错，auto 仅扩展缺失回退，运行时异常传播且不自动
  Python 重试）；原实现保留为参考/显式回退。
- `export()` 改调桥接写成员，manifest 仍由 Python 构造并
  以 zipfile append 追加；快照、校验、编排、恢复全不变。

## 依赖

新增 `zip = 9.10.1`（zip-rs，MIT，default-features=false，
仅 stored 写入，不引入压缩后端）。Cargo.lock 已更新。

## 数据安全

- 成员名校验：拒绝空、绝对路径、反斜杠、空段、`.`/`..`
  段与重复成员（业务名本就经白名单，Rust 侧纵深防御）。
- 源文件拒绝符号链接与非普通文件（与 verify_pdf 策略一致）。
- 输出 `create_new`：绝不覆盖已有文件；失败时仅删除自己
  创建的部分输出，不产生误认为成功的备份；源数据不变。
- 单遍哈希保证 manifest 哈希与归档内实际写入字节一致，
  即使源文件归档中途变化也不会出现清单与内容不一致。
- 归档二进制与 Python 版不逐字节相同（时间戳、zip64
  extra 等非语义元数据，单文件约 +40 字节）；成员内容、
  stored 类型、manifest 结构与恢复结果一致，双向兼容
  已测（Rust 生成→Python 恢复、Python 生成→实验版恢复）。

## 测试

- Rust 单测新增 1 项（写入/哈希、覆盖拒绝、路径穿越、
  重复、缺失源清理）；Python 新增 5 项（差分等价含中文/
  空格/空文件/嵌套名、安全守卫与失败清理、后端选择、
  双向兼容参数化含篡改拒绝与数据不变）。
- 差分测试经 require_rust 守卫，强制模式无扩展即失败，
  不存在 Python 自比冒充 Rust 差分。
- 1GiB 业务验证：`docs/rust/verify_1gib_backup.py`
  （1020MiB 合成附件，真实 HTTP 下载/校验/恢复/复验），
  输出 `verify-1gib-output.txt`。
- 磁盘满实测：1GiB 验证首跑时下载临时目录落在 512MiB
  tmpfs 上真实触发 ENOSPC，Rust 错误传播、接口返回备份
  失败而非损坏归档；改用大容量 TMPDIR 后完整通过。

## 性能（release，bench_archive.py）

| 场景 | Python 两遍 | Rust 单遍桥接 |
|---|---|---|
| 1MiB | 0.0039s | 0.0022s |
| 100MiB 随机 | 0.399s（251MiB/s） | 0.216s（463MiB/s） |
| 100MiB 全零 | 0.396s | 0.231s（stored，可压缩性无关，已证） |
| 1000×10KiB | 0.130s | 0.070s |
| 1024MiB | 38.7s（CPU 6.1s） | 43.1s（CPU 2.8s） |

缓存内约 1.8 倍快（省去第二遍重读）；1GiB 落盘受磁盘
I/O 主导（~24MiB/s），墙钟双方同量级且波动大，Rust CPU
时间约减半。峰值 RSS 双方 20.9MiB（100MiB 子进程）。

## 风险与价值

- zip crate 版本较新（9.x），API 变动需跟随升级评估；
  stored-only 降低了攻击面。
- manifest append 使归档分两次打开；append 失败留下无
  manifest 的临时归档，恢复侧必然拒绝，临时目录由调用
  方清理。
- 价值：备份是真实大文件路径，单遍化在缓存/SSD 场景
  近乎减半耗时与读 I/O，且清单与内容一致性更强；机械
  硬盘大备份仍 I/O 受限，如实保留。
