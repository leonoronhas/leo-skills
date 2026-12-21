---
name: leo-live-check
description: Use to prove a customer-facing change works in the running app before a PR: drives the change in a browser or over HTTP and records evidence.
---

# Leo Live Check

**Original.**

**Adapter:** read `.agents/leo.md` first; if it is missing, run `leo-setup`.

Fields used: `dev`, `dev-url`, `login`, `customer-facing`, `verify-skill`, `base-branch`. If `dev-url` is blank, ask the user; if none is given, end with `result: fail` and say why.

## Rules

- Never target production: not the app, its API, its database, or live vendor keys. If `dev-url` or the environment the dev server loads looks like production, or you cannot tell, stop and ask.
- Never type a password. Never ask the user to paste one.
- Stop only a server you started.

## Steps

1. **Fingerprint.** Compute it now with the `leo-gauntlet` skill's `scripts/live-fingerprint <base-branch> <customer-facing entries, quoted>`. With no entries, pass only the base branch so the whole diff is hashed.

2. **List what to exercise.** Read the diff. Write down each changed customer-facing behavior and the observable result that proves it. When `verify-skill` is set, use its feature map here, and its Launch, Doctor, Drive, Evidence, and Cleanup sections for steps 3, 4, and 7.

3. **Server.** Read `server.md` for the reuse-or-start procedure. If nothing has answered after 120 seconds, stop the server and end with `result: fail`, quoting the last 40 lines of the log.
4. **Exercise.** Drive each listed behavior through the browser tool you have, or HTTP requests if you have none. Follow the changed path end to end, plus the nearest failure path (invalid input, empty state). Capture per behavior a screenshot or the response, and the result.
5. **Errors.** Read browser console messages and the server log (the one you started, or the terminal output you can see). An error caused by the change fails the check. Note unrelated errors that already existed; do not fail on them.
6. **Login.** If a behavior needs a session, follow `login`, except ask the user to sign in rather than typing a password, and keep running the unauthenticated behaviors while you wait. If no session appears, list the authenticated behaviors as unchecked and end with `result: fail`.
7. **Cleanup.** On pass and on fail, stop the server named in `dev-server.pid` with its children (`pkill -P <pid>; kill <pid>`) and delete the pid file. Leave a server you did not start running.
8. **Fingerprint again.** If it differs from step 1, the diff changed during the run: rerun from step 1.

## Output

Per behavior: what you did, the evidence (screenshot path or response), pass or fail. Then console and server errors found, and anything unexercised as unchecked. `result: pass` requires every listed behavior exercised and passing, and no error caused by the change.

The last line of your output is exactly one of:

```
live-check fingerprint: <hash> result: pass
live-check fingerprint: <hash> result: fail
```

`<hash>` is the step 1 fingerprint. Also write the full output to `.agents/gauntlet/live-<hash>.txt`, creating the directory with its self-ignoring `.gitignore` if needed: `leo-gauntlet` reads it to skip a repeat run, so the result survives a restarted session.
