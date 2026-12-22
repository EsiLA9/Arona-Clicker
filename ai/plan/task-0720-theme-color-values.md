# Task 0720 · 建立颜色值、色板与运算契约

状态：待验收

## 1. 任务目标与范围

让同一个色值可供配色、图层合成和 DOM 输出复用。作者只需提供颜色字面量。

归属 [[ai/initiatives/theme-foundation/README|Theme I · 颜色本体与缺色回退]]。开工前读该组接口定义和 [[ai/initiatives/theme-switch/README|允许共享及禁止依赖清单]]。

## 2. 当前实现

src/engine/core/color.ts 提供 Rgba、Hsl、parseColor、mixLinear 和 compositeLayer。src/ui/presentation/theme-palette.ts 生成的 color-mix() 已超出 parseColor 的能力。src/data-services/contracts/color.ts 的 ColorGroupSlot 保留 role，ColorSystem.paletteOfGroup 则只取颜色数组。

把 theme-next.ts 的 read、fromLab、mix 和 resolvePalette 分成数值运算与声明解析。现有 read 复用 CSS 解析，next-surface.ts 的 withGroup 以数组位置构造 ID。

## 3. 目标设计

提供 parseLiteral、fromLch、toLch、mixPerceptual、distance、over、serialize 与 resolveSlots。声明入口只收 HEX6/8，旧格式由边界转换。所有数值入口检查有限性与范围，失败返回带字段路径的 Issue。非预乘 sRGB 只在持久化量化，插值明确 alpha 规则。无彩色色相为空，出域固定 L、h 降 C。

存储边界为带版本的 PaletteSpecV2 {version:2, entries:Slot[]}，声明 ID 由作者工具在创建成员时生成，重命名与排序不得改 ID。临时旧槽引用只在本快照有效，保存前分配正式 ID 并重写同批引用。禁止将 #00000000 当作缺值。输入、输出和错误使用判别联合，失败不返回伪造的默认色。

## 4. 施工方案

槽表按声明 ID 建索引，重复 ID 不得任取一个。对悬空、禁用、环路返回完整引用链。旧无 ID 数据首次进入工作副本分配身份，移动不变、复制新建，保存重开不变。未保存旧包的临时标识不得作为跨版本引用。禁止用下标拼接永久 ID。

## 5. 依赖与施工边界

无前置。0729、0731 接续实际持久化。 保留 Legacy 对照。实现不可用时提供可定位的失败结果，不得调用旧求值作为 Next 的兜底。

## 6. 验收标准

给出独立数值向量覆盖 NaN、无穷、透明、纯蓝、越界、混色端点和对称距离。检查半透明红盖蓝的通道与 alpha，连续运算不提前舍入。交换两槽、删除被引项、构造 A→B→A，分别断言值、引用链与旁路有效项。

用黑白、灰、纯蓝、黄、半透明和越界目标色验证。HEX 往返每通道误差至多一个 8 位单位，黑白对比度 21，透明层保持底色。非法文本、NaN、重复成员 ID 均有诊断，移动色板项不破坏引用。

相关回归统一用 `npm test`。记录首个失败用例、修复后结果、真实入口和剩余依赖。临时日志与截图归入 `.test-artifacts/`。涉及界面的项目附真实浏览器证据。

## 7. 工作项

- [x] 值与引用分离
- [x] 转换、合成与误差回归
- [x] 按第 6 节逐项提交实测结果与失败路径证据

## 8. 施工记录

以下保留 31bdf0fa 旧原型的施工记录，用于复现返工前的问题。本轮候选的结果与边界见后文。

523de452 · 新增 theme-next.ts，复用既有 RGBA 数学，增加 OKLab、色域映射、颜色距离、插值及按 ID 查询。next.test.ts 覆盖往返、透明度、重复 ID 与重排。旧包无独立成员 ID，运行时按槽生成的 ID 仅在当前声明内有效。 验证范围及复测入口见 [[ai/plan/task-0732-theme-manual-proof]]。

2026-12-22 · 云端接力：独立实现 src/engine/theme-next/types.ts、color.ts、slots.ts。声明只接 HEX6/8；有限数范围校验和字段路径诊断，OKLab/OKLCH 转换保留非预乘 alpha，越界沿固定明度、色相降低色度。合成与对比复用旧 core/color 的纯数学，不读取旧主题求值。重复 ID 整项无效；引用环、悬空、禁用返回完整链。color.test.ts 4 项覆盖透明、数值和色板边界。正式持久 ID、旧声明导入及重开验证由 0729/0731 补齐。

定向验证：`npm test -- tests/engine/theme-next/color.test.ts tests/engine/theme-next/scheme.test.ts tests/engine/theme-next/foreground.test.ts --maxWorkers=1 --reporter=verbose`，3 套件、11/11 通过。此记录是独立计算层证据，不能替代实际界面、持久化及 0734 独立性验收。

2026-12-23 · 持久化补齐：ThemeDef、ColorGroupDef、UserThemeDraft 采用 paletteV2（具稳定 UUID 的 Slot 和 literal/slot 判别联合）及 roleColors。主题内容编辑会话打开旧定义时仅为草稿分配 ID；移动重排不变、复制新 ID，删除被引用色槽时明确拒绝保存。成功保存只写 V2 输入与引用；原列表删除（ColorGroup 的必填 slots 容器保留空数组），Legacy 对照按需读取字面值投影，不回写求值。玩家主题的旧位置式控件投影只存在于草稿内，正式保存清除旧数组。生成 Schema 来自真实输入类型，未手改。

实际 PackManager 编辑包保存、快照 JSON 重开、临时 ID 与正式 ID 分界、复制/移动、悬空引用拒绝、Next 组命名空间和玩家 Global 存档重开均受测试覆盖。早期测试因导入 checked 的模块错误失败，修正后用户/Schema/色槽三个套件 20 项通过。随后加真实 ZIP 验收时因测试包缺 order.colorGroups 首次失败，补齐清单后 palette-document.test.ts 3/3 通过，缺 slot.id 的 ZIP 精确定位 /colorGroups/0/paletteV2/entries/0/color/id。npm run check:schema 通过（48 根/1219 节点）。完整实际界面与人工对照仍归 0731、0734、0732。


本轮验收线索（待人工查看，不代表同意退役 Legacy）：真实作者/玩家编辑、工作包保存重开、插入/移动/复制后原引用仍定位同一个槽；旧色板读取时未写回原文件。测试含 8 位透明、无效十六进制、丢失/重复/停用引用及真实 ZIP Schema 拒绝。详见 palette-document、color 回归及内容矩阵。
