create table media_files (
    id           uuid        primary key,
    teacher_id   uuid        not null references users (id) on delete cascade,
    kind         text        not null check (kind in ('image', 'audio')),
    content_type text        not null,
    size_bytes   bigint      not null check (size_bytes > 0),
    sha256       char(64)    not null,
    storage_key  text        not null unique,
    created_at   timestamptz not null
);
create index media_files_teacher_idx on media_files (teacher_id);
