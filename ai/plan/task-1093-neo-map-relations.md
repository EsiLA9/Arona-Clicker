# Task 1093 · 用 NEO 关系行替换节点展开列表并统一定位

状态：待验收

[[ai/initiatives/neo-map-inspector/README|NEO 地图右栏规整与节点 CRUD 规划]]

## 1. 目标与前置

1092 后。将节点关系变为单一选择列表，替代每行展开。

## 2. 当前实现

mapInspectorColumn 以数组下标绑定 data-map-select、data-map-target，维护 details、toggle 和 memory.expanded。neo-area-map.ts 负责镜头、选择与实例记忆。

## 3. 目标设计

沿用 story-editor/neo-relations.ts 的 renderNeoRelationRow 外观和行为。若依赖 StoryEditorState，抽出最小共享行并回接 Story。行只给名称和必要目标，局部定位与外部引用分开。列表按声明顺序，派生补位不入列。

## 4. 施工与迁移

用实例、文档版本、地图及局部 ID 定位。中栏点节点和列表选中进入同一上下文；视野外仅平移，空白取消。先把现有详情移到唯一选中区，1094 更换字段。清退 details、expanded、按索引跳转与 map-relation 等失效规则。

## 5. 边界

程序联动不覆盖手动页签偏好。复用原返回和滚动恢复。无坐标允许检查，重复 ID 禁止误定位，缺引用不可跳转。

## 6. 验收标准

重排后点击仍到正确对象。两图同 ID、同实体多节点、长列表、空图、无效坐标、切换版本及引用往返均验证。切换不重建 SVG 或重置倍率。

## 7. 工作项

- [x] 复用关系行
- [x] 统一选择与返回
- [x] 清退展开记忆和专用样式

## 8. 施工记录

局部 ID 定位与独立异常检查已接通；列表、画布选择与返回互通，保留镜头和 SVG。 证据及遗留验证项见 [[ai/initiatives/neo-map-inspector/acceptance|本轮验收记录]]。

## 补充裁定

重复局部 ID 各条仍可只读检查；临时声明位置不参与持久选择、画布定位或写入。
