import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { git, run, write } from './fixtures.mjs'

const PLAN = [
    '# Plan',
    '### Task 6: six',
    'six body',
    '```bash',
    '## Task 9: fenced example, not a task',
    '```',
    'six tail',
    '### Task 6b: six b',
    'six b body',
    '### Task A1: letter id',
    'a1 body',
    '### Task 2.1: dotted id',
    'two one body',
    '### Task 2: two',
    'two body',
    '### Task 7: seven',
    '````markdown',
    'outer fence',
    '```',
    'inner fence closes nothing',
    '````',
    'seven tail',
    '### Task 8: eight',
    '```js',
    'an unclosed fence',
    '### Task 9: nine',
    'nine body',
    '',
].join('\n')

function repo() {
    const root = mkdtempSync(join(tmpdir(), 'leo-brief-'))
    git(root, 'init', '-q', '-b', 'main')
    write(root, 'plan.md', PLAN)
    return root
}

function brief(root, id) {
    const r = run(root, 'leo-executing-plans', 'task-brief', ['plan.md', id])
    assert.equal(r.code, 0, r.out)
    const path = r.out.match(/wrote (.*): /)[1]
    return readFileSync(path, 'utf8')
}

test('Task 6 does not pull Task 6b, and a fenced heading stays inside its task', () => {
    const text = brief(repo(), '6')
    assert.match(text, /six tail/)
    assert.match(text, /fenced example/)
    assert.doesNotMatch(text, /six b body/)
})

test('letter and dotted ids are found, and Task 2 does not pull Task 2.1', () => {
    const root = repo()
    assert.match(brief(root, 'A1'), /a1 body/)
    const dotted = brief(root, '2.1')
    assert.match(dotted, /two one body/)
    assert.doesNotMatch(dotted, /^two body/m)
    const two = brief(root, '2')
    assert.match(two, /^two body/m)
    assert.doesNotMatch(two, /two one body/)
})

test('a longer fence is closed only by a fence at least as long', () => {
    const text = brief(repo(), '7')
    assert.match(text, /seven tail/)
    assert.doesNotMatch(text, /eight/)
})

test('an unclosed fence does not swallow later tasks', () => {
    const root = repo()
    assert.doesNotMatch(brief(root, '8'), /nine body/)
    assert.match(brief(root, '9'), /nine body/)
})

test('a missing task exits 3', () => {
    const r = run(repo(), 'leo-executing-plans', 'task-brief', ['plan.md', '99'])
    assert.equal(r.code, 3)
})

test('outside a git repo, task-brief and plan-workspace refuse with a message', () => {
    const dir = mkdtempSync(join(tmpdir(), 'leo-norepo-'))
    write(dir, 'plan.md', PLAN)
    for (const [name, args] of [['task-brief', ['plan.md', '6']], ['plan-workspace', ['plan.md']]]) {
        const r = run(dir, 'leo-executing-plans', name, args)
        assert.notEqual(r.code, 0, name)
        assert.match(r.out, /not inside a git repository/, name)
    }
})
