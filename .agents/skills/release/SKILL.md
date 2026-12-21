---
name: release
description: Step-by-step release runbook for verifying readiness, tagging master, facilitating npm publish (with 2FA), and creating the GitHub Release for react-rhino.
---

# React Rhino Release Runbook

Follow these steps strictly in order when publishing a `react-rhino` release.

> **Scope & Ownership**: Changelog updates, doc sync (`README.md`, `docs/llms.txt`, `docs/llms-full.txt`), and `package.json` / `package-lock.json` version bumps are handled by the PRs that introduce changes (see `AGENTS.md` → **Pull Request Checklist**). This skill only **verifies readiness, tags `master`, facilitates `npm publish` (including 2FA), and publishes the GitHub Release**.

> **Communication Rule**: Always narrate clearly what you are doing right now, what just succeeded or failed, and what comes next — especially around confirmation gates, branch protection, and 2FA prompts.

## 0. Prerequisite — Release Only from `master`
Never tag a version, publish to npm, or create a GitHub Release from an unmerged branch. All changes (including `CHANGELOG.md`, synced docs, and bumped `package.json` / `package-lock.json`) **must already be merged into `master`**.

```bash
git checkout master
git pull --ff-only origin master
git status
```
Confirm the working tree is clean and `HEAD` matches `origin/master`.

*(Note: `master` is branch-protected against direct pushes. If anything needs to change before releasing, land it via a PR first.)*

## 1. Verify Release Readiness Since the Last Tag
Tell the user you are inspecting commits, version, changelog, and docs against the last tag:

```bash
git describe --tags --abbrev=0
git log <last-tag>..HEAD --oneline
node -p "require('./package.json').version"
```

Confirm all of the following:
- `package.json` (and `package-lock.json`) already has the intended target version `X.Y.Z`, strictly newer than `<last-tag>`.
- `CHANGELOG.md` has accurate user-facing entries for everything in `<last-tag>..HEAD` (ideally under `## [X.Y.Z] - YYYY-MM-DD`).
- `README.md`, `docs/llms.txt`, and `docs/llms-full.txt` are in sync (peer deps, exported types, Next.js `'use client'` note, full GitHub URLs, bundle sizes).

**If the version is not bumped or `CHANGELOG.md`/docs are missing or stale, STOP.** Report exactly what is out of sync and ask the user to land a PR per `AGENTS.md` before continuing (do not bump versions or rewrite docs directly on `master`).

## 2. Run the Full Verification Gate
Tell the user you are running the verification gate, then execute every check and report results:

```bash
npm run lint
npm run build
npm test
npm run test:types
npm run test:pkg
npm pack --dry-run
cd example && npm run build && npm run lint
```
*(In sandboxed environments where `prepare`/`husky` or `~/.npm/_cacache` cannot be written, inspect the tarball with `npm pack --dry-run --ignore-scripts --cache /tmp/npm-cache`.)*

Verify from `npm pack --dry-run` that the tarball contains **only**:
- `package.json`
- `README.md`
- `LICENSE`
- `CHANGELOG.md`
- `dist/**`

No source files, tests, scripts, dotfiles, or `example/` files may leak into the tarball. If any check fails, stop and fix it via a PR before releasing.

## 3. Confirmation Gate — Tag, npm Publish & GitHub Release
STOP and present a concise readiness summary to the user:
1. Confirmation that `master` is clean and matches `origin/master` (with commit SHA).
2. Target version `vX.Y.Z` (already in `package.json`) and commits since `<last-tag>`.
3. Summary of verification gate results (lint, build, tests, type tests, smoke test, exact bundle sizes, tarball contents, example app).
4. Exact actions that will follow once approved:
   - Tag `vX.Y.Z` on `master` and push the tag (`git push origin vX.Y.Z`).
   - Facilitate `npm publish` (including guiding the user through 2FA if prompted).
   - **After** npm confirms `react-rhino@X.Y.Z` is live, create the GitHub Release at https://github.com/aromalanil/react-rhino/releases.

**Do NOT tag, push, run `npm publish`, or create a GitHub Release until the user explicitly confirms.**

## 4. Tag `master` & Push the Tag
Tell the user you are tagging the merged `master` commit and pushing only the tag (not `master`):

```bash
git tag -a vX.Y.Z -m "vX.Y.Z"
git push origin vX.Y.Z
git rev-parse HEAD vX.Y.Z^{commit}
```
Confirm `HEAD` and `vX.Y.Z^{commit}` point to the exact same commit on `master`.

*(Never push a tag before its commit is merged into `master`.)*

## 5. Facilitate `npm publish` (with 2FA)
Clearly tell the user at each sub-step what you are checking or running:

1. Check npm auth status:
   ```bash
   npm whoami
   ```
   - If `npm whoami` fails (`E401 Unauthorized`), explain that the npm session is missing/expired and facilitate login (start `npm login` if interactive auth URL/web flow is supported, otherwise give the exact command and wait for the user to complete login). Never ask the user to paste credentials or OTP codes into chat.
2. Once authenticated, tell the user you are publishing `react-rhino@X.Y.Z` to npm (note that `prepublishOnly` automatically runs `npm run build`):
   ```bash
   npm publish
   ```
   *(Pass `--cache /tmp/npm-cache` if a root-owned `~/.npm/_cacache` error occurs.)*
3. Handle 2FA clearly and collaboratively:
   - **If npm starts an interactive web/passkey 2FA flow** (printing an auth URL), immediately share the exact URL with the user, state clearly that you are waiting for them to approve 2FA in their browser, and let the command finish once they complete it.
   - **If npm rejects with `E403` requiring interactive 2FA/OTP** that cannot complete in a non-interactive shell, explain clearly why it paused, tell the user the exact publish command (`npm publish` or `npm publish --cache /tmp/npm-cache`) to approve 2FA with their passkey/authenticator, explicitly note that you are **holding off on creating the GitHub Release until npm confirms the package is live**, and ask them to reply once 2FA is complete.
   - **Never** ask the user to paste their password or OTP code into chat.
4. **Verify npm before creating the GitHub Release**:
   ```bash
   npm view react-rhino@X.Y.Z version
   ```
   Do **NOT** proceed to Step 6 until `npm view` returns `X.Y.Z`.

## 6. Create the GitHub Release (Strictly AFTER npm Publish)
> **Important**: Pushing a git tag does **NOT** automatically create a GitHub Release in this repository (`.github/workflows/` only runs CI). You must explicitly create the release with `gh` **after** `react-rhino@X.Y.Z` is confirmed live on npm.

1. Clearly tell the user you are creating the GitHub Release for `vX.Y.Z`.
2. Write the matching `CHANGELOG.md` section for `X.Y.Z` to a temp file (to avoid shell-escaping issues).
3. Check whether a release already exists for the tag (`gh release view vX.Y.Z`):
   - If none exists, create it:
     ```bash
     gh release create vX.Y.Z --title "vX.Y.Z" --notes-file <notes-file>
     ```
   - If a release already exists (e.g., created manually), update its notes if needed:
     ```bash
     gh release edit vX.Y.Z --notes-file <notes-file>
     ```
4. Verify the release is live and marked **Latest**:
   ```bash
   gh release list --limit 3
   gh release view vX.Y.Z
   ```

## 7. Final Summary
Report all three verified release artifacts clearly:
- Git tag `vX.Y.Z` and `master` commit SHA
- Published npm package (`https://www.npmjs.com/package/react-rhino` at `X.Y.Z`)
- GitHub Release URL (`https://github.com/aromalanil/react-rhino/releases/tag/vX.Y.Z`)
