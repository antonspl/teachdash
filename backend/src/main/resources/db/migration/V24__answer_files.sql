alter table media_files add column student_id uuid references users (id) on delete cascade;
create index media_files_student_idx on media_files (student_id);

create table answer_media (
    student_id uuid not null,
    item_id    uuid not null,
    media_id   uuid not null unique references media_files (id) on delete restrict,
    primary key (student_id, item_id, media_id),
    foreign key (student_id, item_id) references answers (student_id, item_id) on delete cascade
);
