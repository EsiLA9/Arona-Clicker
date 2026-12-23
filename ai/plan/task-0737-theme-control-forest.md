# Task 0737 · 统一控件实例、分组与表面父子关系

状态：待验收

## 1. 任务目标与范围

归属 [[ai/initiatives/theme-controls/README|Theme VI · 控件树、主题传播与 CSS 绘制]]。在一个会话中建立唯一的控件实例登记，解决栏目、内层 slot、实体卡片和浮层各自推断父级造成的分歧。

## 2. 当前实现

src/ui/controller/next-theme-session.ts 的 prepare 按选择器收集栏目、选择页和弹窗。src/ui/presentation/next-consumer-bindings.ts 的 collectNextConsumerPlans 再从祖先找表面。src/ui/components/shared/workspace-frame.ts 的 renderWorkspaceColumn 同时输出外壳和内部 slot。

## 3. 目标设计

继续以 SurfaceKey 的 viewId、hostId、instanceId 标识业务实例。会话持有以下只读关系，DOM 引用留在 UI 绑定表。

```ts
interface ControlNode {
  key: SurfaceKey
  kind: ControlKind
  themeParent?: SurfaceKey
  backingParent?: SurfaceKey
  groupRoot: SurfaceKey
  sourceIds: readonly string[]
  policy?: PaintPolicy
  renderer: 'standard' | 'selector-node' | 'custom'
  capabilitiesId: string
}
```

UI 侧以 capabilitiesId 查可信模板的能力表，登记存在的部件、仅控件可写的部件、可以接管的部件、部件绘制位置、可申请的语义输入和是否允许重新接入。每个显示实例分别登记背景绘制目标、内容目标及已有伪元素占用情况。允许共用一个宿主的原生 background 与内容，禁止把需要组效果的背景容器同时当作内容祖先。背景装饰不能被再次发现为控件。布局由工作区保留，控件视觉所有权不改变滚动与事件归属。

会话维护逻辑父、物理背衬、实际样式继承父三种关系。后者取最近能提供公共变量的物理作用域，覆盖 body 浮层及被自控子树隔开的重新接入点。记录所属 Document 和视图边界，挂在 body 的浮层也须明确属于哪个视图。

每个逻辑根、显式新组以自己为 groupRoot，其余节点继承逻辑父组。标题、图标、次字、边界作为具名部件登记到最近的所属控件。普通包装无实例。栏目外壳 rightPanel.spot 与 slot 只有一个实际表面时合并，以外壳为写入者，保留 slot 的布局与业务键。确有独立绘制才登记第二表面，显式连接背衬。保留原 rightPanel 声明对栏目底层的作用，避免背景丢失或画两次。

显式入口提供 portal 的发起者实例和真实背衬。独立预览使用独立根。每棵逻辑树和每条背衬链分别查环。合法根允许无父，未知显式父、跨会话引用、重复实例、部件双重占有拒绝整个候选，带实例路径报告，保留旧画面。

## 4. 施工方案

先收齐登记，再解析引用和反向子表，最后一次性交给 prepare。模板给出组边界、部件和稳定业务键。重复实体采用放置身份区分，禁止按数组下标、DOM 遍历先后或只用 hostId 充当身份。移除两条路径各自求父及 Map 静默覆盖。

## 5. 依赖与施工边界

依赖 0736。保持现有业务节点和事件绑定，禁止用布局类名猜组界。显示层可保留 Element 到实例的弱索引。

## 6. 验收标准

正序和逆序登记得到相同关系。双栏同一实体、嵌套按钮、重排、换滚动容器、跨 body 弹窗、发起者销毁和独立预览均有确定归属。故意制造环或重复键不发生部分写入。

## 7. 工作项

- [x] 登记绘制能力、背景与内容目标及物理样式继承关系
- [x] 统一工作区与消费者登记
- [x] 明确组、部件、弹窗及背衬关系
- [x] 覆盖乱序、重挂、重复实例和坏引用

## 8. 施工记录

本项新增 next-control-forest.ts：统一登记 SurfaceKey，显式校验逻辑父、背衬父与样式父各自的环和跨会话/未知引用，建立反向关系表与来源表。登记顺序不会改变分组或关系。模板受信任标记确定分组/能力；不让任意包字段控制 DOM。实际 UI 绑定与 NextThemeSession.prepare 在紧接本项的 0738 提交中共同切入统一入口，slot 不重复成为表面；跨 body 浮层用发起者作逻辑父，实际背景另行取画布/遮罩；独立预览和选择节点分离逻辑根。

验证：next-control-forest.test.ts 4/4（包括乱序、重挂、重复、坏引用、各关系环以及自控接纳）；next-control-scope.test.ts 的真实绑定补测覆盖栏位外壳与 slot、portal 双父。浏览器一致性等待 0744。
