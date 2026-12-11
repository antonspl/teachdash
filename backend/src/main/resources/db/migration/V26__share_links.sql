create table share_links (
    id         uuid        primary key,
    teacher_id uuid        not null references users (id) on delete cascade,
    course_id  uuid        references courses (id) on delete cascade,
    lesson_id  uuid        references lessons (id) on delete cascade,
    token_hash varchar(64) not null unique,
    created_at timestamptz not null,
    check ((course_id is null) <> (lesson_id is null))
);
create unique index share_links_course_uq on share_links (course_id) where course_id is not null;
create unique index share_links_lesson_uq on share_links (lesson_id) where lesson_id is not null;
create index share_links_teacher_idx on share_links (teacher_id);
