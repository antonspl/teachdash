create table homework (
    id                uuid        primary key,
    teacher_id        uuid        not null references users (id) on delete cascade,
    course_id         uuid        not null,
    student_id        uuid        not null,
    title             text,
    instruction       text,
    due_date          date,
    status            text        not null default 'new'
        check (status in ('new', 'on review', 'returned', 'completed')),
    created_at        timestamptz not null,
    updated_at        timestamptz not null,
    sent_at           timestamptz,
    completed_at      timestamptz,
    review_comment    text,
    review_comment_at timestamptz,
    foreign key (course_id, student_id)
        references course_assignments (course_id, student_id) on delete cascade
);
create index homework_course_student_idx on homework (course_id, student_id, created_at desc);

create table homework_items (
    homework_id uuid not null references homework (id) on delete cascade,
    item_id     uuid not null references items (id) on delete cascade,
    position    int  not null,
    state       text not null default 'todo' check (state in ('todo', 'done', 'redo')),
    primary key (homework_id, item_id)
);
create index homework_items_item_idx on homework_items (item_id);

-- A homework left with no items is deleted, whichever path removed the last item row.
create function homework_delete_empty() returns trigger as $$
begin
    delete from homework h
    where h.id = old.homework_id
      and not exists (select 1 from homework_items i where i.homework_id = old.homework_id);
    return null;
end;
$$ language plpgsql;

create trigger homework_items_empty
    after delete on homework_items
    for each row execute function homework_delete_empty();
