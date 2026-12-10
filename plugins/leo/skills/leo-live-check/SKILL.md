---
name: leo-live-check
description: Use to prove a customer-facing change works in the running app before a PR. Starts or reuses the dev server, exercises the changed behavior in a browser or over HTTP, captures evidence and errors, and ends with a fingerprinted pass/fail line.
---

# Leo Live Check

**Original.**

## Before you start

Read `.agents/leo.md` first. If it does not exist, run `leo-setup`, then continue.

Fields used: `dev`, `dev-url`, `login`, `customer-facing`, `verify-skill`, `base-branch`. If `dev-url` is blank, ask the user for it; if none is given, end with `result: fail` and say why. Under `leo-mode`, write the missing `dev-url` to `gates.md` instead of asking, end with `result: fail`, and let the run continue on other work.

## Rules

- Never target production: not the app, its API, its database, or live vendor keys. If `dev-url` or the environment the dev server loads looks like production, or you cannot tell, stop and ask.
- Never type a password. Never ask the user to paste one.
- Stop only a server you started.

## Steps

1. **Fingerprint.** Compute it now with the `leo-gauntlet` skill's `scripts/live-fingerprint <base-branch> <customer-facing entries, quoted>`. With no entries, pass only the base branch so the whole diff is hashed.

2. **List what to exercise.** Read the diff. Write down each changed customer-facing behavior and the observable result that proves it.
When `verify-skill` is set, use that skill's Launch, Doctor, Drive, Evidence, and Cleanup sections for steps 3, 4, and 7, and its feature map for step 2.

3. **Server.** Each worktree runs at most one dev server, on its own port from `scripts/dev-port`; that is what keeps several sessions from piling up servers. The URL is `dev-url` with its port replaced by that one. If `$(git rev-parse --git-dir)/dev-server.pid` names a live process and the URL answers, an earlier run here started it: reuse it, and stop it in step 7. If the URL does not answer, the pid may belong to an unrelated process: delete the file and leave that process alone. Otherwise request the URL; any HTTP response below 500 means a server you did not start is running: reuse it, and do not stop it later. Otherwise run `PORT=<port>` plus the `dev` command in the background, output to a log file, write its pid to `dev-server.pid`, and poll the URL every 2 seconds. If the server ignores `PORT` and answers only on `dev-url`'s own port, use `dev-url`. If nothing has answered after 120 seconds, stop the server and end with `result: fail`, quoting the last 40 lines of the log.
4. **Exercise.** Drive each listed behavior through the browser tool you have; if you have none, use HTTP requests. Follow the changed path end to end, plus the nearest failure path (invalid input, empty state). Capture per behavior: a screenshot or the response, and the result.
5. **Errors.** Read browser console messages and the server log (the one you started, or the terminal output you can see). An error caused by the change fails the check. Note unrelated errors that already existed; do not fail on them.
6. **Login.** If a behavior needs a session, follow `login`, except never type a password: ask the user to sign in, and keep running the unauthenticated behaviors while you wait. Under `leo-mode`, the sign-in request is a gate in `gates.md`. If no session appears, list the authenticated behaviors as unchecked and end with `result: fail`.
7. **Cleanup.** On pass and on fail, stop the server named in `dev-server.pid` with its children (`pkill -P <pid>; kill <pid>`) and delete the pid file. Leave a server you did not start running.
8. **Fingerprint again.** If it differs from step 1, the diff changed during the run: rerun from step 1.

## Output

Per behavior: what you did, the evidence (screenshot path or response), pass or fail. Then console and server errors found. Anything unexercised is listed as unchecked.

`result: pass` requires every listed behavior exercised and passing, and no error caused by the change.

The last line of your output is exactly one of:

```
live-check fingerprint: <hash> result: pass
live-check fingerprint: <hash> result: fail
```

`<hash>` is the step 1 fingerprint. Also write the full output to `.agents/gauntlet/live-<hash>.txt`, creating the directory with its self-ignoring `.gitignore` if needed. `leo-gauntlet` reads that file to skip a repeat run, so the result survives a restarted session.
