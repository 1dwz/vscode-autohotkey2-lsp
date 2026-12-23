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
for (const [file, label, req, want] of cases) {
  const r = spawnSync(process.execPath, [inspect, server, path.join(__dirname, file), JSON.stringify([req])], { encoding: 'utf8' });
  const out = (r.stdout || '') + (r.stderr || '');
  const m = /COMPLETION [^\n]*-> (\d+) items: (.*)/.exec(out);
  const items = m ? m[2] : '';
  const ok = m && want.every(w => items.split(', ').includes(w)) && /DIAGNOSTICS \(0\)/.test(out);
  if (!ok) failed++;
  console.log((ok ? 'PASS ' : 'FAIL ') + file + ' :: ' + label + ' -> ' + (m ? m[0].replace(/.*-> /, '') : out.split('\n')[0]));
}
console.log(failed ? `${failed} FAILED` : `all ${cases.length} passed`);
process.exit(failed ? 1 : 0);
