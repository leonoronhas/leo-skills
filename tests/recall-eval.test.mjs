import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { commit, git, write } from './fixtures.mjs'

const SCRIPT = resolve(dirname(fileURLToPath(import.meta.url)), '../scripts/recall-eval.mjs')
const sha256 = (text) => createHash('sha256').update(text).digest('hex')

function node(args, env = {}) {
    const r = spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8', env: { ...process.env, ...env } })
    return { code: r.status, out: `${r.stdout}${r.stderr}` }
}

// A source repo with two commits per case, and a cases dir whose manifest points at it.
function fixture({ freeze = true, slice = false } = {}) {
    const src = mkdtempSync(join(tmpdir(), 'recall-src-'))
    git(src, 'init', '-q', '-b', 'main')
    write(src, 'src/pay.js', 'export const pay = (a) => a\n')
    const base = commit(src, 'base')
    write(src, 'src/pay.js', 'export const pay = (a) => a\nexport const refund = (a) => pay(a)\n')
    write(src, 'src/other.js', 'export const other = 1\n')
    const head = commit(src, 'add refund')
    const cases = mkdtempSync(join(tmpdir(), 'recall-cases-'))
    const manifest = {
        cases: [
            { id: 'b1', kind: 'bug', source: { repo: src, base, head }, adapter: 'adapter.md', key: { file: 'src/pay.js', lines: [2, 2], summary: 'refund pays instead of refunding', keywords: ['refund'] } },
            { id: 'b2', kind: 'bug', source: { repo: src, base, head }, key: { file: 'src/pay.js', lines: [40, 41], summary: 'off by one in totals', keywords: ['total'] } },
            { id: 'c1', kind: 'clean', source: { repo: src, base, head } },
        ],
    }
    if (slice) manifest.cases.push({ id: 's1', kind: 'bug', source: { repo: src, base, head }, only: ['src/pay.js'], key: { file: 'src/pay.js', lines: [2, 2], summary: 'x', keywords: ['refund'] } })
    writeFileSync(join(cases, 'adapter.md'), '# leo adapter\n')
    const text = JSON.stringify(manifest, null, 2)
    writeFileSync(join(cases, 'manifest.json'), text)
    if (freeze) writeFileSync(join(cases, 'frozen.json'), JSON.stringify(frozen(sha256(text))))
    return { cases, src }
}

function frozen(manifestSha) {
    return {
        manifest_sha256: manifestSha,
        match: { line_window: 15 },
        pass_rule: { metric: 'final', noise_band_cases: 1, max_drop_cases: 1, max_false_flag_increase: 1 },
    }
}

// A reviewer stub: prints a claude -p style envelope whose result ends in the findings block.
function stub(dir, findingsByCase) {
    const path = join(dir, 'reviewer.sh')
    const body = Object.entries(findingsByCase)
        .map(([id, findings]) => `  ${id}) f='${JSON.stringify({ findings })}' ;;`)
        .join('\n')
    writeFileSync(
        path,
        `#!/usr/bin/env bash\ncat > /dev/null\ncase "$RECALL_CASE" in\n${body}\n  *) f='{"findings":[]}' ;;\nesac\nnode -e 'const f=process.argv[1]; console.log(JSON.stringify({type:"result",total_cost_usd:0.5,result:"done\\n\\\`\\\`\\\`json\\n"+f+"\\n\\\`\\\`\\\`"}))' "$f"\n`,
    )
    chmodSync(path, 0o755)
    return path
}

const finding = (o) => ({ file: 'src/pay.js', line: 2, severity: 'high', lane: 'bugs', summary: 'refund calls pay', verifier: 'confirmed', fix: true, ...o })

test('refuses to run without a frozen file', () => {
    const { cases } = fixture({ freeze: false })
    const r = node(['run', '--cases', cases, '--arm', 'x', '--skills', cases, '--out', join(cases, 'out'), '--reviewer', 'true'])
    assert.equal(r.code, 2, r.out)
    assert.match(r.out, /frozen\.json/)
})

test('refuses when the manifest changed after the freeze', () => {
    const { cases } = fixture()
    const m = JSON.parse(readFileSync(join(cases, 'manifest.json'), 'utf8'))
    m.cases.pop()
    writeFileSync(join(cases, 'manifest.json'), JSON.stringify(m, null, 2))
    const r = node(['score', '--cases', cases, '--runs', join(cases, 'out')])
    assert.equal(r.code, 2)
    assert.match(r.out, /manifest changed after the freeze/)
})

test('prepare builds a two-commit repo per case with no later history', () => {
    const { cases } = fixture({ slice: true })
    const r = node(['prepare', '--cases', cases])
    assert.equal(r.code, 0, r.out)
    const repo = join(cases, 'repos', 'b1')
    assert.equal(git(repo, 'rev-list', '--count', 'HEAD'), '2')
    assert.match(git(repo, 'diff', 'main', 'HEAD'), /refund/)
    assert.equal(git(repo, 'remote'), '')
    assert.equal(git(repo, 'diff', '--name-only', 'main', 'HEAD'), 'src/other.js\nsrc/pay.js', 'a stand-in adapter sits in both commits, so it is not part of the diff')
    assert.equal(git(repo, 'show', 'main:.agents/leo.md'), '# leo adapter')
    assert.equal(git(join(cases, 'repos', 'c1'), 'diff', '--name-only', 'main', 'HEAD'), 'src/other.js\nsrc/pay.js')
    assert.equal(git(join(cases, 'repos', 's1'), 'diff', '--name-only', 'main', 'HEAD'), 'src/pay.js', 'a slice takes only the listed paths from the head')
})

test('run calls the reviewer per case and records findings, cost and the skills hash', () => {
    const { cases } = fixture()
    node(['prepare', '--cases', cases])
    const skills = mkdtempSync(join(tmpdir(), 'recall-skills-'))
    write(skills, 'leo-gauntlet/SKILL.md', 'gauntlet v1\n')
    const reviewer = stub(cases, { b1: [finding()] })
    const out = join(cases, 'out')
    const r = node(['run', '--cases', cases, '--arm', 'control', '--skills', skills, '--out', out, '--reviewer', reviewer])
    assert.equal(r.code, 0, r.out)
    const rec = JSON.parse(readFileSync(join(out, 'control', 'b1.k1.json'), 'utf8'))
    assert.equal(rec.findings.length, 1)
    assert.equal(rec.cost_usd, 0.5)
    assert.match(rec.skills_sha256, /^[0-9a-f]{64}$/)
    assert.ok(existsSync(join(out, 'control', 'c1.k1.json')))
    assert.match(r.out, /spent \$1\.50/)
})

test('run stops before a case would pass the spend cap', () => {
    const { cases } = fixture()
    node(['prepare', '--cases', cases])
    const reviewer = stub(cases, {})
    const r = node(['run', '--cases', cases, '--arm', 'a', '--skills', cases, '--out', join(cases, 'out'), '--reviewer', reviewer, '--max-usd', '0.9'])
    assert.equal(r.code, 1, r.out)
    assert.match(r.out, /spend cap/)
})

function scored(cases, arm, byCase, judge = 'echo NO') {
    const out = join(cases, 'out')
    for (const [id, findings] of Object.entries(byCase)) {
        mkdirSync(join(out, arm), { recursive: true })
        writeFileSync(join(out, arm, `${id}.k1.json`), JSON.stringify({ case: id, arm, k: 1, cost_usd: 0, findings }))
    }
    const file = join(cases, `${arm}.scores.json`)
    const r = node(['score', '--cases', cases, '--runs', join(out, arm), '--judge', judge, '--json', file])
    assert.equal(r.code, 0, r.out)
    return JSON.parse(readFileSync(file, 'utf8'))
}

test('score counts recall at raw, after-verifier and final, and false flags on clean cases', () => {
    const { cases } = fixture()
    const s = scored(cases, 'a', {
        b1: [finding({ verifier: 'refuted', fix: false })],
        b2: [finding({ line: 41, summary: 'total is off by one' })],
        c1: [finding({ line: 1, summary: 'pay has no guard' }), finding({ severity: 'low', fix: true })],
    })
    assert.deepEqual(s.recall, { raw: 1, after_verifier: 0.5, final: 0.5 })
    assert.equal(s.false_flag_cases, 1, 'a high fix on a clean case is a false flag; a low one is not counted')
    assert.equal(s.bug_cases, 2)
    assert.doesNotMatch(JSON.stringify(s), /src\/pay|refund/, 'scores carry opaque ids only')
})

test('a finding in another file never matches; a near line with no keyword goes to the judge', () => {
    const { cases } = fixture()
    const far = scored(cases, 'f', { b1: [finding({ file: 'src/other.js' })], b2: [], c1: [] })
    assert.equal(far.recall.raw, 0)
    const noKey = { b1: [finding({ summary: 'calls the wrong function' })], b2: [], c1: [] }
    assert.equal(scored(cases, 'n', noKey, 'echo NO').recall.raw, 0)
    assert.equal(scored(cases, 'y', noKey, 'echo YES').recall.raw, 0.5)
})

test('compare applies the frozen rule: a drop inside the noise band is inconclusive, beyond it fails', () => {
    const { cases } = fixture()
    const write2 = (name, final, ff) => {
        const f = join(cases, name)
        writeFileSync(f, JSON.stringify({ bug_cases: 10, recall: { raw: final, after_verifier: final, final }, false_flag_cases: ff }))
        return f
    }
    const verdict = (c, d) => node(['compare', '--cases', cases, '--control', c, '--candidate', d])
    const ctl = write2('ctl.json', 0.6, 0)
    assert.match(verdict(ctl, write2('same.json', 0.6, 0)).out, /verdict: PASS/)
    assert.match(verdict(ctl, write2('one.json', 0.5, 0)).out, /verdict: INCONCLUSIVE/)
    const two = verdict(ctl, write2('two.json', 0.4, 0))
    assert.match(two.out, /verdict: FAIL/)
    assert.equal(two.code, 1)
    assert.match(verdict(ctl, write2('ff.json', 0.6, 2)).out, /verdict: FAIL .*false flags/)
})

test('a failed reviewer call is not a scored run, and three failures in a row stop the run', () => {
    const { cases } = fixture({ slice: true })
    node(['prepare', '--cases', cases])
    const failing = join(cases, 'fail.sh')
    writeFileSync(failing, '#!/usr/bin/env bash\ncat > /dev/null\necho "You have hit your limit"\nexit 1\n')
    chmodSync(failing, 0o755)
    const out = join(cases, 'out')
    const r = node(['run', '--cases', cases, '--arm', 'a', '--skills', cases, '--out', out, '--reviewer', failing])
    assert.equal(r.code, 1, r.out)
    assert.match(r.out, /3 cases in a row failed/)
    const files = readdirSync(join(out, 'a'))
    assert.equal(files.filter((f) => /\.k\d+\.json$/.test(f)).length, 0, 'no scored file for a failed call')
    assert.equal(files.filter((f) => f.endsWith('.failed.json')).length, 3, 'it stopped after the third failure')
    // A later run retries the failed cases.
    const ok = stub(cases, {})
    const again = node(['run', '--cases', cases, '--arm', 'a', '--skills', cases, '--out', out, '--reviewer', ok])
    assert.equal(again.code, 0, again.out)
    assert.equal(readdirSync(join(out, 'a')).filter((f) => /\.k\d+\.json$/.test(f)).length, 4)
})

test('a reply with no findings block is a failed run, not a review that found nothing', () => {
    const { cases } = fixture()
    node(['prepare', '--cases', cases])
    const silent = join(cases, 'silent.sh')
    writeFileSync(silent, '#!/usr/bin/env bash\ncat > /dev/null\necho \'{"type":"result","total_cost_usd":0.1,"result":"a summary with no json block"}\'\n')
    chmodSync(silent, 0o755)
    const out = join(cases, 'out')
    const r = node(['run', '--cases', cases, '--arm', 'a', '--skills', cases, '--out', out, '--reviewer', silent, '--only', 'b1'])
    assert.match(r.out, /FAILED/)
    assert.ok(existsSync(join(out, 'a', 'b1.k1.failed.json')))
    assert.ok(!existsSync(join(out, 'a', 'b1.k1.json')))
})

test('the real reviewer is read-only: no write tools, no command that can start a program, no settings or env', () => {
    const { cases } = fixture()
    node(['prepare', '--cases', cases])
    const r = node(['run', '--cases', cases, '--arm', 'a', '--skills', cases, '--out', join(cases, 'out'), '--dry-run', '1'])
    assert.equal(r.code, 0, r.out)
    const { cmd, argv, env } = JSON.parse(r.out.trim().split('\n')[0])
    assert.equal(cmd, 'claude')
    const list = (flag) => {
        const i = argv.indexOf(flag)
        const out = []
        for (let j = i + 1; j < argv.length && !argv[j].startsWith('--'); j++) out.push(argv[j])
        return out
    }
    const allowed = list('--allowedTools')
    for (const tool of ['Edit', 'Write', 'NotebookEdit', 'Skill', 'ScheduleWakeup', 'CronCreate', 'Monitor']) {
        assert.ok(list('--disallowedTools').includes(tool), `${tool} is denied`)
        assert.ok(!allowed.includes(tool), `${tool} is not allowed`)
    }
    // Every allowed shell command is a named read-only git subcommand or a filter that cannot start a program.
    const safe = /^Bash\((git (diff|log|show|status|merge-base|rev-parse|ls-files|blame)|ls|wc|head|tail|cat|grep|cut|uniq):\*\)$/
    for (const tool of allowed.filter((t) => t.startsWith('Bash'))) assert.match(tool, safe)
    assert.ok(!allowed.some((t) => /^Bash\((git|find|sed|awk|sort|rg|bash|sh|node|xargs):/.test(t) || /^Bash\(git -C/.test(t)), 'no program-starting command')
    assert.deepEqual(allowed.filter((t) => !t.startsWith('Bash')).sort(), ['Agent', 'Glob', 'Grep', 'Read', 'Task'])
    assert.equal(argv[argv.indexOf('--setting-sources') + 1], '', 'no setting sources, so a case repo brings no hooks')
    assert.ok(!('GITHUB_TOKEN' in env) && !('ANTHROPIC_API_KEY' in env) && Object.keys(env).every((k) => /^(PATH|HOME|USER|LOGNAME|SHELL|TMPDIR|LANG|TERM|RECALL_CASE)$/.test(k)))
    // git diff, log and show write anywhere with --output=FILE, wherever it sits in the command.
    assert.ok(list('--disallowedTools').includes('Bash(git *--output*)'), 'git --output is denied')
    // HOME is a scratch dir, and the real home's secret files are denied by absolute path.
    assert.ok(env.HOME && env.HOME !== homedir() && env.HOME.startsWith(tmpdir()), `scratch HOME, got ${env.HOME}`)
    for (const secret of [`Read(/${homedir()}/.aws/**)`, `Read(/${homedir()}/.npmrc)`, `Read(/${homedir()}/.ssh/**)`]) {
        assert.ok(list('--disallowedTools').includes(secret), `${secret} is denied`)
    }
    assert.ok(list('--disallowedTools').includes(`Bash(*${homedir()}/.aws*)`), 'shell reads of ~/.aws are denied')
    // The scratch HOME links only the keychain folder, which sign-in needs, and denies reading it.
    assert.ok(list('--disallowedTools').includes('Read(~/Library/Keychains/**)'), 'the linked keychain is denied')
    assert.ok(!existsSync(join(cases, 'out', 'a', 'b1.k1.json')), 'a dry run spends nothing')
})
