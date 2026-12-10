import assert from 'node:assert/strict'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { commit, git, run, write } from './fixtures.mjs'

function repo() {
    const root = mkdtempSync(join(tmpdir(), 'leo-gate-'))
    git(root, 'init', '-q', '-b', 'main')
    write(root, 'src/app.sh', 'echo one\n')
    write(root, '.agents/gauntlet/.gitignore', '*\n')
    commit(root, 'init')
    return { root, tree: git(root, 'rev-parse', 'HEAD^{tree}') }
}

// A report whose verdict is PROVEN and whose result line says pass, with one findings row.
function check(row) {
    const { root, tree } = repo()
    const table = ['| severity | stage | file:line | finding | status |', '|---|---|---|---|---|', row].join('\n')
    write(root, `.agents/gauntlet/${tree}.md`, `tree: ${tree}\nverdict: PROVEN\nresult: pass\n\n${table}\n`)
    return run(root, 'leo-gauntlet', 'gate-check')
}

test('a high finding left open with a note fails the gate', () => {
    const r = check('| high | code | a.ts:1 | race | open (needs a lock) |')
    assert.equal(r.code, 1, r.out)
    assert.match(r.out, /1 open high or blocker/)
})

test('a blocker finding left open fails the gate, in any case', () => {
    assert.equal(check('| Blocker | code | a.ts:1 | race | OPEN |').code, 1)
    assert.equal(check('| high | code | a.ts:1 | race | open |').code, 1)
})

for (const status of ['fixed', 'pre-existing', 'wontfix', 'fixed (see c0ffee)']) {
    test(`a high finding marked ${status} passes the gate`, () => {
        const r = check(`| high | code | a.ts:1 | race | ${status} |`)
        assert.equal(r.code, 0, r.out)
    })
}

test('a medium or low finding left open passes the gate', () => {
    assert.equal(check('| medium | code | a.ts:1 | nit | open |').code, 0)
    assert.equal(check('| low | code | a.ts:1 | nit | open (later) |').code, 0)
})

test('severity comes from the first column and status from the last', () => {
    // "high" and "open" in the middle columns do not count.
    assert.equal(check('| low | high | a.ts:1 | left open on purpose | fixed |').code, 0)
    assert.equal(check('| medium | code | high.ts:1 | open | fixed |').code, 0)
})

// A high or blocker row is open unless its status is a known closed one, so an
// odd format fails the gate instead of slipping through.
for (const row of [
    '| **high** | code | a.ts:1 | race | open |',
    '  | high | code | a.ts:1 | race | open |',
    '| high | code | a.ts:1 | race | open',
    '| high | open | a.ts:1 | race | note |',
    '| high | code | a.ts:1 | race | ⚠ open |',
    '| blocker | code | a.ts:1 | race | still open |',
    '| high | code | a.ts:1 | race | reopened then fixed |',
]) {
    test(`an open-looking high row fails the gate: ${row}`, () => {
        const r = check(row)
        assert.equal(r.code, 1, r.out)
        assert.match(r.out, /1 open high or blocker/)
    })
}

test('closed statuses pass in the same loose formats', () => {
    assert.equal(check('| **High** | code | a.ts:1 | race | **fixed** |').code, 0)
    assert.equal(check('  | blocker | code | a.ts:1 | race | judgment call').code, 0)
    assert.equal(check('| high | code | a.ts:1 | race | Judgment call (needs product) |').code, 0)
})
