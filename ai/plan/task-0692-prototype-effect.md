# Task 0692 · 组件原型 · 效果动作、参数与执行顺序

状态：待处理

## 1. 任务目标与范围

归属 [高级编辑器可复用组件原型](../initiatives/authoring-components/README.md)。交给 Dot 的 Astra 6.2，一次仅处理本编号。作者按“做什么、对谁、多少、先后顺序”组织效果。交付动作选择、参数行、效果列表、受限动作与只读摘要。

只在 `ai/initiatives/authoring-components/` 下制作独立浏览器原型和说明，回填本 Task 工作记录。界面范围为中栏、右栏正文及字段打开的局部浮层。禁止改产品源码、左栏、各栏顶部、全局布局、正式视觉规范和其他任务。原型使用可重置的本地样本，不读写玩家或作者资料。

## 2. 当前实现

查 src/engine/types/expression.ts 的 EffectOp 和 Effect，src/ui/workspace/working-list-controls.ts 的 effectReferences、numericEffectOps 和原文输入，runtime-editor/dsl-editors.ts 的 EFFECT_OP_LABELS，data-services/authoring/content-policy-dsl.ts 的 validateEffectList。对照 items.useEffects、triggerDefs.effects 和 shops.entries[].onPurchase 的实际限制。

## 3. 目标设计

用“增加 20 信用点”“将信用点设为 20”“给予 1 件物品”区分累加、覆盖和发放。动作先按作者目的分类，再显示该动作所需目标、参数和可选项。顺序列表显示动词、对象、数值和警告。已有引用、数值表达式、条件与列表只在合同允许时接入，不能给每个效果附加独立条件。复杂参数保留专用入口，不把结构原文设成默认填写步骤。

## 4. 原型制作与交付

为物品使用与触发器共用同一动作行；再给出购买后允许动作子集的对照。核实一个真实限制及依据，不能确认的动作不要承诺可用。切换动作时展示将丢弃的目标或参数，取消不变。动作重排后重新生成执行顺序摘要。保留原始未知动作，禁止模拟器执行游戏副作用。

交付 `gallery/effect.html` 与 `gallery/effect.md`，更新样册入口，复用同一套本地样式和脚本。说明写清示例数据、组成部件、负责状态的对象、输入和确认／取消结果、复用与专用边界、实际操作步骤及尚未验证项。所有演示从入口可达，关键动作要真实改变样本状态，不接受只有截图、文字说明或无响应按钮的交付。

## 5. 依赖与边界

接 0688–0691。条件由外部触发规则持有，表达式按操作类型开放。Operation 专用效果与通用 Effect 不可强行合并。

按 frontend-design 和仓库 Authoring 视觉约定设计。每个圆角矩形四角等半径。承接实际已有原型，不要求上一份已通过人工验收。若依赖缺失，先完成可独立部分并明确缺口，不代做其他 Task。

## 6. 验收标准

把设置余额与增加余额互换顺序，读者能从摘要辨别差异。改为发放物品时旧资源目标不能沿用。购买限制、缺少对象、未知效果、只读历史各能复现。无任何实际发放。

用宽屏浏览器实操并记录结果，区分原型模拟、产品现状和未验事项。按 [交接约定](../initiatives/authoring-components/README.md) 自查，交付后停在本编号，不自动开始下一份。

## 7. 工作项

- [ ] 动作与参数矩阵
- [ ] 列表次序和变更确认
- [ ] 受限场景验证

## 8. 工作记录

待施工。
