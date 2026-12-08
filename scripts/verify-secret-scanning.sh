#!/usr/bin/env bash
# Verification harness for the repository secret-scanning controls.
#
# All credentials used here are generated at runtime, are nonfunctional, and
# never appear as literals in this repository. Workspace files are created in a
# private temporary directory and removed on exit. No repository file, Git
# object, or Git configuration is modified.

set -euo pipefail
umask 077

# Fixtures must not inherit an alternate index, object store, or work tree from
# the caller. The hook intentionally does not do this because Git invokes hooks
# against the active commit index.
for git_environment_variable in \
  GIT_ALTERNATE_OBJECT_DIRECTORIES GIT_CONFIG GIT_CONFIG_PARAMETERS GIT_CONFIG_COUNT \
  GIT_OBJECT_DIRECTORY GIT_DIR GIT_WORK_TREE GIT_IMPLICIT_WORK_TREE GIT_GRAFT_FILE \
  GIT_INDEX_FILE GIT_NO_REPLACE_OBJECTS GIT_REPLACE_REF_BASE GIT_PREFIX \
  GIT_SHALLOW_FILE GIT_COMMON_DIR; do
  unset "$git_environment_variable" || true
done

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
config="$repo_root/.gitleaks.toml"
hook="$repo_root/hooks/pre-commit"
hygiene="$repo_root/scripts/verify-repository-hygiene.sh"
security_guide="$repo_root/docs/guides/security-controls.md"
work="$(mktemp -d "${TMPDIR:-/tmp}/otm-secret-scan-XXXXXX")"
trap 'rm -rf "$work"' EXIT

passed=0
failed=0

report_pass() {
  printf 'PASS  %s\n' "$1"
  passed=$((passed + 1))
}

report_fail() {
  printf 'FAIL  %s\n' "$1" >&2
  failed=$((failed + 1))
}

expect_zero() {
  local status="$1" label="$2"
  if [ "$status" -eq 0 ]; then report_pass "$label"; else report_fail "$label (exit ${status})"; fi
}

expect_nonzero() {
  local status="$1" label="$2"
  if [ "$status" -ne 0 ]; then report_pass "$label"; else report_fail "$label (unexpected success)"; fi
}

expect_status() {
  local status="$1" expected="$2" label="$3"
  if [ "$status" -eq "$expected" ]; then report_pass "$label"; else report_fail "$label (exit ${status}, expected ${expected})"; fi
}

assert_present() {
  local needle="$1" haystack="$2" label="$3"
  if grep -qF -- "$needle" "$haystack"; then
    report_pass "$label"
  else
    report_fail "$label"
  fi
}

assert_absent() {
  local needle="$1" haystack="$2" label="$3"
  if grep -qF -- "$needle" "$haystack"; then
    report_fail "$label"
  else
    report_pass "$label"
  fi
}

assert_file_contains() {
  local file="$1" needle="$2" label="$3"
  if [ -f "$file" ] && grep -qF -- "$needle" "$file"; then
    report_pass "$label"
  else
    report_fail "$label"
  fi
}

scan_directory() {
  local source="$1" output="$2"
  set +e
  gitleaks dir "$source" --config "$config" \
    --redact --no-banner --no-color >"$output" 2>&1
  local status=$?
  set -e
  return "$status"
}

scan_directory_with_report() {
  local source="$1" output="$2" report="$3"
  set +e
  gitleaks dir "$source" --config "$config" \
    --redact --no-banner --no-color --report-format json --report-path "$report" >"$output" 2>&1
  local status=$?
  set -e
  return "$status"
}

run_hygiene() {
  local repository="$1" output="$2"
  set +e
  "$hygiene" "$repository" >"$output" 2>&1
  local status=$?
  set -e
  return "$status"
}

create_repository() {
  local repository="$1"
  mkdir -p "$repository"
  (
    cd "$repository"
    git init -q
    git -c user.email=test@example.test -c user.name=Test add -A
  )
}

# The harness must not let a caller's alternate Git index escape its fixtures.
if [ "${OTM_HARNESS_ENV_REGRESSION:-0}" != "1" ]; then
  inherited_index="$work/inherited-caller.index"
  set +e
  env GIT_INDEX_FILE="$inherited_index" OTM_HARNESS_ENV_REGRESSION=1 \
    "$repo_root/scripts/verify-secret-scanning.sh" >"$work/inherited-env.out" 2>&1
  inherited_env_status=$?
  set -e
  expect_zero "$inherited_env_status" "harness runs with inherited Git environment variables"
  if [ -e "$inherited_index" ]; then
    report_fail "harness leaves caller alternate index untouched"
  else
    report_pass "harness leaves caller alternate index untouched"
  fi
fi

# 1. Repository hygiene is evaluated from the disposable repository index.
mkdir -p "$work/hygiene-node/node_modules/example"
printf 'fixture\n' >"$work/hygiene-node/node_modules/example/index.js"
create_repository "$work/hygiene-node"
run_hygiene "$work/hygiene-node" "$work/hygiene-node.out" && hygiene_node_status=0 || hygiene_node_status=$?
expect_nonzero "$hygiene_node_status" "tracked node_modules is rejected"
assert_present "forbidden tracked path" "$work/hygiene-node.out" "node_modules rejection is from hygiene validation"

mkdir -p "$work/hygiene-env"
printf '%s=%s\n' JWT_SECRET local-only >"$work/hygiene-env/.env"
create_repository "$work/hygiene-env"
run_hygiene "$work/hygiene-env" "$work/hygiene-env.out" && hygiene_env_status=0 || hygiene_env_status=$?
expect_nonzero "$hygiene_env_status" "tracked .env is rejected"
assert_present "forbidden tracked path" "$work/hygiene-env.out" ".env rejection is from hygiene validation"

mkdir -p "$work/hygiene-upload/uploads/staff"
printf 'fixture\n' >"$work/hygiene-upload/uploads/staff/profile.webp"
create_repository "$work/hygiene-upload"
run_hygiene "$work/hygiene-upload" "$work/hygiene-upload.out" && hygiene_upload_status=0 || hygiene_upload_status=$?
expect_nonzero "$hygiene_upload_status" "tracked runtime upload is rejected"
assert_present "forbidden tracked path" "$work/hygiene-upload.out" "runtime upload rejection is from hygiene validation"

mkdir -p "$work/hygiene-key"
printf 'fixture\n' >"$work/hygiene-key/deployment.key"
create_repository "$work/hygiene-key"
run_hygiene "$work/hygiene-key" "$work/hygiene-key.out" && hygiene_key_status=0 || hygiene_key_status=$?
expect_nonzero "$hygiene_key_status" "tracked private key file is rejected"
assert_present "forbidden tracked path" "$work/hygiene-key.out" "private key rejection is from hygiene validation"

mkdir -p "$work/hygiene-nested/packages/example/node_modules/dependency"
printf 'fixture\n' >"$work/hygiene-nested/packages/example/node_modules/dependency/index.js"
create_repository "$work/hygiene-nested"
run_hygiene "$work/hygiene-nested" "$work/hygiene-nested.out" && hygiene_nested_status=0 || hygiene_nested_status=$?
expect_nonzero "$hygiene_nested_status" "nested tracked node_modules is rejected"
assert_present "forbidden tracked path" "$work/hygiene-nested.out" "nested dependency rejection is from hygiene validation"

mkdir -p "$work/hygiene-template"
printf '%s=%s\n' JWT_SECRET replace_with_a_local_secret >"$work/hygiene-template/.env.example"
create_repository "$work/hygiene-template"
run_hygiene "$work/hygiene-template" "$work/hygiene-template.out" && hygiene_template_status=0 || hygiene_template_status=$?
expect_zero "$hygiene_template_status" "environment template is accepted"

mkdir -p "$work/hygiene-docs-secure/docsSecure"
printf 'private record\n' >"$work/hygiene-docs-secure/docsSecure/secret-scanning.md"
create_repository "$work/hygiene-docs-secure"
run_hygiene "$work/hygiene-docs-secure" "$work/hygiene-docs-secure.out" && hygiene_docs_secure_status=0 || hygiene_docs_secure_status=$?
expect_nonzero "$hygiene_docs_secure_status" "tracked docsSecure file is rejected"
assert_present "forbidden tracked path" "$work/hygiene-docs-secure.out" "docsSecure rejection is from hygiene validation"

mkdir -p "$work/hygiene-superpowers/docs/superpowers"
printf 'local plan\n' >"$work/hygiene-superpowers/docs/superpowers/plan.md"
create_repository "$work/hygiene-superpowers"
run_hygiene "$work/hygiene-superpowers" "$work/hygiene-superpowers.out" && hygiene_superpowers_status=0 || hygiene_superpowers_status=$?
expect_nonzero "$hygiene_superpowers_status" "tracked docs/superpowers file is rejected"
assert_present "forbidden tracked path" "$work/hygiene-superpowers.out" "docs/superpowers rejection is from hygiene validation"

set +e
env GIT_INDEX_FILE=/dev/null "$hygiene" "$work/hygiene-template" >"$work/hygiene-index-error.out" 2>&1
hygiene_index_error_status=$?
set -e
expect_status "$hygiene_index_error_status" 2 "unreadable Git index is an operational failure"
assert_present "unable to read the Git index" "$work/hygiene-index-error.out" "index read failure is reported clearly"

mkdir -p "$work/hygiene-removal/node_modules/example"
printf 'fixture\n' >"$work/hygiene-removal/node_modules/example/index.js"
create_repository "$work/hygiene-removal"
(
  cd "$work/hygiene-removal"
  git rm -qr --cached node_modules
)
run_hygiene "$work/hygiene-removal" "$work/hygiene-removal.out" && hygiene_removal_status=0 || hygiene_removal_status=$?
expect_zero "$hygiene_removal_status" "staged removal of forbidden files is accepted"

mkdir -p "$work/hygiene-clean"
printf 'PORT=3000\n' >"$work/hygiene-clean/app.conf"
create_repository "$work/hygiene-clean"
run_hygiene "$work/hygiene-clean" "$work/hygiene-clean.out" && hygiene_clean_status=0 || hygiene_clean_status=$?
expect_zero "$hygiene_clean_status" "clean repository index is accepted"

# 2. Detection works on a generated high-entropy synthetic secret.
mkdir -p "$work/detect"
detect_secret="SYNTH_$(openssl rand -hex 24)"
printf '%s=%s\n' JWT_SECRET "$detect_secret" >"$work/detect/.env"
scan_directory "$work/detect" "$work/detect.out" && detect_status=0 || detect_status=$?
expect_status "$detect_status" 1 "synthetic high-entropy secret is detected"
assert_absent "$detect_secret" "$work/detect.out" "no secret value in detection output"

# 3. Short, weak password literals are still credentials and must be detected.
mkdir -p "$work/weak-db-password"
weak_db_password="weakpass"
printf '%s=%s\n' DB_PASSWORD "$weak_db_password" >"$work/weak-db-password/app.conf"
scan_directory_with_report "$work/weak-db-password" "$work/weak-db-password.out" "$work/weak-db-password.report.json" && weak_db_password_status=0 || weak_db_password_status=$?
expect_status "$weak_db_password_status" 1 "low-entropy database password is detected"
assert_present '"RuleID": "otm-database-password"' "$work/weak-db-password.report.json" "low-entropy password rejection is from the database-password rule"
assert_absent "$weak_db_password" "$work/weak-db-password.out" "low-entropy password is redacted from output"

# 4. An intentionally empty loopback-development password is not a credential.
mkdir -p "$work/empty-db-password"
printf '%s=%s\n%s=%s\n' DB_PASSWORD '' DB_HOST 127.0.0.1 >"$work/empty-db-password/.env.example"
scan_directory "$work/empty-db-password" "$work/empty-db-password.out" && empty_db_password_status=0 || empty_db_password_status=$?
expect_zero "$empty_db_password_status" "empty local-development database password is accepted"

# 5. Documented placeholders in the committed template are accepted.
mkdir -p "$work/placeholder"
cp "$repo_root/.env.example" "$work/placeholder/.env.example"
scan_directory "$work/placeholder" "$work/placeholder.out" && placeholder_status=0 || placeholder_status=$?
expect_zero "$placeholder_status" "documented environment placeholders are accepted"

# Allowlist entries must remain constrained by both path and exact value.
mkdir -p "$work/unapproved-placeholder"
printf '%s=%s\n' JWT_SECRET 'test-signing-secret-that-is-longer-than-32-bytes' >"$work/unapproved-placeholder/app.conf"
scan_directory_with_report "$work/unapproved-placeholder" "$work/unapproved-placeholder.out" "$work/unapproved-placeholder.report.json" && unapproved_placeholder_status=0 || unapproved_placeholder_status=$?
expect_status "$unapproved_placeholder_status" 1 "test-only JWT value outside its approved path is detected"
assert_present '"RuleID": "otm-jwt-signing-secret"' "$work/unapproved-placeholder.report.json" "unapproved test value rejection is from the JWT rule"

# 6. Narrowly approved synthetic test fixtures are accepted.
mkdir -p "$work/fixture/test/auth"
cp "$repo_root/test/auth/auth.refresh.test.js" "$work/fixture/test/auth/auth.refresh.test.js"
scan_directory "$work/fixture" "$work/fixture.out" && fixture_status=0 || fixture_status=$?
expect_zero "$fixture_status" "approved synthetic test fixtures are accepted"

# The hook must use only shareable documentation and must remain manual.
assert_absent "docsSecure" "$hook" "pre-commit hook has no private documentation dependency"
assert_file_contains "$security_guide" "manual" "shared security controls guide explains manual installation"
assert_file_contains "$security_guide" "core.hooksPath" "shared security controls guide preserves hook configuration boundary"

# 7. A staged synthetic secret causes pre-commit rejection with redacted output.
mkdir -p "$work/staged-secret"
cp "$config" "$work/staged-secret/.gitleaks.toml"
staged_secret="SYNTH_$(openssl rand -hex 24)"
printf '%s=%s\n' DB_PASSWORD "$staged_secret" >"$work/staged-secret/app.conf"
(
  cd "$work/staged-secret"
  git init -q
  git -c user.email=test@example.test -c user.name=Test add app.conf
)
set +e
(
  cd "$work/staged-secret"
  "$hook" >"$work/staged-secret.out" 2>&1
)
staged_status=$?
set -e
expect_nonzero "$staged_status" "staged synthetic secret blocks pre-commit"
assert_present "potential secret detected" "$work/staged-secret.out" "staged secret rejection reaches Gitleaks"
assert_absent "$staged_secret" "$work/staged-secret.out" "no secret value in pre-commit output"

# 8. A clean staged change is accepted.
mkdir -p "$work/staged-clean"
cp "$config" "$work/staged-clean/.gitleaks.toml"
printf 'PORT=3000\n' >"$work/staged-clean/app.conf"
(
  cd "$work/staged-clean"
  git init -q
  git -c user.email=test@example.test -c user.name=Test add app.conf
)
set +e
(
  cd "$work/staged-clean"
  "$hook" >"$work/staged-clean.out" 2>&1
)
clean_status=$?
set -e
expect_zero "$clean_status" "clean staged change is accepted"

# 9. Missing Gitleaks fails clearly without depending on its host install path.
mkdir -p "$work/missing-gitleaks-bin"
for utility in git grep head mktemp rm sed sort; do
  ln -s "$(command -v "$utility")" "$work/missing-gitleaks-bin/$utility"
done
set +e
(
  cd "$work/staged-clean"
  env PATH="$work/missing-gitleaks-bin" "$BASH" "$hook" >"$work/missing.out" 2>&1
)
missing_status=$?
set -e
expect_nonzero "$missing_status" "missing Gitleaks blocks pre-commit"
assert_present "gitleaks is not installed" "$work/missing.out" "missing Gitleaks produces an actionable message"

# 10. Invalid scanner configuration is reported as an operational failure.
mkdir -p "$work/invalid-config"
printf 'this is not valid toml = [\n' >"$work/invalid-config/.gitleaks.toml"
printf 'PORT=3000\n' >"$work/invalid-config/app.conf"
(
  cd "$work/invalid-config"
  git init -q
  git -c user.email=test@example.test -c user.name=Test add app.conf
)
set +e
(
  cd "$work/invalid-config"
  "$hook" >"$work/invalid-config.out" 2>&1
)
invalid_config_status=$?
set -e
expect_nonzero "$invalid_config_status" "invalid scanner configuration blocks pre-commit"
assert_present "gitleaks scan failed" "$work/invalid-config.out" "invalid configuration is reported as an operational failure"

# 11. Direct scanner configuration failures remain nonzero.
set +e
gitleaks dir "$work/placeholder" \
  --config "$work/does-not-exist.toml" --redact --no-banner --no-color \
  >"$work/failure.out" 2>&1
failure_status=$?
set -e
expect_nonzero "$failure_status" "scanner configuration failures return nonzero"

printf '\nSummary: %d passed, %d failed\n' "$passed" "$failed"
if [ "$failed" -ne 0 ]; then
  exit 1
fi
