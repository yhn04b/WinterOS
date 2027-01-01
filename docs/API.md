# 接口契约（API v1.1 · M2 冻结版，100% 兼容 v1.0）

- **状态**：已发布（M2 冻结，供 `M2-BE-1`/`M2-FE-1` 与后续 `M2-BE-2`/`M2-FE-2` 开发）
- **维护方**：主仓库协调会话（`main`）。任何变更须经协调会话更新版本并通知双方，禁止前后端各自猜测修改。
- **基线范围**：在 API v1.0（M1 全部 18 个端点，保持 100% 向后兼容）基础上，增量扩展 M2 学习功能——节点 Markdown/LaTeX 笔记、科研文献库与 PDF 上传预览（Step 1）、每周目标、专注计时、每日/每周复盘、学习统计与导出 v1.1（Step 2）。

## 1. 全局约定

- **基础前缀**：`/api/v1`（前端统一使用相对路径，严禁硬编码 `localhost` 或 IP）。
- **编码与格式**：UTF-8 JSON；`Content-Type: application/json`。
- **时间与日期**：
  - 日期字段：`YYYY-MM-DD`（如 `"2026-12-31"`）。
  - 时间戳字段：UTC ISO-8601（带 `Z` 后缀，如 `"2026-12-31T15:30:00Z"`）。
- **ID 规范**：
  - 领域/知识节点 ID：推荐使用小写字母、数字、下划线或连字符组成的可读标识（如 `labram_repro`、`dsp_fft`），长度 1–64，正则 `^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$`；创建时未传则后端自动生成唯一 ID。
  - 任务与学习记录 ID：后端生成唯一字符串（如 UUID4 或短随机串）。
- **统一错误响应格式**：所有 4xx / 5xx 错误均返回：
  ```json
  {
    "error": {
      "code": "CYCLE_DETECTED",
      "message": "添加该前置依赖会形成循环依赖",
      "details": {
        "cycle_path": ["a", "b", "a"]
      }
    }
  }
  ```
- **标准错误码**：
  - `VALIDATION_ERROR`（HTTP `422`）：字段缺失、格式/范围/枚举不合法、导入校验失败
  - `CYCLE_DETECTED`（HTTP `422`）：知识树 DAG 出现自环或有向环
  - `NOT_FOUND`（HTTP `404`）：请求的资源不存在或引用的外键 ID 不存在
  - `CONFLICT`（HTTP `409`）：ID 已存在、删除存在受限引用或已有进行中专注会话
  - `PAYLOAD_TOO_LARGE`（HTTP `413`）：上传文件超出体积上限（PDF 单文件 ≤ 50 MiB）
  - `INTERNAL_ERROR`（HTTP `500`）：未预期的服务端异常（不泄露敏感栈信息）

## 2. 冻结枚举

| 枚举名 | 允许值 | 说明 |
|---|---|---|
| `priority` | `core` \| `recommended` \| `advanced` | 核心必学 \| 建议学习 \| 进阶拓展 |
| `mastery_status` | `not_started` \| `in_progress` \| `mastered` \| `review_needed` | 未开始 \| 学习中 \| 已掌握 \| 需复习 |
| `mastery_source` | `manual` \| `assessment` \| `practice` | 掌握评估来源（M1 写入固定为 `manual`） |
| `resource_type` | `course` \| `doc` \| `paper` \| `video` \| `book` \| `repo` \| `article` \| `other` | 推荐资源类型 |
| `task_status` | `todo` \| `in_progress` \| `done` | 待办 \| 进行中 \| 已完成 |
| `import_mode` | `merge` \| `replace` | 合并导入 \| 替换导入 |
| `reading_status` | `unread` \| `reading` \| `read` | 未读 \| 在读 \| 已读（M2） |
| `goal_status` | `active` \| `completed` \| `archived` | 进行中 \| 已完成 \| 已归档（M2） |
| `focus_mode` | `pomodoro` \| `stopwatch` | 番茄钟 \| 正计时（M2） |
| `focus_status` | `running` \| `completed` \| `cancelled` | 进行中 \| 已完成 \| 已取消（M2） |
| `reflection_period` | `daily` \| `weekly` | 每日复盘 \| 每周复盘（M2） |

### 关键业务不变量（必须同时在后端与前端遵守）

1. **掌握状态独立**：`PATCH /api/v1/tasks/{id}`（含标为 `done`）与 `POST /api/v1/study-logs` **严禁**自动修改关联节点的 `mastery_status` 或 `mastery_source`。
2. **前置依赖非锁定**：即使目标节点存在未掌握前置（`unmet_prerequisites` 非空，即前置节点 `mastery_status != "mastered"`），后端**必须允许**修改该节点掌握状态、创建关联任务或记录学习时长，仅在响应中返回 `unmet_prerequisites` 供前端温和提醒。
3. **10 个教学字段完备性**：知识节点创建与导入时，必须包含 10 个核心教学字段（详见下节 `KnowledgeNodeBase`），且 `title`、`plain_intro`、`why_learn`、`bci_connection` 不可为空白字符串，`estimated_minutes > 0`。
4. **8 个初始领域 ID 建议固定为**：`python_sci`、`math_foundations`、`dsp`、`eeg_bci`、`ml_dl`、`pytorch`、`transformer_pretrain`、`labram_repro`。

## 3. 通用对象结构

### `ResourceItem`
```json
{
  "type": "course",
  "title": "资源标题",
  "url": "https://example.com",
  "note": "为什么推荐（可为空字符串）"
}
```
- `type`: `resource_type`（必填）
- `title`: string，非空（必填）
- `url`: string（必填，允许 `http://` 或 `https://` 或空字符串 `""` 供线下书籍使用）
- `note`: string（可选，默认 `""`）

### `UnmetPrerequisite`
```json
{
  "id": "dsp_fft",
  "title": "傅里叶变换与频谱直觉",
  "mastery_status": "not_started"
}
```

### `Domain`
```json
{
  "id": "labram_repro",
  "name": "LaBraM 论文阅读及科研复现基础",
  "description": "面向初学者拆解 LaBraM 的核心动机、输入表征与复现最小闭环",
  "sort_order": 80,
  "node_count": 3,
  "mastered_count": 0
}
```

### `KnowledgeNode`（响应完整结构）
```json
{
  "id": "dsp_fft",
  "domain_id": "dsp",
  "title": "傅里叶变换与频谱直觉",
  "plain_intro": "把一段起伏不定的时间波形，拆解成不同快慢频率成分的“配方”。",
  "why_learn": "EEG 原始波形肉眼难辨，频域是理解脑电节律最常用的视角。",
  "bci_connection": "用来观察 alpha(8-13Hz)、beta(13-30Hz) 等频带能量变化，也是后续理解频谱类特征与 LaBraM token 化背景的基础。",
  "priority": "core",
  "estimated_minutes": 120,
  "learning_topics": ["时域与频域直觉", "FFT 输出与频率轴对应关系", "功率谱密度(PSD)基本概念"],
  "recommended_resources": [
    {
      "type": "video",
      "title": "3Blue1Brown：形象理解傅里叶变换",
      "url": "https://www.bilibili.com/",
      "note": "建立直觉，无需先死磕推导"
    }
  ],
  "mastery_criteria": [
    "能用自己的话说出时域信号和频谱的关系",
    "能解释采样率 Fs 为什么决定了可见的最高频率 Fs/2"
  ],
  "practice_tasks": [
    "用 NumPy 合成 10Hz+30Hz 正弦波并画出 FFT 幅值谱"
  ],
  "prerequisite_ids": ["python_numpy", "math_linear_algebra"],
  "unmet_prerequisites": [
    {"id": "math_linear_algebra", "title": "向量、矩阵与点积直觉", "mastery_status": "in_progress"}
  ],
  "mastery_status": "not_started",
  "mastery_source": "manual",
  "mastery_updated_at": null,
  "logged_minutes": 45,
  "linked_task_count": 2,
  "completed_task_count": 1,
  "sort_order": 10,
  "created_at": "2026-12-31T15:30:00Z",
  "updated_at": "2026-12-31T15:30:00Z"
}
```

### `TreeSummary`
```json
{
  "total_nodes": 32,
  "core_nodes": 18,
  "recommended_nodes": 10,
  "advanced_nodes": 4,
  "mastered_nodes": 2,
  "core_mastered_nodes": 2,
  "in_progress_nodes": 3,
  "review_needed_nodes": 0,
  "not_started_nodes": 27,
  "total_estimated_minutes": 4800,
  "core_estimated_minutes": 2400
}
```

## 4. 端点契约

### 4.1 健康检查

#### `GET /api/v1/health`
- **响应 `200`**：
  ```json
  {
    "status": "ok",
    "app_version": "0.2.0",
    "api_version": "1.1",
    "db_schema_version": 2,
    "node_count": 32,
    "task_count": 5
  }
  ```

### 4.2 科研知识树与节点

#### `GET /api/v1/tree`
- **查询参数（均可选）**：
  - `domain`：`domain_id` 过滤
  - `priority`：`core` \| `recommended` \| `advanced`
  - `mastery_status`：`not_started` \| `in_progress` \| `mastered` \| `review_needed`
  - `q`：关键字搜索（匹配 `title`、`plain_intro`、`why_learn`、`bci_connection`）
- **响应 `200`**：
  ```json
  {
    "schema_version": "1.0",
    "domains": [ "...Domain[]" ],
    "nodes": [ "...KnowledgeNode[]" ],
    "edges": [ { "source_id": "python_numpy", "target_id": "dsp_fft" } ],
    "summary": { "...TreeSummary (始终统计全量节点，不受筛选条件缩减)..." }
  }
  ```
- **说明**：`nodes` 按筛选条件返回；`edges` 仅返回 `source_id` 与 `target_id` 均在当前 `nodes` 列表中的边（确保图谱渲染无悬空边）。

#### `GET /api/v1/nodes/{node_id}`
- **响应 `200`**：完整 `KnowledgeNode` 字段 + 以下附加字段：
  - `dependents`: `[{id, title, mastery_status}]`（依赖当前节点的下游节点）
  - `linked_tasks`: `DailyTask[]`（关联到该节点的任务列表，按日期倒序）
  - `recent_study_logs`: `StudyLog[]`（关联到该节点的最近 20 条学习记录，按日期/创建时间倒序）
  - `note_md`: string（M2 新增；无笔记时为空字符串 `""`）
  - `note_updated_at`: string \| null（M2 新增；无笔记时为 `null`）
  - `linked_papers`: `Paper[]`（M2 新增；关联到该节点的文献列表，按更新时间倒序）
- **错误**：`404 NOT_FOUND`

#### `POST /api/v1/nodes`
- **请求体**：
  - 必填：`domain_id`, `title`, `plain_intro`, `why_learn`, `bci_connection`, `priority`, `estimated_minutes`, `learning_topics`（string[]）, `recommended_resources`（ResourceItem[]）, `mastery_criteria`（string[]）, `practice_tasks`（string[]）
  - 可选：`id`, `prerequisite_ids`（string[]，默认 `[]`）, `mastery_status`（默认 `not_started`）, `sort_order`（默认 `0`）
- **校验**：`domain_id` 须存在（否则 `404`）；`prerequisite_ids` 须存在（否则 `404`）；若形成自环/环则返回 `422 CYCLE_DETECTED`；`id` 重复返回 `409 CONFLICT`。
- **响应 `201`**：创建后的完整 `KnowledgeNode`（含 `unmet_prerequisites`）。

#### `PATCH /api/v1/nodes/{node_id}`
- **请求体**：任意部分更新字段（可更新 10 个教学字段、`domain_id`、`priority`、`prerequisite_ids`、`mastery_status`、`sort_order`）。
- **行为**：
  - **省略字段严格保留数据库当前值**；客户端编辑表单须仅提交相对初始值发生变化的字段，避免旧表单回传未修改字段覆盖其他设备的更新。同一字段并发写冲突（需乐观锁/版本控制）暂不纳入 v1.0，记为 M1 已知限制。
  - 若请求中**省略** `mastery_status`，则原 `mastery_status`、`mastery_source` 与 `mastery_updated_at` **必须保持不变**（例如仅修改 `title` 时 `mastery_updated_at` 不变）。
  - 若请求中**显式提交** `mastery_status`（即便值与当前值相同），视为用户主动手动确认/更新，后端固定写入 `mastery_source = "manual"` 并刷新当前 UTC `mastery_updated_at`。
  - 即使 `unmet_prerequisites` 非空也**允许更新**；响应中返回最新 `KnowledgeNode`，若本次 `mastery_status` **实际变更**为 `in_progress`/`mastered` 且仍有未掌握前置，附带字段 `"warning": "当前节点存在未掌握的前置知识，建议留意补全（不限制继续学习）"`（否则为 `null`）。
  - 更新 `prerequisite_ids` 若成环，返回 `422 CYCLE_DETECTED`。
- **响应 `200`**：更新后的 `KnowledgeNode` + `warning: string | null`。

#### `DELETE /api/v1/nodes/{node_id}`
- **行为**：删除节点及其入边/出边；将关联 `daily_tasks.node_id` 与 `study_logs.node_id` 置为 `null`（**不删除**历史任务与学习时长）。
- **响应 `200`**：
  ```json
  {
    "deleted_id": "dsp_fft",
    "unlinked_task_count": 2,
    "unlinked_log_count": 3,
    "removed_edge_count": 4
  }
  ```

### 4.3 知识树 JSON 导入导出与模板重置

#### `GET /api/v1/tree/export`
- **查询参数**：`include_progress`（boolean，默认 `true`）
- **响应 `200`**：
  ```json
  {
    "schema_version": "1.0",
    "exported_at": "2026-12-31T15:30:00Z",
    "domains": [
      { "id": "python_sci", "name": "Python 进阶与科学计算", "description": "...", "sort_order": 10 }
    ],
    "nodes": [
      {
        "id": "python_numpy",
        "domain_id": "python_sci",
        "title": "...",
        "plain_intro": "...",
        "why_learn": "...",
        "bci_connection": "...",
        "priority": "core",
        "estimated_minutes": 90,
        "learning_topics": ["..."],
        "recommended_resources": [{"type": "doc", "title": "...", "url": "...", "note": "..."}],
        "mastery_criteria": ["..."],
        "practice_tasks": ["..."],
        "prerequisite_ids": [],
        "sort_order": 10,
        "mastery_status": "not_started",
        "mastery_source": "manual",
        "mastery_updated_at": null
      }
    ]
  }
  ```
  当 `include_progress=false` 时，可省略节点上的 `mastery_status`、`mastery_source`、`mastery_updated_at` 字段。

#### `POST /api/v1/tree/import`
- **请求体**：
  ```json
  {
    "mode": "merge",
    "preserve_progress": true,
    "tree": {
      "schema_version": "1.0",
      "domains": [],
      "nodes": []
    }
  }
  ```
- **校验与事务**：
  - 校验 `schema_version` 受支持（`"1.0"`）、全部节点满足 10 个核心教学字段、无重复 ID、所有 `domain_id` 与 `prerequisite_ids` 在导入后集合中存在、整图 DAG 无环。
  - 若校验失败，整体回滚并返回 `422`（`VALIDATION_ERROR` 或 `CYCLE_DETECTED`）。
  - `mode = "merge"`：存在则更新内容（`preserve_progress=true` 时保留已有 `mastery_status`/`mastery_source`/`mastery_updated_at`），不存在则新增，不删除未出现在导入包中的现有节点。
  - `mode = "replace"`：先校验整图，再在事务内替换为导入的领域与节点（须按 ID 原位更新保留节点、仅删除本次导入包中不存在的节点，确保保留节点的 `node_notes` 不被级联删除）；原有 `daily_tasks`/`study_logs`/`papers`/`weekly_goals`/`focus_sessions` **不得删除**，失效的 `node_id` 置为 `null`；若 `preserve_progress=true` 则对同 ID 节点保留原有掌握状态。
- **响应 `200`**：
  ```json
  {
    "mode": "merge",
    "domains_upserted": 8,
    "nodes_created": 2,
    "nodes_updated": 30,
    "nodes_removed": 0,
    "edge_count": 41
  }
  ```

#### `POST /api/v1/tree/seed/reset`
- **请求体**（可选）：`{ "mode": "merge" }`（`merge` \| `replace`，默认 `merge`；默认保留已有掌握进度）。
- **响应 `200`**：同 `POST /api/v1/tree/import` 响应结构。

### 4.4 每日任务

#### `DailyTask`（响应结构）
```json
{
  "id": "t_01",
  "title": "看完 3Blue1Brown 傅里叶变换视频并写下 3 句话总结",
  "task_date": "2026-12-31",
  "status": "todo",
  "node_id": "dsp_fft",
  "node_title": "傅里叶变换与频谱直觉",
  "node_mastery_status": "not_started",
  "unmet_prerequisites": [
    {"id": "math_linear_algebra", "title": "向量、矩阵与点积直觉", "mastery_status": "in_progress"}
  ],
  "planned_minutes": 45,
  "actual_minutes": 0,
  "note": "",
  "completed_at": null,
  "sort_order": 0,
  "created_at": "2026-12-31T15:30:00Z",
  "updated_at": "2026-12-31T15:30:00Z"
}
```

#### `GET /api/v1/tasks`
- **查询参数（均可选）**：`task_date`（`YYYY-MM-DD`）、`status`（`task_status`）、`node_id`
- **响应 `200`**：`{ "items": [ "...DailyTask[]" ] }`

#### `POST /api/v1/tasks`
- **请求体**：必填 `title`, `task_date`；可选 `status`（默认 `todo`）、`node_id`（可为 `null`）、`planned_minutes`（默认 `0`）、`actual_minutes`（默认 `0`）、`note`（默认 `""`）、`sort_order`（默认 `0`）。
- **行为**：若 `node_id` 非空须存在（否则 `404`）；即使节点有未掌握前置也**允许创建**。
- **响应 `201`**：创建后的 `DailyTask`。

#### `PATCH /api/v1/tasks/{task_id}`
- **请求体**：任意部分更新字段（`title`, `task_date`, `status`, `node_id`, `planned_minutes`, `actual_minutes`, `note`, `sort_order`）。
- **行为**：
  - **省略字段严格保留数据库当前值**；客户端编辑表单仅提交相对初始值实际变化的字段（保留显式清空 `node_id: null`、显式 `0` 值与主动状态变更）。
  - `status` 变为 `done` 时自动设 `completed_at` 为当前 UTC 时间；从 `done` 改回其他状态时置 `completed_at = null`。
  - **严禁**修改关联节点的 `mastery_status`。
- **响应 `200`**：更新后的 `DailyTask` + 附加字段 `mastery_reminder`（boolean：当本次操作将任务改为 `done` 且关联了非 `mastered` 的知识节点时为 `true`，否则为 `false`）。

#### `DELETE /api/v1/tasks/{task_id}`
- **行为**：删除任务，关联 `study_logs.task_id` 置为 `null`（不删除学习时长历史）。
- **响应 `200`**：`{ "deleted_id": "t_01" }`

### 4.5 学习时长记录

#### `StudyLog`（响应结构）
```json
{
  "id": "l_01",
  "study_date": "2026-12-31",
  "duration_minutes": 45,
  "node_id": "dsp_fft",
  "node_title": "傅里叶变换与频谱直觉",
  "task_id": "t_01",
  "task_title": "看完 3Blue1Brown 傅里叶变换视频并写下 3 句话总结",
  "summary": "理解了时域和频域的基本对应关系，但窗函数还没搞懂",
  "created_at": "2026-12-31T16:15:00Z"
}
```

#### `GET /api/v1/study-logs`
- **查询参数（均可选）**：`date_from`, `date_to`, `node_id`, `task_id`, `limit`（默认 `50`，最大 `200`）
- **响应 `200`**：`{ "items": [ "...StudyLog[]" ], "total_minutes": 45 }`（`items` 受 `limit` 截断，`total_minutes` 为当前筛选条件下**全部**匹配记录的总分钟数；客户端须明确区分“当前显示条数”与“全部匹配累计分钟”，不得把 `len(items)` 标成总条数，也不得在达到 `limit` 时断言必有更多记录）。

#### `POST /api/v1/study-logs`
- **请求体**：必填 `study_date`, `duration_minutes`（整数 `1..1440`）；可选 `node_id`, `task_id`, `summary`。
- **行为**：校验 `node_id`/`task_id`（若提供且不存在返回 `404`）；若提供了 `task_id`，将该任务的 `actual_minutes` 增加 `duration_minutes`；**严禁**修改节点 `mastery_status`。同一内容的两次学习记录在业务上可代表两次真实学习，后端不按内容去重（两次合法请求均返回 `201`）；前端需在提交中禁用提交按钮防止连点。
- **响应 `201`**：创建后的 `StudyLog`。

#### `DELETE /api/v1/study-logs/{log_id}`
- **行为**：删除学习记录；若关联了 `task_id`，同步扣减任务 `actual_minutes`（下限 `0`）。
- **响应 `200`**：`{ "deleted_id": "l_01" }`

### 4.6 基础进度总览

#### `GET /api/v1/progress/overview`
- **查询参数（可选）**：`date`（`YYYY-MM-DD`，默认为服务端当前日期）。
- **响应 `200`**：
  ```json
  {
    "date": "2026-12-31",
    "today_tasks_total": 3,
    "today_tasks_completed": 1,
    "today_logged_minutes": 45,
    "total_logged_minutes": 180,
    "active_study_days": 3,
    "tree_summary": { "...TreeSummary..." },
    "by_domain": [
      {
        "domain_id": "python_sci",
        "domain_name": "Python 进阶与科学计算",
        "total_nodes": 4,
        "core_nodes": 3,
        "mastered_nodes": 1,
        "core_mastered_nodes": 1,
        "logged_minutes": 90
      }
    ]
  }
  ```

### 4.7 基础全量数据导出（v1.1，M2 Step 2 实现）

#### `GET /api/v1/export/data`
- **响应 `200`**：下载 JSON 快照（不含 M3 完整恢复端点与 PDF 二进制本体，仅导出文献元信息），响应头建议带 `Content-Disposition: attachment; filename="winter-os-export-YYYY-MM-DD.json"`：
  ```json
  {
    "export_version": "1.1",
    "db_schema_version": 2,
    "exported_at": "2026-12-31T15:30:00Z",
    "domains": [],
    "nodes": [],
    "edges": [],
    "tasks": [],
    "study_logs": [],
    "node_notes": [],
    "papers": [],
    "weekly_goals": [],
    "focus_sessions": [],
    "reflections": []
  }
  ```
  > 兼容说明：Step 1 尚未完成导出扩展前可维持原有字段集合，Step 2（`M2-BE-2`）须补齐上述 5 张 M2 表与 `export_version: "1.1"`。其中 `papers` 仅导出安全元信息，**严禁**包含 `pdf_storage_key` 或服务端绝对路径。

### 4.8 节点学习笔记（M2 Step 1：`M2-BE-1` / `M2-FE-1`）

#### `PUT /api/v1/nodes/{node_id}/note`
- **请求体**：`{ "content_md": "# 我的笔记\n$$E = mc^2$$" }`（允许空字符串，最大建议 200,000 字符）
- **行为**：节点不存在返回 `404 NOT_FOUND`；存在则 upsert `node_notes` 并刷新 `updated_at`（UTC ISO-8601）。严禁修改节点 `mastery_status`。
- **响应 `200`**：
  ```json
  {
    "node_id": "dsp_fft",
    "content_md": "# 我的笔记\n$$E = mc^2$$",
    "updated_at": "2026-12-31T16:30:00Z"
  }
  ```

### 4.9 科研文献与 PDF 附件（M2 Step 1：`M2-BE-1` / `M2-FE-1`）

#### `Paper`（响应结构）
```json
{
  "id": "p_01",
  "title": "Large Brain Model for Learning Generic Representations with Tremendous EEG Data in BCI",
  "authors": "Wei-Bang Jiang, Li-Ming Zhao, Bao-Liang Lu",
  "year": 2024,
  "venue": "ICLR 2024",
  "source_url": "https://arxiv.org/abs/2405.18765",
  "reading_status": "reading",
  "node_id": "labram_overview",
  "node_title": "LaBraM 论文动机与整体框架",
  "unmet_prerequisites": [
    { "id": "transformer_attention", "title": "注意力机制与 Transformer 直觉", "mastery_status": "not_started" }
  ],
  "summary_md": "核心思路：先训练神经分词器（VQNSP），再做掩码脑电建模。",
  "tags": ["LaBraM", "Foundation Model"],
  "has_pdf": true,
  "pdf_filename": "labram-2024.pdf",
  "pdf_size_bytes": 4123456,
  "pdf_uploaded_at": "2026-12-31T16:40:00Z",
  "pdf_url": "/api/v1/papers/p_01/pdf",
  "created_at": "2026-12-31T16:35:00Z",
  "updated_at": "2026-12-31T16:40:00Z"
}
```
> 当无 PDF 附件时：`has_pdf: false`，`pdf_filename` / `pdf_size_bytes` / `pdf_uploaded_at` / `pdf_url` 均为 `null`。严禁暴露服务端 `pdf_storage_key` 或绝对磁盘路径。

#### `GET /api/v1/papers`
- **查询参数（均可选）**：`reading_status`（`unread` \| `reading` \| `read`）、`node_id`、`tag`、`q`（匹配 `title`、`authors`、`venue`、`summary_md`）
- **响应 `200`**：`{ "items": [ "...Paper[]" ] }`

#### `POST /api/v1/papers`
- **请求体**：必填 `title`；可选 `authors`（`""`）、`year`（`null` 或 `1900..2100`）、`venue`（`""`）、`source_url`（`""` 或 `http(s)://`）、`reading_status`（默认 `unread`）、`node_id`（可为 `null`；非空须存在否则 `404`）、`summary_md`（`""`）、`tags`（`[]`）。
- **说明**：即使关联节点存在未掌握前置也**允许创建**，响应携带 `unmet_prerequisites` 供前端温和提醒。
- **响应 `201`**：创建后的 `Paper`。

#### `GET /api/v1/papers/{paper_id}`
- **响应 `200`**：`Paper`；不存在返回 `404 NOT_FOUND`。

#### `PATCH /api/v1/papers/{paper_id}`
- **请求体**：任意部分更新字段（`title`, `authors`, `year`, `venue`, `source_url`, `reading_status`, `node_id`, `summary_md`, `tags`）。
- **行为**：省略字段严格保留数据库当前值；显式 `node_id: null` 或 `year: null` 可清空；严禁修改关联节点 `mastery_status`。
- **响应 `200`**：更新后的 `Paper`。

#### `DELETE /api/v1/papers/{paper_id}`
- **行为**：删除文献记录；若存在 PDF 附件，同步删除磁盘 `<WINTER_DATA_DIR>/uploads/pdfs/<uuid>.pdf`。
- **响应 `200`**：`{ "deleted_id": "p_01" }`

#### `POST /api/v1/papers/{paper_id}/pdf`
- **请求**：`multipart/form-data`，字段名 `file`。
- **校验**：
  - 文献不存在返回 `404 NOT_FOUND`。
  - 流式读取体积超过 `52428800` 字节（50 MiB）返回 `413 PAYLOAD_TOO_LARGE`，且不留临时残余文件。
  - 文件为空或文件头不是 `%PDF-` 魔数返回 `422 VALIDATION_ERROR`。
- **行为**：写入 `<WINTER_DATA_DIR>/uploads/pdfs/<uuid>.pdf`；若该文献原有旧 PDF，成功落盘更新后再删除旧文件。
- **响应 `200`**：更新后的完整 `Paper`。

#### `GET /api/v1/papers/{paper_id}/pdf`
- **响应 `200`**：PDF 二进制流，响应头须包含：
  - `Content-Type: application/pdf`
  - `Content-Disposition: inline; filename="<safe_filename>.pdf"`
  - `X-Content-Type-Options: nosniff`
- **错误**：文献不存在或无附件返回 `404 NOT_FOUND`。

#### `DELETE /api/v1/papers/{paper_id}/pdf`
- **行为**：清空附件元数据并删除磁盘 PDF 文件；若文献本无附件仍幂等返回 `200`（文献本身不存在返回 `404`）。
- **响应 `200`**：更新后的 `Paper`（`has_pdf: false`）。

### 4.10 每周目标（M2 Step 2：`M2-BE-2` / `M2-FE-2`）

#### `WeeklyGoal`（响应结构）
```json
{
  "id": "wg_01",
  "week_start": "2026-12-28",
  "title": "看懂时域与频域并画出一次 FFT 幅值谱",
  "target_minutes": 180,
  "actual_minutes": 95,
  "node_id": "dsp_fft",
  "node_title": "傅里叶变换与频谱直觉",
  "status": "active",
  "note": "",
  "sort_order": 0,
  "created_at": "2026-12-28T08:00:00Z",
  "updated_at": "2026-12-31T10:00:00Z"
}
```
> `actual_minutes` 按该周 `[week_start, week_start + 6天]` 内的 `study_logs` 动态聚合（若绑定 `node_id` 则统计该节点在该周的累计分钟，否则统计全站该周累计分钟）。

#### `GET /api/v1/weekly-goals`
- **查询参数（均可选）**：`week_start`（`YYYY-MM-DD`，须为合法周一）、`status`（`goal_status`）
- **响应 `200`**：`{ "items": [ "...WeeklyGoal[]" ] }`

#### `POST /api/v1/weekly-goals`
- **请求体**：必填 `week_start`（须为合法**周一**日期 `weekday == 0` 且 `week_start + 6天` 不得超出 `9999-12-31`，即最晚 `9999-12-20`，否则返回 `422 VALIDATION_ERROR`）, `title`；可选 `target_minutes`（默认 `0`）、`node_id`（`null`）、`status`（默认 `active`）、`note`（`""`）、`sort_order`（`0`）。
- **响应 `201`**：`WeeklyGoal`。

#### `PATCH /api/v1/weekly-goals/{goal_id}`
- **请求体**：部分更新字段（省略字段严格保留数据库值；若显式修改 `week_start`，须满足与 `POST` 相同的周一与上界校验，否则返回 `422 VALIDATION_ERROR`）。
- **响应 `200`**：`WeeklyGoal`。

#### `DELETE /api/v1/weekly-goals/{goal_id}`
- **响应 `200`**：`{ "deleted_id": "wg_01" }`

### 4.11 专注计时（M2 Step 2：`M2-BE-2` / `M2-FE-2`）

#### `FocusSession`（响应结构）
```json
{
  "id": "fs_01",
  "mode": "pomodoro",
  "planned_minutes": 25,
  "started_at": "2026-12-31T16:00:00Z",
  "ended_at": null,
  "duration_minutes": null,
  "status": "running",
  "node_id": "dsp_fft",
  "node_title": "傅里叶变换与频谱直觉",
  "task_id": "t_01",
  "task_title": "看完 3Blue1Brown 视频并写总结",
  "study_log_id": null,
  "note": "",
  "created_at": "2026-12-31T16:00:00Z"
}
```

#### `GET /api/v1/focus-sessions`
- **查询参数（均可选）**：`status`（`focus_status`）、`date_from`、`date_to`、`limit`（默认 `50`，最大 `200`）
- **响应 `200`**：`{ "items": [ "...FocusSession[]" ], "active_session": "...FocusSession | null" }`

#### `POST /api/v1/focus-sessions/start`
- **请求体**：必填 `mode`（`pomodoro` \| `stopwatch`）；可选 `planned_minutes`（`pomodoro` 须为 `1..180`，`stopwatch` 可为 `null`）、`node_id`、`task_id`、`note`。
- **行为**：若已存在 `status = 'running'` 的会话，返回 `409 CONFLICT`。
- **响应 `201`**：新创建的 `FocusSession`。

#### `POST /api/v1/focus-sessions/{session_id}/finish`
- **请求体（可选）**：`{ "study_date": "2026-12-31", "duration_minutes": 25, "summary": "..." }`（未传 `duration_minutes` 时按 `(now - started_at)` 四舍五入取整并夹逼至 `1..1440`；未传 `study_date` 取当前日期）。
- **行为**：仅允许 `running` 状态会话结束（否则 `409 CONFLICT`）。在事务内：创建 `study_logs` 记录、若关联 `task_id` 则累加 `daily_tasks.actual_minutes`、更新会话为 `completed` 并关联 `study_log_id`。**严禁**自动修改关联节点的 `mastery_status`。
- **响应 `200`**：`{ "session": "...FocusSession", "study_log": "...StudyLog" }`

#### `POST /api/v1/focus-sessions/{session_id}/cancel`
- **行为**：仅允许 `running` 状态会话取消（否则 `409 CONFLICT`）；更新为 `cancelled`，**不**生成 `study_logs`。
- **响应 `200`**：更新后的 `FocusSession`。

### 4.12 每日与每周复盘（M2 Step 2：`M2-BE-2` / `M2-FE-2`）

#### `Reflection`（响应结构）
```json
{
  "period_type": "daily",
  "period_key": "2026-12-31",
  "content_md": "今天搞懂了采样率，明天做 FFT 练习。",
  "mood": "steady",
  "updated_at": "2026-12-31T21:00:00Z"
}
```

#### `GET /api/v1/reflections`
- **查询参数（均可选）**：`period_type`（`daily` \| `weekly`）、`key_from`、`key_to`、`limit`（默认 `30`，最大 `100`）
- **响应 `200`**：`{ "items": [ "...Reflection[]" ] }`

#### `PUT /api/v1/reflections/{period_type}/{period_key}`
- **请求体**：`{ "content_md": "...", "mood": "" }`
- **校验**：`period_type` 为 `daily` 或 `weekly`，`period_key` 须为合法 `YYYY-MM-DD`；当 `period_type == "weekly"` 时，`period_key` 须为合法**周一**日期（`weekday == 0`），否则返回 `422 VALIDATION_ERROR`（`GET` 范围筛选参数 `key_from` / `key_to` 保持任意合法 `YYYY-MM-DD`）。
- **响应 `200`**：upsert 后的 `Reflection`。

#### `DELETE /api/v1/reflections/{period_type}/{period_key}`
- **校验**：当 `period_type == "weekly"` 且 `period_key` 为非周一合法日期时，若数据库中**存在**该旧版历史记录则允许删除并返回 `200`（兼容清理旧数据，依 D-012）；若数据库中不存在该非周一记录，仍返回 `422 VALIDATION_ERROR`。
- **响应 `200`**：`{ "deleted": true, "period_type": "daily", "period_key": "2026-12-31" }`

### 4.13 学习统计分析（M2 Step 2：`M2-BE-2` / `M2-FE-2`）

#### `GET /api/v1/analytics/learning`
- **查询参数（均可选）**：`days`（整数 `1..90`，默认 `14`）、`end_date`（`YYYY-MM-DD`，默认服务端当前日期）
- **响应 `200`**：
  ```json
  {
    "days": 14,
    "start_date": "2026-12-18",
    "end_date": "2026-12-31",
    "total_minutes_in_range": 420,
    "active_days_in_range": 6,
    "current_streak_days": 3,
    "daily_minutes": [
      { "date": "2026-12-18", "minutes": 0, "tasks_completed": 0 }
    ],
    "by_domain": [
      { "domain_id": "dsp", "domain_name": "数字信号处理", "minutes": 180, "mastered_nodes": 1, "total_nodes": 4 }
    ],
    "papers_summary": { "total": 2, "unread": 1, "reading": 1, "read": 0 }
  }
  ```
- **口径说明**：
  - `daily_minutes` 固定返回 `[end_date - (days - 1), end_date]` 共 `days` 条升序记录，无学习或任务记录的日期补 `0`。
  - `tasks_completed` 统计 `task_date == date` 且 `status == 'done'` 的任务数。
  - `current_streak_days` 计算规则：若 `end_date` 当天累计学习分钟 `> 0`，则从 `end_date` 向前连续统计分钟数 `> 0` 的天数；若当天为 `0`，则从 `end_date - 1` 向前统计（方便当天尚未打卡时保留既有连续学习天数）。遇最小日期 `0001-01-01` 时安全终止，不得抛出 500。
  - **极端日期边界**：当 `end_date - (days - 1)` 早于最小日期 `0001-01-01` 时，返回 `422 VALIDATION_ERROR`。

## 5. 关键联调与边界测试用例清单

1. **初始种子完整性**：全新空库启动后，`/api/v1/tree` 返回全部 8 个领域、每个节点 10 个教学字段完整且无环。
2. **迁移幂等与兼容**：重复执行启动迁移不报错且 `db_schema_version == 2`，已有数据不丢失。
3. **DAG 环检测**：自环（`A -> A`）或间接环（`A -> B -> C -> A`）均返回 `422 CYCLE_DETECTED`，数据库状态不变。
4. **跨前置不阻断**：前置未掌握时，更新节点状态、创建任务与关联文献均返回 `2xx` 且带 `unmet_prerequisites`；更新掌握状态带 `warning`。
5. **掌握状态独立性**：创建关联任务 → 记录学习时长 → 标记任务 `done` → 完成专注计时，节点 `mastery_status` 均保持不变，且 `PATCH` 任务返回 `mastery_reminder: true`。
6. **删除节点/任务保护历史**：删除节点后关联任务、学习记录、文献与专注会话仍存在且 `node_id` 为 `null`；删除学习记录后对应任务 `actual_minutes` 正确回退（≥0）。
7. **JSON 导入导出**：导出 → 修改/新增节点 → `merge` 导入成功且保留原掌握进度；非法 JSON 或含环导入包返回 `422` 且不破坏现有数据；`replace` 模式保留任务、学习记录与同 ID 节点的 `node_notes`。
8. **空数据态**：筛选无匹配或当天无任务时返回空数组与 0 统计，不报 404/500。
9. **M1 → M2 无损升级**：使用 schema v1 真实结构并预置领域/节点/任务/学习记录的数据库启动 M2 后端，自动迁移至 `db_schema_version == 2`，原有业务数据与进度 100% 保留，且**不被**新内置种子覆盖。
10. **PDF 安全校验与清理**：非 PDF 内容上传返回 `422 VALIDATION_ERROR`；>50 MiB 文件返回 `413 PAYLOAD_TOO_LARGE` 且无残留文件；合法 PDF 响应含 `Content-Type: application/pdf`、`Content-Disposition: inline`、`X-Content-Type-Options: nosniff`；替换/删除 PDF 或删除文献后磁盘旧文件被清理。
11. **专注计时单实例与不改掌握**：已有 `running` 会话时再次 `start` 返回 `409 CONFLICT`；`finish` 自动写入 `study_logs` 并累加任务 `actual_minutes`，但绝不修改节点 `mastery_status`；`cancel` 不写入 `study_logs`。
12. **Markdown XSS 防护**：节点笔记与文献摘要输入 `<script>alert(1)</script>` 或 `<img src=x onerror=alert(1)>` 时，前端渲染绝不产生可执行脚本或危险事件节点（禁用 `rehype-raw`）。

## M3 完整备份（API v1.1 增量）

- GET /api/v1/backup 下载 ZIP（SQLite 一致快照、PDF、带格式版本和 SHA-256 的清单），禁止缓存。
- POST /api/v1/backup/validate 和 /api/v1/backup/restore 均为 multipart，字段 file。校验返回 {sha256:string,node_count:number,task_count:number,pdf_count:number}，恢复另传 sha256 和 confirm=RESTORE，重新校验并返回相同摘要。恢复前自动留存可找回的本机备份。写入防跨站，错误沿用既有格式。恢复后刷新页面。

恢复成功若附带 cleanup_pending=true，数据已提交，重启后端会重试附件清理。ZIP 使用 manifest.json 版本 1，数据库与引用的 PDF 合计上限 1 GiB。请仅从本人可信来源恢复，摘要用于核对上传文件与预检结果的一致性。
