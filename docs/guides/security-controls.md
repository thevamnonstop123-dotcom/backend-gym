# Repository security controls

This repository checks the Git index for prohibited files and scans staged
changes for likely credentials. These checks protect shared history; they do
not prove that every secret format will be detected.

## Local pre-commit check

Install Gitleaks 8.30.1 or newer, then run this check manually from the
repository root:

```bash
hooks/pre-commit
```

The hook is version-controlled but is not installed automatically. To use it
with Git, configure your existing hook workflow to call `hooks/pre-commit`, or
copy its contents into your existing `.git/hooks/pre-commit` after review. Do
not change `core.hooksPath` just to enable this check.

The check examines staged changes. Keep `.env`, runtime uploads, dependencies,
private keys, `docsSecure/`, and `docs/superpowers/` out of the Git index. If a
check blocks a value that was ever a real credential, remove it from the index
and rotate the credential; do not add a broad scanner exception.

## Verification

Run the isolated control regression suite without scanning local `.env` files:

```bash
bash scripts/verify-secret-scanning.sh
```
