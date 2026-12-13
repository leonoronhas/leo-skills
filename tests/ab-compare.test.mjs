// ab-compare: alternating A/B runs decide keep or drop, so the noise rule is not a judgment call.
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { run, write } from './fixtures.mjs'

const json = (o) => JSON.stringify(o)
const compare = (args) => run(tmpdir(), 'leo-performance-tuning', 'ab-compare', args)
const fresh = () => mkdtempSync(join(tmpdir(), 'leo-ab-'))

// A fake benchmark that prints lines[n - 1] on its nth run and logs its name to <dir>/order.
function fake(dir, name, lines, exit = 0) {
    write(dir, `${name}.lines`, `${lines.join('\n')}\n`)
    write(
        dir,
        name,
        [
            'n=$(cat "$0.n" 2>/dev/null || echo 0)',
            'n=$((n + 1))',
            'echo "$n" >"$0.n"',
            `echo ${name} >>'${join(dir, 'order')}'`,
            'sed -n "${n}p" "$0.lines"',
            `exit ${exit}`,
        ].join('\n') + '\n',
    )
    return `bash '${join(dir, name)}'`
}

test('identical A and B is a drop, as the noise check needs', () => {
    const dir = fresh()
    const line = json({ ms: 100, bytes: 1000 })
    const r = compare(['3', 'ms', fake(dir, 'a', [line, line, line]), fake(dir, 'b', [line, line, line])])
    assert.equal(r.code, 1, r.out)
    assert.match(r.out, /verdict: drop/)
    assert.match(r.out, /ms median_a=100 median_b=100 spread=0 delta=0 floor=1\n/)
    assert.match(r.out, /^moved: none$/m)
})

test('a target win past the spread is a keep', () => {
    const dir = fresh()
    const a = [json({ ms: 100, bytes: 1000 }), json({ ms: 110, bytes: 1000 }), json({ ms: 105, bytes: 1000 })]
    const b = [json({ ms: 50, bytes: 1000 }), json({ ms: 55, bytes: 1000 }), json({ ms: 52, bytes: 1000 })]
    const r = compare(['3', 'ms', fake(dir, 'a', a), fake(dir, 'b', b)])
    assert.equal(r.code, 0, r.out)
    assert.match(r.out, /ms median_a=105 median_b=52 spread=10 delta=-53 floor=10\n/)
    assert.match(r.out, /^moved: ms$/m)
    assert.match(r.out, /verdict: keep ms/)
})

test('a target win inside the spread is a drop', () => {
    const dir = fresh()
    const a = [json({ ms: 100 }), json({ ms: 140 }), json({ ms: 120 })]
    const b = [json({ ms: 110 }), json({ ms: 115 }), json({ ms: 100 })]
    const r = compare(['3', 'ms', fake(dir, 'a', a), fake(dir, 'b', b)])
    assert.equal(r.code, 1, r.out)
    assert.match(r.out, /verdict: drop \(ms did not beat its floor\)/)
})

test('a target win that makes another metric worse past its spread is a drop naming it', () => {
    const dir = fresh()
    const a = [json({ ms: 100, bytes: 1000 }), json({ ms: 100, bytes: 1000 }), json({ ms: 100, bytes: 1000 })]
    const b = [json({ ms: 50, bytes: 1200 }), json({ ms: 50, bytes: 1200 }), json({ ms: 50, bytes: 1200 })]
    const r = compare(['3', 'ms', fake(dir, 'a', a), fake(dir, 'b', b)])
    assert.equal(r.code, 1, r.out)
    assert.match(r.out, /verdict: drop \(bytes worse by 200, floor 10\)/)
})

test('a change inside 1% of the median is not a move, even with zero spread', () => {
    const dir = fresh()
    const a = [json({ ms: 100, bytes: 1000 }), json({ ms: 100, bytes: 1000 }), json({ ms: 100, bytes: 1000 })]
    const b = [json({ ms: 50, bytes: 1005 }), json({ ms: 50, bytes: 1005 }), json({ ms: 50, bytes: 1005 })]
    const r = compare(['3', 'ms', fake(dir, 'a', a), fake(dir, 'b', b)])
    assert.equal(r.code, 0, r.out)
    assert.match(r.out, /^moved: ms$/m)
    assert.match(r.out, /verdict: keep ms/)
})

test('a target gain inside 1% of the median is a drop', () => {
    const dir = fresh()
    const a = [json({ bytes: 1000 }), json({ bytes: 1000 }), json({ bytes: 1000 })]
    const b = [json({ bytes: 995 }), json({ bytes: 995 }), json({ bytes: 995 })]
    const r = compare(['3', 'bytes', fake(dir, 'a', a), fake(dir, 'b', b)])
    assert.equal(r.code, 1, r.out)
    assert.match(r.out, /verdict: drop \(bytes did not beat its floor\)/)
})

test('moved lists every metric past its floor in either direction', () => {
    const dir = fresh()
    const a = [json({ ms: 100, bytes: 1000, requests: 10 }), json({ ms: 100, bytes: 1000, requests: 10 }), json({ ms: 100, bytes: 1000, requests: 10 })]
    const b = [json({ ms: 100, bytes: 900, requests: 12 }), json({ ms: 100, bytes: 900, requests: 12 }), json({ ms: 100, bytes: 900, requests: 12 })]
    const r = compare(['3', 'ms', fake(dir, 'a', a), fake(dir, 'b', b)])
    assert.match(r.out, /^moved: bytes requests$/m)
})

test('runs alternate A, B, A, B', () => {
    const dir = fresh()
    const line = json({ ms: 1 })
    compare(['3', 'ms', fake(dir, 'a', [line, line, line]), fake(dir, 'b', [line, line, line])])
    assert.equal(readFileSync(join(dir, 'order'), 'utf8'), 'a\nb\na\nb\na\nb\n')
})

test('a command that fails exits 2 with the run number and its output', () => {
    const dir = fresh()
    const line = json({ ms: 1 })
    const r = compare(['3', 'ms', fake(dir, 'a', ['boom'], 3), fake(dir, 'b', [line, line, line])])
    assert.equal(r.code, 2, r.out)
    assert.match(r.out, /run 1 \(a\) failed/)
    assert.match(r.out, /boom/)
})

test('a last line that is not a flat JSON object of numbers exits 2', () => {
    const line = json({ ms: 1 })
    for (const bad of ['ready', json({ ms: 'fast' }), '{}']) {
        const dir = fresh()
        const r = compare(['3', 'ms', fake(dir, 'a', [bad, bad, bad]), fake(dir, 'b', [line, line, line])])
        assert.equal(r.code, 2, `${bad}: ${r.out}`)
        assert.match(r.out, /run 1 \(a\) printed no metrics line/)
    }
})

test('a metric on one side only exits 2', () => {
    const dir = fresh()
    const a = json({ ms: 1, bytes: 1 })
    const b = json({ ms: 1 })
    const r = compare(['3', 'ms', fake(dir, 'a', [a, a, a]), fake(dir, 'b', [b, b, b])])
    assert.equal(r.code, 2, r.out)
    assert.match(r.out, /metric bytes missing from some runs/)
})

test('a target missing from the output exits 2', () => {
    const dir = fresh()
    const line = json({ ms: 1 })
    const r = compare(['3', 'nope', fake(dir, 'a', [line, line, line]), fake(dir, 'b', [line, line, line])])
    assert.equal(r.code, 2, r.out)
    assert.match(r.out, /target metric nope not in output/)
})

test('fewer than 3 runs, or the wrong argument count, exits 2', () => {
    assert.equal(compare(['2', 'ms', 'true', 'true']).code, 2)
    assert.equal(compare(['x', 'ms', 'true', 'true']).code, 2)
    assert.equal(compare(['3', 'ms', 'true']).code, 2)
})

test('--may-rise lets the named metrics rise, so a fix that defers a load is a keep', () => {
    const dir = fresh()
    const before = json({ page_bytes: 493120, dialog_bytes: 0, dialog_requests: 0, rx_bytes: 493120, requests: 5 })
    const after = json({ page_bytes: 41870, dialog_bytes: 452000, dialog_requests: 1, rx_bytes: 493870, requests: 6 })
    const r = compare(['--may-rise', 'dialog_bytes,dialog_requests,requests', '3', 'page_bytes',
        fake(dir, 'a', [before, before, before]), fake(dir, 'b', [after, after, after])])
    assert.equal(r.code, 0, r.out)
    assert.match(r.out, /^moved: dialog_bytes dialog_requests page_bytes requests$/m)
    assert.match(r.out, /verdict: keep page_bytes/)
})

test('with --may-rise, a metric it does not name still vetoes the keep', () => {
    const dir = fresh()
    const before = json({ page_bytes: 500000, dialog_bytes: 0, requests: 1 })
    const after = json({ page_bytes: 50000, dialog_bytes: 450000, requests: 2 })
    const r = compare(['--may-rise', 'dialog_bytes', '3', 'page_bytes',
        fake(dir, 'a', [before, before, before]), fake(dir, 'b', [after, after, after])])
    assert.equal(r.code, 1, r.out)
    assert.match(r.out, /verdict: drop \(requests worse by 1, floor 0.01\)/)
})

test('a --may-rise name the output does not have exits 2, so a typo cannot pass silently', () => {
    const dir = fresh()
    const line = json({ page_bytes: 1000, dialog_bytes: 0 })
    const r = compare(['--may-rise', 'dialog_byte', '3', 'page_bytes',
        fake(dir, 'a', [line, line, line]), fake(dir, 'b', [line, line, line])])
    assert.equal(r.code, 2, r.out)
    assert.match(r.out, /--may-rise metric dialog_byte not in output/)
})

test('a run that prints no metrics line shows its stderr', () => {
    const line = json({ ms: 1 })
    const dir = fresh()
    const r = compare(['3', 'ms', 'echo "seed $(echo failed)" >&2; echo ready', fake(dir, 'b', [line, line, line])])
    assert.equal(r.code, 2, r.out)
    assert.match(r.out, /seed failed/)
})
