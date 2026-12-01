create table item_media (
    item_id  uuid not null references items (id) on delete cascade,
    media_id uuid not null references media_files (id) on delete restrict,
    primary key (item_id, media_id)
);
create index item_media_media_idx on item_media (media_id);
