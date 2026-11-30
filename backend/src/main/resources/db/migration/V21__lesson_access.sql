alter table lessons add constraint lessons_id_course_uq unique (id, course_id);

create table lesson_access (
    course_id  uuid        not null,
    student_id uuid        not null,
    lesson_id  uuid        not null,
    opened_at  timestamptz not null,
    primary key (course_id, student_id, lesson_id),
    foreign key (course_id, student_id)
        references course_assignments (course_id, student_id) on delete cascade,
    foreign key (lesson_id, course_id)
        references lessons (id, course_id) on delete cascade
);
create index lesson_access_lesson_idx on lesson_access (lesson_id);
