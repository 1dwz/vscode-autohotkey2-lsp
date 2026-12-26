// Regression suite for the inference fixes in this fork.
// usage: node test-inference/verify.js [path to server.js]   (default: server/dist/server.js)
const { spawnSync } = require('child_process');
const path = require('path');
const server = process.argv[2] || path.join(__dirname, '..', 'server', 'dist', 'server.js');
const inspect = path.join(__dirname, 'inspect.js');
const cases = [
  ['test9.ahk', '@returns {Object} + literal', { kind: 'completion', find: 'rr := r.st' }, ['stdout', 'stderr']],
  ['test9.ahk', 'class field assigned literal', { kind: 'completion', find: 'bb := b.result.st' }, ['stdout']],
  ['test10.ahk', 'field union single return', { kind: 'completion', find: 'a1 := obj.W1().st' }, ['stdout', 'stderr']],
  ['test10.ahk', 'field union 3 returns', { kind: 'completion', find: 'a3 := obj.W3().st' }, ['stdout', 'stderr']],
  ['main11.ahk', 'cross-file literal', { kind: 'completion', find: 'b1 := y.st' }, ['stdout']],
  ['main11.ahk', 'cross-file field union', { kind: 'completion', find: 'b2 := o.Get().st' }, ['stdout']],
  ['main12.ahk', 'cross-file union of literals', { kind: 'completion', find: 'b1 := m.st' }, ['stdout', 'stderr']],
  ['main12.ahk', 'cross-file union String|literal', { kind: 'completion', find: 'b2 := m2.st' }, ['stdout']],
  ['test14.ahk', 'only object', { kind: 'completion', find: 'p1 := v1.st' }, ['stdout']],
  ['test14.ahk', 'inline mix', { kind: 'completion', find: 'p2 := v2.st' }, ['stdout']],
  ['test14.ahk', 'str then obj', { kind: 'completion', find: 'p3 := v3.st' }, ['stdout']],
  ['test14.ahk', 'obj then obj', { kind: 'completion', find: 'p4 := v4.st' }, ['stdout', 'stderr']],
  ['test17.ahk', 'static returns instance', { kind: 'completion', find: 'z1 := C.Direct().Val().st' }, ['stdout']],
  ['test17.ahk', 'static local then return', { kind: 'completion', find: 'z2 := C.Local().Val().st' }, ['stdout']],
  ['test19.ahk', 'static returns D()', { kind: 'completion', find: 'p1 := h1.st' }, ['stdout']],
  ['test19.ahk', 'static local return o', { kind: 'completion', find: 'p2 := h2.st' }, ['stdout']],
  ['test18.ahk', 'static returns literal', { kind: 'completion', find: 'z1 := x.st' }, ['stdout']],
];
let failed = 0;
// 诊断行形如 `  L11:10 sev=1 This value of type 'Foo' has no property named 'NoSuchProp'`；
// sev=4 是 hint（“只在这里用到”之类），不算失败。
const diagLines = (out) => out.split('\n').filter(l => /^ {2}L\d+:\d+ sev=/.test(l));
const realDiags = (out) => diagLines(out).filter(l => !/ sev=4 /.test(l));
for (const [file, label, req, want] of cases) {
  const r = spawnSync(process.execPath, [inspect, server, path.join(__dirname, file), JSON.stringify([req])], { encoding: 'utf8' });
  const out = (r.stdout || '') + (r.stderr || '');
  const m = /COMPLETION [^\n]*-> (\d+) items: (.*)/.exec(out);
  const items = m ? m[2] : '';
  const real = realDiags(out);
  // 旧 fixture 里有故意写错的成员名（`h1.st` / `C.I(o)` 这类拿前缀当补全查询用），
  // 所以这里只断言补全结果；诊断回归由 member_bad / member_ok 两个文件钉住。
  const ok = m && want.every(w => items.split(', ').includes(w));
  if (!ok) failed++;
  console.log((ok ? 'PASS ' : 'FAIL ') + file + ' :: ' + label + ' -> ' + (m ? m[0].replace(/.*-> /, '') : out.split('\n')[0]) +
    (real.length ? ' | diags: ' + real.map(s => s.replace(/^\s+/, '')).join(' / ') : ''));
}

// 实例成员诊断：正反两面都要钉住（test-inference/member_bad.ahk 应报且只报这 4 条，
// member_ok.ahk 不应有任何非 hint 诊断）
const memberCases = [
  ['member_bad.ahk', [
    "L11:10 sev=1 This value of type 'Foo' has no property named 'NoSuchProp'",
    "L12:10 sev=1 This value of type 'Foo' has no method named 'NoSuchMethod'",
    "L15:12 sev=2 Class 'Foo' might not have member 'SNoSuch'",
    "L17:10 sev=1 This value of type 'HttpResponse' has no property named 'NoSuchBody'",
  ]],
  ['member_ok.ahk', []],
];
for (const [file, want] of memberCases) {
  const r = spawnSync(process.execPath, [inspect, server, path.join(__dirname, file), '[]'], { encoding: 'utf8' });
  const out = (r.stdout || '') + (r.stderr || '');
  const got = realDiags(out).map(s => s.trim());
  const ok = got.length === want.length && want.every(w => got.includes(w));
  if (!ok) failed++;
  console.log((ok ? 'PASS ' : 'FAIL ') + file + ' :: member diagnostics -> ' + (got.length ? got.join(' / ') : '(none)'));
}
console.log(failed ? `${failed} FAILED` : `all ${cases.length + memberCases.length} passed`);
process.exit(failed ? 1 : 0);
