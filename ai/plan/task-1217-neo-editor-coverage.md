# Task 1217 · 建立轻量通用实体页并试点两类声明

状态：待验收

## 1. 任务目标与范围

从零组合普通声明页。只使用明确的类型与动作，基本信息、领域页和右侧服务按需出现；不照搬 renderEntityFields。

## 2. 当前实现与调查入口

workspace/entity-workbench.ts、entity-document.ts、entity-routes.ts 与 editor-workbench.ts 的空列分支。 从当前工作树核实直接消费者、既有测试和已落地变更，UI 路径相对 src/ui。

## 3. 目标设计与施工方案

以 Item 的缺省价格和条件、Tag 的父级为样本，接入类型化输入、引用候选、清除、诊断和写回。统一普通与专用页注册、可见、打开及绑定。禁止根据 Object.keys 动态铺字段。

记录实施前后真实调用路径与仍保留的职责。已有成果可直接核验证据并补缺，不重复建设。遵循 [[ai/initiatives/neo-editor-coverage/README|专题边界]]。

## 4. 依赖与施工边界

前置与协作要求为1216。保留现有工作稿与其他施工差异。以[[ai/initiatives/editor-capabilities/layers|分层与工具组合]]与[[ai/initiatives/editor-capabilities/member-inventory|成员及工具底表]]确定范围。无旧 UI、旧格式或旧偏好兼容义务。

## 5. 验收标准

最小记录能首次设置、清除并回读，非法父级和价格被拒。历史只读；未实现类型明确禁用或暂不注册，不许空栏或回退旧版。

## 6. 工作项

- [x] 建立轻量通用实体页并试点两类声明，核对实际入口及受影响消费者
- [x] 完成上述正反例验证，登记证据、偏差和未覆盖项

## 7. 施工记录

已落地普通 neo-entity-pages + neoDocumentColumns，针对真实 Item 与 Tag 的语义字段，不套旧 renderEntityFields。工作副本测试 Item 价格0与清除、Tag 父级 Navi 选择及清除通过。还需更广真实浏览器、历史/无权与保存失败组合。

第二检查点（2026-12-30）：Item 与 Tag 工作副本定向回归、Item 实际浏览器揭示持久化及历史只读、真实同实例来源损坏恢复；试点范围转待验收，不代表全部专业页已接管。 详见 [[ai/initiatives/neo-editor-coverage/round2-handoff|续作证据]]。
