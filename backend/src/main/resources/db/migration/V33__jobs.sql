create table jobs (
    id              uuid        primary key,
    type            text        not null,
    payload         jsonb       not null default '{}',
    status          text        not null check (status in ('queued', 'running', 'done', 'failed')),
    attempts        int         not null default 0,
    max_attempts    int         not null default 5,
    run_at          timestamptz not null,
    locked_until    timestamptz,
    last_error      text,
    progress        jsonb,
    concurrency_key text,
    created_at      timestamptz not null,
    finished_at     timestamptz
);
create index jobs_status_run_at_idx on jobs (status, run_at);
create index jobs_running_type_key_idx on jobs (type, concurrency_key) where status = 'running';
