#!/usr/bin/env bash
# Reject paths that must never be retained in a repository Git index.
# The optional argument lets the security harness inspect disposable repositories.

set -euo pipefail

repository="${1:-.}"
if ! repository_root="$(git -C "$repository" rev-parse --show-toplevel 2>/dev/null)"; then
  printf 'repository hygiene: unable to determine repository root\n' >&2
  exit 2
fi

failed=0
index_paths="$(mktemp)"
trap 'rm -f "$index_paths"' EXIT

report_forbidden() {
  printf 'repository hygiene: forbidden tracked path: %q\n' "$1" >&2
  failed=1
}

is_forbidden_path() {
  local path="$1"

  case "/$path/" in
    */node_modules/*|*/uploads/*|*/coverage/*|*/dist/*|*/build/*|*/.cache/*|*/logs/*)
      return 0
      ;;
  esac

  case "$path" in
    docsSecure/*|docs/superpowers/*)
      return 0
      ;;
    .env|*/.env|.env.*|*/.env.*)
      [ "${path##*/}" = '.env.example' ] && return 1
      return 0
      ;;
    *.pem|*.key)
      return 0
      ;;
  esac

  return 1
}

if ! git -C "$repository_root" ls-files -z >"$index_paths"; then
  printf 'repository hygiene: unable to read the Git index\n' >&2
  exit 2
fi

while IFS= read -r -d '' path; do
  if is_forbidden_path "$path"; then
    report_forbidden "$path"
  fi
done <"$index_paths"

if [ "$failed" -ne 0 ]; then
  printf 'repository hygiene: remove the path from the index with git rm --cached -- <path>; local files are preserved.\n' >&2
  exit 1
fi
