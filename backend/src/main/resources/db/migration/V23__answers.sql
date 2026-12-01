create table answers (
    student_id     uuid        not null,
    item_id        uuid        not null references items (id) on delete cascade,
    course_id      uuid        not null,
    item_type      text        not null,
    result         text        not null check (result in ('correct', 'wrong', 'unchecked')),
    answer         jsonb       not null,
    item_version   bigint      not null,
    item_snapshot  jsonb       not null,
    submitted_at   timestamptz not null,
    primary key (student_id, item_id),
    foreign key (course_id, student_id)
        references course_assignments (course_id, student_id) on delete cascade
);
create index answers_course_student_idx on answers (course_id, student_id);
create index answers_item_idx on answers (item_id);
