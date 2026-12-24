# Task 0788 · 实现 AreaHero、地点导航与通讯录入口

状态：待验收

## 1. 任务目标与范围

让左栏成为可交互的区域入口。

## 2. 当前实现

对照原型 main.ts 的 hero、heroWrap、corner 和正式 area-navigation.ts。controller/controller-actions-inventory.ts 绑定 data-area-workspace-open 和 data-area，workspace/area-map-controller.ts 也查询主图。

## 3. 目标设计

主图铺满左栏上段，名称、方向 SVG 与遮罩叠在图上。下方地点列表无缝拼接，只有最外层统一圆角。右上通讯录角钮独立命中，不嵌套 button。当前地点明确选中，锁定项沿用真实原因。

## 4. 施工方案

点击主图走原区域概览门控。通讯录先走正式 contacts 旧页。切地点经已有旅行命令与回执，成功后同步更新三栏，失败保留原地；核查旧选择器不会重复绑定。

## 5. 依赖与施工边界

依赖 0787。可省略附近学生、待办和未读角标，禁止编造。

## 6. 验收标准

点击通讯录不触发详情，返回后仍在原区。锁定、剧情占用、快速连点不会重复旅行。普通 tick 不更换主图和按钮节点。

## 7. 工作项

- [x] 落实拼接与独立点击
- [x] 验证旅行与回退

## 8. 施工记录

- 左栏上图与列表一体，通讯录独立角按钮，主图、地点行与地图均走原入口。这些按钮不重新定义游戏的旅行、剧情及通讯录行为；当前地标识、不可达与前置原因来自正式查询。路线英文枚举转换为自然中文。
- tests/ui/workspace/next-area-page-integration.test.ts 真实 Controller 验证锁定不派发、旧位置按钮重复点击只提交一次、主厅/资料室/天台实际移动与区域隔离、普通 tick 保留根和 Hero。Chrome 真实通讯录 Legacy 往返和地图前往资料室、左栏回主厅均通过。
