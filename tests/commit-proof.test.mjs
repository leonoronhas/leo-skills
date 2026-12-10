import assert from 'node:assert/strict'
import test from 'node:test'
import { bugRepo, commit, heldLockEnv, run, write } from './fixtures.mjs'

function twoCommits() {
    const root = bugRepo()
    commit(root, 'test: failing add test')
    write(root, 'src/add.sh', 'echo $(( $1 + $2 ))\n')
    commit(root, 'fix: add')
    return root
}

test('commit-proof runs each commit under heavy-lock when the lock is free', () => {
    const root = twoCommits()
    const r = run(root, 'leo-mode', 'commit-proof', ['main', '--', '[ "$LEO_HEAVY_LOCK_HELD" = 1 ]'])
    assert.equal(r.code, 0, r.out)
    assert.equal(r.out.match(/green/g)?.length, 2, r.out)
})

test('commit-proof stops with "nothing was proven" when the lock wait times out', () => {
    const root = twoCommits()
    const r = run(root, 'leo-mode', 'commit-proof', ['main', '--', 'true'], heldLockEnv())
    assert.notEqual(r.code, 0, r.out)
    assert.match(r.out, /lock wait timed out at [0-9a-f]{7}; nothing was proven/)
    assert.doesNotMatch(r.out, /\b(green|red)\b/)
})
