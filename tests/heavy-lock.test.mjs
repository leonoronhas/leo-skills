import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const SKILLS = resolve(dirname(fileURLToPath(import.meta.url)), '../plugins/leo/skills')
const LOCK = join(SKILLS, 'leo-trust-but-verify', 'scripts', 'heavy-lock')

// Each test gets its own lock dir, and never inherits a lock held by whoever runs the suite.
function lockEnv(extra = {}) {
    const env = { ...process.env, LEO_LOCK_DIR: mkdtempSync(join(tmpdir(), 'leo-lock-')), ...extra }
    if (!('LEO_HEAVY_LOCK_HELD' in extra)) delete env.LEO_HEAVY_LOCK_HELD
    return env
}

function sh(cwd, cmd, args = [], env = lockEnv()) {
    const r = spawnSync(cmd, args, { cwd, encoding: 'utf8', env })
    return { code: r.status, out: `${r.stdout}${r.stderr}` }
}

function hold(env, pid) {
    mkdirSync(join(env.LEO_LOCK_DIR, 'heavy.lock'), { recursive: true })
    writeFileSync(join(env.LEO_LOCK_DIR, 'heavy.lock', 'pid'), `${pid}\n`)
}

const lockDir = (env) => join(env.LEO_LOCK_DIR, 'heavy.lock')

test('heavy-lock runs the command and returns its exit code', () => {
    const env = lockEnv()
    assert.equal(sh(tmpdir(), 'bash', [LOCK, 'true'], env).code, 0)
    assert.equal(sh(tmpdir(), 'bash', [LOCK, 'false'], env).code, 1)
    const r = sh(tmpdir(), 'bash', [LOCK, 'bash', '-c', 'echo hi; exit 7'], env)
    assert.equal(r.code, 7)
    assert.match(r.out, /hi/)
})

test('heavy-lock never lets two commands overlap', async () => {
    const env = lockEnv()
    const dir = mkdtempSync(join(tmpdir(), 'leo-lock-log-'))
    const log = join(dir, 'log')
    const start = (name) =>
        new Promise((done) => {
            const child = spawn('bash', [LOCK, 'bash', '-c', `echo start ${name} >> ${log}; sleep 1; echo end ${name} >> ${log}`], { env })
            child.on('exit', done)
        })
    const a = start('a')
    const deadline = Date.now() + 5000
    while (!existsSync(join(lockDir(env), 'pid'))) {
        assert.ok(Date.now() < deadline, 'first run never took the lock')
        await new Promise((r) => setTimeout(r, 20))
    }
    const b = start('b')
    await Promise.all([a, b])
    assert.deepEqual(readFileSync(log, 'utf8').trim().split('\n'), ['start a', 'end a', 'start b', 'end b'])
})

test('heavy-lock takes over a lock whose holder is dead', () => {
    const env = lockEnv()
    const dead = spawnSync('true').pid
    hold(env, dead)
    const r = sh(tmpdir(), 'bash', [LOCK, 'echo', 'ran'], env)
    assert.equal(r.code, 0, r.out)
    assert.match(r.out, /ran/)
    assert.ok(!existsSync(lockDir(env)), 'lock released after the takeover run')
})

test('heavy-lock gives up with exit 3 and a fixed line when a live holder outlasts LEO_LOCK_TIMEOUT', () => {
    const env = lockEnv({ LEO_LOCK_TIMEOUT: '2' })
    hold(env, process.pid)
    const t0 = Date.now()
    const r = sh(tmpdir(), 'bash', [LOCK, 'bash', '-c', 'echo ran-$((1 + 1))'], env)
    assert.equal(r.code, 3, r.out)
    assert.match(r.out, new RegExp(`waiting for heavy check held by pid ${process.pid}`))
    assert.match(r.out, /^heavy-lock: timed out/m)
    assert.doesNotMatch(r.out, /ran-2/)
    assert.ok(Date.now() - t0 < 6000, 'gives up near the timeout')
    assert.equal(readFileSync(join(lockDir(env), 'pid'), 'utf8').trim(), String(process.pid), "a waiter never removes the holder's lock")
})

test('heavy-lock keeps waiting on a live holder it may not signal', () => {
    // pid 1 is alive; a non-root kill -0 on it fails with "not permitted", not "no such process".
    const env = lockEnv({ LEO_LOCK_TIMEOUT: '2' })
    hold(env, 1)
    const r = sh(tmpdir(), 'bash', [LOCK, 'bash', '-c', 'echo ran-$((1 + 1))'], env)
    assert.equal(r.code, 3, r.out)
    assert.doesNotMatch(r.out, /ran-2/)
})

test('heavy-lock runs directly when LEO_HEAVY_LOCK_HELD=1, even with a live foreign lock', () => {
    const env = lockEnv({ LEO_HEAVY_LOCK_HELD: '1', LEO_LOCK_TIMEOUT: '2' })
    hold(env, process.pid)
    const r = sh(tmpdir(), 'bash', [LOCK, 'echo', 'nested'], env)
    assert.equal(r.code, 0, r.out)
    assert.match(r.out, /nested/)
    assert.ok(existsSync(join(lockDir(env), 'pid')), 'the re-entrant run leaves the outer lock alone')
})

test('heavy-lock exports LEO_HEAVY_LOCK_HELD to the command', () => {
    const r = sh(tmpdir(), 'bash', [LOCK, 'bash', '-c', 'echo held=$LEO_HEAVY_LOCK_HELD'])
    assert.match(r.out, /held=1/)
})

test('heavy-lock removes the lock dir after the command, pass or fail', () => {
    const env = lockEnv()
    assert.equal(sh(tmpdir(), 'bash', [LOCK, 'true'], env).code, 0)
    assert.ok(!existsSync(lockDir(env)))
    assert.equal(sh(tmpdir(), 'bash', [LOCK, 'false'], env).code, 1)
    assert.ok(!existsSync(lockDir(env)))
})

test('heavy-lock fails fast when the lock dir cannot be created', () => {
    const parent = mkdtempSync(join(tmpdir(), 'leo-lock-ro-'))
    chmodSync(parent, 0o500)
    const env = lockEnv({ LEO_LOCK_DIR: join(parent, 'leo'), LEO_LOCK_TIMEOUT: '30' })
    const t0 = Date.now()
    const r = sh(tmpdir(), 'bash', [LOCK, 'echo', 'x'], env)
    chmodSync(parent, 0o700)
    assert.equal(r.code, 2, r.out)
    assert.ok(Date.now() - t0 < 3000, 'no wait on an unwritable lock dir')
})

test('heavy-lock with no command prints usage and exits 2', () => {
    const r = sh(tmpdir(), 'bash', [LOCK])
    assert.equal(r.code, 2)
    assert.match(r.out, /usage: heavy-lock/)
})
