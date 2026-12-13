alter table answers add column previous_result text;
alter table answers add column previous_checked_at timestamptz;
alter table answers add column previous_comment text;
alter table answers add column previous_commented_at timestamptz;
alter table answers add column previous_submitted_at timestamptz;

alter table answers add constraint answers_previous_result_check
    check (previous_result in ('correct', 'wrong'));
alter table answers add constraint answers_previous_verdict_pair_check
    check ((previous_result is null) = (previous_checked_at is null));
alter table answers add constraint answers_previous_comment_pair_check
    check ((previous_comment is null) = (previous_commented_at is null));
alter table answers add constraint answers_previous_submitted_check
    check ((previous_submitted_at is null) = (previous_result is null and previous_comment is null));
