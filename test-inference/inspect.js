// Inspect the thqby AutoHotkey v2 language server on one file.
// Requests use marker text instead of line/char numbers:
//   {kind:'completion', find:'g1 := s.result.st'}          -> at end of that line
//   {kind:'hover', find:'g1 := s.result', token:'g1'}      -> at start of token in that line
//   {kind:'definition', find:'...', token:'...'}
// usage: node ahk-inspect2.js <server.js> <file.ahk> '<json requests>'
const { spawn } = require('child_process');
const fs = require('fs');
const [server, file, reqJson] = process.argv.slice(2);
const extra = JSON.parse(reqJson || '[]');
const nodeFlags = (process.env.AHK_NODE_FLAGS || '').split(' ').filter(Boolean);
const child = spawn(process.execPath, [...nodeFlags, server, '--stdio'], { stdio: ['pipe', 'pipe', 'pipe'] });
let buf = Buffer.alloc(0);
let seq = 1;
const pending = new Map();
const diagsByUri = new Map();
let diags = [];
child.stderr.on('data', d => process.stderr.write('[server stderr] ' + d));
child.stdout.on('data', d => {
  buf = Buffer.concat([buf, d]);
  for (;;) {
    const i = buf.indexOf('\r\n\r\n');
    if (i < 0) break;
    const m = /Content-Length: (\d+)/.exec(buf.slice(0, i).toString());
    if (!m) break;
    const len = +m[1];
    if (buf.length < i + 4 + len) break;
    const body = buf.slice(i + 4, i + 4 + len);
    buf = buf.slice(i + 4 + len);
    let msg;
    try { msg = JSON.parse(body.toString()); } catch { continue; }
    if (msg.method === 'textDocument/publishDiagnostics') { diagsByUri.set(String(msg.params.uri).toLowerCase(), msg.params.diagnostics || []); continue; }
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
  }
});
const send = o => { const s = JSON.stringify(o); child.stdin.write('Content-Length: ' + Buffer.byteLength(s) + '\r\n\r\n' + s); };
const req = (method, params) => { const id = seq++; return new Promise(r => { pending.set(id, r); send({ jsonrpc: '2.0', id, method, params }); }); };
const flat = v => Array.isArray(v) ? v : (v && v.items) || [];
(async () => {
  const text = fs.readFileSync(file, 'utf8');
  const lines = text.split('\n').map(l => l.endsWith('\r') ? l.slice(0, -1) : l);
  const resolve = e => {
    const line = lines.findIndex(l => l.includes(e.find));
    if (line < 0) throw new Error('marker not found: ' + e.find);
    const character = e.token ? lines[line].indexOf(e.token) + (e.offset || 0) : lines[line].length;
    return { line, character };
  };
  const uri = 'file:///' + file.replace(/\\/g, '/');
  await req('initialize', {
    processId: process.pid,
    rootUri: 'file:///' + file.replace(/\\[^\\]+$/, '').replace(/\\/g, '/'),
    capabilities: {
      textDocument: {
        hover: { contentFormat: ['markdown', 'plaintext'] },
        completion: { completionItem: { snippetSupport: false } },
      },
    },
  });
  send({ jsonrpc: '2.0', method: 'initialized', params: {} });
  send({ jsonrpc: '2.0', method: 'textDocument/didOpen', params: { textDocument: { uri, languageId: 'ahk2', version: 1, text } } });
  await new Promise(r => setTimeout(r, 4000));
  // 编辑器会在打开文档后请求语义 token；symbolProvider.getSymbolInfo 就在那条路径上跑（
  // 也是符号类诊断产生的地方）。不请求的话很多诊断永远不会被计算。
  if (!process.env.NO_SEMANTIC) {
    await req('textDocument/semanticTokens/full', { textDocument: { uri } });
    await new Promise(r => setTimeout(r, 1500));
  }
  diags = diagsByUri.get(uri.toLowerCase()) || [];
  console.log('=== DIAGNOSTICS (' + diags.length + ') ===');
  for (const d of diags) console.log('  L' + (d.range.start.line + 1) + ':' + (d.range.start.character + 1) + ' sev=' + d.severity + ' ' + d.message);
  for (const e of extra) {
    const position = resolve(e);
    const where = 'L' + (position.line + 1) + ':' + position.character;
    if (e.kind === 'hover') {
      const r = await req('textDocument/hover', { textDocument: { uri }, position });
      const c = r.result && r.result.contents;
      const md0 = c ? (typeof c === 'string' ? c : (Array.isArray(c) ? c.map(x => x.value || '').join('\n') : c.value)) : '(none)';
      const md = md0.length > 300 ? md0.slice(0, 300) + ' …[+' + (md0.length - 300) + ' chars]' : md0;
      console.log('HOVER ' + (e.label || e.find) + ' @' + where + ' -> ' + JSON.stringify(md));
    } else if (e.kind === 'completion') {
      const r = await req('textDocument/completion', { textDocument: { uri }, position });
      const items = flat(r.result);
      const names = items.slice(0, 40).map(i => i.label).join(', ');
      console.log('COMPLETION ' + (e.label || e.find) + ' @' + where + ' -> ' + items.length + ' items: ' + names);
    } else if (e.kind === 'definition') {
      const r = await req('textDocument/definition', { textDocument: { uri }, position });
      console.log('DEFINITION ' + (e.label || e.find) + ' -> ' + JSON.stringify((r.result || []).map(x => ((x.uri || '').split('/').pop()) + ':' + (((x.range || x.targetRange) ? (x.range || x.targetRange).start.line : 0) + 1))));
    }
  }
  child.kill();
})();
