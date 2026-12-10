// Shared helpers for script tests that need a git repo fixture and an isolated heavy-lock.
// Not a test file: node --test runs only tests/*.test.mjs.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const SKILLS = resolve(dirname(fileURLToPath(import.meta.url)), '../plugins/leo/skills')
export const script = (skill, name) => join(SKILLS, skill, 'scripts', name)

// Each call gets its own heavy-lock dir, and never inherits a lock held by whoever runs the suite.
export function lockEnv(extra = {}) {
    const env = { ...process.env, LEO_LOCK_DIR: mkdtempSync(join(tmpdir(), 'leo-lock-')), ...extra }
    if (!('LEO_HEAVY_LOCK_HELD' in extra)) delete env.LEO_HEAVY_LOCK_HELD
    return env
}

// An env whose lock is held by a live process (this test runner), with a 2 s wait.
export function heldLockEnv() {
    const env = lockEnv({ LEO_LOCK_TIMEOUT: '2' })
    mkdirSync(join(env.LEO_LOCK_DIR, 'heavy.lock'))
    writeFileSync(join(env.LEO_LOCK_DIR, 'heavy.lock', 'pid'), `${process.pid}\n`)
    return env
}

export function sh(cwd, cmd, args = [], env = lockEnv()) {
    const r = spawnSync(cmd, args, { cwd, encoding: 'utf8', env })
    return { code: r.status, out: `${r.stdout}${r.stderr}` }
}

export function run(cwd, skill, name, args = [], env = lockEnv()) {
    return sh(cwd, 'bash', [script(skill, name), ...args], env)
}

export function git(cwd, ...args) {
    const r = sh(cwd, 'git', args)
    assert.equal(r.code, 0, r.out)
    return r.out.trim()
}

export function write(root, path, text) {
    mkdirSync(dirname(join(root, path)), { recursive: true })
    writeFileSync(join(root, path), text)
}

export function commit(root, message) {
    git(root, 'add', '-A')
    git(root, '-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '-m', message)
    return git(root, 'rev-parse', 'HEAD')
}

// main has a buggy src/add.sh; branch fix adds an uncommitted test for it.
export function bugRepo() {
    const root = mkdtempSync(join(tmpdir(), 'leo-scripts-'))
    git(root, 'init', '-q', '-b', 'main')
    write(root, 'src/add.sh', 'echo $(( $1 - $2 ))\n')
    commit(root, 'buggy add')
    git(root, 'checkout', '-q', '-b', 'fix')
    write(root, 'test/add.test.sh', '[ "$(bash src/add.sh 2 3)" = 5 ]\n')
    return root
}
