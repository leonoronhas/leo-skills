import assert from 'node:assert/strict'
import { mkdtempSync, realpathSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { git, run, sh, write } from './fixtures.mjs'

const port = (cwd, args = []) => {
    const r = run(cwd, 'leo-live-check', 'dev-port', args)
    assert.equal(r.code, 0, r.out)
    return r.out.trim()
}

test('dev-port prints a port from 20000 to 29999 derived from the worktree path', () => {
    const root = realpathSync(mkdtempSync(join(tmpdir(), 'leo-port-')))
    git(root, 'init', '-q')
    write(root, 'sub/dir/x', '')
    const p = port(root)
    assert.match(p, /^\d+$/)
    assert.ok(Number(p) >= 20000 && Number(p) <= 29999, p)
    assert.equal(port(root), p, 'same worktree, same port')
    assert.equal(port(join(root, 'sub/dir')), p, 'any directory in the worktree gives its top-level port')
    const sum = Number(sh(root, 'bash', ['-c', `printf %s "${root}" | cksum`]).out.split(' ')[0])
    assert.equal(Number(p), 20000 + (sum % 10000))
})

test('dev-port gives different ports for different paths', () => {
    const cwd = tmpdir()
    const a = port(cwd, ['/work/app/.worktrees/one'])
    const b = port(cwd, ['/work/app/.worktrees/two'])
    assert.notEqual(a, b)
    assert.equal(port(cwd, ['/work/app/.worktrees/one']), a)
})
