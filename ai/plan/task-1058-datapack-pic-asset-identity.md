# Task 1058 · 统一图片身份、资产与使用部位

状态：待验收

## 1. 建设目标与范围

图片声明 Pic 的 ID、源文件路径（或明确 URL）、实体使用部位是三件事；不同角色的 Pic 可指同一份字节。

## 2. 当前实现

基线 209003f2。依据正式源码、实际 base@1.0.3 产物及 Datapack 审查（2026-12-28），以当前源码核实为准。

## 3. 目标设计

检查 PicDef、ImageStore、PicService、声明校验、UI 素材解析；新增需要的实体直接图片字段，保留 Theme 图层局部配置，理清原始资源与运行时 URL 的生命周期。

## 4. 施工方案

从声明、引用校验、写入、运行解析到真实消费者统一；Item、Spot、Area、Enhancement、Gear、Variant、Story、Gameplay B、Theme 等路线按现有数据与实际用途迁移；旧纯内联 URL 仅保留有独立产品意义的输入。无图使用固定后备，不能把无效 Pic ID 当 URL。

## 5. 依赖与施工边界

依赖：无。保留单 main 工作树、不推送、不修改用户存档；不将运行期聚合强制文件化；不维护无价值历史兼容。

## 6. 验收标准

未引用或缺失图片不引发全局 DOM 刷新；统一接口能定位同字节多身份；无图仍可玩；导入资产与跨包 Pic 引用严格校验；生成 Schema；真实页面抽样。

## 7. 检查点

- [x] 实际消费者迁移
- [x] 针对性验证
- [x] 回写结果与待人工验收事项

## 8. 施工记录

2026-12-28：负责人正式授权开始。基线 209003f2，工作树干净；用户要求单一图像资源管理及独立实体设计。

本轮实施：独立 Pic 身份与实际字节资源沿 PicService/ImageStore 共享；未登记的 ID、缺失的包内路径及非法 URL 不会变成浏览器的回退路径。Theme/Story/Variant 既有明确 URL 用途保留，file: 不是浏览器可用图片来源；正式采用仍要求固定资产（包内字节、冻结 data:image、受控本地 src/data）。新增 Area.coverPicId 与 Spot/Enhancement/Item/Gear.iconPicId，覆盖 Next Area、Map detail、库存、商店、抽卡、培养装备和旧装备卡；Theme 的显式视觉层及清空优先，未声明图片时保留原有 SVG/符号。Variant.avatar、地图节点、剧情及组件图片仍使用原有真实身份。工作稿图片从当前 workingPackSource 读取，按不可变 asset file 对象复用字节转换；普通文本编辑不会反复转换全部图片。高级实体工作台可新增、清除、保存可选图像字段，Schema/引用关系/NEO Navi 同步，旧 Codex 提供字段说明。

验证：tsc --noEmit、check:schema、check:architecture、check:development-packs 均通过。最初 16 个定向文件 15/16、84/85 通过，唯一失败为旧虚构 PicId fixture；修正真实身份和保留非法 URL 诊断后又运行 7 个文件、36/36 通过，覆盖 Pic 多身份共享/撤销、作者工作文件真实图像、简单业务图片、实际 workbench 字段、低层 surface 和 Navi。未更改 Base 样图内容、Theme 所有权/文件布局，不引入新服务或复杂缓存。回归资产 gate 报告四个原有 ignored/untracked 测试，保留历史工作树材料不改；新增本任务 Pic 回归测试已加入 allowlist。综合浏览器体验及独立验收留给 1062。

补充：最后旧装备卡接入后，Gameplay B 页面与角色 facts 两个文件共 9/9 测试通过；tsc/check:schema 再次通过。

1062 联合验收：补齐实际 IAS Area/Spot 的图像选择器，以及内置 Bundle 正式生成作者副本时的本地原图读取。真实 Chrome 证实新副本含 Hoshino 原图资产，两 Pic 解码同一 914×1125 图像；新增资产别名一次读与原字节往返测试通过。详见本 Initiative 的 result.md。
