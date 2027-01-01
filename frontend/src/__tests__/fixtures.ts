import type {
  DailyTask,
  Domain,
  FocusSession,
  KnowledgeNode,
  KnowledgeNodeDetail,
  LearningAnalyticsResponse,
  Paper,
  ProgressOverview,
  Reflection,
  StudyLog,
  TreeResponse,
  WeeklyGoal,
} from '../api/types';

export const mockDomains: Domain[] = [
  {
    id: 'python_sci',
    name: 'Python 进阶与科学计算',
    description: '掌握 NumPy 与科学计算基础',
    sort_order: 10,
    node_count: 1,
    mastered_count: 1,
  },
  {
    id: 'dsp',
    name: '数字信号处理',
    description: '面向 EEG 节律与频谱分析的直觉',
    sort_order: 30,
    node_count: 1,
    mastered_count: 0,
  },
];

export const mockNodeNumpy: KnowledgeNode = {
  id: 'python_numpy',
  domain_id: 'python_sci',
  title: 'NumPy 数组与向量化',
  plain_intro: '用整齐的多维表格高效处理数字数组。',
  why_learn: 'EEG 原始数据本质上就是「通道 × 时间点」的矩阵。',
  bci_connection: '读取和切片脑电信号数据都依赖 NumPy。',
  priority: 'core',
  estimated_minutes: 90,
  learning_topics: ['ndarray 形状与轴', '广播机制', '切片与均值'],
  recommended_resources: [
    {
      type: 'doc',
      title: 'NumPy 官方快速入门',
      url: 'https://numpy.org/doc/stable/user/quickstart.html',
      note: '边敲边学',
    },
  ],
  mastery_criteria: [
    '能独立创建 (16, 1000) 形状的模拟 EEG 数组',
    '能按时间轴求均值和标准差',
  ],
  practice_tasks: ['用 NumPy 生成正弦波并计算 RMS'],
  prerequisite_ids: [],
  unmet_prerequisites: [],
  mastery_status: 'mastered',
  mastery_source: 'manual',
  mastery_updated_at: '2026-12-30T10:00:00Z',
  logged_minutes: 95,
  linked_task_count: 1,
  completed_task_count: 1,
  sort_order: 10,
  created_at: '2026-12-30T08:00:00Z',
  updated_at: '2026-12-30T10:00:00Z',
};

export const mockNodeFft: KnowledgeNode = {
  id: 'dsp_fft',
  domain_id: 'dsp',
  title: '傅里叶变换与频谱直觉',
  plain_intro: '把起伏的时间波形拆解成不同快慢频率成分的配方。',
  why_learn: 'EEG 原始波形肉眼难辨，频域是理解脑电节律的钥匙。',
  bci_connection: '用来观察 alpha(8-13Hz)、beta(13-30Hz) 等频带能量变化。',
  priority: 'core',
  estimated_minutes: 120,
  learning_topics: ['时域与频域直觉', 'FFT 与频率轴对应关系', '功率谱密度 PSD'],
  recommended_resources: [
    {
      type: 'video',
      title: '3Blue1Brown：形象理解傅里叶变换',
      url: 'https://www.bilibili.com/',
      note: '建立直觉，无需先死磕推导',
    },
  ],
  mastery_criteria: [
    '能用自己的话说出时域信号和频谱的关系',
    '能解释采样率 Fs 为什么决定了可见的最高频率 Fs/2',
  ],
  practice_tasks: ['用 NumPy 合成 10Hz+30Hz 正弦波并画出 FFT 幅值谱'],
  prerequisite_ids: ['math_linear_algebra'],
  unmet_prerequisites: [
    {
      id: 'math_linear_algebra',
      title: '向量、矩阵与点积直觉',
      mastery_status: 'in_progress',
    },
  ],
  mastery_status: 'not_started',
  mastery_source: 'manual',
  mastery_updated_at: null,
  logged_minutes: 45,
  linked_task_count: 1,
  completed_task_count: 0,
  sort_order: 10,
  created_at: '2026-12-30T08:00:00Z',
  updated_at: '2026-12-30T08:00:00Z',
};

export const mockPaperLabram: Paper = {
  id: 'p_01',
  title: 'Large Brain Model for Learning Generic Representations with Tremendous EEG Data in BCI',
  authors: 'Wei-Bang Jiang, Li-Ming Zhao, Bao-Liang Lu',
  year: 2024,
  venue: 'ICLR 2024',
  source_url: 'https://arxiv.org/abs/2405.18765',
  reading_status: 'reading',
  node_id: 'dsp_fft',
  node_title: '傅里叶变换与频谱直觉',
  unmet_prerequisites: [
    {
      id: 'math_linear_algebra',
      title: '向量、矩阵与点积直觉',
      mastery_status: 'in_progress',
    },
  ],
  summary_md: '核心思路：先训练 VQNSP，再做掩码脑电建模。',
  tags: ['LaBraM', 'Foundation Model'],
  has_pdf: true,
  pdf_filename: 'labram-2024.pdf',
  pdf_size_bytes: 4123456,
  pdf_uploaded_at: '2026-12-31T16:40:00Z',
  pdf_url: '/api/v1/papers/p_01/pdf',
  created_at: '2026-12-31T16:35:00Z',
  updated_at: '2026-12-31T16:40:00Z',
};

export const mockPaperNoPdf: Paper = {
  id: 'p_02',
  title: 'EEGNet: A Compact Convolutional Neural Network for EEG-based BCIs',
  authors: 'Vernon J. Lawhern et al.',
  year: 2018,
  venue: 'J. Neural Eng.',
  source_url: '',
  reading_status: 'unread',
  node_id: 'python_numpy',
  node_title: 'NumPy 数组与向量化',
  unmet_prerequisites: [],
  summary_md: '',
  tags: ['CNN', 'EEG'],
  has_pdf: false,
  pdf_filename: null,
  pdf_size_bytes: null,
  pdf_uploaded_at: null,
  pdf_url: null,
  created_at: '2026-12-31T10:00:00Z',
  updated_at: '2026-12-31T10:00:00Z',
};

export const mockNodeFftDetail: KnowledgeNodeDetail = {
  ...mockNodeFft,
  dependents: [
    {
      id: 'eeg_bands',
      title: 'EEG 经典频段与伪迹常识',
      mastery_status: 'not_started',
    },
  ],
  linked_tasks: [],
  recent_study_logs: [],
  note_md: '',
  note_updated_at: null,
  linked_papers: [],
};

export const mockTreeResponse: TreeResponse = {
  schema_version: '1.0',
  domains: mockDomains,
  nodes: [mockNodeNumpy, mockNodeFft],
  edges: [{ source_id: 'python_numpy', target_id: 'dsp_fft' }],
  summary: {
    total_nodes: 2,
    core_nodes: 2,
    recommended_nodes: 0,
    advanced_nodes: 0,
    mastered_nodes: 1,
    core_mastered_nodes: 1,
    in_progress_nodes: 0,
    review_needed_nodes: 0,
    not_started_nodes: 1,
    total_estimated_minutes: 210,
    core_estimated_minutes: 210,
  },
};

export const mockTask: DailyTask = {
  id: 't_01',
  title: '看完 3Blue1Brown 傅里叶变换视频并写下 3 句话总结',
  task_date: '2026-12-31',
  status: 'todo',
  node_id: 'dsp_fft',
  node_title: '傅里叶变换与频谱直觉',
  node_mastery_status: 'not_started',
  unmet_prerequisites: [
    {
      id: 'math_linear_algebra',
      title: '向量、矩阵与点积直觉',
      mastery_status: 'in_progress',
    },
  ],
  planned_minutes: 45,
  actual_minutes: 0,
  note: '关注频率分量与内积的关系',
  completed_at: null,
  sort_order: 0,
  created_at: '2026-12-31T08:00:00Z',
  updated_at: '2026-12-31T08:00:00Z',
};

export const mockStudyLog: StudyLog = {
  id: 'l_01',
  study_date: '2026-12-31',
  duration_minutes: 45,
  node_id: 'dsp_fft',
  node_title: '傅里叶变换与频谱直觉',
  task_id: 't_01',
  task_title: '看完 3Blue1Brown 傅里叶变换视频并写下 3 句话总结',
  summary: '理解了时域和频域的基本对应关系，但窗函数还没搞懂',
  created_at: '2026-12-31T09:00:00Z',
};

export const mockOverview: ProgressOverview = {
  date: '2026-12-31',
  today_tasks_total: 3,
  today_tasks_completed: 1,
  today_logged_minutes: 45,
  total_logged_minutes: 180,
  active_study_days: 3,
  tree_summary: {
    total_nodes: 30,
    core_nodes: 16,
    recommended_nodes: 10,
    advanced_nodes: 4,
    mastered_nodes: 6,
    core_mastered_nodes: 5,
    in_progress_nodes: 4,
    review_needed_nodes: 1,
    not_started_nodes: 19,
    total_estimated_minutes: 4200,
    core_estimated_minutes: 2200,
  },
  by_domain: [
    {
      domain_id: 'python_sci',
      domain_name: 'Python 进阶与科学计算',
      total_nodes: 4,
      core_nodes: 3,
      mastered_nodes: 2,
      core_mastered_nodes: 2,
      logged_minutes: 95,
    },
    {
      domain_id: 'dsp',
      domain_name: '数字信号处理',
      total_nodes: 4,
      core_nodes: 2,
      mastered_nodes: 1,
      core_mastered_nodes: 1,
      logged_minutes: 85,
    },
  ],
};

export const mockWeeklyGoal: WeeklyGoal = {
  id: 'wg_01',
  week_start: '2026-12-28',
  title: '看懂时域与频域并画出一次 FFT 幅值谱',
  target_minutes: 180,
  actual_minutes: 90,
  node_id: 'dsp_fft',
  node_title: '傅里叶变换与频谱直觉',
  status: 'active',
  note: '先看直觉视频再做 NumPy 实验',
  sort_order: 0,
  created_at: '2026-12-28T08:00:00Z',
  updated_at: '2026-12-31T10:00:00Z',
};

export const mockFocusSessionRunning: FocusSession = {
  id: 'fs_01',
  mode: 'pomodoro',
  planned_minutes: 25,
  started_at: new Date(Date.now() - 5 * 60 * 1000).toISOString(),
  ended_at: null,
  duration_minutes: null,
  status: 'running',
  node_id: 'dsp_fft',
  node_title: '傅里叶变换与频谱直觉',
  task_id: 't_01',
  task_title: '看完 3Blue1Brown 傅里叶变换视频并写下 3 句话总结',
  study_log_id: null,
  note: '梳理 FFT 频率轴',
  created_at: new Date(Date.now() - 5 * 60 * 1000).toISOString(),
};

export const mockFocusSessionDone: FocusSession = {
  id: 'fs_02',
  mode: 'stopwatch',
  planned_minutes: null,
  started_at: '2026-12-31T14:00:00Z',
  ended_at: '2026-12-31T14:40:00Z',
  duration_minutes: 40,
  status: 'completed',
  node_id: 'python_numpy',
  node_title: 'NumPy 数组与向量化',
  task_id: null,
  task_title: null,
  study_log_id: 'l_01',
  note: '练习广播与切片',
  created_at: '2026-12-31T14:00:00Z',
};

export const mockReflectionDaily: Reflection = {
  period_type: 'daily',
  period_key: '2026-12-31',
  content_md: '今天搞懂了采样率，$f_s / 2$ 是奈奎斯特频率。',
  mood: 'steady',
  updated_at: '2026-12-31T20:00:00Z',
};

export const mockLearningAnalytics: LearningAnalyticsResponse = {
  days: 14,
  start_date: '2026-12-18',
  end_date: '2026-12-31',
  total_minutes_in_range: 240,
  active_days_in_range: 4,
  current_streak_days: 3,
  daily_minutes: [
    { date: '2026-12-28', minutes: 45, tasks_completed: 1 },
    { date: '2026-12-29', minutes: 60, tasks_completed: 2 },
    { date: '2026-12-30', minutes: 90, tasks_completed: 1 },
    { date: '2026-12-31', minutes: 45, tasks_completed: 1 },
  ],
  by_domain: [
    {
      domain_id: 'dsp',
      domain_name: '数字信号处理',
      minutes: 150,
      mastered_nodes: 1,
      total_nodes: 4,
    },
    {
      domain_id: 'python_sci',
      domain_name: 'Python 进阶与科学计算',
      minutes: 90,
      mastered_nodes: 2,
      total_nodes: 4,
    },
  ],
  papers_summary: { total: 5, unread: 2, reading: 2, read: 1 },
};

export function jsonResponse(body: unknown, status = 200, headers?: Record<string, string>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...headers,
    },
  });
}
