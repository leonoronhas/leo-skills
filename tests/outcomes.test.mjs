// outcomes: how often a landed change was reverted or needed a quick fix, so a green gate can be checked against results.
import assert from 'node:assert/strict'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { git, lockEnv, run, sh, write } from './fixtures.mjs'

const DAY = 24 * 3600
const T0 = 1_780_000_000

// Commit with a fixed author and committer date (seconds), so the 7-day window is deterministic.
function commitAt(root, message, at) {
    const env = lockEnv({ GIT_AUTHOR_DATE: `@${at} +0000`, GIT_COMMITTER_DATE: `@${at} +0000` })
    for (const args of [['add', '-A'], ['-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '-m', message]]) {
        const r = sh(root, 'git', args, env)
        assert.equal(r.code, 0, r.out)
    }
    return git(root, 'rev-parse', 'HEAD')
}

// Lands a branch on main with a merge commit at `at`; `work` makes the branch's commits.
function land(root, name, at, work) {
    git(root, 'checkout', '-q', '-b', name, 'main')
    work()
    git(root, 'checkout', '-q', 'main')
    const env = lockEnv({ GIT_AUTHOR_DATE: `@${at} +0000`, GIT_COMMITTER_DATE: `@${at} +0000` })
    const r = sh(root, 'git', ['-c', 'user.name=t', '-c', 'user.email=t@t', 'merge', '-q', '--no-ff', '-m', `Merge ${name}`, name], env)
    assert.equal(r.code, 0, r.out)
}

function history() {
    const root = mkdtempSync(join(tmpdir(), 'leo-outcomes-'))
    git(root, 'init', '-q', '-b', 'main')
    write(root, 'README', 'x\n')
    commitAt(root, 'init', T0)
    // 1. adds a.sh; 2 days later a fix-forward changes a line it added.
    land(root, 'add-a', T0 + DAY, () => {
        write(root, 'a.sh', 'one\ntwo\nthree\n')
        commitAt(root, 'feat: add a', T0 + DAY)
    })
    land(root, 'fix-a', T0 + 3 * DAY, () => {
        write(root, 'a.sh', 'one\nTWO\nthree\n')
        commitAt(root, 'fix: two in a', T0 + 3 * DAY)
    })
    // 2. adds b.sh; a feature (not a fix) changes it a day later: not counted.
    land(root, 'add-b', T0 + 4 * DAY, () => {
        write(root, 'b.sh', 'b1\nb2\n')
        commitAt(root, 'feat: add b', T0 + 4 * DAY)
    })
    land(root, 'grow-b', T0 + 5 * DAY, () => {
        write(root, 'b.sh', 'b1\nB2\n')
        commitAt(root, 'feat: grow b', T0 + 5 * DAY)
    })
    // 3. a fix 20 days after the line landed is outside the 7-day window: not counted.
    land(root, 'fix-b-late', T0 + 25 * DAY, () => {
        write(root, 'b.sh', 'B1\nB2\n')
        commitAt(root, 'fix: b1', T0 + 25 * DAY)
    })
    // 4. a revert.
    land(root, 'add-c', T0 + 26 * DAY, () => {
        write(root, 'c.sh', 'c\n')
        commitAt(root, 'feat: add c', T0 + 26 * DAY)
    })
    const c = git(root, 'rev-parse', 'main^2')
    land(root, 'revert-c', T0 + 27 * DAY, () => {
        const env = lockEnv({ GIT_AUTHOR_DATE: `@${T0 + 27 * DAY} +0000`, GIT_COMMITTER_DATE: `@${T0 + 27 * DAY} +0000` })
        const r = sh(root, 'git', ['-c', 'user.name=t', '-c', 'user.email=t@t', 'revert', '--no-edit', c], env)
        assert.equal(r.code, 0, r.out)
    })
    // 5. a fix that only adds a line next to a line landed a day earlier counts.
    land(root, 'add-d', T0 + 30 * DAY, () => {
        write(root, 'd.sh', 'd1\nd2\n')
        commitAt(root, 'feat: add d', T0 + 30 * DAY)
    })
    land(root, 'fix-d', T0 + 31 * DAY, () => {
        write(root, 'd.sh', 'd1\nguard\nd2\n')
        commitAt(root, 'fix: guard d', T0 + 31 * DAY)
    })
    return root
}

const field = (out, name) => out.match(new RegExp(`^${name}: (\\d+)`, 'm'))?.[1]

test('outcomes counts landings, reverts and fix-forwards within 7 days', () => {
    const root = history()
    const r = run(root, 'leo-untangle-codebase', 'outcomes', ['main'])
    assert.equal(r.code, 0, r.out)
    assert.equal(field(r.out, 'landings'), '10', r.out)
    assert.equal(field(r.out, 'reverts'), '1', r.out)
    assert.equal(field(r.out, 'fix-forwards'), '2', r.out)
    assert.match(r.out, /^reverts: 1 \(10\.0 per 100\)$/m)
})

test('outcomes looks only at the last N landings', () => {
    const root = history()
    const r = run(root, 'leo-untangle-codebase', 'outcomes', ['main', '2'])
    assert.equal(r.code, 0, r.out)
    assert.equal(field(r.out, 'landings'), '2', r.out)
    assert.equal(field(r.out, 'reverts'), '0', r.out)
    assert.equal(field(r.out, 'fix-forwards'), '1', r.out)
})

test('outcomes rejects an unknown branch and a bad N', () => {
    const root = history()
    assert.notEqual(run(root, 'leo-untangle-codebase', 'outcomes', ['nope']).code, 0)
    assert.notEqual(run(root, 'leo-untangle-codebase', 'outcomes', ['main', '0']).code, 0)
    assert.notEqual(run(root, 'leo-untangle-codebase', 'outcomes', ['main', 'x;id']).code, 0)
})
