CREATE TABLE knowledge_domains (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE knowledge_nodes (
    id TEXT PRIMARY KEY,
    domain_id TEXT NOT NULL REFERENCES knowledge_domains(id) ON DELETE RESTRICT,
    title TEXT NOT NULL,
    plain_intro TEXT NOT NULL,
    why_learn TEXT NOT NULL,
    bci_connection TEXT NOT NULL,
    priority TEXT NOT NULL CHECK (priority IN ('core', 'recommended', 'advanced')),
    mastery_status TEXT NOT NULL DEFAULT 'not_started' CHECK (mastery_status IN ('not_started', 'in_progress', 'mastered', 'review_needed')),
    mastery_source TEXT NOT NULL DEFAULT 'manual' CHECK (mastery_source IN ('manual', 'assessment', 'practice')),
    mastery_updated_at TEXT,
    estimated_minutes INTEGER NOT NULL CHECK (estimated_minutes > 0),
    learning_topics_json TEXT NOT NULL,
    recommended_resources_json TEXT NOT NULL,
    mastery_criteria_json TEXT NOT NULL,
    practice_tasks_json TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE knowledge_edges (
    source_id TEXT NOT NULL REFERENCES knowledge_nodes(id) ON DELETE CASCADE,
    target_id TEXT NOT NULL REFERENCES knowledge_nodes(id) ON DELETE CASCADE,
    PRIMARY KEY (source_id, target_id),
    CHECK (source_id <> target_id)
);

CREATE TABLE daily_tasks (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    task_date TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'todo' CHECK (status IN ('todo', 'in_progress', 'done')),
    node_id TEXT REFERENCES knowledge_nodes(id) ON DELETE SET NULL,
    planned_minutes INTEGER NOT NULL DEFAULT 0 CHECK (planned_minutes >= 0),
    actual_minutes INTEGER NOT NULL DEFAULT 0 CHECK (actual_minutes >= 0),
    note TEXT NOT NULL DEFAULT '',
    completed_at TEXT,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE study_logs (
    id TEXT PRIMARY KEY,
    study_date TEXT NOT NULL,
    duration_minutes INTEGER NOT NULL CHECK (duration_minutes >= 1 AND duration_minutes <= 1440),
    node_id TEXT REFERENCES knowledge_nodes(id) ON DELETE SET NULL,
    task_id TEXT REFERENCES daily_tasks(id) ON DELETE SET NULL,
    summary TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
);

CREATE INDEX edges_target ON knowledge_edges(target_id);
CREATE INDEX tasks_node ON daily_tasks(node_id);
CREATE INDEX tasks_date ON daily_tasks(task_date);
CREATE INDEX logs_node ON study_logs(node_id);
CREATE INDEX logs_task ON study_logs(task_id);
CREATE INDEX logs_date ON study_logs(study_date, created_at);
