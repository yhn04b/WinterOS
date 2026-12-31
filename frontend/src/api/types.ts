export type Priority = 'core' | 'recommended' | 'advanced';

export type MasteryStatus =
  | 'not_started'
  | 'in_progress'
  | 'mastered'
  | 'review_needed';

export type MasterySource = 'manual' | 'assessment' | 'practice';

export type ResourceType =
  | 'course'
  | 'doc'
  | 'paper'
  | 'video'
  | 'book'
  | 'repo'
  | 'article'
  | 'other';

export type TaskStatus = 'todo' | 'in_progress' | 'done';

export type ImportMode = 'merge' | 'replace';

export type ReadingStatus = 'unread' | 'reading' | 'read';

export type GoalStatus = 'active' | 'completed' | 'archived';

export type FocusMode = 'pomodoro' | 'stopwatch';

export type FocusStatus = 'running' | 'completed' | 'cancelled';

export type ReflectionPeriod = 'daily' | 'weekly';

export interface ApiErrorBody {
  code: string;
  message: string;
  details?: Record<string, unknown>;
}

export interface ApiErrorPayload {
  error: ApiErrorBody;
}

export interface ResourceItem {
  type: ResourceType;
  title: string;
  url: string;
  note?: string;
}

export interface UnmetPrerequisite {
  id: string;
  title: string;
  mastery_status: MasteryStatus;
}

export interface Domain {
  id: string;
  name: string;
  description: string;
  sort_order: number;
  node_count: number;
  mastered_count: number;
}

export interface KnowledgeNode {
  id: string;
  domain_id: string;
  title: string;
  plain_intro: string;
  why_learn: string;
  bci_connection: string;
  priority: Priority;
  estimated_minutes: number;
  learning_topics: string[];
  recommended_resources: ResourceItem[];
  mastery_criteria: string[];
  practice_tasks: string[];
  prerequisite_ids: string[];
  unmet_prerequisites: UnmetPrerequisite[];
  mastery_status: MasteryStatus;
  mastery_source: MasterySource;
  mastery_updated_at: string | null;
  logged_minutes: number;
  linked_task_count: number;
  completed_task_count: number;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface KnowledgeNodeDetail extends KnowledgeNode {
  dependents: UnmetPrerequisite[];
  linked_tasks: DailyTask[];
  recent_study_logs: StudyLog[];
  note_md: string;
  note_updated_at: string | null;
  linked_papers: Paper[];
}

export interface NodeNoteResponse {
  node_id: string;
  content_md: string;
  updated_at: string;
}

export interface Paper {
  id: string;
  title: string;
  authors: string;
  year: number | null;
  venue: string;
  source_url: string;
  reading_status: ReadingStatus;
  node_id: string | null;
  node_title: string | null;
  unmet_prerequisites: UnmetPrerequisite[];
  summary_md: string;
  tags: string[];
  has_pdf: boolean;
  pdf_filename: string | null;
  pdf_size_bytes: number | null;
  pdf_uploaded_at: string | null;
  pdf_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface PaperListResponse {
  items: Paper[];
}

export interface PaperFilterParams {
  reading_status?: ReadingStatus | '';
  node_id?: string;
  tag?: string;
  q?: string;
}

export interface CreatePaperPayload {
  title: string;
  authors?: string;
  year?: number | null;
  venue?: string;
  source_url?: string;
  reading_status?: ReadingStatus;
  node_id?: string | null;
  summary_md?: string;
  tags?: string[];
}

export type UpdatePaperPayload = Partial<CreatePaperPayload>;

export interface DeletePaperResponse {
  deleted_id: string;
}

export interface KnowledgeNodePatchResponse extends KnowledgeNode {
  warning: string | null;
}

export interface TreeEdge {
  source_id: string;
  target_id: string;
}

export interface TreeSummary {
  total_nodes: number;
  core_nodes: number;
  recommended_nodes: number;
  advanced_nodes: number;
  mastered_nodes: number;
  core_mastered_nodes: number;
  in_progress_nodes: number;
  review_needed_nodes: number;
  not_started_nodes: number;
  total_estimated_minutes: number;
  core_estimated_minutes: number;
}

export interface TreeResponse {
  schema_version: string;
  domains: Domain[];
  nodes: KnowledgeNode[];
  edges: TreeEdge[];
  summary: TreeSummary;
}

export interface DeleteNodeResponse {
  deleted_id: string;
  unlinked_task_count: number;
  unlinked_log_count: number;
  removed_edge_count: number;
}

export interface CreateNodePayload {
  id?: string;
  domain_id: string;
  title: string;
  plain_intro: string;
  why_learn: string;
  bci_connection: string;
  priority: Priority;
  estimated_minutes: number;
  learning_topics: string[];
  recommended_resources: ResourceItem[];
  mastery_criteria: string[];
  practice_tasks: string[];
  prerequisite_ids?: string[];
  mastery_status?: MasteryStatus;
  sort_order?: number;
}

export type UpdateNodePayload = Partial<Omit<CreateNodePayload, 'id'>>;

export interface ExportDomainItem {
  id: string;
  name: string;
  description: string;
  sort_order: number;
}

export interface ExportNodeItem {
  id: string;
  domain_id: string;
  title: string;
  plain_intro: string;
  why_learn: string;
  bci_connection: string;
  priority: Priority;
  estimated_minutes: number;
  learning_topics: string[];
  recommended_resources: ResourceItem[];
  mastery_criteria: string[];
  practice_tasks: string[];
  prerequisite_ids: string[];
  sort_order: number;
  mastery_status?: MasteryStatus;
  mastery_source?: MasterySource;
  mastery_updated_at?: string | null;
}

export interface TreeExportData {
  schema_version: string;
  exported_at?: string;
  domains: ExportDomainItem[];
  nodes: ExportNodeItem[];
}

export interface TreeImportRequest {
  mode: ImportMode;
  preserve_progress: boolean;
  tree: {
    schema_version: string;
    domains: ExportDomainItem[];
    nodes: ExportNodeItem[];
  };
}

export interface TreeImportResponse {
  mode: ImportMode;
  domains_upserted: number;
  nodes_created: number;
  nodes_updated: number;
  nodes_removed: number;
  edge_count: number;
}

export interface DailyTask {
  id: string;
  title: string;
  task_date: string;
  status: TaskStatus;
  node_id: string | null;
  node_title: string | null;
  node_mastery_status: MasteryStatus | null;
  unmet_prerequisites: UnmetPrerequisite[];
  planned_minutes: number;
  actual_minutes: number;
  note: string;
  completed_at: string | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface DailyTaskListResponse {
  items: DailyTask[];
}

export interface CreateTaskPayload {
  title: string;
  task_date: string;
  status?: TaskStatus;
  node_id?: string | null;
  planned_minutes?: number;
  actual_minutes?: number;
  note?: string;
  sort_order?: number;
}

export interface UpdateTaskPayload {
  title?: string;
  task_date?: string;
  status?: TaskStatus;
  node_id?: string | null;
  planned_minutes?: number;
  actual_minutes?: number;
  note?: string;
  sort_order?: number;
}

export interface UpdateTaskResponse extends DailyTask {
  mastery_reminder: boolean;
}

export interface DeleteTaskResponse {
  deleted_id: string;
}

export interface StudyLog {
  id: string;
  study_date: string;
  duration_minutes: number;
  node_id: string | null;
  node_title: string | null;
  task_id: string | null;
  task_title: string | null;
  summary: string;
  created_at: string;
}

export interface StudyLogListResponse {
  items: StudyLog[];
  total_minutes: number;
}

export interface CreateStudyLogPayload {
  study_date: string;
  duration_minutes: number;
  node_id?: string | null;
  task_id?: string | null;
  summary?: string;
}

export interface DeleteStudyLogResponse {
  deleted_id: string;
}

export interface DomainProgress {
  domain_id: string;
  domain_name: string;
  total_nodes: number;
  core_nodes: number;
  mastered_nodes: number;
  core_mastered_nodes: number;
  logged_minutes: number;
}

export interface ProgressOverview {
  date: string;
  today_tasks_total: number;
  today_tasks_completed: number;
  today_logged_minutes: number;
  total_logged_minutes: number;
  active_study_days: number;
  tree_summary: TreeSummary;
  by_domain: DomainProgress[];
}

export interface HealthResponse {
  status: string;
  app_version: string;
  api_version: string;
  db_schema_version: number;
  node_count: number;
  task_count: number;
}

export interface FullExportData {
  export_version: string;
  db_schema_version: number;
  exported_at: string;
  domains: unknown[];
  nodes: unknown[];
  edges: unknown[];
  tasks: unknown[];
  study_logs: unknown[];
  node_notes?: unknown[];
  papers?: unknown[];
  weekly_goals?: unknown[];
  focus_sessions?: unknown[];
  reflections?: unknown[];
}

// Weekly Goals (API v1.1 - §4.10)
export interface WeeklyGoal {
  id: string;
  week_start: string;
  title: string;
  target_minutes: number;
  actual_minutes: number;
  node_id: string | null;
  node_title: string | null;
  status: GoalStatus;
  note: string;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface WeeklyGoalListResponse {
  items: WeeklyGoal[];
}

export interface WeeklyGoalFilterParams {
  week_start?: string;
  status?: GoalStatus | '';
}

export interface CreateWeeklyGoalPayload {
  week_start: string;
  title: string;
  target_minutes?: number;
  node_id?: string | null;
  status?: GoalStatus;
  note?: string;
  sort_order?: number;
}

export type UpdateWeeklyGoalPayload = Partial<CreateWeeklyGoalPayload>;

export interface DeleteWeeklyGoalResponse {
  deleted_id: string;
}

// Focus Sessions (API v1.1 - §4.11)
export interface FocusSession {
  id: string;
  mode: FocusMode;
  planned_minutes: number | null;
  started_at: string;
  ended_at: string | null;
  duration_minutes: number | null;
  status: FocusStatus;
  node_id: string | null;
  node_title: string | null;
  task_id: string | null;
  task_title: string | null;
  study_log_id: string | null;
  note: string;
  created_at: string;
}

export interface FocusSessionListResponse {
  items: FocusSession[];
  active_session: FocusSession | null;
}

export interface FocusSessionFilterParams {
  status?: FocusStatus | '';
  date_from?: string;
  date_to?: string;
  limit?: number;
}

export interface StartFocusSessionPayload {
  mode: FocusMode;
  planned_minutes?: number | null;
  node_id?: string | null;
  task_id?: string | null;
  note?: string;
}

export interface FinishFocusSessionPayload {
  study_date?: string;
  duration_minutes?: number;
  summary?: string;
}

export interface FinishFocusSessionResponse {
  session: FocusSession;
  study_log: StudyLog;
}

// Daily & Weekly Reflections (API v1.1 - §4.12)
export interface Reflection {
  period_type: ReflectionPeriod;
  period_key: string;
  content_md: string;
  mood: string;
  updated_at: string;
}

export interface ReflectionListResponse {
  items: Reflection[];
}

export interface ReflectionFilterParams {
  period_type?: ReflectionPeriod | '';
  key_from?: string;
  key_to?: string;
  limit?: number;
}

export interface UpsertReflectionPayload {
  content_md: string;
  mood?: string;
}

export interface DeleteReflectionResponse {
  deleted: boolean;
  period_type: ReflectionPeriod;
  period_key: string;
}

// Learning Analytics (API v1.1 - §4.13)
export interface DailyMinutesPoint {
  date: string;
  minutes: number;
  tasks_completed: number;
}

export interface DomainAnalyticsItem {
  domain_id: string;
  domain_name: string;
  minutes: number;
  mastered_nodes: number;
  total_nodes: number;
}

export interface PapersSummary {
  total: number;
  unread: number;
  reading: number;
  read: number;
}

export interface LearningAnalyticsResponse {
  days: number;
  start_date: string;
  end_date: string;
  total_minutes_in_range: number;
  active_days_in_range: number;
  current_streak_days: number;
  daily_minutes: DailyMinutesPoint[];
  by_domain: DomainAnalyticsItem[];
  papers_summary: PapersSummary;
}

export interface LearningAnalyticsParams {
  days?: number;
  end_date?: string;
}

export interface TreeFilterParams {
  domain?: string;
  priority?: Priority | '';
  mastery_status?: MasteryStatus | '';
  q?: string;
}

export interface TaskFilterParams {
  task_date?: string;
  status?: TaskStatus | '';
  node_id?: string;
}

export interface StudyLogFilterParams {
  date_from?: string;
  date_to?: string;
  node_id?: string;
  task_id?: string;
  limit?: number;
}
