# Task 0847 · 世界线概览大卡与默认背景

状态：待验收

## 1. 任务目标与范围

在正式进入前展示目标世界线的专属概览大卡。

## 2. 当前实现

SelectorPage.openInitOverview 和 components/world/init-select.ts 的 renderInitOverview 已存在。presentation/selector-theme.ts 提供 projectSelectorTheme 与 renderSelectorSceneLayer。

## 3. 目标设计

沿用 0845 的顶栏。左侧大卡按名称、介绍、游玩状态、实际可得的轮次或进度摘要、主次动作排列。未游玩时突出初次开始，有进度时突出继续。右侧保留完整背景视野。

## 4. 施工方案

从目标 initId 解析默认背景，沿用 Next 背景层、裁切与资源回退。核对选择页变体和当前游戏主题不会覆盖目标默认图。将背景和主题选取集中在现有展示投影附近，未来可接进度条件，本期不启用。图片晚到时核对页面与目标。

## 5. 依赖与施工边界

先读 [[ai/initiatives/next-atlas/README]]。接续 0846。只读取进度，不启动、不恢复、不停放。无图用公共底图，无数据不编造统计。不添加进度规则或存档字段。

## 6. 验收标准

分别查看首次、已有进度和缺图世界线。快速 A → 返回 → B，无 A 的迟到图或主题泄漏。长名称与长介绍下主动作仍可见，HUD 对齐。

## 7. 工作项

- [x] 在正式进入前展示目标世界线的专属概览大卡。
- [ ] 分别查看首次、已有进度和缺图世界线。快速 A → 返回 → B，无 A 的迟到图或主题泄漏。长名称与长介绍下主动作仍可见，HUD 对齐。

## 8. 施工记录

概览复用原 renderInitOverview 真实进度、区域与设施计数及离线报告，在同一 HUD 下左侧 40% 大卡、独立正文滚动和底部 CTA。sceneOnly 选择目标 Init 默认声明，明确排除当前玩家主题、Area 或进度变体，复用正式 NextImageReadiness 的图片准备与回执；切目标/离开即释放旧请求。

专项类型与回归：TypeScript 通过，四组共 16/16 通过。真实浏览器联合验收由 0849 统一补证。

真实 Office 首次概览和已有轮次概览仅显示 Init 的作者默认 init-atmosphere，未借用当前游戏内的景图；切到 Theme Showcase 默认 theme-showcase-atmosphere 与 glow，两者语义色与实际层集合不同，当前游戏轮次保持。默认实图或图层使用已解析 Pic 的现有 NextImageReadiness（含目标绑定、取消、timeout、dispose），未就绪以该目标合法背景降级，晚回执不能污染新目标。实拍两个概览及原图见0849。真实样本默认均为作者合法渐变，未造缺失素材；极长介绍/异常图片未追加全流程实测。
