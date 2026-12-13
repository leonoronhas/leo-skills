# Dev server (step 3)

Each worktree runs at most one dev server, on its own port from `scripts/dev-port`, so sessions do not pile up servers. The URL is `dev-url` with its port replaced by that one.

- If `$(git rev-parse --git-dir)/dev-server.pid` names a live process and the URL answers, an earlier run here started it: reuse it and stop it in step 7. If the URL does not answer, the pid may belong to an unrelated process: delete the file and leave that process alone.
- Otherwise request the URL. Any HTTP response below 500 means a server you did not start is running: reuse it, and do not stop it later.
- Otherwise run `PORT=<port>` plus the `dev` command in the background, output to a log file, write its pid to `dev-server.pid`, and poll the URL every 2 seconds. If the server ignores `PORT` and answers only on `dev-url`'s own port, use `dev-url`.
