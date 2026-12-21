---
name: release
description: Step-by-step release runbook for cutting, verifying, tagging, publishing to npm, and creating a GitHub Release for react-rhino with mandatory confirmation gates.
---

# React Rhino Release Runbook

Follow these steps strictly in order when preparing or publishing a `react-rhino` release.

## 0. Prerequisite — Release Only from `master`
Never cut a release, tag a version, publish to npm, or create a GitHub Release from an unmerged feature branch. All changes for the release **must already be merged into the default branch (`master`)** first.

```bash
git checkout master
git pull --ff-only origin master
git status
```
Confirm the working tree is clean and `HEAD` matches `origin/master`. (Releasing strictly from `master` ensures git tags, npm tarballs, GitHub Releases, and default-branch history always stay aligned and reproducible.)

If changes are still on a feature branch, open a PR to `master` and merge it first (using a **regular merge or rebase merge**, not squash, when preserving multi-commit history).

## 1. Inspect changes since the last tag
```bash
git describe --tags --abbrev=0
git log <last-tag>..HEAD --oneline
```
Review every commit to determine the appropriate SemVer bump (`patch`, `minor`, or `major`) and collect user-facing changes.

## 2. Draft `CHANGELOG.md`
Feature PRs add user-facing entries under a generic `## [Unreleased]` section at the top of `CHANGELOG.md` using [Keep a Changelog](https://keepachangelog.com/en/1.0.0/) categories (`Added`, `Changed`, `Fixed`, `Docs`, `Packaging`, etc.).
Review `## [Unreleased]` against `git log <last-tag>..HEAD --oneline` so nothing is missing or inaccurate. (Do not lock in a version number inside feature PRs.)

## 3. Sync docs
Update documentation to match the release:
- `README.md`
- `docs/llms.txt`
- `docs/llms-full.txt`

Ensure the following stay accurate:
- Supported React peer dependency versions (`^18.0.0 || ^19.0.0`)
- Exported API & TypeScript types (`RhinoStore`, `RhinoProviderProps`)
- Next.js App Router `'use client'` guidance
- Full GitHub URLs (not relative links) for repo-only files such as `MIGRATION_V3.md` and `README-v2.md`
- Exact measured gzipped bundle size reported by `npm run test:pkg` (plus minzipped consumer size if updated)

*(If steps 2–3 require edits, land them via a PR merged into `master` before bumping/tagging, or include them in the final release bump commit after Confirmation Gate 1.)*

## 4. Run the full verification gate
Run every check and fix any failures before proceeding:
```bash
npm run lint
npm run build
npm test
npm run test:types
npm run test:pkg
npm pack --dry-run
cd example && npm run build && npm run lint
```
Verify from `npm pack --dry-run` that the tarball contains **only**:
- `package.json`
- `README.md`
- `LICENSE`
- `CHANGELOG.md`
- `dist/**`

No source files, tests, scripts, dotfiles, or `example/` files may leak into the tarball.

## 5. Confirmation Gate 1 — Version, Commit & Tag
STOP and present to the user:
1. Confirmation that `master` is clean and up to date with `origin/master`.
2. Proposed version bump (`patch` / `minor` / `major`) and target version `vX.Y.Z`.
3. Draft `CHANGELOG.md` entry.
4. Summary of verification gate results (lint, build, test, smoke test, bundle size, tarball contents, example app).

**Do NOT bump `package.json`, commit, tag, or push until the user explicitly confirms.**

## 6. Finalize version, commit & tag (after Confirmation Gate 1)
1. Rename `## [Unreleased]` in `CHANGELOG.md` to `## [X.Y.Z] - YYYY-MM-DD` with the release date (and optionally add a fresh empty `## [Unreleased]` heading above it).
2. Bump version and create commit + tag on `master` (e.g. `npm version <patch|minor|major>`, or update `package.json` / `package-lock.json`, commit, and create annotated/lightweight tag `vX.Y.Z`).
   - If `master` is branch-protected against direct pushes, open a small `chore(release): vX.Y.Z` PR containing only `CHANGELOG.md`, `package.json`, and `package-lock.json`, merge it into `master`, pull `master`, and tag `vX.Y.Z` on the merge commit.
3. Push `master` and tag `vX.Y.Z` only if the user explicitly approved pushing:
   ```bash
   git push origin master --follow-tags
   ```

## 7. Confirmation Gate 2 — Publish to npm & Create GitHub Release
STOP and ask the user for explicit confirmation to publish `react-rhino@X.Y.Z` to npm and create the GitHub Release at https://github.com/aromalanil/react-rhino/releases.

**Do NOT run `npm publish` or `gh release create` until the user explicitly confirms.**

After confirmation:
1. Publish to npm:
   ```bash
   npm publish
   ```
2. Create the GitHub Release using the matching `CHANGELOG.md` section as release notes (update an existing release with `gh release edit` if one already exists for the tag):
   ```bash
   gh release create vX.Y.Z --title "vX.Y.Z" --notes "<changelog-section>"
   ```
   (Or pass `--notes-file <file>` to avoid shell-escaping issues.)
3. Verify:
   - Published package metadata and README rendering on npmjs.com.
   - New release entry and notes at https://github.com/aromalanil/react-rhino/releases.
