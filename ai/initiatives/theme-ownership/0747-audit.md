# 0747 · 独立可复跑的视觉权限审计

本文件只供验收，不被生产代码导入。以实际页面与固定期望构成独立反例，不把 `UI_HOST_REGISTRY` 当作绘制授权，也不自动由模板授权生成预期。

## 复跑

在仓库根执行，已有 node_modules。独立 localhost 端口和临时 Chrome profile；无真实存档，关闭后退出浏览器和 Vite。

```powershell
$env:ARONA_TEST_CHROME = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
$env:ARONA_TEST_PORT = '34628'
# 仅在施工前源码版本（0be4a695 / 90be3f43）使用，复现故障才成功
$env:ARONA_THEME_OWNERSHIP_BASELINE = '1'
node scripts/check-browser-adoption.mjs --theme-ownership-audit
# 修复后默认门禁，要求不再出现故障
Remove-Item Env:ARONA_THEME_OWNERSHIP_BASELINE
node scripts/check-browser-adoption.mjs --theme-ownership-audit
```

两个文件职责独立：`scripts/browser/theme-ownership-fixtures.mjs` 保存少量有意义的明确期望和反例实例；`theme-ownership-audit.mjs` 采集两路物理 DOM、命中及反例结果。没有新增生产注册表；测试明确对照同 hostId 两种 WorkspaceSurface。

## 基线结果（已实际完成，生产代码未改）

运行时 HEAD `0be4a695f71a0cb30a130ef6902b24d5982d4083`（上一生产候选 90be3f43）；工作树仅新增本审计测试。Headless Chrome 159.0.0.0，实视口 1418×902，DPR 1，退出码 0。14 个阶段，保留 `.test-artifacts/theme-ownership-audit-baseline.json` 及分阶段 PNG。该数据来自浏览器实际颜色/规则，不是根据计划计算的图片。

| 控件 | Legacy 首挂 | Next | Legacy 返回 | 判定 |
| -- | -- | -- | -- | -- |
| 真实办公室旁白 | 透明，0 圆角、0 内边距 | rgb(249,252,255)，6px 圆角、3px 9px 内边距 | 透明、0、0 | 实际错误 |
| 同名 rightPanel.spot / none，受控渲染 | 采样白色 (255,255,255) | @stack，采样 (233,233,237) | 真实底色 (50,20,30) | 实际错误；首次 Legacy HTML 已有无意义装饰，回切才恢复 |
| 同名 rightPanel.spot / panel，受控渲染 | 白色 | (233,233,237) | 白色 | 真实允许的面板位置 |
| shell 包装（业务固定底色） | rgb(30,40,50) | 清空 | 恢复 | 实际越权 |
| 实际配色按钮，预置 sticky | sticky | relative | sticky | 实际越权 |
| 选择页 shell/workspace/workbench | 原产品外观 | 有登记及规则 | 归还 | 同名不必同形状；其余页面需独立验 |
| 设施 own/subtree → 招募 | 真实卡面与弹窗 | 实际 modal/scrim/按键回执 | 规则归零 | 不是普通结构授权的依据 |

三个故意错误对照也全部确认：后插 CSS 伪元素的实心红色像素 [255,0,0]；祖先 opacity=.5 令本应纯绿的像素变为 [0,128,0]；多拿一份规则租约 refs 从 0 到 1，再由测试主动释放归零。更换主题之后的正确结果不能仅凭有无自有规则判断，必须看实际装饰和像素。

## 输出及范围边界

- JSON 每阶段包含注册目录（逐项 seen／待覆盖），实际额外宿主，实际 DOM 行的 view/host/instance/part、生产回执/无计划原因、归属/样本/状态、内联值与优先级、computed style 的背景/边/形状/祖先 opacity 与滤镜/裁剪/定位/布局/滚动/命中、伪元素及装饰 DOM。
- 根据 CSSOM 匹配出的规则及变量提供处均标为来源候选，而非伪称已求得完整 cascade 获胜者。规则来源（href 或 data-vite-dev-id）可回查具体文件，不可读样式表保留警告。CSSOM 变更数及 MutationObserver 类型计数随切换记录。
- 生产累积计数按阶段做差才是某次操作量。从 selector 返回后 office 首挂 Next 新增 registered=48、solved=48、writerCalls=48；探针新增 3 个实例后下一次首挂 registered=51、solved=51、writerCalls=51。即使无意绘制，旧结构仍获得普通求解与计划。旧实现没有独立 Ink/订阅计数器，记 null（未测），不伪造零。
- 此基线实际观察目录 84 项中的 17 项，其余 67 项在覆盖映射中明确留空。额外运行宿主为 modal.button、narration、overlay、selector.node。真实编辑器独立预览、回放、地图特殊模板及其他业务页需配合原有场景门禁，不允许据未出现而推断正确。
- CSS 暂分五类：`workspace/*`、`workspace-controls.css` 等布局；选择页产品固定底板、页签分隔等固定视觉；`presentation-host-background` 等 Legacy 装饰；`next-surfaces.css`、`next-native-follow.css` 等 Next 输出；其余未观察到消费者的候选。文件含多类职责时按规则判断，不能因文件名或相似选择器删整文件。未覆盖的规则不是无消费者。
- 0747 报告只锁定故障、未覆盖项与测试入口，不修生产 CSS，不声称完整功能通过。0752 在同候选上补跑真实场景、性能、完整回归。
