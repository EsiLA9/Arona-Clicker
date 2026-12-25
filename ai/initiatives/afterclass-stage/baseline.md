# 1003 · 开工基线与消费者

基线为本机接力提交 fd244af84fd6aed7f10d3cd3a3d07a83e9061572，云端检出 tree 0571fa3167d04d71fe43bb08127a5d77ccc1e909。原型有 trip.ts、trip-route.ts、scene.ts、round.ts、resolve.ts、training.ts、aiming.ts、trip-motion.ts 与相应测试，均只读。

| 路径 | 基线实际用途 | 去向 |
|---|---|---|
| src/arona-clicker/content/package-library.ts | 默认构造并启用 gameplay-b@1.0.0；无 gameplay-b standalone ZIP 或 datapack 源目录 | 保留正常内置包机制 |
| src/arona-clicker/content/gameplay-b/gameplay-b-map-datapack.ts | default pack 24 张地图，Spot gameplay-b:spot:operation_terminal 位于 base:area:schale_main；24 个 mapEntry 按钮 | 1005、1020 收敛为一条废墟调查；原有 map 声明在 1022/1025 处理 |
| src/ui/components/map/map-entry.ts；src/ui/pages/map-actions.ts | 按 Spot Functionality 开启准备页并调用 startMap | 1005 复用正式入口，选择持有学生；不再暴露旧路线 |
| src/arona-clicker/runtime/runtime-game-instance.ts；services/map/map-run-service.ts | MapRun 所有者、Map 身份、准入、命令协调及旧活动/遭遇解释 | 保留边界，1004/1017–1022 替换内部规则 |
| services/operation/operation-runtime-service.ts、operation-entry-service.ts | 独立 Operation/EventRun；默认包没有该 Event 的产品入口，但可由声明和开发工具启用 | 1022/1025 清退独立链 |
| src/data-services/contracts/{gameplay-map,gameplay-map-effects,operation}.ts；validation/gameplay-map-*；registry/operation-content-validation.ts | 旧分层执行器的作者数据和验证 | 1020/1025 收束有限联合；非玩法规则不受影响 |
| src/arona-clicker/runtime/runtime-save-codec.ts、runtime-game-instance.ts、current-save-codec.ts、session-restore-bindings.ts | 存档负载包含 MapRun、OperationRun；World Checkpoint 亦封装 Map 和 Operation | 1022 新局独立识别、保留旧档证据；不得为续玩启动旧运行时 |
| src/ui/components/map/map-workspace.ts；src/ui/components/operation/operation-workspace.ts；src/ui/pages/gameplay-b.ts；src/ui/pages/operation-actions.ts | 多个玩法渲染宿主、操作草稿、路线、旧执行控制 | 1006–1017、1023–1025 新主画面与指挥，旧消费者全部清退 |
| src/ui/runtime-editor/codex-details/profiles.ts；working-spot-functions.ts；src/ui/story-editor/pack-source.ts；src/ui/workspace/entity-routes.ts | 可从内容管理打开/编辑 Operation 专用内容 | 1025 调查后删除专用入口 |
| tests/engineering-modularization/map-step.test.ts、operation-boundary.test.ts 等 | 旧执行规范，非当前新正式产品流程验收 | 按保留语义迁测试，退役语义记录删除依据 |
| src/arona-clicker/content/gameplay-b/variant-training-content.ts 和服务 | 旧训练走专用地图，普通角色养成另有正式服务 | 1012 新牌面读模型与保留原有有效成长入口；旧演练待核查退役 |
| AreaMap、普通 Shop、Story、通用 Condition/Effect | 正式生活/经营/剧情及跨世界服务 | 不改业务语义，不按目录整删 |

## 基线实证与保护边界

- 按用户明确许可在新检出的云端仓库执行既有锁文件 `npm ci` 成功（68 个包）；原本缺少 jszip 的限制已解除。接手者运行 `npm run task -- check`，结果为 Initiative、Task 与 Focus 一致。
- 施工前 `npm test -- tests/engineering-modularization/map-step.test.ts tests/engineering-modularization/operation-boundary.test.ts`：2 个套件、11 个测试通过。此结论只证明既有双链行为可在测试中复现，不证明新链已接通。
- 独立验收将 fd244af8 的 Git 内容导出到忽略的 `.test-artifacts/afterclass-b/baseline-source`，不创建 Git 工作树，不改原型，复用已获许可的同仓库依赖，执行 Vite 生产构建成功（997 个模块，11.18 秒，只有 chunk 大小提示）。这排除了正在施工的文件对构建基线的污染。
- 原系统 Chromium 启动器 `/usr/bin/chromium` 指向的实际二进制不存在（exit 127）；云端浏览器打开该预览 URL 返回 ERR_CONNECTION_REFUSED；获准下载 Playwright 官方 headless shell 也遇到 CDN 403 / Gateway 400。独立替代包查询未获审批；未绕开。**1366×768 / 1920×1080 旧版正式与原型实机截图尚未取得，不能用静态截图、合成 DOM 或构建成功代替。** 后续如有有效浏览器，应在相同视口复验本文所列入口。无需修改旧版产品以取证。

## 真实消费关系的补充核查

- `src/ui/components/shared/production.ts` 同时调用 renderOperationSpotFunctions / renderMapEntryFunctions，并承担 VariantTraining 按钮。新入口仍从 Spot 的 `mapEntry` 声明开始，延用条件、剧情阻塞和所在区域约束；不能把开发命令当作正式入口。
- `src/ui/workspace/game-page-renderers.ts` 的基线注册包含 area、contacts、area-map、shop、gacha、story 与设置等，但无 map、map-entry、operation。这三个玩法宿主从 `workspace-renderer.ts` 的 Legacy 分支渲染。因此“玩家偏好 Next”并不等于旧玩法已经使用 Next。
- 基线 `src/ui/main.ts` 只在 Vite DEV 且 URL 带 `?devConsole=gameplay-b` 时加载旧快速测试入口；旧 `fd244af8:scripts/browser/gameplay-b-input-proof.mjs` 先由该开发台注入角色、打开 map:minimal-battle，再走真实鼠标手势。它不能作为新路线的正式入口验收。在真实浏览器可用时，应从 `/game` 进入 Schale Office，购入 0 成本终端、通过正常开场剧情，再由终端打开准备页。若为测试临时提供角色，明确区分准备阶段和产品命令。
- 旧 MapRun 和 Operation 两个运行所有者共 104 个 service/map、service/operation 下的文件（包括投影、指令、适配与纯算法）；仅删除 UI 菜单不足以退役。1025/1027 应由消费者向内审理。仍被普通成长/世界/存档拥有者消费的机制不得按路径机械整删。
