-- StudyPath baseline schema (MVP). One Postgres schema per domain module
-- (ADR-0003). Column names mirror packages/db/src/schema/*.ts exactly.

CREATE EXTENSION IF NOT EXISTS vector;

CREATE SCHEMA IF NOT EXISTS platform;
CREATE SCHEMA IF NOT EXISTS paths;
CREATE SCHEMA IF NOT EXISTS resources;
CREATE SCHEMA IF NOT EXISTS analysis;
CREATE SCHEMA IF NOT EXISTS scheduling;
CREATE SCHEMA IF NOT EXISTS study;

-- ---------------------------------------------------------------- platform --
CREATE TABLE platform.users (
  id            uuid PRIMARY KEY,
  email         text NOT NULL UNIQUE,
  display_name  text,
  timezone      text NOT NULL DEFAULT 'UTC',
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE platform.outbox (
  id             uuid PRIMARY KEY,
  type           text NOT NULL,
  payload        jsonb NOT NULL,
  created_at     timestamptz NOT NULL DEFAULT now(),
  dispatched_at  timestamptz
);
CREATE INDEX outbox_undispatched_idx ON platform.outbox (created_at) WHERE dispatched_at IS NULL;

-- ------------------------------------------------------------------- paths --
CREATE TABLE paths.learning_paths (
  id               uuid PRIMARY KEY,
  user_id          uuid NOT NULL,
  name             text NOT NULL,
  goal_type        text NOT NULL DEFAULT 'general',
  target_outcome   text,
  level            text NOT NULL DEFAULT 'beginner',
  depth            text NOT NULL DEFAULT 'standard',
  start_date       date NOT NULL,
  deadline         date,
  status           text NOT NULL DEFAULT 'active',
  priority_weight  integer NOT NULL DEFAULT 5,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX learning_paths_user_idx ON paths.learning_paths (user_id);

CREATE TABLE paths.path_availability (
  id        uuid PRIMARY KEY,
  path_id   uuid NOT NULL,
  weekday   integer NOT NULL,
  minutes   integer NOT NULL DEFAULT 0
);
CREATE INDEX path_availability_path_idx ON paths.path_availability (path_id);

-- --------------------------------------------------------------- resources --
CREATE TABLE resources.resources (
  id              uuid PRIMARY KEY,
  user_id         uuid NOT NULL,
  path_id         uuid NOT NULL,
  kind            text NOT NULL,
  source_url      text,
  storage_key     text,
  raw_text        text,
  title           text,
  status          text NOT NULL DEFAULT 'pending',
  failure_reason  text,
  content_hash    text,
  role            text NOT NULL DEFAULT 'main',
  completed       boolean NOT NULL DEFAULT false,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX resources_path_idx ON resources.resources (path_id);
CREATE INDEX resources_user_idx ON resources.resources (user_id);
CREATE INDEX resources_hash_idx ON resources.resources (content_hash);

CREATE TABLE resources.resource_chunks (
  id           uuid PRIMARY KEY,
  resource_id  uuid NOT NULL,
  seq          integer NOT NULL,
  text         text NOT NULL,
  range        jsonb,
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX resource_chunks_resource_idx ON resources.resource_chunks (resource_id);

-- ---------------------------------------------------------------- analysis --
CREATE TABLE analysis.topics (
  id                uuid PRIMARY KEY,
  user_id           uuid NOT NULL,
  path_id           uuid NOT NULL,
  parent_id         uuid,
  title             text NOT NULL,
  summary           text,
  difficulty        text NOT NULL DEFAULT 'medium',
  estimate_minutes  integer NOT NULL DEFAULT 30,
  order_key         text NOT NULL,
  status            text NOT NULL DEFAULT 'pending',
  ai_generated      boolean NOT NULL DEFAULT true,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX topics_path_idx ON analysis.topics (path_id);
CREATE INDEX topics_parent_idx ON analysis.topics (parent_id);

CREATE TABLE analysis.topic_prerequisites (
  topic_id           uuid NOT NULL,
  requires_topic_id  uuid NOT NULL,
  PRIMARY KEY (topic_id, requires_topic_id)
);

CREATE TABLE analysis.topic_sources (
  id           uuid PRIMARY KEY,
  topic_id     uuid NOT NULL,
  resource_id  uuid NOT NULL,
  range        jsonb,
  recommended  boolean NOT NULL DEFAULT false
);
CREATE INDEX topic_sources_topic_idx ON analysis.topic_sources (topic_id);
CREATE INDEX topic_sources_resource_idx ON analysis.topic_sources (resource_id);

CREATE TABLE analysis.analysis_runs (
  id                   uuid PRIMARY KEY,
  resource_id          uuid NOT NULL,
  model                text NOT NULL,
  prompt_version       text NOT NULL,
  input_tokens         integer NOT NULL DEFAULT 0,
  output_tokens        integer NOT NULL DEFAULT 0,
  cost_estimate_micros integer NOT NULL DEFAULT 0,
  status               text NOT NULL,
  created_at           timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE analysis.outline_cache (
  content_hash    text NOT NULL,
  prompt_version  text NOT NULL,
  outline_json    jsonb NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (content_hash, prompt_version)
);

-- -------------------------------------------------------------- scheduling --
CREATE TABLE scheduling.plan_runs (
  id               uuid PRIMARY KEY,
  user_id          uuid NOT NULL,
  path_id          uuid NOT NULL,
  feasible         boolean NOT NULL,
  overflow_minutes integer NOT NULL DEFAULT 0,
  horizon_start    date NOT NULL,
  horizon_end      date NOT NULL,
  report           jsonb NOT NULL,
  params_json      jsonb NOT NULL,
  created_at       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX plan_runs_path_idx ON scheduling.plan_runs (path_id);

CREATE TABLE scheduling.tasks (
  id                uuid PRIMARY KEY,
  user_id           uuid NOT NULL,
  path_id           uuid NOT NULL,
  plan_run_id       uuid NOT NULL,
  topic_id          uuid NOT NULL,
  resource_id       uuid,
  title             text NOT NULL,
  scheduled_date    date NOT NULL,
  estimate_minutes  integer NOT NULL,
  range             jsonb,
  status            text NOT NULL DEFAULT 'scheduled',
  difficulty_rating text,
  seq               integer NOT NULL DEFAULT 0,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX tasks_path_idx ON scheduling.tasks (path_id);
CREATE INDEX tasks_user_date_idx ON scheduling.tasks (user_id, scheduled_date);
CREATE INDEX tasks_topic_idx ON scheduling.tasks (topic_id);

-- ------------------------------------------------------------------- study --
CREATE TABLE study.notes (
  id          uuid PRIMARY KEY,
  user_id     uuid NOT NULL,
  path_id     uuid NOT NULL,
  topic_id    uuid NOT NULL UNIQUE,
  body        text NOT NULL DEFAULT '',
  anchor_ref  jsonb,
  updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX notes_topic_idx ON study.notes (topic_id);

CREATE TABLE study.task_time (
  task_id   uuid NOT NULL,
  user_id   uuid NOT NULL,
  day       date NOT NULL,
  seconds   integer NOT NULL DEFAULT 0,
  PRIMARY KEY (task_id, day)
);
CREATE INDEX task_time_user_day_idx ON study.task_time (user_id, day);
