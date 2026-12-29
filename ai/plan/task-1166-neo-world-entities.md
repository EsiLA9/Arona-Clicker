# Task 1166 · 整合强化的挂载、效果与附加功能

状态：待负责人手工验收

## 1. 任务目标与范围

在已有强化页统一编辑价格、归属目标与效果，并能从强化返回对应区域或地点。

## 2. 当前实现

src/data-services/contracts/enhancement.ts 的 attachment 具有 area、spot、global 分支。src/ui/workspace/entity-workbench.ts 调用 unified-affector-editor.ts 的 renderUnifiedAffectorEditor 和 bindUnifiedAffectorEditor，authoringEffectFields 已覆盖强化。

## 3. 目标设计

中栏直接嵌入既有效果编辑器，保留 effects、affectors、affectorBundles 的分组条件与写入。追加功能使用 1162 摘要。右栏编辑名称、说明、图标、主题引用、price、autoApply、maxStacks、irreversible 及挂载。

## 4. 施工方案

切换分支只显示对应目标选择器，完整合法后一次替换 attachment，取消保留原分支。global 无目标，缺省按实际契约保留。效果字段只绑定一次，移除 NEO 内重复输入。addsFunctionalities 与挂载分别展示，不从挂载生成有效功能名单。

## 5. 依赖与施工边界

依赖 1162。与 1165 共用功能摘要；保留物品等其他效果编辑器消费者。 遵循 [[ai/initiatives/neo-world-entities/README|专题设计]] 的版本、复用与数据保留约定。

## 6. 验收标准

在临时稿中区域→地点→全局逐次保存，旧端反查消失且没有残留目标键。取消和缺失目标不破坏原值。改价格保留效果，改一条条件组不动其余字段。物品效果编辑仍可用。

## 7. 工作项

- [x] 整合原效果编辑和挂载选择
- [x] 验证三分支与旧消费者

## 8. 施工记录

NEO 强化沿用原实体草稿、保存队列与统一 Affector 控件，不新建作者文件。自身效果和明确追加的功能在中栏，右栏编辑属性、费用及挂载；不由当前运行中是否已购买来推算作用对象。变更挂载先选定合法目标，提交时再核对作者来源，一次换掉分支和对象；取消只关闭选择器。

隔离 Edge：从原 Spot 改选 Area 后取消，原挂载和修订原样；确认 Area 后可沿关系来回。再改为 Spot，旧 Area 反查消失。最后先取消、再确认 global，原 Spot 反查消失，挂载恰为 `{kind:"global"}`。费用 200→223 时其余字段不动；通过原效果编辑器将首个 modifier 1.35→1.48，其余两项及所有无关字段深等。基线/试行页没有价格或效果写入口，重开 r5 读回原工作文件，正式游戏状态不变、无页面异常。证据 `.test-artifacts/task1166-browser-result.json`。
