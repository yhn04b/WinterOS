import type {
  ApiErrorPayload,
  CreateNodePayload,
  CreatePaperPayload,
  CreateStudyLogPayload,
  CreateTaskPayload,
  CreateWeeklyGoalPayload,
  DailyTask,
  DailyTaskListResponse,
  DeleteNodeResponse,
  DeletePaperResponse,
  DeleteReflectionResponse,
  DeleteStudyLogResponse,
  DeleteTaskResponse,
  DeleteWeeklyGoalResponse,
  FinishFocusSessionPayload,
  FinishFocusSessionResponse,
  FocusSession,
  FocusSessionFilterParams,
  FocusSessionListResponse,
  FullExportData,
  HealthResponse,
  ImportMode,
  KnowledgeNode,
  KnowledgeNodeDetail,
  KnowledgeNodePatchResponse,
  LearningAnalyticsParams,
  LearningAnalyticsResponse,
  NodeNoteResponse,
  Paper,
  PaperFilterParams,
  PaperListResponse,
  ProgressOverview,
  Reflection,
  ReflectionFilterParams,
  ReflectionListResponse,
  ReflectionPeriod,
  StartFocusSessionPayload,
  StudyLog,
  StudyLogFilterParams,
  StudyLogListResponse,
  TaskFilterParams,
  TreeExportData,
  TreeFilterParams,
  TreeImportRequest,
  TreeImportResponse,
  TreeResponse,
  UpdateNodePayload,
  UpdatePaperPayload,
  UpdateTaskPayload,
  UpdateTaskResponse,
  UpdateWeeklyGoalPayload,
  UpsertReflectionPayload,
  WeeklyGoal,
  WeeklyGoalFilterParams,
  WeeklyGoalListResponse,
} from './types';
import { getTodayDateString } from '../utils/format';

export const API_BASE = '/api/v1';

export class ApiError extends Error {
  status: number;
  code: string;
  details?: Record<string, unknown>;

  constructor(
    status: number,
    code: string,
    message: string,
    details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export interface FormattedApiError {
  code?: string;
  message: string;
  details?: Record<string, unknown>;
}

export interface RequestOptions {
  signal?: AbortSignal;
}

export function isAbortError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  return 'name' in err && (err as { name?: unknown }).name === 'AbortError';
}

export function formatApiError(err: unknown): FormattedApiError {
  if (err instanceof ApiError) {
    return {
      code: err.code,
      message: err.message,
      details: err.details,
    };
  }
  if (err instanceof Error) {
    return {
      message: err.message || '请求失败，请稍后重试',
    };
  }
  return {
    message: '发生未知错误，请稍后重试',
  };
}

function buildQuery(params: Record<string, string | number | boolean | undefined>): string {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== '') {
      search.set(key, String(value));
    }
  });
  const qs = search.toString();
  return qs ? `?${qs}` : '';
}

async function parseErrorResponse(res: Response): Promise<ApiError> {
  const fallbackMsg = `请求失败（HTTP ${res.status}）`;
  try {
    const body = (await res.json()) as Partial<ApiErrorPayload> & { detail?: string };
    if (body && body.error && typeof body.error.message === 'string') {
      return new ApiError(
        res.status,
        body.error.code || 'API_ERROR',
        body.error.message,
        body.error.details,
      );
    }
    if (body && typeof body.detail === 'string') {
      return new ApiError(res.status, 'HTTP_ERROR', body.detail);
    }
  } catch {
    // Non-JSON response body
  }
  return new ApiError(res.status, 'HTTP_ERROR', fallbackMsg);
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...(init?.headers as Record<string, string> | undefined),
  };
  if (init?.body !== undefined && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers,
    });
  } catch (err) {
    if (init?.signal?.aborted || isAbortError(err)) {
      throw err;
    }
    throw new ApiError(
      0,
      'NETWORK_ERROR',
      err instanceof Error
        ? `无法连接后端服务：${err.message}`
        : '无法连接后端服务，请确认后端已启动',
    );
  }

  if (!res.ok) {
    throw await parseErrorResponse(res);
  }

  return (await res.json()) as T;
}

function parseFilenameFromDisposition(
  header: string | null,
  fallback: string,
): string {
  if (!header) return fallback;
  const utf8Match = header.match(/filename\*=UTF-8''([^;]+)/i);
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1].trim());
    } catch {
      return utf8Match[1].trim();
    }
  }
  const plainMatch = header.match(/filename="?([^";]+)"?/i);
  if (plainMatch?.[1]) {
    return plainMatch[1].trim();
  }
  return fallback;
}

// 1. Health
export function getHealth(): Promise<HealthResponse> {
  return requestJson<HealthResponse>('/health');
}

// 2. Knowledge Tree & Nodes
export function getTree(
  params: TreeFilterParams = {},
  options?: RequestOptions,
): Promise<TreeResponse> {
  const qs = buildQuery({
    domain: params.domain,
    priority: params.priority,
    mastery_status: params.mastery_status,
    q: params.q?.trim(),
  });
  return requestJson<TreeResponse>(`/tree${qs}`, { signal: options?.signal });
}

export function getNodeDetail(
  nodeId: string,
  options?: RequestOptions,
): Promise<KnowledgeNodeDetail> {
  return requestJson<KnowledgeNodeDetail>(`/nodes/${encodeURIComponent(nodeId)}`, {
    signal: options?.signal,
  });
}

export function createNode(payload: CreateNodePayload): Promise<KnowledgeNode> {
  return requestJson<KnowledgeNode>('/nodes', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateNode(
  nodeId: string,
  payload: UpdateNodePayload,
): Promise<KnowledgeNodePatchResponse> {
  return requestJson<KnowledgeNodePatchResponse>(
    `/nodes/${encodeURIComponent(nodeId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    },
  );
}

export function deleteNode(nodeId: string): Promise<DeleteNodeResponse> {
  return requestJson<DeleteNodeResponse>(`/nodes/${encodeURIComponent(nodeId)}`, {
    method: 'DELETE',
  });
}

// 3. Tree JSON Export / Import / Seed Reset
export function exportTree(includeProgress = true): Promise<TreeExportData> {
  const qs = buildQuery({ include_progress: includeProgress });
  return requestJson<TreeExportData>(`/tree/export${qs}`);
}

export function importTree(payload: TreeImportRequest): Promise<TreeImportResponse> {
  return requestJson<TreeImportResponse>('/tree/import', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function resetSeedTree(mode: ImportMode = 'merge'): Promise<TreeImportResponse> {
  return requestJson<TreeImportResponse>('/tree/seed/reset', {
    method: 'POST',
    body: JSON.stringify({ mode }),
  });
}

// 4. Daily Tasks
export function getTasks(
  params: TaskFilterParams = {},
  options?: RequestOptions,
): Promise<DailyTaskListResponse> {
  const qs = buildQuery({
    task_date: params.task_date,
    status: params.status,
    node_id: params.node_id,
  });
  return requestJson<DailyTaskListResponse>(`/tasks${qs}`, {
    signal: options?.signal,
  });
}

export function createTask(payload: CreateTaskPayload): Promise<DailyTask> {
  return requestJson<DailyTask>('/tasks', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateTask(
  taskId: string,
  payload: UpdateTaskPayload,
): Promise<UpdateTaskResponse> {
  return requestJson<UpdateTaskResponse>(`/tasks/${encodeURIComponent(taskId)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function deleteTask(taskId: string): Promise<DeleteTaskResponse> {
  return requestJson<DeleteTaskResponse>(`/tasks/${encodeURIComponent(taskId)}`, {
    method: 'DELETE',
  });
}

// 5. Study Logs
export function getStudyLogs(
  params: StudyLogFilterParams = {},
  options?: RequestOptions,
): Promise<StudyLogListResponse> {
  const qs = buildQuery({
    date_from: params.date_from,
    date_to: params.date_to,
    node_id: params.node_id,
    task_id: params.task_id,
    limit: params.limit,
  });
  return requestJson<StudyLogListResponse>(`/study-logs${qs}`, {
    signal: options?.signal,
  });
}

export function createStudyLog(payload: CreateStudyLogPayload): Promise<StudyLog> {
  return requestJson<StudyLog>('/study-logs', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function deleteStudyLog(logId: string): Promise<DeleteStudyLogResponse> {
  return requestJson<DeleteStudyLogResponse>(
    `/study-logs/${encodeURIComponent(logId)}`,
    {
      method: 'DELETE',
    },
  );
}

// 6. Progress Overview
export function getProgressOverview(
  date?: string,
  options?: RequestOptions,
): Promise<ProgressOverview> {
  const qs = buildQuery({ date });
  return requestJson<ProgressOverview>(`/progress/overview${qs}`, {
    signal: options?.signal,
  });
}

// 7. Full Data Export (M1 JSON snapshot)
export async function exportFullData(): Promise<{
  data: FullExportData;
  filename: string;
}> {
  const fallback = `winter-os-export-${getTodayDateString()}.json`;
  let res: Response;
  try {
    res = await fetch(`${API_BASE}/export/data`, {
      headers: { Accept: 'application/json' },
    });
  } catch (err) {
    throw new ApiError(
      0,
      'NETWORK_ERROR',
      err instanceof Error
        ? `无法连接后端服务：${err.message}`
        : '无法连接后端服务，请确认后端已启动',
    );
  }

  if (!res.ok) {
    throw await parseErrorResponse(res);
  }

  const filename = parseFilenameFromDisposition(
    res.headers.get('Content-Disposition'),
    fallback,
  );
  const data = (await res.json()) as FullExportData;
  return { data, filename };
}

// 8. Node Markdown Notes (API v1.1)
export function updateNodeNote(
  nodeId: string,
  contentMd: string,
): Promise<NodeNoteResponse> {
  return requestJson<NodeNoteResponse>(
    `/nodes/${encodeURIComponent(nodeId)}/note`,
    {
      method: 'PUT',
      body: JSON.stringify({ content_md: contentMd }),
    },
  );
}

// 9. Research Papers & PDF Attachments (API v1.1)
export function getPapers(
  params: PaperFilterParams = {},
  options?: RequestOptions,
): Promise<PaperListResponse> {
  const qs = buildQuery({
    reading_status: params.reading_status,
    node_id: params.node_id,
    tag: params.tag?.trim(),
    q: params.q?.trim(),
  });
  return requestJson<PaperListResponse>(`/papers${qs}`, {
    signal: options?.signal,
  });
}

export function getPaper(
  paperId: string,
  options?: RequestOptions,
): Promise<Paper> {
  return requestJson<Paper>(`/papers/${encodeURIComponent(paperId)}`, {
    signal: options?.signal,
  });
}

export function createPaper(payload: CreatePaperPayload): Promise<Paper> {
  return requestJson<Paper>('/papers', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updatePaper(
  paperId: string,
  payload: UpdatePaperPayload,
): Promise<Paper> {
  return requestJson<Paper>(`/papers/${encodeURIComponent(paperId)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function deletePaper(paperId: string): Promise<DeletePaperResponse> {
  return requestJson<DeletePaperResponse>(
    `/papers/${encodeURIComponent(paperId)}`,
    {
      method: 'DELETE',
    },
  );
}

export function getPaperPdfUrl(paperId: string): string {
  return `${API_BASE}/papers/${encodeURIComponent(paperId)}/pdf`;
}

export async function uploadPaperPdf(paperId: string, file: File): Promise<Paper> {
  const formData = new FormData();
  formData.append('file', file);

  let res: Response;
  try {
    res = await fetch(`${API_BASE}/papers/${encodeURIComponent(paperId)}/pdf`, {
      method: 'POST',
      headers: { Accept: 'application/json' },
      body: formData,
    });
  } catch (err) {
    throw new ApiError(
      0,
      'NETWORK_ERROR',
      err instanceof Error
        ? `无法连接后端服务：${err.message}`
        : '无法连接后端服务，请确认后端已启动',
    );
  }

  if (!res.ok) {
    throw await parseErrorResponse(res);
  }

  return (await res.json()) as Paper;
}

export function deletePaperPdf(paperId: string): Promise<Paper> {
  return requestJson<Paper>(`/papers/${encodeURIComponent(paperId)}/pdf`, {
    method: 'DELETE',
  });
}

// 10. Weekly Goals (API v1.1 - §4.10)
export function getWeeklyGoals(
  params: WeeklyGoalFilterParams = {},
  options?: RequestOptions,
): Promise<WeeklyGoalListResponse> {
  const qs = buildQuery({
    week_start: params.week_start,
    status: params.status,
  });
  return requestJson<WeeklyGoalListResponse>(`/weekly-goals${qs}`, {
    signal: options?.signal,
  });
}

export function createWeeklyGoal(
  payload: CreateWeeklyGoalPayload,
): Promise<WeeklyGoal> {
  return requestJson<WeeklyGoal>('/weekly-goals', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateWeeklyGoal(
  goalId: string,
  payload: UpdateWeeklyGoalPayload,
): Promise<WeeklyGoal> {
  return requestJson<WeeklyGoal>(
    `/weekly-goals/${encodeURIComponent(goalId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    },
  );
}

export function deleteWeeklyGoal(
  goalId: string,
): Promise<DeleteWeeklyGoalResponse> {
  return requestJson<DeleteWeeklyGoalResponse>(
    `/weekly-goals/${encodeURIComponent(goalId)}`,
    {
      method: 'DELETE',
    },
  );
}

// 11. Focus Sessions (API v1.1 - §4.11)
export function getFocusSessions(
  params: FocusSessionFilterParams = {},
  options?: RequestOptions,
): Promise<FocusSessionListResponse> {
  const qs = buildQuery({
    status: params.status,
    date_from: params.date_from,
    date_to: params.date_to,
    limit: params.limit,
  });
  return requestJson<FocusSessionListResponse>(`/focus-sessions${qs}`, {
    signal: options?.signal,
  });
}

export function startFocusSession(
  payload: StartFocusSessionPayload,
): Promise<FocusSession> {
  return requestJson<FocusSession>('/focus-sessions/start', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function finishFocusSession(
  sessionId: string,
  payload: FinishFocusSessionPayload = {},
): Promise<FinishFocusSessionResponse> {
  return requestJson<FinishFocusSessionResponse>(
    `/focus-sessions/${encodeURIComponent(sessionId)}/finish`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
  );
}

export function cancelFocusSession(sessionId: string): Promise<FocusSession> {
  return requestJson<FocusSession>(
    `/focus-sessions/${encodeURIComponent(sessionId)}/cancel`,
    {
      method: 'POST',
    },
  );
}

// 12. Daily & Weekly Reflections (API v1.1 - §4.12)
export function getReflections(
  params: ReflectionFilterParams = {},
  options?: RequestOptions,
): Promise<ReflectionListResponse> {
  const qs = buildQuery({
    period_type: params.period_type,
    key_from: params.key_from,
    key_to: params.key_to,
    limit: params.limit,
  });
  return requestJson<ReflectionListResponse>(`/reflections${qs}`, {
    signal: options?.signal,
  });
}

export function upsertReflection(
  periodType: ReflectionPeriod,
  periodKey: string,
  payload: UpsertReflectionPayload,
): Promise<Reflection> {
  return requestJson<Reflection>(
    `/reflections/${encodeURIComponent(periodType)}/${encodeURIComponent(periodKey)}`,
    {
      method: 'PUT',
      body: JSON.stringify(payload),
    },
  );
}

export function deleteReflection(
  periodType: ReflectionPeriod,
  periodKey: string,
): Promise<DeleteReflectionResponse> {
  return requestJson<DeleteReflectionResponse>(
    `/reflections/${encodeURIComponent(periodType)}/${encodeURIComponent(periodKey)}`,
    {
      method: 'DELETE',
    },
  );
}

// 13. Learning Analytics (API v1.1 - §4.13)
export function getLearningAnalytics(
  params: LearningAnalyticsParams = {},
  options?: RequestOptions,
): Promise<LearningAnalyticsResponse> {
  const qs = buildQuery({
    days: params.days,
    end_date: params.end_date,
  });
  return requestJson<LearningAnalyticsResponse>(`/analytics/learning${qs}`, {
    signal: options?.signal,
  });
}
