# shellcheck shell=bash
# Shared helpers for the flow scripts. Sourced, not executed.

# shellcheck disable=SC2034
MARKER='<!-- flow -->'

die() {
  printf '%s: %s\n' "$(basename "$0")" "$*" >&2
  exit 1
}

# Validates a change name (kebab-case).
require_name() {
  [[ $1 =~ ^[a-z0-9][a-z0-9-]*$ ]] || die "name must be kebab-case"
}

# Validates a number argument; $2 names it in the error.
require_number() {
  [[ $1 =~ ^[0-9]+$ ]] || die "$2 must be a number"
}

# Refuses to run on a detached HEAD or on main.
guard_branch() {
  local branch
  branch=$(git symbolic-ref --short HEAD 2>/dev/null) || die "detached HEAD, check out the change branch first"
  [ "$branch" != main ] || die "on main, switch to the change branch first"
  printf '%s\n' "$branch"
}

# Prints the upstream ref (for example origin/my-change) of the current branch
# after fetching that one branch. Returns 1 without upstream, 2 if the fetch fails,
# 3 if the upstream is a local branch.
fetch_upstream() {
  local branch up remote merge ssh
  branch=$(git symbolic-ref --short HEAD 2>/dev/null) || return 1
  up=$(git rev-parse --abbrev-ref --symbolic-full-name '@{upstream}' 2>/dev/null) || return 1
  remote=$(git config "branch.$branch.remote") || return 1
  merge=$(git config "branch.$branch.merge") || return 1
  [ "$remote" != . ] || return 3
  ssh=${GIT_SSH_COMMAND:-$(git config core.sshCommand || echo ssh)}
  GIT_TERMINAL_PROMPT=0 GIT_SSH_COMMAND="$ssh -o BatchMode=yes" \
    git -c credential.interactive=never fetch -q "$remote" "+$merge:refs/remotes/$up" >/dev/null 2>&1 || return 2
  printf '%s\n' "$up"
}

# Requires an upstream, HEAD equal to it and no uncommitted changes to tracked
# files. Prints the upstream ref. Call after guard_branch.
guard_synced() {
  local up counts ahead behind rc=0
  up=$(fetch_upstream) || rc=$?
  [ "$rc" -ne 1 ] || die "the branch has no upstream, push it first (git push -u)"
  [ "$rc" -ne 3 ] || die "upstream is a local branch, push to the remote with git push -u origin HEAD"
  [ "$rc" -eq 0 ] || die "could not fetch the upstream branch"
  counts=$(git rev-list --left-right --count "HEAD...$up") || die "could not compare HEAD with $up"
  read -r ahead behind <<<"$counts"
  [ "$ahead" = 0 ] && [ "$behind" = 0 ] || die "the branch differs from $up: $ahead unpushed, $behind behind"
  git diff --quiet HEAD -- || die "uncommitted changes to tracked files, commit or stash them first"
  printf '%s\n' "$up"
}

# Maps a gate name to its label in the PR description.
gate_label() {
  case "$1" in
    spec) echo Spec ;;
    tests) echo Tests ;;
    code) echo Code ;;
    *) die "unknown gate '$1' (spec, tests or code)" ;;
  esac
}

# Reads a PR description on stdin and prints it with the "- <label>: <range>"
# line under "## Review ranges" replaced, or added after the section's last
# non-blank line. Fails if the heading is missing.
set_range_line() {
  awk -v label="$1" -v range="$2" '
    BEGIN { line = "- " label ": " range }
    function flush_pending() {
      for (i = 1; i <= nblank; i++) print ""
      nblank = 0
    }
    { sub(/\r$/, "") }
    /^## / {
      if (insec && !done) { print line; done = 1 }
      flush_pending()
      insec = ($0 == "## Review ranges")
      if (insec) found = 1
      print
      next
    }
    insec {
      if ($0 ~ "^- " label ":") { flush_pending(); print line; done = 1; next }
      if ($0 == "") { nblank++; next }
      flush_pending()
      print
      next
    }
    { print }
    END {
      if (!found) exit 3
      if (insec && !done) print line
      flush_pending()
    }
  ' || die "no '## Review ranges' heading in the PR description"
}

# State file (.agents/reports/delegated-mode.md): one block per issue, blocks
# separated by a blank line, each line `key: value`. The block of an issue is
# the one with the line `issue: <n>`. Keys: change, issue, phase, orchestrator,
# state, delegation, gates, unattended, gate-return. Values are one line.

# state_get <file> <issue> <key>: prints the value, returns 1 if the issue or
# the key is missing.
state_get() {
  [ -f "$1" ] || return 1
  awk -v issue="$2" -v key="$3" '
    BEGIN { RS = ""; FS = "\n" }
    {
      found = 0
      for (i = 1; i <= NF; i++) if ($i == "issue: " issue) found = 1
      if (!found) next
      prefix = key ": "
      for (i = 1; i <= NF; i++)
        if (index($i, prefix) == 1) { print substr($i, length(prefix) + 1); hit = 1; exit }
    }
    END { exit hit ? 0 : 1 }
  ' "$1"
}

# state_set <file> <issue> <key> <value>: sets the key in the issue's block,
# adds the key to the block, or adds a new block. Newlines in the value become
# spaces. Creates the file if it is missing.
state_set() {
  local file=$1 issue=$2 key=$3 value=${4//$'\n'/ } tmp
  require_number "$issue" "issue"
  [[ $key =~ ^[a-z][a-z-]*$ ]] || die "bad state key '$key'"
  [ -f "$file" ] || { mkdir -p "$(dirname "$file")" && : >"$file"; }
  tmp=$(mktemp) || die "could not create a temporary file"
  STATE_VALUE=$value awk -v issue="$issue" -v key="$key" '
    BEGIN { RS = ""; ORS = ""; FS = "\n"; value = ENVIRON["STATE_VALUE"]; line = key ": " value }
    {
      found = 0
      for (i = 1; i <= NF; i++) if ($i == "issue: " issue) found = 1
      out = ""
      if (found) {
        set = 0
        for (j = 1; j <= NF; j++) {
          if (index($j, key ": ") == 1) { out = out line "\n"; set = 1 }
          else out = out $j "\n"
        }
        if (!set) out = out line "\n"
        done = 1
      } else {
        for (j = 1; j <= NF; j++) out = out $j "\n"
      }
      blocks[++n] = out
    }
    END {
      if (!done) blocks[++n] = "issue: " issue "\n" (key == "issue" ? "" : line "\n")
      for (k = 1; k <= n; k++) print (k > 1 ? "\n" : "") blocks[k]
    }
  ' "$file" >"$tmp" || { rm -f "$tmp"; die "could not update $file"; }
  cat "$tmp" >"$file"
  rm -f "$tmp"
}

# set_box <Label>: reads a PR description on stdin and prints it with the first
# "- [ ] <Label> approved" box outside code fences and HTML comments ticked.
# Fails (exit 3) if there is no such unticked box. Other boxes stay as they are.
set_box() {
  awk -v label="$1" '
    { sub(/\r$/, "") }
    incomment {
      if (index($0, "-->")) incomment = 0
      print; next
    }
    /^ {0,3}(```|~~~)/ { infence = !infence; print; next }
    infence { print; next }
    /^<!--/ && !index($0, "-->") { incomment = 1; print; next }
    !done && index($0, "- [ ] " label " approved") == 1 {
      sub(/^- \[ \]/, "- [x]"); done = 1; print; next
    }
    { print }
    END { if (!done) exit 3 }
  ' || die "no unticked '$1 approved' box in the PR description"
}
