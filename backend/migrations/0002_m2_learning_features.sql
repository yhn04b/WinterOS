CREATE TABLE node_notes (
    node_id TEXT PRIMARY KEY REFERENCES knowledge_nodes(id) ON DELETE CASCADE,
    content_md TEXT NOT NULL DEFAULT '',
    updated_at TEXT NOT NULL
);

CREATE TABLE papers (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    authors TEXT NOT NULL DEFAULT '',
    year INTEGER CHECK (year IS NULL OR (year >= 1900 AND year <= 2100)),
    venue TEXT NOT NULL DEFAULT '',
    source_url TEXT NOT NULL DEFAULT '',
    reading_status TEXT NOT NULL DEFAULT 'unread' CHECK (reading_status IN ('unread', 'reading', 'read')),
    node_id TEXT REFERENCES knowledge_nodes(id) ON DELETE SET NULL,
    summary_md TEXT NOT NULL DEFAULT '',
    tags_json TEXT NOT NULL DEFAULT '[]',
    pdf_filename TEXT,
    pdf_storage_key TEXT,
    pdf_size_bytes INTEGER CHECK (pdf_size_bytes IS NULL OR pdf_size_bytes >= 0),
    pdf_uploaded_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE INDEX papers_node ON papers(node_id);
CREATE INDEX papers_status ON papers(reading_status);

CREATE TABLE weekly_goals (
    id TEXT PRIMARY KEY,
    week_start TEXT NOT NULL,
    title TEXT NOT NULL,
    target_minutes INTEGER NOT NULL DEFAULT 0 CHECK (target_minutes >= 0),
    node_id TEXT REFERENCES knowledge_nodes(id) ON DELETE SET NULL,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'archived')),
    note TEXT NOT NULL DEFAULT '',
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE INDEX weekly_goals_week ON weekly_goals(week_start, status);

CREATE TABLE focus_sessions (
    id TEXT PRIMARY KEY,
    mode TEXT NOT NULL CHECK (mode IN ('pomodoro', 'stopwatch')),
    planned_minutes INTEGER CHECK (planned_minutes IS NULL OR (planned_minutes >= 1 AND planned_minutes <= 180)),
    started_at TEXT NOT NULL,
    ended_at TEXT,
    duration_minutes INTEGER CHECK (duration_minutes IS NULL OR (duration_minutes >= 1 AND duration_minutes <= 1440)),
    status TEXT NOT NULL DEFAULT 'running' CHECK (status IN ('running', 'completed', 'cancelled')),
    node_id TEXT REFERENCES knowledge_nodes(id) ON DELETE SET NULL,
    task_id TEXT REFERENCES daily_tasks(id) ON DELETE SET NULL,
    study_log_id TEXT REFERENCES study_logs(id) ON DELETE SET NULL,
    note TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
);

CREATE UNIQUE INDEX focus_single_running ON focus_sessions(status) WHERE status = 'running';
CREATE INDEX focus_started ON focus_sessions(started_at);

CREATE TABLE reflections (
    period_type TEXT NOT NULL CHECK (period_type IN ('daily', 'weekly')),
    period_key TEXT NOT NULL,
    content_md TEXT NOT NULL DEFAULT '',
    mood TEXT NOT NULL DEFAULT '',
    updated_at TEXT NOT NULL,
    PRIMARY KEY (period_type, period_key)
);
