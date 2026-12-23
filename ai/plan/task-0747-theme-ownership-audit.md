# Task 0747 · 固化双管线宿主清单与越权绘制反例

状态：待处理

## 1. 任务目标与范围

归属 [[ai/initiatives/theme-ownership/README|Theme VII · 控件视觉所有权与 CSS 边界]]。先用实机反例锁定两条管线的绘制边界，不改生产行为。给后续任务提供同一节点从声明、模板意图到实际像素的比较基准。

## 2. 当前实现

基线 90be3f43。scripts/browser/theme-scope-proof.mjs 能建立真实设施与弹窗，theme-control-proof.mjs 已有 CSSOM、像素和清理检查。NextThemeSession.receipt 只返回有 writer 计划的节点，Legacy 没有同构计划。仅按 data-next-surface 枚举会漏掉普通包装、未授权 CSS 和释放后的残留。

## 3. 目标设计

按页面模板维护可执行的预期清单，至少包含入口、业务键、模板角色、来源与分组、允许部件、产品固定外观、禁止字段、实际目标及判定依据。逐一列出 UI_HOST_REGISTRY.all() 与运行时额外宿主，未挂载项标为待覆盖；静态目录 parent 只作目录线索。把 CSS 中的公共布局、固定模板视觉、Legacy 专属、Next 专属和无消费者候选分开。不得据字符串相似直接删除规则。

在现有浏览器入口新增独立场景，使用真实运行实例。输出按 viewId、业务键、实例、部件、阶段关联的 JSON。记录声明 owner/path/revision、当前角色、父关系完整键、策略来源、样本、计划摘要或无计划原因、内联属性及优先级、匹配选择器与源文件、实际变量提供点、规则块与引用数、伪元素和装饰子树。Legacy 沿真实变量、renderHostDecoration 和组件 CSS 取证，不伪造 Next 计划。测试端可使用 CDP CSS 域及 computed style，生产解算不得读取这些结果。

在 Legacy、Next 首挂、同窗切换、撤销、销毁前后采集。记录 background 的颜色和图像、边框四边与四角、阴影、opacity 祖先链、混合、滤镜、裁剪、定位、变换、层叠、padding、盒尺寸、滚动及点击命中。合并 MutationObserver、CSSOM 增删改日志、截图实心采样。等待两帧和实际过渡结束。

## 4. 施工方案

先用 enterOffice 进入办公室，记录真实旁白、页签、设施和顶栏。调用 renderWorkspaceColumn 构造同名 rightPanel.spot 的 panel 和 none，稳定不同实例键，放在有尺寸、有色背衬的测试容器中。对照 button 外普通 div 和仅登记 shell 的 div，为按钮预置 sticky、包装预置业务底色。再跑选择页、设施招募、编辑器独立预览及一处延迟 CSS 场景。

## 5. 依赖与施工边界

仅新增受版本管理的测试入口、测试夹具和简要现状清单。基线失败断言可通过独立复现模式保存，正常门禁不能以接受错误输出为长期目标。不得依赖 .test-artifacts 内临时脚本。

## 6. 验收标准

基线必须检出 none 的 @stack、业务底色清空、sticky 改写及旁白默认底板。正确区别选择页空输出、页签预期分隔、表面透明但背景子层实际绘制、无规则但有静态 CSS。加入伪元素有图、父级淡化和故意泄漏租约三个负对照，任何一项未被检测即失败。

## 7. 工作项

- [ ] 固化两路模板与视觉目标清单
- [ ] 提交可从干净检出运行的浏览器审计与四项基线反例
- [ ] 验证像素、层叠、资源负对照并记录复现命令

## 8. 施工记录

待施工。
