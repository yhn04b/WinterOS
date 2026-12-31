# 接口契约（API v1.0 · M1 冻结版）

- **状态**：已发布（M1 冻结，供 `M1-BE` 与 `M1-FE` 并行开发）
- **维护方**：主仓库协调会话（`main`）。任何变更须经协调会话更新版本并通知双方，禁止前后端各自猜测修改。
- **基线范围**：M1 最小可用版本（健康检查、科研知识树与节点 CRUD、DAG 依赖与前置提醒、知识树 JSON 导入导出、每日任务、学习时长记录、基础进度总览、M1 全量基础数据导出）。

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
  - `CONFLICT`（HTTP `409`）：ID 已存在或删除存在受限引用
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
    "app_version": "0.1.0",
    "api_version": "1.0",
    "db_schema_version": 1,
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
  - `mode = "replace"`：先校验整图，再在事务内替换为导入的领域与节点；原有 `daily_tasks`/`study_logs` **不得删除**，失效的 `node_id` 置为 `null`；若 `preserve_progress=true` 则对同 ID 节点保留原有掌握状态。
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

### 4.7 M1 基础全量数据导出

#### `GET /api/v1/export/data`
- **响应 `200`**：下载 JSON 快照（不含 M3 完整恢复端点），响应头建议带 `Content-Disposition: attachment; filename="winter-os-export-YYYY-MM-DD.json"`：
  ```json
  {
    "export_version": "1.0",
    "db_schema_version": 1,
    "exported_at": "2026-12-31T15:30:00Z",
    "domains": [],
    "nodes": [],
    "edges": [],
    "tasks": [],
    "study_logs": []
  }
  ```

## 5. 关键联调与边界测试用例清单

1. **初始种子完整性**：全新空库启动后，`/api/v1/tree` 返回全部 8 个领域、每个节点 10 个教学字段完整且无环。
2. **迁移幂等与兼容**：重复执行启动迁移不报错且 `db_schema_version == 1`，已有数据不丢失。
3. **DAG 环检测**：自环（`A -> A`）或间接环（`A -> B -> C -> A`）均返回 `422 CYCLE_DETECTED`，数据库状态不变。
4. **跨前置不阻断**：前置未掌握时，更新节点状态与创建任务均返回 `2xx` 且带 `unmet_prerequisites`；更新掌握状态带 `warning`。
5. **掌握状态独立性**：创建关联任务 → 记录学习时长 → 标记任务 `done`，节点 `mastery_status` 保持不变，且 `PATCH` 任务返回 `mastery_reminder: true`。
6. **删除节点/任务保护历史**：删除节点后关联任务与学习记录仍存在且 `node_id` 为 `null`；删除学习记录后对应任务 `actual_minutes` 正确回退（≥0）。
7. **JSON 导入导出**：导出 → 修改/新增节点 → `merge` 导入成功且保留原掌握进度；非法 JSON 或含环导入包返回 `422` 且不破坏现有数据；`replace` 模式保留任务与学习记录。
8. **空数据态**：筛选无匹配或当天无任务时返回空数组与 0 统计，不报 404/500。
