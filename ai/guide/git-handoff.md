# 单人开发与 Git 接力

本机仓库保存权威历史。main 是唯一常驻分支。本机默认在 D:\dev\AronaClicker 的 main 上按阶段连续提交，同一时间只由本机或 dot/Astra 一方写入。交出后暂停施工，直到本机接收并公布新 HEAD。默认不建 Task 分支、worktree、PR 或 remote。

提交只表示内容可追溯。Task 待验收时仍有待核证据，验收通过需记录范围和结论，在通过验收的提交上打唯一的 checkpoint 标签。阶段验收范围可以小于全部历史 Task，保留未验项。Initiative 记目标与裁定，Task 记规格、施工、证据及未验项。交接消息引用两者即可。

## 本机日常

以下用 PowerShell 7，在仓库根执行，每步遇错即停。先看暂存、未暂存及未跟踪文件。接收方也要检查忽略的本地资料，重要文件另存仓库外。

```powershell
git status --short --branch
git diff
git diff --cached
# 有改动先按归属提交，或暂存本地现场并记下 stash ID
git stash push -u -m '临时保护接力前工作'  # 仅在确有改动时执行
git stash list
```

暂存的工作不会进入 bundle。回到原工作目录后用 `git stash apply --index 'stash@{0}'` 恢复对应条目，确认编号、差异和冲突后再决定是否删除。施工前恢复需要交付的修改。

```powershell
git switch main
git add -p
# 新文件用 git add -- 具体路径
git diff --cached --check && git diff --cached --stat
git commit -m '记录本次可验证的改动'
git rev-parse HEAD
```

## 双向交接

本机发出时先向云端核对上次保留的完整 HEAD。首次或缺失基线时发完整的 main 历史，用仓库外的新文件名，避免覆盖旧包。

```powershell
git bundle create ../start.bundle refs/heads/main
git bundle verify ../start.bundle
git rev-parse HEAD
```

云端首次在空目录执行以下命令，无需 clone 或配置远端。核对目标与本机提供的完整哈希一致。

```powershell
git init -b main
git bundle verify ../start.bundle && git fetch ../start.bundle refs/heads/main
$target = Read-Host '本机目标 HEAD'
if ($LASTEXITCODE -ne 0 -or (git rev-parse FETCH_HEAD) -ne $target) { throw '目标不符' }
git merge --ff-only FETCH_HEAD
```

后续双向均用下面两段。本机发给云端时 base 是云端保留的提交，target 是本机最新提交。云端接收后记下 target，按日常流程连续提交，交还时以刚记下的提交为 base。每轮传输前取走上轮文件或换新文件名。相同 HEAD 只交接消息。

### 发送方

```powershell
$base = Read-Host '接收方完整 HEAD'
$target = git rev-parse HEAD
if ((git branch --show-current) -ne 'main' -or (git status --porcelain --untracked-files=all)) { throw '检查分支和工作区' }
git merge-base --is-ancestor $base $target
if ($LASTEXITCODE -ne 0 -or $base -eq $target) { throw '分叉、基线未知或无增量' }
git log --oneline "$base..$target"
git bundle create ../next.bundle "$base..refs/heads/main" && git bundle verify ../next.bundle
git bundle list-heads ../next.bundle
```

只传 bundle 和下方消息，不打包工作树、依赖、构建产物及历史日志。云端若未保留上次提交，重新用完整包初始化。首次完整包包含 main 可达历史。

### 接收方

```powershell
$base = Read-Host '消息中的完整 base'
$target = Read-Host '消息中的完整 target'
if ((git branch --show-current) -ne 'main' -or (git status --porcelain --untracked-files=all)) { throw '先保护现场' }
if ((git rev-parse HEAD) -ne $base) { throw '本地 HEAD 与约定不符' }
git bundle verify ../next.bundle && git fetch ../next.bundle refs/heads/main
if ($LASTEXITCODE -ne 0 -or (git rev-parse FETCH_HEAD) -ne $target) { throw '包或目标不符' }
git merge-base --is-ancestor HEAD $target
if ($LASTEXITCODE -ne 0) { throw '禁止非快进接收' }
git log --oneline "HEAD..$target"
git diff --stat HEAD $target
git diff --check HEAD $target
# 审阅通过后
git merge --ff-only $target && git rev-parse HEAD
```

本机确认接收、按影响复验后公布唯一新基线。下轮云端以这个提交或本机此后更新的提交开工。

## 阶段验收与异常处理

核对 Task 证据、真实浏览器路径及未验范围，确认工作区干净。记录上次验收标签和本次 main 的完整提交号。

```powershell
$previous = Read-Host '上次验收标签'
$accepted = git rev-parse HEAD
if ((git branch --show-current) -ne 'main' -or (git status --porcelain)) { throw '验收现场不符' }
git merge-base --is-ancestor $previous $accepted && git diff --check $previous $accepted && npm test && npx tsc --noEmit && npm run check:architecture && npm run task -- check
if ($LASTEXITCODE -ne 0 -or (git rev-parse HEAD) -ne $accepted -or (git status --porcelain)) { throw '验收失败或现场变化' }
# 人工核准后执行
git tag checkpoint-0662 $accepted
```

示例标签按实际阶段替换，已有标签先核对，禁止覆盖。发生分叉时先保留双方提交，暂停接力。在核实包内 target 后单独审查。

```powershell
git bundle create ../before-review.bundle refs/heads/main && git bundle verify ../before-review.bundle
# 同时保留已核对的来包与 base、target，整合前不要再次 fetch
git log --left-right --cherry-mark --oneline "HEAD...$target"
git diff "HEAD...$target"
# 仅在明确批准整合后，在干净的 main 执行
git merge --no-ff --no-commit $target
# 冲突无法安全解决时执行 git merge --abort
# 解决并复验后执行 git commit
```

接收前失败保留原 HEAD。接收后发现问题可用 `git switch --detach checkpoint-0661` 只读复核，再切回 main，按逆序对错误的普通提交执行 `git revert <提交号>`。合并提交先核对父线。正式基线有问题时也通过修复、复验和追加提交处理，保留原标签与历史。

## 归档与最小消息

按 [[ai/archive/README]] 使用归档命令，连同索引、成员变更和源文件移除一起提交。仅跟踪 README 和 history.zip，锁、临时文件及 inbox 留在本机。分叉时从共同归档逐批重放并核对，禁止任选一方 ZIP 覆盖。

```powershell
npm run archive:docs -- list
npm run archive:docs -- read ai/plan/task-0577-ui-fixtures.md
python -m zipfile -t ai/archive/history.zip
npm run task -- check
git add -- ai/archive/history.zip
git diff --cached --stat
```

```text
施工方与下一棒：
分支 main，base（首次填无），target（完整 HEAD），bundle 文件名：
范围与摘要（Initiative / Task 链接）：
验收命令、结果、未验项和下一步：
```
