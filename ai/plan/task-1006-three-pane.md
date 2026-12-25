# Task 1006 · 让真实遭遇进入 Next 三栏主画面

状态：待验收

## 1. 任务目标与范围

从真实 Spot 或事件入口进入，第一屏能看到谁在行动、现在要做什么、下一次 Click 会发生什么。 本项交付「让真实遭遇进入 Next 三栏主画面」，属于 [[ai/initiatives/afterclass-stage/README|1003–1007]]。

## 2. 当前实现

src/ui/pages/gameplay-b.ts 现有 renderOperationWorkspace、renderMapWorkspace 和 patchMapDOM。 原型对照 prototypes/afterclass/style.css、attributes.css、game-hud.ts。这里列的是立项基线，旧入口退役后沿新消费者验证。

## 3. 目标设计

正式顶部栏加左队伍、中剧情流与 Click、右目标及实体。顶栏只放返回、地点和演出开关。无常驻地图、预算表、背景标签或命令工具栏。

## 4. 施工方案

用现有 GameplayB 页面与区域宿主挂载 1004 的唯一视图。移除主路径旧工作区切换与重复标题，保留滚动、焦点和导航许可。

## 5. 依赖与施工边界

默认接 1005。依赖与可独立项见 [[ai/initiatives/afterclass-stage/night-run|夜跑总控]]。按 [[ai/initiatives/afterclass-stage/design|精简版契约]] 施工。旧路径只供核对或退出，不补齐旧能力。

## 6. 验收标准

两档桌面宽度各留首屏。三人双牌、长地点名下 Click 可见，左右独立滚动，正常返回。

## 7. 工作项

- [x] 核对第二节的真实消费者与影响范围。
- [ ] 用现有 GameplayB 页面与区域宿主挂载 1004 的唯一视图。移除主路径旧工作区切换与重复标题，保留滚动、焦点和导航许可。
- [ ] 两档桌面宽度各留首屏。三人双牌、长地点名下 Click 可见，左右独立滚动，正常返回。

## 8. 施工记录

正式运行时与实际页面已接线；实现、已跑与未跑的验证见本组 verification.md。真实宽屏浏览器证据不能用自动化结果替代。
