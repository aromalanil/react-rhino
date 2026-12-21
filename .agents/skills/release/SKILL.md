---
name: release
description: Smooth step-by-step release runbook for verifying readiness, tagging master, facilitating npm publish (with 2FA), and creating the GitHub Release for react-rhino.
---

# React Rhino Release Runbook

Follow these steps in order to publish a `react-rhino` release smoothly.

> **Scope**: Version bumps, `CHANGELOG.md` (`## [X.Y.Z] - YYYY-MM-DD`), and doc sync are handled by the PRs that introduce changes (see `AGENTS.md`). This skill verifies readiness, tags `master`, facilitates `npm publish` (including 2FA), and creates the GitHub Release.

> **Communication Rule**: Always narrate clearly what you are doing right now, what just succeeded or failed, and what comes next — especially around the confirmation step and 2FA.

## 1. Verify Readiness on `master`
Tell the user you are checking `master`, the target version, changelog, docs, and npm auth status:

```bash
git checkout master
git pull --ff-only origin master
git status
git describe --tags --abbrev=0
git log <last-tag>..HEAD --oneline
node -p "require('./package.json').version"
npm whoami
```

Confirm:
- Working tree is clean and `HEAD` matches `origin/master` (`master` is branch-protected against direct pushes).
- `package.json` (and `package-lock.json`) is already bumped to `X.Y.Z`, newer than `<last-tag>`.
- `CHANGELOG.md` has a `## [X.Y.Z] - YYYY-MM-DD` section matching the user-facing commits since `<last-tag>`.
- `README.md`, `docs/llms.txt`, and `docs/llms-full.txt` match the release (peer deps, exported types, Next.js `'use client'` note, full GitHub URLs, bundle sizes).

If the version isn't bumped or `CHANGELOG.md`/docs are stale, **STOP** and report what needs a PR first. (Do not bump versions or rewrite docs directly on `master`.)

## 2. Run the Verification Gate
Tell the user you are running the verification gate, then run every check:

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

Verify `npm pack --dry-run` contains **only** `package.json`, `README.md`, `LICENSE`, `CHANGELOG.md`, and `dist/**`. If any check fails, stop and report it.

## 3. Single Confirmation Before Publishing
Show one concise summary covering:
1. `master` commit SHA (clean & synced with `origin/master`) and commits since `<last-tag>`.
2. Target version `vX.Y.Z`, its `CHANGELOG.md` notes, and npm auth status (logged in as `<user>` or login needed).
3. Verification gate results (lint, build, tests, type tests, smoke test, exact bundle sizes, tarball contents, example app).
4. The exact release sequence that will run next: **tag `vX.Y.Z` → `npm publish` (with 2FA if prompted) → GitHub Release**.

Ask once for confirmation. Once confirmed, run Steps 4–6 straight through without stopping for another gate (only pause if npm requires login or 2FA).

## 4. Tag `master` & Push the Tag
Tell the user you are tagging `master` and pushing only the tag:

```bash
git tag -a vX.Y.Z -m "vX.Y.Z"
git push origin vX.Y.Z
git rev-parse HEAD vX.Y.Z^{commit}
```
Verify `HEAD` and `vX.Y.Z^{commit}` match.

## 5. Facilitate `npm publish` (with 2FA)
1. **If `npm whoami` failed (`E401`)**, tell the user their npm session is missing/expired and facilitate login (start `npm login` if an interactive web URL flow is supported, otherwise give the exact command and wait). Never ask for passwords or OTP codes in chat.
2. Tell the user you are publishing `react-rhino@X.Y.Z` to npm (`prepublishOnly` automatically runs `npm run build`):
   ```bash
   npm publish
   ```
   *(Pass `--cache /tmp/npm-cache` if a root-owned `~/.npm/_cacache` error occurs.)*
3. **If 2FA is required**:
   - **Web/passkey URL printed**: share the exact URL immediately, tell the user you are waiting for them to approve 2FA in their browser, and let the command finish once completed.
   - **`E403` requiring interactive OTP/passkey**: explain clearly why it paused, provide the exact command (`npm publish` or `npm publish --cache /tmp/npm-cache`) to complete 2FA, note that you are **holding off on the GitHub Release until npm confirms `X.Y.Z` is live**, and ask them to reply once done.
   - Never ask the user to paste credentials or OTP codes into chat.
4. **Verify npm before creating the GitHub Release**:
   ```bash
   npm view react-rhino@X.Y.Z version
   ```
   Do **NOT** move to Step 6 until `npm view` returns `X.Y.Z`.

## 6. Create the GitHub Release (Strictly After npm Publish)
> **Important**: Pushing a git tag does **NOT** create a GitHub Release automatically in this repo (`.github/workflows/` only runs CI).

1. Tell the user you are creating the GitHub Release for `vX.Y.Z`.
2. Write the `## [X.Y.Z]` section from `CHANGELOG.md` to a temp file (avoids shell-escaping issues).
3. Create the release (or update it with `gh release edit` if it already exists):
   ```bash
   gh release create vX.Y.Z --title "vX.Y.Z" --notes-file <notes-file>
   ```
4. Verify it is live and marked **Latest**:
   ```bash
   gh release list --limit 3
   gh release view vX.Y.Z
   ```

## 7. Summary
Report:
- Git tag `vX.Y.Z` and `master` commit SHA
- Published npm package (`https://www.npmjs.com/package/react-rhino` at `X.Y.Z`)
- GitHub Release (`https://github.com/aromalanil/react-rhino/releases/tag/vX.Y.Z`)
