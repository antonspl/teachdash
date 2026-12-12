#!/usr/bin/env bash
# Checks the Flyway migration files: names, unique versions and, on a pull request,
# that every migration the PR adds is newer than the highest one on origin/main.
# Run from anywhere inside the repository. Other events than pull_request check names
# and duplicates only.
set -uo pipefail

cd "$(git rev-parse --show-toplevel)" || exit 1

dir="backend/src/main/resources/db/migration"
name_pattern='^V(0|[1-9][0-9]*)__.+\.sql$'
failed=0

fail() {
  echo "$1"
  failed=1
}

# version_of <file name>: prints the number after the V.
version_of() {
  local rest="${1#V}"
  echo "${rest%%__*}"
}

if [ ! -d "$dir" ]; then
  echo "Migration directory $dir does not exist."
  exit 1
fi

files=$(ls -1 "$dir")
if [ -z "$files" ]; then
  echo "Migration directory $dir is empty."
  exit 1
fi

# Names: V<n>__<description>.sql, n an integer without a leading zero, .sql in lower case.
versions_file=$(mktemp)
trap 'rm -f "$versions_file"' EXIT
while IFS= read -r file; do
  if [[ "$file" =~ $name_pattern ]]; then
    echo "$(version_of "$file") $file" >>"$versions_file"
  else
    fail "Bad migration name: $file (expected V<n>__<description>.sql, n an integer without a leading zero, lower-case .sql)."
  fi
done <<<"$files"

# Duplicates: after a numeric sort, equal versions are next to each other.
previous_version=""
previous_file=""
while read -r version file; do
  if [ "$version" = "$previous_version" ]; then
    fail "Duplicate migration version V$version: $previous_file and $file."
  fi
  previous_version="$version"
  previous_file="$file"
done < <(sort -n -k1,1 "$versions_file")

if [ "${GITHUB_EVENT_NAME:-}" = "pull_request" ]; then
  if ! git rev-parse --verify --quiet refs/remotes/origin/main >/dev/null; then
    echo "origin/main is not available: fetch it first (git fetch --depth=1 origin +refs/heads/main:refs/remotes/origin/main)."
    exit 1
  fi

  highest=0
  while IFS= read -r path; do
    file=$(basename "$path")
    if [[ "$file" =~ $name_pattern ]]; then
      version=$(version_of "$file")
      if [ "$version" -gt "$highest" ]; then
        highest="$version"
      fi
    fi
  done < <(git ls-tree --name-only origin/main -- "$dir/")

  while IFS= read -r path; do
    file=$(basename "$path")
    if [[ "$file" =~ $name_pattern ]]; then
      version=$(version_of "$file")
      if [ "$version" -le "$highest" ]; then
        fail "Migration $file has version V$version, but origin/main already has V$highest. Rebase on main and renumber it above V$highest."
      fi
    fi
  done < <(git diff --no-renames --name-only --diff-filter=A origin/main HEAD -- "$dir")
fi

if [ "$failed" -eq 0 ]; then
  echo "Migration order OK."
fi
exit "$failed"
