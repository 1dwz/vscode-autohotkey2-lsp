# 把本 fork 的补丁 rebase 到 thqby/vscode-autohotkey2-lsp 上游 main 上，并用 test-inference/verify.js 验证。
#
# 用法（在仓库根目录）：
#   pwsh -File tools/upstream-rebase.ps1          # fetch + rebase + 构建验证，不推送
#   pwsh -File tools/upstream-rebase.ps1 -Push    # 成功后 force-with-lease 推回 origin main
#
# 冲突时脚本会停下并说明下一步：解决冲突 → git add → git rebase --continue。
param(
    [string]$Remote = 'upstream',
    [string]$UpstreamBranch = 'main',
    [switch]$Push
)

$ErrorActionPreference = 'Stop'

if (-not (Test-Path .git)) {
    Write-Error '请在仓库根目录运行'
    exit 1
}

$branch = (git rev-parse --abbrev-ref HEAD).Trim()
$dirty = git status --porcelain
if ($dirty) {
    Write-Error '工作区有未提交的改动，先提交或 git stash'
    exit 1
}

git fetch $Remote --prune
if ($LASTEXITCODE -ne 0) {
    Write-Error "git fetch $Remote 失败"
    exit 1
}

$behind = (git rev-list --count "HEAD..$Remote/$UpstreamBranch").Trim()
$ahead = (git rev-list --count "$Remote/$UpstreamBranch..HEAD").Trim()
Write-Host "分支 $branch：上游 $Remote/$UpstreamBranch 多出 $behind 个提交，本地补丁 $ahead 个"

if ($behind -eq '0') {
    Write-Host '已是最新，无需 rebase'
    if ($ahead -eq '0') { Write-Warning '本地没有补丁提交，确认分支没选错' }
    exit 0
}

$backup = "backup/$branch-$(Get-Date -Format yyyyMMdd-HHmmss)"
git branch $backup
Write-Host "已把当前提交记为 $backup（rebase 失败时可 git reset --hard $backup）"

git rebase "$Remote/$UpstreamBranch"
if ($LASTEXITCODE -ne 0) {
    Write-Host 'rebase 停在冲突处：'
    Write-Host '  1) 解决冲突后：git add <文件> && git rebase --continue（或 git rebase --skip 跳过某个提交）'
    Write-Host "  2) 想放弃并回到原样：git rebase --abort && git reset --hard $backup"
    if ((git config --get rerere.enabled) -eq 'true') {
        Write-Host '说明：rerere 已开启，同一个冲突第二次出现会自动套用上次的解法'
    }
    exit 1
}
Write-Host "rebase 完成：$ahead 个补丁提交现在位于 $Remote/$UpstreamBranch 之上"

# 上游可能改动了类型推断，补丁的语义可能跟着变；重编服务器并跑回归探针，失败就先别推。
if (Test-Path node_modules) {
    Write-Host '重新构建并运行 test-inference/verify.js …'
    node esbuild.mjs
    if ($LASTEXITCODE -ne 0) { Write-Warning '构建失败（node esbuild.mjs）'; exit 1 }
    node test-inference/verify.js
    if ($LASTEXITCODE -ne 0) { Write-Warning '回归探针失败：先修好再推送'; exit 1 }
    Write-Host '回归探针通过'
} else {
    Write-Host '跳过验证（没有 node_modules；先 npm ci）'
}

if ($Push) {
    git push --force-with-lease origin $branch
    if ($LASTEXITCODE -ne 0) {
        Write-Warning '推送失败：先确认 origin 指向你的 fork，并已登录（GH_TOKEN）'
        exit 1
    }
}
