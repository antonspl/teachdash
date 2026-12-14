alter table live_sessions
    add column follow_part_id uuid references parts (id) on delete set null,
    add column focus_item_id uuid references items (id) on delete set null,
    add column state_updated_at timestamptz;
