#!/usr/bin/env bash
# Tests check-migration-order.sh on temp git repositories. Each case builds a repo whose
# commit "main" is stored as refs/remotes/origin/main, applies the case's changes in a
# second commit and runs the script there with GITHUB_EVENT_NAME set.
set -uo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

migration_dir="backend/src/main/resources/db/migration"
failures=0
cases=0

git_quiet() {
  git -c user.name=test -c user.email=test@example.com "$@" >/dev/null
}

# new_repo <main migration file>...: creates $repo with the given files on "main".
# An empty list creates the directory with a .gitkeep, so git still tracks it.
new_repo() {
  repo=$(mktemp -d "$work/repo.XXXXXX")
  mkdir -p "$repo/scripts" "$repo/$migration_dir"
  cp "$here/check-migration-order.sh" "$repo/scripts/"
  local file
  for file in "$@"; do
    echo "select 1;" >"$repo/$migration_dir/$file"
  done
  if [ $# -eq 0 ]; then
    touch "$repo/$migration_dir/.gitkeep"
  fi
  git -C "$repo" init --quiet
  git_quiet -C "$repo" add -A
  git_quiet -C "$repo" commit -m main
  git -C "$repo" update-ref refs/remotes/origin/main HEAD
}

# add_file <file>: adds a migration in the working tree.
add_file() {
  echo "select 2;" >"$repo/$migration_dir/$1"
}

# commit_changes: commits everything as the PR commit.
commit_changes() {
  git_quiet -C "$repo" add -A
  git_quiet -C "$repo" commit -m pr
}

# expect <name> <event> <expected exit code> <expected output text>
expect() {
  local name="$1" event="$2" want_rc="$3" want_text="$4" out rc
  out=$(cd "$repo" && GITHUB_EVENT_NAME="$event" bash scripts/check-migration-order.sh 2>&1)
  rc=$?
  cases=$((cases + 1))
  if [ "$rc" -eq "$want_rc" ] && [[ "$out" == *"$want_text"* ]]; then
    echo "ok   $name"
  else
    failures=$((failures + 1))
    echo "FAIL $name (exit $rc, want $want_rc, want text: $want_text)"
    echo "$out"
  fi
}

new_repo V1__a.sql V2__b.sql
add_file V2__c.sql
commit_changes
expect "duplicate version" pull_request 1 "Duplicate migration version V2: V2__b.sql and V2__c.sql"

new_repo V1__a.sql V3__b.sql
add_file V2__c.sql
commit_changes
expect "lower version added" pull_request 1 "Migration V2__c.sql has version V2, but origin/main already has V3"

new_repo V1__a.sql V2__b.sql
add_file V3__c.sql
commit_changes
expect "higher version added" pull_request 0 "Migration order OK."

new_repo V1__a.sql
add_file migration_two.sql
commit_changes
expect "non-matching name" pull_request 1 "Bad migration name: migration_two.sql"

new_repo V1__a.sql V2__b.sql
echo "-- comment" >>"$repo/$migration_dir/V1__a.sql"
commit_changes
expect "no migration added" pull_request 0 "Migration order OK."

new_repo V1__a.sql V3__b.sql
add_file V2__c.sql
commit_changes
expect "push event ignores a lower version" push 0 "Migration order OK."

new_repo V8__a.sql V9__b.sql
add_file V10__c.sql
commit_changes
expect "V10 after V9" pull_request 0 "Migration order OK."

new_repo V1__a.sql V2__b.sql V3__c.sql
git_quiet -C "$repo" mv "$migration_dir/V1__a.sql" "$migration_dir/V0__a.sql"
commit_changes
expect "lower version added by rename" pull_request 1 "Migration V0__a.sql has version V0, but origin/main already has V3"

new_repo V1__a.sql
add_file V2__b.sql
commit_changes
git -C "$repo" update-ref -d refs/remotes/origin/main
expect "pull request without origin/main" pull_request 1 "origin/main is not available"

new_repo V1__a.sql
git_quiet -C "$repo" rm -r "$migration_dir"
commit_changes
expect "missing directory" push 1 "does not exist"

new_repo
expect "empty directory" push 1 "is empty"

new_repo V1__a.sql
add_file V01__a.sql
commit_changes
expect "leading zero" push 1 "Bad migration name: V01__a.sql"

new_repo V1__a.sql
add_file V2__a.SQL
commit_changes
expect "upper-case extension" push 1 "Bad migration name: V2__a.SQL"

echo "$cases cases, $failures failed"
[ "$failures" -eq 0 ]
