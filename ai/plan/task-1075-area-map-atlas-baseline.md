# Task 1075 · 核对星图基线与入口授权链

状态：暂缓

[[ai/initiatives/area-map-atlas/README|AreaMap 渲染增强与世界星图合流]]

## 1. 目标与范围

冻结合流前的画面与行为，区分现有父图回望和新增目标子图预览。

## 2. 当前实现

src/ui/components/navigation/selector-graph.ts 的 graphTargetsForEntity 从 getActiveGraphCapabilitySources 取来源，按 mountEntityId、图定义与目标节点过滤，按 graphId 和 nodeId 去重。现有 graphPortal 控制进图后显示来源图。

## 3. 目标设计

以 src/arona-clicker/content/progression/enhancements.ts 的全能基建为真实样例。记录 base:enhancement:foundation 授权 base:graph:foundation，落点 init:base:init:millennium。区分当前入口、授权来源实例、目标落点三种身份。

## 4. 施工与迁移

复核 1069–1074 实交工作树。追踪根图、子图、购买更新、返回、主题及过渡调用。固定宽屏尺寸、主题和倍率，记录夏莱地图、星图正负零高度、五种状态、足点、标签与现有父图回望；新增预览单独列为预期差异。

## 5. 依赖与边界

先取证再改绘制。复用 tests/ui/controller/lobby-selector-mount.test.ts、tests/ui/theme/next-selector-paint.test.ts 与 tests/ui/workspace/next-area-page-integration.test.ts。

## 6. 验收标准

给出未购买、已购买、授权失效的可复现步骤与目标集合。补充重复来源、多目标、目标缺失夹具。确认未开启新参数时原图没有目标缩影。

## 7. 工作项

- [ ] 记录三端调用与视觉基线
- [ ] 核实授权及双向映射
- [ ] 补齐差异与回归断言

附注　记录旧坐标仅供对照，允许调整星图图内布局。

## 8. 施工记录

已复核 NEXT、NEO 共用画布和 Selector 独立入口。全能基建未生效时目标为空，生效后指向 base:graph:foundation / init:base:init:millennium，最后来源撤销后为空。lobby-selector-mount 覆盖重复来源、多目标、缺图与缺落点。旧 portal 是历史回望。旧星图五态宽屏取证、实际购买和撤权仍待核对。

本阶段停在千禧年可见检查点。等待统一 Map 与节点模型的 Task 修订，暂不推进星图接线。
