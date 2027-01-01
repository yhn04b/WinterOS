import type {
  FocusMode,
  FocusStatus,
  GoalStatus,
  MasterySource,
  MasteryStatus,
  Priority,
  ReadingStatus,
  ResourceType,
  TaskStatus,
} from '../api/types';

export interface BadgeMeta {
  label: string;
  shortLabel?: string;
  description: string;
  badgeClass: string;
  dotClass: string;
  cardBorderClass?: string;
}

export const PRIORITY_ORDER: Priority[] = ['core', 'recommended', 'advanced'];

export const PRIORITY_META: Record<Priority, BadgeMeta> = {
  core: {
    label: '核心必学',
    shortLabel: '核心',
    description: '寒假主线，直接支撑 EEG 入门与理解 LaBraM 主干思路',
    badgeClass: 'bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-200',
    dotClass: 'bg-rose-500',
  },
  recommended: {
    label: '建议学习',
    shortLabel: '建议',
    description: '能明显加深理解或提升科研复现效率',
    badgeClass: 'bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-200',
    dotClass: 'bg-amber-500',
  },
  advanced: {
    label: '进阶拓展',
    shortLabel: '进阶',
    description: '寒假不强制要求完成，后续科研阶段按需深入',
    badgeClass: 'bg-slate-100 text-slate-600 ring-1 ring-inset ring-slate-200',
    dotClass: 'bg-slate-400',
  },
};

export const MASTERY_ORDER: MasteryStatus[] = [
  'not_started',
  'in_progress',
  'mastered',
  'review_needed',
];

export const MASTERY_META: Record<MasteryStatus, BadgeMeta> = {
  not_started: {
    label: '未开始',
    description: '尚未开始学习该知识点',
    badgeClass: 'bg-slate-100 text-slate-600 ring-1 ring-inset ring-slate-200',
    dotClass: 'bg-slate-400',
    cardBorderClass: 'border-slate-200',
  },
  in_progress: {
    label: '学习中',
    description: '正在理解概念或进行练习',
    badgeClass: 'bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-200',
    dotClass: 'bg-sky-500',
    cardBorderClass: 'border-sky-300',
  },
  mastered: {
    label: '已掌握',
    description: '对照掌握标准自评已基本掌握',
    badgeClass: 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200',
    dotClass: 'bg-emerald-500',
    cardBorderClass: 'border-emerald-300',
  },
  review_needed: {
    label: '需复习',
    description: '存在疑问或遗忘，需要回头巩固',
    badgeClass: 'bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-300',
    dotClass: 'bg-amber-500',
    cardBorderClass: 'border-amber-300',
  },
};

export const MASTERY_SOURCE_LABELS: Record<MasterySource, string> = {
  manual: '手动评估',
  assessment: '测试评估',
  practice: '实践评估',
};

export const RESOURCE_TYPE_OPTIONS: ResourceType[] = [
  'course',
  'doc',
  'paper',
  'video',
  'book',
  'repo',
  'article',
  'other',
];

export const RESOURCE_TYPE_LABELS: Record<ResourceType, string> = {
  course: '课程',
  doc: '文档',
  paper: '论文',
  video: '视频',
  book: '书籍',
  repo: '代码仓库',
  article: '文章',
  other: '其他',
};

export const TASK_STATUS_ORDER: TaskStatus[] = ['todo', 'in_progress', 'done'];

export const TASK_STATUS_META: Record<TaskStatus, BadgeMeta> = {
  todo: {
    label: '待办',
    description: '尚未开始',
    badgeClass: 'bg-slate-100 text-slate-700 ring-1 ring-inset ring-slate-200',
    dotClass: 'bg-slate-400',
  },
  in_progress: {
    label: '进行中',
    description: '正在执行',
    badgeClass: 'bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-200',
    dotClass: 'bg-sky-500',
  },
  done: {
    label: '已完成',
    description: '任务已完成',
    badgeClass: 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200',
    dotClass: 'bg-emerald-500',
  },
};

export const READING_STATUS_ORDER: ReadingStatus[] = ['unread', 'reading', 'read'];

export const READING_STATUS_META: Record<ReadingStatus, BadgeMeta> = {
  unread: {
    label: '未读',
    description: '已收藏，尚未开始阅读',
    badgeClass: 'bg-slate-100 text-slate-600 ring-1 ring-inset ring-slate-200',
    dotClass: 'bg-slate-400',
  },
  reading: {
    label: '在读',
    description: '正在精读或做笔记',
    badgeClass: 'bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-200',
    dotClass: 'bg-sky-500',
  },
  read: {
    label: '已读',
    description: '已完成本次阅读并记录要点',
    badgeClass: 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200',
    dotClass: 'bg-emerald-500',
  },
};

export const GOAL_STATUS_ORDER: GoalStatus[] = ['active', 'completed', 'archived'];

export const GOAL_STATUS_META: Record<GoalStatus, BadgeMeta> = {
  active: {
    label: '进行中',
    description: '本周正在推进的目标',
    badgeClass: 'bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-200',
    dotClass: 'bg-sky-500',
  },
  completed: {
    label: '已完成',
    description: '已达成目标',
    badgeClass: 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200',
    dotClass: 'bg-emerald-500',
  },
  archived: {
    label: '已归档',
    description: '已归档保留记录',
    badgeClass: 'bg-slate-100 text-slate-600 ring-1 ring-inset ring-slate-200',
    dotClass: 'bg-slate-400',
  },
};

export const FOCUS_MODE_LABELS: Record<FocusMode, string> = {
  pomodoro: '番茄钟',
  stopwatch: '正计时',
};

export const FOCUS_STATUS_META: Record<FocusStatus, BadgeMeta> = {
  running: {
    label: '专注中',
    description: '正在进行专注会话',
    badgeClass: 'bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-200',
    dotClass: 'bg-sky-500',
  },
  completed: {
    label: '已完成',
    description: '已结束并写入学习记录',
    badgeClass: 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200',
    dotClass: 'bg-emerald-500',
  },
  cancelled: {
    label: '已取消',
    description: '已取消，未写入学习记录',
    badgeClass: 'bg-slate-100 text-slate-600 ring-1 ring-inset ring-slate-200',
    dotClass: 'bg-slate-400',
  },
};

export const REFLECTION_MOOD_OPTIONS = [
  { value: '', label: '未标记' },
  { value: 'focused', label: '专注充实' },
  { value: 'steady', label: '平稳推进' },
  { value: 'curious', label: '收获启发' },
  { value: 'stuck', label: '有点卡壳' },
  { value: 'tired', label: '略感疲惫' },
] as const;
