create table live_sessions (
    id         uuid        primary key,
    teacher_id uuid        not null,
    course_id  uuid        not null,
    lesson_id  uuid        not null,
    started_at timestamptz not null,
    ended_at   timestamptz,
    foreign key (course_id, teacher_id)
        references courses (id, teacher_id) on delete cascade,
    foreign key (lesson_id, course_id)
        references lessons (id, course_id) on delete cascade
);
create unique index live_sessions_one_active on live_sessions (teacher_id) where ended_at is null;
create index live_sessions_lesson_idx on live_sessions (course_id, lesson_id);

create table live_session_participants (
    session_id uuid not null references live_sessions (id) on delete cascade,
    course_id  uuid not null,
    student_id uuid not null,
    lesson_id  uuid not null,
    primary key (session_id, student_id),
    foreign key (student_id, course_id, lesson_id)
        references lesson_access (student_id, course_id, lesson_id) on delete cascade
);
create index live_session_participants_access_idx
    on live_session_participants (student_id, course_id, lesson_id);
