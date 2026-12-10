import assert from 'node:assert/strict'
import test from 'node:test'
import { bugRepo, git, heldLockEnv, run, write } from './fixtures.mjs'

const fixArgs = ['--expect-fix', '--with', 'test/add.test.sh', 'main', '--', 'bash test/add.test.sh']

test('base-head runs both legs under heavy-lock when the lock is free', () => {
    const root = bugRepo()
    write(root, 'src/add.sh', 'echo $(( $1 + $2 ))\n')
    const r = run(root, 'leo-mode', 'base-head', ['main', '--', 'echo held=$LEO_HEAVY_LOCK_HELD'])
    assert.equal(r.code, 0, r.out)
    assert.equal(r.out.match(/held=1/g)?.length, 2, r.out)
    const fix = run(root, 'leo-mode', 'base-head', fixArgs)
    assert.equal(fix.code, 0, fix.out)
    assert.match(fix.out, /expect-fix: ok/)
})

test('base-head stops with "nothing was proven" when the lock wait times out, even under --expect-fix', () => {
    const root = bugRepo()
    write(root, 'src/add.sh', 'echo $(( $1 + $2 ))\n')
    const r = run(root, 'leo-mode', 'base-head', fixArgs, heldLockEnv())
    assert.notEqual(r.code, 0, r.out)
    assert.match(r.out, /waiting for heavy check/)
    assert.match(r.out, /lock wait timed out; nothing was proven/)
    assert.doesNotMatch(r.out, /expect-fix: ok/)
    assert.equal(git(root, 'worktree', 'list').split('\n').length, 1, 'temporary worktree removed')
})
