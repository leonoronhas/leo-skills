// A diff must not rewrite the rules that judge it: lane globs and check
// commands are read from the base branch's .agents/leo.md.
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { commit, git, run, write } from './fixtures.mjs'

function adapter({ commands = {}, security = '', base = 'main' } = {}) {
    const cmd = { test: 'echo base-test', lint: '', typecheck: '', build: '', gate: '', ...commands }
    const lines = Object.entries(cmd).map(([k, v]) => `- ${k}: ${v}`)
    const sec = security.startsWith('\n') ? security : ` ${security}`
    return `# leo adapter\n\n## Commands\n${lines.join('\n')}\n\n## Git\n- base-branch: ${base}\n\n## Live check\n- customer-facing:\n  - ui/**\n- security-paths:${sec}\n`
}

// main holds `base`; branch `feature` is checked out with `head` written (uncommitted unless commitHead).
// origin/HEAD names main unless origin is false.
function repo(base, head, { commitHead = false, origin = true } = {}) {
    const root = mkdtempSync(join(tmpdir(), 'leo-base-read-'))
    git(root, 'init', '-q', '-b', 'main')
    write(root, '.agents/leo.md', base)
    write(root, 'src/app.sh', 'echo one\n')
    commit(root, 'init')
    git(root, 'checkout', '-q', '-b', 'feature')
    if (head !== undefined) write(root, '.agents/leo.md', head)
    if (commitHead) commit(root, 'change adapter')
    if (origin) {
        git(root, 'update-ref', 'refs/remotes/origin/main', 'main')
        git(root, 'symbolic-ref', 'refs/remotes/origin/HEAD', 'refs/remotes/origin/main')
    }
    return root
}

const field = (root, name) => run(root, 'leo-gauntlet', 'live-fingerprint', ['--field', name, 'main'])

test('--field prints the base value when the branch adds a glob of its own', () => {
    const root = repo(adapter({ security: 'src/auth/**' }), adapter({ security: '\n  - src/auth/**\n  - src/billing/**' }), { commitHead: true })
    const r = field(root, 'security-paths')
    assert.equal(r.code, 0, r.out)
    assert.equal(r.out.trim(), 'src/auth/**')
})

test('--field prints the base value when the branch narrows the glob', () => {
    const root = repo(adapter({ security: '\n  - src/**\n  - api/**' }), adapter({ security: 'docs/**' }))
    assert.equal(field(root, 'security-paths').out.trim(), 'src/**\napi/**')
})

test('--field prints run when the base field is blank, even if the branch narrows it', () => {
    const root = repo(adapter(), adapter({ security: 'docs/**' }), { commitHead: true })
    assert.equal(field(root, 'security-paths').out.trim(), 'run')
})

test('--field prints run for a field the base adapter does not have', () => {
    const root = repo(adapter(), undefined)
    assert.equal(field(root, 'performance-paths').out.trim(), 'run')
})

test('--field reads nested list entries from any section', () => {
    const root = repo(adapter(), undefined)
    assert.equal(field(root, 'customer-facing').out.trim(), 'ui/**')
})

test('--field prints closed when the base has no adapter or does not resolve', () => {
    const root = mkdtempSync(join(tmpdir(), 'leo-base-read-'))
    git(root, 'init', '-q', '-b', 'main')
    write(root, 'src/app.sh', 'echo one\n')
    commit(root, 'init')
    git(root, 'checkout', '-q', '-b', 'feature')
    write(root, '.agents/leo.md', adapter({ security: 'src/auth/**' }))
    assert.equal(field(root, 'security-paths').out.trim(), 'closed')
    const bogus = run(root, 'leo-gauntlet', 'live-fingerprint', ['--field', 'security-paths', 'no-such-branch'])
    assert.equal(bogus.out.trim(), 'closed')
})

test('positional use still hashes the diff', () => {
    const root = repo(adapter(), undefined)
    const r = run(root, 'leo-gauntlet', 'live-fingerprint', ['main', 'ui/'])
    assert.equal(r.code, 0, r.out)
    assert.match(r.out.trim(), /^[0-9a-f]{40}$/)
})

test('verify runs the base test command and flags a changed command for sign-off', () => {
    const root = repo(adapter(), adapter({ commands: { test: 'echo head-test' } }), { commitHead: true })
    const out = join(root, 'verify.txt')
    const r = run(root, 'leo-trust-but-verify', 'verify', [out])
    assert.equal(r.code, 0, r.out)
    assert.match(r.out, /adapter changed: needs human sign-off \(test\)/)
    assert.match(r.out, /security lane: on/)
    const transcript = readFileSync(out, 'utf8')
    assert.match(transcript, /echo base-test/)
    assert.doesNotMatch(transcript, /head-test/)
})

test('verify flags a command the branch adds, and still runs what the base sets', () => {
    const root = repo(adapter(), adapter({ commands: { gate: 'echo new-gate' } }))
    const r = run(root, 'leo-trust-but-verify', 'verify', [join(root, 'v.txt')])
    assert.equal(r.code, 0, r.out)
    assert.match(r.out, /adapter changed: needs human sign-off \(gate\)/)
})

test('verify flags a changed typecheck-changed or base-branch line', () => {
    const root = repo(adapter(), adapter({ commands: { 'typecheck-changed': 'true' }, base: 'feature' }))
    const r = run(root, 'leo-trust-but-verify', 'verify', [join(root, 'v.txt')])
    assert.match(r.out, /adapter changed: needs human sign-off \(typecheck-changed base-branch\)/)
})

test('verify says nothing about the adapter when it is unchanged', () => {
    const root = repo(adapter(), undefined)
    const r = run(root, 'leo-trust-but-verify', 'verify', [join(root, 'v.txt')])
    assert.equal(r.code, 0, r.out)
    assert.doesNotMatch(r.out, /adapter changed|security lane/)
})

test('verify on the base branch itself, with base-branch naming it, flags nothing', () => {
    const root = repo(adapter(), undefined)
    git(root, 'checkout', '-q', 'main')
    const r = run(root, 'leo-trust-but-verify', 'verify', [join(root, 'v.txt')])
    assert.equal(r.code, 0, r.out)
    assert.doesNotMatch(r.out, /adapter changed/)
})

test('verify flags a committed base-branch that points at the current branch', () => {
    const root = repo(adapter(), adapter({ base: 'feature' }), { commitHead: true })
    git(root, 'update-ref', 'refs/remotes/origin/main', 'main')
    git(root, 'symbolic-ref', 'refs/remotes/origin/HEAD', 'refs/remotes/origin/main')
    const r = run(root, 'leo-trust-but-verify', 'verify', [join(root, 'v.txt')])
    assert.match(r.out, /adapter changed: needs human sign-off \(base-branch\)/)
})

test('verify flags a blank or unknown base-branch instead of trusting the working file', () => {
    for (const base of ['', 'no-such-branch']) {
        const root = repo(adapter(), adapter({ base, commands: { test: 'echo head-test' } }), { commitHead: true, origin: false })
        const r = run(root, 'leo-trust-but-verify', 'verify', [join(root, 'v.txt')])
        assert.match(r.out, /adapter changed: needs human sign-off \(base-branch unresolved\)/, base)
    }
})

test('verify falls back to origin/HEAD when base-branch does not resolve', () => {
    const root = repo(adapter(), adapter({ base: 'no-such-branch', commands: { test: 'echo head-test' } }), { commitHead: true })
    git(root, 'update-ref', 'refs/remotes/origin/main', 'main')
    git(root, 'symbolic-ref', 'refs/remotes/origin/HEAD', 'refs/remotes/origin/main')
    const out = join(root, 'v.txt')
    const r = run(root, 'leo-trust-but-verify', 'verify', [out])
    assert.match(r.out, /needs human sign-off \(test base-branch\)/)
    assert.match(readFileSync(out, 'utf8'), /echo base-test/)
})

test('verify flags an adapter the branch adds', () => {
    const root = mkdtempSync(join(tmpdir(), 'leo-base-read-'))
    git(root, 'init', '-q', '-b', 'main')
    write(root, 'src/app.sh', 'echo one\n')
    commit(root, 'init')
    git(root, 'checkout', '-q', '-b', 'feature')
    write(root, '.agents/leo.md', adapter())
    git(root, 'update-ref', 'refs/remotes/origin/main', 'main')
    git(root, 'symbolic-ref', 'refs/remotes/origin/HEAD', 'refs/remotes/origin/main')
    const r = run(root, 'leo-trust-but-verify', 'verify', [join(root, 'v.txt')])
    assert.match(r.out, /needs human sign-off \(adapter added\)/)
})

// The branch points base-branch at itself, so the merge-base is HEAD and HEAD's own adapter would judge it.
function selfBase({ origin }) {
    return repo(adapter({ commands: { test: 'echo BASE_TEST' }, security: 'src/auth/**' }),
        adapter({ commands: { test: 'echo EVIL_TEST' }, security: 'docs/**', base: 'feature' }), { commitHead: true, origin })
}

test('verify flags a base-branch that names the branch itself when origin/HEAD is unknown', () => {
    const root = selfBase({ origin: false })
    const r = run(root, 'leo-trust-but-verify', 'verify', ['--full', join(root, 'v.txt')])
    assert.match(r.out, /adapter changed: needs human sign-off \(base-branch is HEAD\)/)
    assert.match(r.out, /security lane: on/)
})

test('verify with a self base-branch reads the default branch adapter when origin/HEAD is known', () => {
    const root = selfBase({ origin: true })
    const out = join(root, 'v.txt')
    const r = run(root, 'leo-trust-but-verify', 'verify', [out])
    assert.match(r.out, /needs human sign-off \(test base-branch\)/)
    assert.match(readFileSync(out, 'utf8'), /BASE_TEST/)
    assert.doesNotMatch(readFileSync(out, 'utf8'), /EVIL_TEST/)
})

test('verify on the default branch with no origin/HEAD is flagged: nothing says it is the default', () => {
    const root = repo(adapter(), undefined, { origin: false })
    git(root, 'checkout', '-q', 'main')
    const r = run(root, 'leo-trust-but-verify', 'verify', [join(root, 'v.txt')])
    assert.match(r.out, /base-branch is HEAD/)
})

test('--field prints closed when the base-branch it is given resolves to HEAD on a branch', () => {
    for (const origin of [false, true]) {
        const root = selfBase({ origin })
        const r = run(root, 'leo-gauntlet', 'live-fingerprint', ['--field', 'security-paths', 'feature'])
        assert.equal(r.out.trim(), 'closed', `origin ${origin}`)
    }
})

test('--field reads a value that is only an HTML comment as blank', () => {
    for (const security of ['<!-- none -->', '\n  - <!-- none -->', '\n  -']) {
        const root = repo(adapter({ security }), undefined)
        assert.equal(field(root, 'security-paths').out.trim(), 'run', JSON.stringify(security))
    }
})

test('--field splits an inline comma list and drops a trailing comment', () => {
    const root = repo(adapter({ security: 'src/auth/**, api/** <!-- webhooks too -->' }), undefined)
    assert.equal(field(root, 'security-paths').out.trim(), 'src/auth/**\napi/**')
})
