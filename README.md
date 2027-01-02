# licscan-cli

`licscan-cli` walks a project tree, reads the license field from every
`package.json` and `composer.json` it finds, and compares the declared
identifier against a caller-supplied deny list. It is meant for quick audits of
vendored or generated trees where a full dependency resolver is overkill.

## What it checks

- `license` as a plain string (`"MIT"`, `"GPL-3.0-only"`).
- `license` as an object with a `type` member, the older npm shape.
- the deprecated `licenses` array, joined with `OR`.
- deny rules match whole tokens and `-only` / `-or-later` / `+` suffixes.

## What it ignores

- `node_modules`, `dist`, `coverage` and `.git` directories.
- manifests whose JSON does not parse; they are reported with a null license.
- license text files (`LICENSE`, `COPYING`); only manifest fields are read.

## Usage

```
licscan . --deny GPL-3.0 --deny AGPL-3.0
licscan ./vendor --deny GPL-3.0 --jsonl
```

Text output is one line per manifest: a flag, the license, and the path.
`--jsonl` emits one JSON object per line instead, in sorted path order.

## Exit codes

- `0` no manifest matched a deny rule.
- `1` at least one copyleft match was found.
- `2` bad arguments or an unreadable root.

## Caveats

The scanner is lexical: it does not resolve SPDX expressions, follow
`SEE LICENSE IN` pointers, or verify that the declared license matches the
shipped text. Treat a clean run as a first pass, not a compliance sign-off.
Deny rules are compared case-insensitively, so `gpl-3.0` and `GPL-3.0` behave
the same way.

## Tests

```
node --experimental-strip-types --test tests/scanner.test.ts
```
