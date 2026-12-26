# Fork notes — 1dwz/vscode-autohotkey2-lsp

Fork of [thqby/vscode-autohotkey2-lsp](https://github.com/thqby/vscode-autohotkey2-lsp) (v3.1.3) used by
Winc (`%APPDATA%\winc\lsp\vscode-autohotkey2-lsp`). Changes are meant to be upstreamable individually.

## Inference fixes

1. **`@returns {Object}` / `{Any}` no longer hides the inferred body type** (`server/src/lexer2.ts`)
   A JSDoc return annotation that only says `Object` (or `Any`) used to override inference even when the
   function returns an object literal with known fields. `decltypeReturns` / `generateTypeAnnotation`
   now skip such a generic annotation when the function has a body with return statements, and infer
   the actual object shape instead.

2. **Types assigned to class fields in methods are unioned into the field** (`server/src/lexer.ts`)
   A field declared as `result := ""` was typed `String` forever; `this.result := {...}` in a method
   was collected (`maybeclassprop`) but discarded because the declared property won. The assignment
   ranges are now merged into the declared property's `returns` (skipped for annotated fields and
   accessors).

3. **Class invocation uses the called class as `this`** (`server/src/lexer2.ts`)
   `decltypeInvoke` set `that = _this ?? cls`, so inside a static method `D()` was evaluated with the
   enclosing caller class as `this`; `C.Static()` that returns `D()` therefore inferred `C`. Setting
   `that = cls` for class symbols fixes static methods returning another class instance.

Combined effect on a library like `exec.ahk`:

```ahk
#Requires AutoHotkey v2.0
#Include C:\ProgramData\Autohotkey\Function\exec.ahk
r := Exec.run('ipconfig /all')
MsgBox(r.st)          ; before: only HasMethod; now: stdout / stderr / output / ...
```

## Build

```powershell
npm ci            # installs esbuild etc.
node esbuild.mjs  # writes server/dist/server.js (+ client/dist, browser bundles)
```

Install into Winc's language-server directory (keep `syntaxes/` from the existing install or copy from here):

```powershell
$dst = "$env:APPDATA\winc\lsp\vscode-autohotkey2-lsp"
Copy-Item server\dist\server.js, server\dist\ahkProvider.ahk "$dst\server\dist\" -Force
Copy-Item syntaxes\* "$dst\syntaxes\" -Force -Recurse
```

Winc runs `node --max-semi-space-size=1 <install>\server\dist\server.js --stdio`
(see `crates/winc-editor/src/tools/shell/lsp/autohotkey.rs` in the Winc fork).

## Following upstream

Remotes (once per clone):

```powershell
git remote add upstream https://github.com/thqby/vscode-autohotkey2-lsp.git
git config rerere.enabled true
git config rerere.autoupdate true
git config rebase.autoStash true
git config fetch.prune true
```

`main` in this fork *is* the patched branch (upstream + the three commits above), so a rebase is:

```powershell
pwsh -File tools/upstream-rebase.ps1          # fetch upstream, rebase, rebuild + run test-inference/verify.js
pwsh -File tools/upstream-rebase.ps1 -Push    # also force-with-lease push back to origin main
```

On conflict the script stops and prints the `git add` / `git rebase --continue` steps; `rerere` replays
resolutions for repeated conflicts, and it tags a `backup/main-<timestamp>` branch before rewriting
(`git reset --hard backup/main-...` to go back). A failed `test-inference/verify.js` after the rebase
blocks the push on purpose: upstream may have changed the inference this fork patches.

After the pushed fork is updated, rebuild and redeploy the server into Winc:

```powershell
node esbuild.mjs
$dst = "$env:APPDATA\winc\lsp\vscode-autohotkey2-lsp"
Copy-Item server\dist\server.js, server\dist\ahkProvider.ahk "$dst\server\dist\" -Force
Copy-Item syntaxes\* "$dst\syntaxes\" -Recurse -Force
```

`.github/workflows/upstream-watch.yml` runs every Monday (and on demand): when upstream `main` has
commits this fork lacks, it opens (or updates) an issue listing them, and closes it once caught up.
It needs two repo settings on the fork (both already set on `1dwz/vscode-autohotkey2-lsp`):
Issues enabled (`gh repo edit --enable-issues`), and Actions workflow permissions set to write
(`gh api -X PUT repos/<owner>/<repo>/actions/permissions/workflow -F default_workflow_permissions=write`).
The issue step calls REST (`gh api`) rather than `gh issue create` — the Actions token is denied the
GraphQL `createIssue` mutation on this fork with "Resource not accessible by integration".

## Verifying without an editor

```powershell
node esbuild.mjs
node test-inference/verify.js          # this fork: all 19 pass; upstream v3.1.3: 12 fail
```

`test-inference/inspect.js <server.js> <file.ahk> '<json requests>'` starts the server on stdio,
opens a file and runs hover/completion/definition requests addressed by marker text instead of
line/column numbers. It also requests `textDocument/semanticTokens/full` — the symbol-based
checks (`getSymbolInfo`) only run on that path, so without it most diagnostics are never computed.
Diagnostics are collected per file URI (earlier the last `publishDiagnostics` won).

## Instance member diagnostics

`r.Body` used to be silently accepted when the response object has no `Body`. The built-in
`ClassNonDynamicMemberCheck` only walked static member access (`Foo.Bar`) through
`resolvePropSemanticType`; instance receivers never got there.

`symbolProvider.ts` now has `checkInstanceMember()`, run next to `resolveUndefinedProp()`:

- walks every `name` token after a `.`, resolves the receiver with the same
  `getContext` + `decltypeExpr` path hover/definition use, and reports
  `This value of type 'X' has no property named 'Y'` (or `... no method named ...` for a call) at
  severity Error when no receiver type has the member — the wording is AHK's own runtime error.
- reports only when **every** receiver type is a closed class instance: `SymbolKind.Class`,
  not built-in, not the class itself (static member access already had a check), `full` non-empty
  (so object literals are skipped), `checkmember` not false, no `__Get`/`__Call`/`__Set`/`__Delete`,
  and every base resolves. Anything ambiguous (ANY/UNSET, unions, modules, unknown bases) is silent.
- skips `obj.x := value` / `??=`, and remembers such names so a later read is not reported
  (AHK allows adding properties to an instance by assignment — verified with the interpreter).
- skips optional chaining (`?` before or after the dot).
- `test-inference/member_bad.ahk` pins the four expected diagnostics (missing property, missing
  method, static member warning, `r.NoSuchBody` on `http.ahk`'s `HttpResponse`);
  `test-inference/member_ok.ahk` pins the false-positive cases (`__Get`, unions, `this`/`super`,
  inheritance, built-ins, properties created by assignment).

The old completion fixtures (`test19.ahk`'s `h1.st`, `test18.ahk`'s `C.I(o)`) intentionally use
bogus member names, so `verify.js` only asserts completion items for those cases; the two
`member_*.ahk` files are what pin the diagnostics.
