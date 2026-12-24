# Task 0790 · 开放主界面并验收真实区域往返

状态：待验收

## 1. 任务目标与范围

将可玩的区域路径接入真实 /game 并提供手工对照。

## 2. 当前实现

src/ui/workspace/game-page-renderers.ts 和 controller.ts 负责选择与挂载。scripts/browser/game-page-renderers-proof.mjs 仍假设 Next 主界面走旧页，需同步更新。

## 3. 目标设计

正式登记 game 和 area，Legacy 偏好保留原界面。回归记录页、未迁移页面、编辑器和无 activeInit 选择页。保留上一阶段回退断言，改以确实未迁移的页面验证。

## 4. 施工方案

实测办公室起步、详情、设施、地图或服务、通讯录、旅行、图鉴换色、切 Legacy 与恢复 Next。对照原型截图记录常态、详情、聚焦和返回。核对连续刷新与重复进入的事件次数、滚动和主题残留。

## 5. 依赖与施工边界

依赖 0789。通过 npm test 跑受影响的旅行、区域到达、故事、导航、换色与新页测试，执行构建及浏览器检查。临时证据入 .test-artifacts/。

## 6. 验收标准

提供启动命令、真实入口、可复现地点与点击路径、截图、取舍及未验项。发现阻断修复复测。没有真实数据覆盖的场景用测试补充并区分证据。

## 7. 工作项

- [x] 开放正式入口并回归
- [x] 提交验收说明与证据

## 8. 施工记录

- 正式注册 game / area 的常态三栏；普通剧情沿经典 Flow/Click。未迁移的私聊、特殊回放、强化等旧工具、无 activeInit 的选择页、背包/地图/通讯录等继续 Legacy，Next 偏好不被覆盖；records 之前迁移成果继续保留。
- 修复之前手工构造跨区详情的旧 0783 测试：先经真实旅行进入目标区域，并给生命周期用例两块相同作者配色，以保留原来对异步预览、门户、撤出和返回的全部断言，不恢复无效跨区入口。
- 已执行 TypeScript noEmit、架构边界检查、生产构建、真实 Chrome（独立临时浏览器配置）。浏览器脚本：`$env:ARONA_TEST_CHROME='C:\Program Files\Google\Chrome\Application\chrome.exe'; node scripts/check-browser-adoption.mjs --game-page-renderers-proof`。结果记录 .test-artifacts/game-page-renderers-proof.json，正式和原型均 1418×902；表明实际剧情/Click、升级、区域、地图、通讯录、主题试色复原和 Next/Legacy 路径均能完成。
- 最终相关回归 82 套件、375/375 全通过（.test-artifacts/latest-summary.json 与 latest.log）。新数据与 UIController 5 项专项测试、原有 Next 跨页预览隔离测试也单独通过。正式/原型实际 Chrome 39 张截图。Task 检查通过；全仓文档仍有 193 项历史诊断，本批文件无新增。
- 手工验收：见 Initiative README。未覆盖每条自制内容包/地图/私聊、长期生产与全部游戏功能；不宣称移动端完整适配或整仓全量回归。本次不施工新聊天模型、Click、涟漪、经济和原型。

### 体验反馈补修
使用既有本地偏好存储（acprogram.game-page-renderer.v1），只有明确选择且切换成功时保存，失败仍保留旧值；未迁移页回退不写偏好。真实浏览器以独立临时配置经正式存档页保存测试局：Legacy 存档页仍是 Next 偏好，刷新后实际 Next；真正退出旧 Chrome 进程再以同配置启动新进程，仍是 Next；显式选择 Legacy 后再次刷新保持 Legacy，再切回 Next。未访问用户正式浏览器数据。
最终 Chrome 证明 45 张截图，见 .test-artifacts/game-page-renderers-proof.json、game-page-renderers-10a-saved-fallback.png、10b-next-reload.png、10c-next-browser-restart.png、10d-legacy-reload.png 等。包括真实报价、分离设施标题和购买按钮、正确 Lv.1→Lv.2、招募及回到原页面。已独立检查构建、TypeScript、架构、Task；相关回归 83 套件、378/378 通过，最终报告见最新 .test-artifacts/latest-summary.json。全仓文档仍是 193 条旧诊断。
