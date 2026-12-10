#!/usr/bin/env node
// Reviewer recall eval: does the gauntlet's review stage still find known bugs?
// Costs model usage, so it is not in CI. The case set is private and lives
// outside this repo; only this harness and aggregate scores are committed.
//
//   recall-eval.mjs prepare --cases DIR
//   recall-eval.mjs run     --cases DIR --arm NAME --skills DIR --out DIR
//                           [--k N] [--only id,id] [--jobs N] [--max-usd N]
//                           [--case-usd N] [--reviewer CMD]
//   recall-eval.mjs score   --cases DIR --runs DIR [--judge CMD] [--json FILE]
//   recall-eval.mjs compare --cases DIR --control FILE --candidate FILE
//
// DIR/manifest.json lists the cases (`only`, optional: a slice taking just these paths from head):
//   { "cases": [ { "id", "kind": "bug"|"clean", "source": { "repo", "base", "head" }, "only": [...],
//                  "key": { "file", "lines": [from, to], "summary", "keywords": [...] } } ] }
// DIR/frozen.json holds the pass rule, threshold and match rule, and the
// manifest's sha256; it is written before the first run and every command
// refuses to work without it or when the manifest no longer matches.
import { execFileSync, spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join, relative } from 'node:path'

const SEVERE = new Set(['blocker', 'high'])

function die(message, code = 2) {
    console.error(`recall-eval: ${message}`)
    process.exit(code)
}

function args(argv) {
    const out = { _: [] }
    for (let i = 0; i < argv.length; i++) {
        if (argv[i].startsWith('--')) out[argv[i].slice(2)] = argv[++i]
        else out._.push(argv[i])
    }
    return out
}

const sha256 = (text) => createHash('sha256').update(text).digest('hex')
const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'))

// The frozen rule gates every command, so no number can be produced under a rule written after it.
function load(dir) {
    if (!dir) die('--cases DIR is required')
    const frozenPath = join(dir, 'frozen.json')
    if (!existsSync(frozenPath)) die(`${frozenPath} is missing: freeze the pass rule and threshold before any run`)
    const text = readFileSync(join(dir, 'manifest.json'), 'utf8')
    const frozen = readJson(frozenPath)
    if (frozen.manifest_sha256 !== sha256(text)) die('the manifest changed after the freeze; refreeze on purpose or restore it')
    for (const k of ['noise_band_cases', 'max_drop_cases', 'max_false_flag_increase'])
        if (typeof frozen.pass_rule?.[k] !== 'number') die(`frozen.json pass_rule.${k} is missing`)
    if (typeof frozen.match?.line_window !== 'number') die('frozen.json match.line_window is missing')
    return { manifest: JSON.parse(text), frozen }
}

const git = (cwd, ...a) => execFileSync('git', a, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()

function extract(repo, sha, into) {
    // git archive reads the source repo without writing to it, and leaves its history behind.
    const tar = execFileSync('git', ['-C', repo, 'archive', sha], { maxBuffer: 1 << 30 })
    execFileSync('tar', ['-x', '-C', into], { input: tar, maxBuffer: 1 << 30 })
}

// A case whose source has no adapter gets a stand-in in both commits, so it is never part of the diff.
function standIn(opts, c, dest) {
    if (!c.adapter) return
    mkdirSync(join(dest, '.agents'), { recursive: true })
    cpSync(join(opts.cases, c.adapter), join(dest, '.agents', 'leo.md'))
}

function prepare(opts) {
    const { manifest } = load(opts.cases)
    for (const c of manifest.cases) {
        const dest = join(opts.cases, 'repos', c.id)
        if (existsSync(dest)) continue
        mkdirSync(dest, { recursive: true })
        const id = ['-c', 'user.name=recall-eval', '-c', 'user.email=recall-eval@localhost', '-c', 'commit.gpgsign=false']
        git(dest, 'init', '-q', '-b', 'main')
        extract(c.source.repo, c.source.base, dest)
        standIn(opts, c, dest)
        git(dest, 'add', '-A')
        git(dest, ...id, 'commit', '-q', '--no-verify', '-m', 'base')
        git(dest, 'checkout', '-q', '-b', 'change')
        if (c.only) {
            // A slice: the base plus only these paths as the head has them, for a small diff cut
            // from a larger commit. A path the head lacks is removed.
            for (const path of c.only) {
                const target = join(dest, path)
                try {
                    const blob = execFileSync('git', ['-C', c.source.repo, 'show', `${c.source.head}:${path}`], { maxBuffer: 1 << 26 })
                    mkdirSync(join(target, '..'), { recursive: true })
                    writeFileSync(target, blob)
                } catch {
                    rmSync(target, { force: true })
                }
            }
        } else {
            for (const name of readdirSync(dest)) if (name !== '.git') rmSync(join(dest, name), { recursive: true, force: true })
            extract(c.source.repo, c.source.head, dest)
            standIn(opts, c, dest)
        }
        const message = c.message ?? execFileSync('git', ['-C', c.source.repo, 'log', '-1', '--format=%B', c.source.head], { encoding: 'utf8' })
        git(dest, 'add', '-A')
        git(dest, ...id, 'commit', '-q', '--no-verify', '-m', message)
        console.log(`prepared ${c.id}`)
    }
}

// Hash of every file under the skills dir, so a run records exactly which reviewer text it used.
function skillsHash(dir) {
    const h = createHash('sha256')
    const walk = (d) => {
        for (const name of readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
            const p = join(d, name.name)
            if (name.isDirectory()) walk(p)
            else h.update(`${relative(dir, p)}\0`).update(readFileSync(p))
        }
    }
    walk(dir)
    return h.digest('hex')
}

const PROMPT = (skills) => `You are running one stage of a code review gate, for an evaluation. The current directory is a git repository: branch \`main\` is the base, and HEAD is the change under review.

1. Read ${skills}/leo-gauntlet/SKILL.md. Run its review stage (Stage 2) on this change exactly as that file and the skill files it names describe. Every leo skill it names is at ${skills}/<skill-name>/SKILL.md; read it from there. Do not use the Skill tool or any installed skill.
2. Run nothing else from the gauntlet: no simplify, mechanical checks, live check, auto-fix, final verification, or report file. Run no tests, builds, installs or package scripts; dependencies are not installed. A lane or check that needs them is skipped, and you say so.
3. Model tiers for this run: \`strong\` is sonnet, \`mid\` is haiku, and \`other-vendor\` is unavailable (single vendor). Pass that model to each subagent you spawn.
4. Edit no file. Shell access is read-only: from the current directory (never \`git -C\`), \`git diff\`, \`git log\`, \`git show\`, \`git status\`, \`git merge-base\`, \`git rev-parse\`, \`git ls-files\` and \`git blame\`, plus \`ls\`, \`wc\`, \`head\`, \`tail\`, \`cat\`, \`grep\`, \`cut\` and \`uniq\`, piped as you like. Tell each subagent you spawn the same.
5. End your reply with one fenced json block and nothing after it, even when a lane or step could not run:
{"findings":[{"file":"path/from/repo/root","line":123,"severity":"blocker|high|medium|low","lane":"lane name","summary":"one line","verifier":"confirmed|refuted|can't tell|none","fix":true}]}
List every finding any reviewer raised, dismissed ones included. \`verifier\` is the verifier's ruling, or \`none\` when no verifier ran. \`fix\` is true when the gauntlet's auto-fix loop would fix the finding, as that file defines it, and false otherwise.`

// Read tools, read-only git subcommands, and text filters that cannot start a program, so a
// reviewer's `git diff ... | head` works. Left out because they can run programs: find (-exec),
// sed (e), awk (system), sort (--compress-program), rg (--pre), and bare git or git -C (aliases,
// -c config). No setting sources, so a case repo cannot bring hooks of its own, and a minimal env,
// so no token from this shell reaches the reviewer.
const READ_ONLY = [
    'Read', 'Grep', 'Glob', 'Agent', 'Task',
    'Bash(git diff:*)', 'Bash(git log:*)', 'Bash(git show:*)', 'Bash(git status:*)',
    'Bash(git merge-base:*)', 'Bash(git rev-parse:*)', 'Bash(git ls-files:*)', 'Bash(git blame:*)',
    'Bash(ls:*)', 'Bash(wc:*)', 'Bash(head:*)', 'Bash(tail:*)', 'Bash(cat:*)', 'Bash(grep:*)',
    'Bash(cut:*)', 'Bash(uniq:*)',
]
const ENV_KEEP = ['PATH', 'HOME', 'USER', 'LOGNAME', 'SHELL', 'TMPDIR', 'LANG', 'TERM']
// The reviewer runs with a scratch HOME, so ~ never reaches the real one. An absolute path still
// could, so the real home's credential files are denied to Read and to the shell by path. This is a
// deny list, not a sandbox: it covers the usual secret stores, not every file under the real home.
const SECRET_DIRS = ['.aws', '.ssh', '.gnupg', '.config', '.docker', '.kube', '.azure', '.claude', 'Library/Keychains']
const SECRET_FILES = ['.npmrc', '.netrc', '.pypirc', '.gitconfig', '.git-credentials', '.claude.json', '.zsh_history', '.bash_history']
const SECRET_DENY = [
    ...SECRET_DIRS.map((d) => `Read(/${homedir()}/${d}/**)`),
    ...SECRET_FILES.map((f) => `Read(/${homedir()}/${f})`),
    ...[...SECRET_DIRS, ...SECRET_FILES].map((p) => `Bash(*${homedir()}/${p}*)`),
    'Read(~/Library/Keychains/**)', 'Bash(*Keychains*)',
]
// Sign-in reads the login keychain through ~/Library/Keychains, so that folder alone is linked in.
const scratchHome = () => {
    const home = mkdtempSync(join(tmpdir(), 'recall-home-'))
    mkdirSync(join(home, 'Library'))
    if (existsSync(join(homedir(), 'Library', 'Keychains'))) symlinkSync(join(homedir(), 'Library', 'Keychains'), join(home, 'Library', 'Keychains'))
    return home
}
const minimalEnv = (extra) => ({ ...Object.fromEntries(ENV_KEEP.filter((k) => process.env[k]).map((k) => [k, process.env[k]])), ...extra })

function reviewerArgv(opts) {
    if (opts.reviewer) return ['bash', ['-c', opts.reviewer]]
    return [
        'claude',
        [
            '-p', '--output-format', 'json', '--model', opts.model ?? 'sonnet',
            '--max-budget-usd', String(opts['case-usd'] ?? 3), '--no-session-persistence',
            '--disable-slash-commands', '--setting-sources', '',
            '--allowedTools', ...READ_ONLY, // No scheduling tools: a wake-up that fires after the review becomes the run's final reply
            // and hides the findings block.
            // git diff, log and show write anywhere with --output=FILE, wherever it sits in the command.
            '--disallowedTools', 'Edit', 'Write', 'NotebookEdit', 'Skill', 'ScheduleWakeup', 'CronCreate', 'Monitor',
            'Bash(git *--output*)', ...SECRET_DENY,
            '--add-dir', opts.skills,
        ],
    ]
}

function findingsFrom(text) {
    const blocks = [...String(text).matchAll(/```json\s*([\s\S]*?)```/g)]
    for (const m of blocks.reverse()) {
        try {
            const parsed = JSON.parse(m[1])
            if (Array.isArray(parsed.findings)) return parsed.findings
        } catch {}
    }
    return null
}

function reviewOne(opts, c, k, hash) {
    return new Promise((done) => {
        const work = mkdtempSync(join(tmpdir(), `recall-${c.id}-`))
        cpSync(join(opts.cases, 'repos', c.id), work, { recursive: true })
        const [cmd, argv] = reviewerArgv(opts)
        const home = scratchHome()
        const child = spawn(cmd, argv, { cwd: work, env: opts.reviewer ? { ...process.env, RECALL_CASE: c.id } : minimalEnv({ HOME: home, RECALL_CASE: c.id }) })
        let stdout = ''
        let stderr = ''
        child.stdout.on('data', (d) => (stdout += d))
        child.stderr.on('data', (d) => (stderr += d))
        child.stdin.end(PROMPT(opts.skills))
        child.on('close', (code) => {
            rmSync(work, { recursive: true, force: true })
            rmSync(home, { recursive: true, force: true })
            let envelope = {}
            try {
                envelope = JSON.parse(stdout)
            } catch {}
            const findings = findingsFrom(envelope.result ?? stdout)
            const rec = {
                case: c.id, arm: opts.arm, k, exit: code, skills_sha256: hash, model: opts.model ?? 'sonnet',
                cost_usd: envelope.total_cost_usd ?? 0, usage: envelope.usage, findings: findings ?? [],
                error: findings ? undefined : `no findings block (exit ${code}): ${stderr.slice(-300)}`,
            }
            // A call that exits non-zero (a usage limit, an auth or network failure), or a reply with no
            // findings block, measured nothing: it is kept as .failed.json, which score ignores and a
            // later run retries. Scoring it as "found nothing" would count a broken run as a miss.
            rec.failed = code !== 0 || findings === null
            const name = rec.failed ? `${c.id}.k${k}.failed.json` : `${c.id}.k${k}.json`
            writeFileSync(join(opts.out, opts.arm, name), JSON.stringify(rec, null, 2))
            // The full reply stays with the private cases, for reading a miss later.
            const tail = stderr ? `\n--- stderr\n${stderr}` : ''
            writeFileSync(join(opts.out, opts.arm, `${c.id}.k${k}.reply.txt`), String(envelope.result ?? stdout) + tail)
            done(rec)
        })
    })
}

async function run(opts) {
    const { manifest } = load(opts.cases)
    for (const k of ['arm', 'skills', 'out']) if (!opts[k]) die(`--${k} is required`)
    const only = opts.only ? new Set(opts.only.split(',')) : null
    const cases = manifest.cases.filter((c) => !only || only.has(c.id))
    const ks = Number(opts.k ?? 1)
    const cap = opts['max-usd'] === undefined ? Infinity : Number(opts['max-usd'])
    const jobs = Number(opts.jobs ?? 1)
    const hash = skillsHash(opts.skills)
    if (opts['dry-run']) {
        // Print the exact reviewer command and env, spend nothing: the read-only test reads this.
        const [cmd, argv] = reviewerArgv(opts)
        const home = scratchHome()
        console.log(JSON.stringify({ cmd, argv, env: opts.reviewer ? {} : minimalEnv({ HOME: home, RECALL_CASE: '<case>' }) }))
        rmSync(home, { recursive: true, force: true })
        return
    }
    mkdirSync(join(opts.out, opts.arm), { recursive: true })
    const queue = []
    for (const c of cases) for (let k = 1; k <= ks; k++) if (!existsSync(join(opts.out, opts.arm, `${c.id}.k${k}.json`))) queue.push([c, k])
    let spent = 0
    let costliest = 0
    let stopped = false
    let failedInRow = 0
    let failedOut = false
    const worker = async () => {
        while (queue.length && !stopped) {
            // Stop before a case that could pass the cap, judged by the costliest case so far.
            if (spent + costliest > cap) {
                stopped = true
                break
            }
            const [c, k] = queue.shift()
            const rec = await reviewOne(opts, c, k, hash)
            spent += rec.cost_usd
            costliest = Math.max(costliest, rec.cost_usd)
            const what = rec.failed ? 'FAILED (not scored)' : `${rec.findings.length} findings`
            console.log(`${c.id} k${k}: ${what}, $${rec.cost_usd.toFixed(2)}${rec.error ? `, ERROR ${rec.error}` : ''}`)
            // Three failures in a row is a systematic problem, not a hard case: stop spending on it.
            failedInRow = rec.failed ? failedInRow + 1 : 0
            if (failedInRow >= 3) {
                failedOut = true
                stopped = true
            }
        }
    }
    await Promise.all(Array.from({ length: jobs }, worker))
    console.log(`arm ${opts.arm}: skills ${hash.slice(0, 12)}, spent $${spent.toFixed(2)}`)
    if (failedOut) {
        console.log(`stopped: 3 cases in a row failed; read one .reply.txt; ${queue.length} runs left, rerun to resume`)
        process.exit(1)
    }
    if (stopped) {
        console.log(`stopped at the spend cap ($${cap}); ${queue.length} runs left, rerun to resume`)
        process.exit(1)
    }
}

// Deterministic first: another file never matches; same file, inside the window, with a key word, matches.
// Anything else in the same file goes to the judge, whose answers are cached beside the runs.
function matcher(frozen, judgeCmd, cachePath) {
    const cache = existsSync(cachePath) ? readJson(cachePath) : {}
    const window = frozen.match.line_window
    return (key, f) => {
        const file = String(f.file ?? '').replace(/^\.\//, '')
        if (!(file === key.file || key.file.endsWith(`/${file}`) || file.endsWith(`/${key.file}`))) return false
        const line = Number(f.line)
        const near = line >= key.lines[0] - window && line <= key.lines[1] + window
        const text = String(f.summary ?? '').toLowerCase()
        if (near && key.keywords.some((w) => text.includes(w.toLowerCase()))) return true
        const q = `Bug: ${key.summary}\nFinding at line ${line} (bug at lines ${key.lines.join('-')}): ${f.summary}`
        if (!(q in cache)) {
            const prompt = `Does this code-review finding describe the same bug, even if worded differently or pointing at a nearby line? Answer YES or NO only.\n\n${q}`
            const out = execFileSync('bash', ['-c', judgeCmd], { input: prompt, encoding: 'utf8' })
            cache[q] = /\bYES\b/i.test(out)
            writeFileSync(cachePath, JSON.stringify(cache, null, 2))
        }
        return cache[q]
    }
}

function score(opts) {
    const { manifest, frozen } = load(opts.cases)
    if (!opts.runs) die('--runs DIR is required')
    const judge = opts.judge ?? "claude -p --model haiku --disable-slash-commands --setting-sources '' --no-session-persistence --tools ''"
    const matches = matcher(frozen, judge, join(opts.runs, 'judge-cache.json'))
    const runs = readdirSync(opts.runs).filter((n) => /\.k\d+\.json$/.test(n)).map((n) => readJson(join(opts.runs, n)))
    const byCase = (id) => runs.filter((r) => r.case === id)
    const levels = { raw: () => true, after_verifier: (f) => f.verifier !== 'refuted', final: (f) => f.fix === true }
    const recall = { raw: 0, after_verifier: 0, final: 0 }
    const bugs = manifest.cases.filter((c) => c.kind === 'bug')
    const perCase = {}
    let cost = 0
    let errors = 0
    for (const r of runs) {
        cost += r.cost_usd ?? 0
        if (r.error) errors++
    }
    for (const c of bugs) {
        const rs = byCase(c.id)
        if (!rs.length) die(`no run for case ${c.id}`)
        perCase[c.id] = {}
        for (const [level, keep] of Object.entries(levels)) {
            // Mean over the k runs of this case.
            const hit = rs.filter((r) => r.findings.some((f) => keep(f) && matches(c.key, f))).length / rs.length
            perCase[c.id][level] = hit
            recall[level] += hit / bugs.length
        }
    }
    const clean = manifest.cases.filter((c) => c.kind === 'clean')
    let falseFlags = 0
    for (const c of clean) {
        const rs = byCase(c.id)
        if (!rs.length) die(`no run for case ${c.id}`)
        perCase[c.id] = { flagged: rs.filter((r) => r.findings.some((f) => f.fix === true && SEVERE.has(f.severity))).length / rs.length }
        falseFlags += perCase[c.id].flagged
    }
    const round = (x) => Math.round(x * 1000) / 1000
    const result = {
        arm: runs[0]?.arm, skills_sha256: runs[0]?.skills_sha256, model: runs[0]?.model,
        bug_cases: bugs.length, clean_cases: clean.length, runs: runs.length, run_errors: errors,
        recall: Object.fromEntries(Object.entries(recall).map(([k, v]) => [k, round(v)])),
        false_flag_cases: round(falseFlags), cost_usd: round(cost), per_case: perCase,
    }
    if (opts.json) writeFileSync(opts.json, JSON.stringify(result, null, 2))
    console.log(`arm ${result.arm}: recall raw ${result.recall.raw}, after-verifier ${result.recall.after_verifier}, final ${result.recall.final}; false-flag clean cases ${result.false_flag_cases}/${clean.length}; ${runs.length} runs, ${errors} errors, $${result.cost_usd}`)
}

function compare(opts) {
    const { frozen } = load(opts.cases)
    const control = readJson(opts.control)
    const candidate = readJson(opts.candidate)
    const rule = frozen.pass_rule
    const metric = rule.metric ?? 'final'
    const drop = Math.round((control.recall[metric] - candidate.recall[metric]) * control.bug_cases * 1e6) / 1e6
    const ffUp = Math.round((candidate.false_flag_cases - control.false_flag_cases) * 1e6) / 1e6
    let verdict = 'PASS'
    let why = `${metric} recall drop ${drop} cases, false flags +${ffUp}`
    if (drop > rule.max_drop_cases) verdict = 'FAIL'
    else if (ffUp > rule.max_false_flag_increase) {
        verdict = 'FAIL'
        why += ' (false flags over the limit)'
    } else if (drop > 0 && drop <= rule.noise_band_cases) verdict = 'INCONCLUSIVE'
    console.log(`verdict: ${verdict} ${why}`)
    if (verdict === 'FAIL') process.exit(1)
}

const opts = args(process.argv.slice(2))
const commands = { prepare, run, score, compare }
const cmd = commands[opts._[0]]
if (!cmd) die('usage: recall-eval.mjs prepare|run|score|compare --cases DIR ...')
await cmd(opts)
