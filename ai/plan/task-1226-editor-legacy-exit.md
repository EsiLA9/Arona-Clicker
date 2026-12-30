# Task 1226 · 清退失效样式与旧资源加载

状态：待处理

## 1. 任务目标与范围

按实用选择器与加载责任清退旧视觉。公共 NEO 基础样式由公共入口提供，领域专属样式随页面加载，保留主题变量与滚动行为。

## 2. 当前实现与调查入口

ui/utilities/surface-styles.ts、css/story-editor.css、runtime-editor.css、editor-shared.css、editor-workspace.css 与 game.css。 从当前工作树核实直接消费者、既有测试和已落地变更，UI 路径相对 src/ui。

## 3. 目标设计与施工方案

检查动态类、弹层挂载、全局继承、动画及懒加载。先搬仍使用的规则并逐页比较，再删除失效规则和无用导入。跨顺序冷开 IAS、Entry、地图和包管理。

记录实施前后真实调用路径与仍保留的职责。已有成果可直接核验证据并补缺，不重复建设。遵循 [[ai/initiatives/editor-legacy-exit/README|专题边界]]。

## 4. 依赖与施工边界

前置与协作要求为1225。保留现有工作稿与其他施工差异。以[[ai/initiatives/editor-capabilities/layers|分层与工具组合]]与[[ai/initiatives/editor-capabilities/member-inventory|成员及工具底表]]确定范围。无旧 UI、旧格式或旧偏好兼容义务。

## 5. 验收标准

同主题同栏宽对照无闪烁、串色、滚动丢失和依赖访问顺序。NEXT、剧情播放及恢复弹层无样式回归，禁止凭文件名或搜索计数整文件删除。

## 6. 工作项

- [ ] 清退失效样式与旧资源加载，核对实际入口及受影响消费者
- [ ] 完成上述正反例验证，登记证据、偏差和未覆盖项

## 7. 施工记录

待施工。
