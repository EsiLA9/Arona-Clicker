# Task 0748 · 分离宿主意图、逻辑关系和真实背衬

状态：待验收

## 1. 任务目标与范围

归属 [[ai/initiatives/theme-ownership/README|Theme VII · 控件视觉所有权与 CSS 边界]]。让模板决定潜在绘制能力，让每个显示实例保留独立的逻辑、真实背衬及样式关系。结构包装可传递声明和策略，无须外观配置。

## 2. 当前实现

src/ui/components/shared/workspace-frame.ts 已有 WorkspaceSurface，none 只反映在内部 slot 和外框几何选择。src/ui/presentation/next-consumer-bindings.ts 的 markedPlacement、templateCapabilities、selectSurface 和 resolveHost 仍按名称、标准渲染器或后代猜测。next-control-relations.ts 已能拒绝坏显式引用，但隐式三边共用最近登记祖先。

## 3. 目标设计

在 UI 模板侧建立小型、只读、两路共用的意图定义。复用既有 SurfaceKey、PaintPart、Capabilities 与可信模板标识。示意如下，名称可随现有类型调整。

```ts
type HostIntent =
  | { role: 'structure' }
  | { role: 'content', part: 'body' | 'muted' | 'icon' | 'native' }
  | { role: 'surface', template: TemplateId }
type TemplatePaint = {
  parts: readonly PaintPart[]
  geometry: readonly ('radius' | 'backgroundSkew')[]
  baseRole?: Role
  backing: 'transparent' | 'composite' | 'unknown'
}
```

注册默认能力按模板复用，实例只传差异。无标记普通 DOM 不登记，需传导的未知宿主默认 structure。禁止用 id 后缀、BUTTON 标签、容器名称或查到任意后代 edge 授权。模板能画的上限与有效策略取交，take、own、reentry 继续执行 0746 校验。纯传导点保留策略链而不领取部件。显式要求不存在的自绘实现须带实例和路径报告；历史无目标的普通视觉声明保留原文并诊断为未消费。不可因写了颜色、层或几何自动升级角色。

placementEdges 分别计算逻辑归属、背衬提供者和实际 CSS 路径。原始 DOM 父、最近有意义的逻辑宿主、最近产生真实样本者和最近提供变量者可不同。默认包装不引入组、不截断来源。显式逻辑锚点和组边界仍传 self/group/subtree。纯结构无像素时背衬穿透，固定遮罩、自绘图像和未知底要保留采样责任。物理样式边只能反映实际路径，移除无人使用的虚拟覆盖或把显式 styleParent 限为可验证的实际提供点断言。暂存 portal 使用预定挂载位置，提交时校验。

## 4. 施工方案

先在 renderUIHost、renderWorkspaceColumn 与受信任 placement 入口传递意图，保持布局 DOM 键稳定。再将实体归属、组边界和背景选择从 nearest 共用逻辑分离，统一全量和增量入口。模板清单注明 scope 提供点和专用自绘点，它们与三个角色正交。

## 5. 依赖与施工边界

依赖 0747。不得把 UI DOM 引用送入引擎、增加公开属性字典或建立六套索引系统。保留 BindingIssue、显式缺失与未指定的区别、同栏唯一重连及跨视图拒绝。

## 6. 验收标准

单测同名不同意图、未标记包装、增加三层登记包装、独立预览及跨组重挂。构造 opener、画布、实际 CSS 容器三者完全不同的有效例，逐个断言完整实例键。分别拒绝坏显式父、冲突、三种环、错误样式提供点、重复部件和跨文档引用，失败前 writer 调用为零。

## 7. 工作项

- [x] 接通两路共用模板意图和实例差异
- [x] 分别解析逻辑、真实背衬与物理变量路径
- [x] 验证包装不改变来源与显式错误受控拒绝

## 8. 施工记录

`host-visual-intent.ts` 定义产品准许的有限模板；未指定只作结构。`placementEdges` 分别求声明来源、物理背衬、CSS 提供点，并验证跨文档、循环、重复部件。独立预览、浮窗与实际物理插入点各走自己的边。`host-visual-intent-0748.test.ts` 与 `next-control-relationships-0746.test.ts` 覆盖同名不同意图、穿透包装、已知与未知底、错误边；不会从宿主名或 computed style 推断绘制权。


### 签准补充

分别表达实例意图、可画部件和真实背衬：普通透明包装穿透；带固定底色的结构由可信模板给出样本；图片/自绘走专用样本或 unknown；有权限但当前透明的表面用实际合成结果。不在生产用 computed style 反推。普通 div 不登记；复用 WorkspaceSurface 等有限预设，避免每个调用者手填布尔权限和新包协议。
