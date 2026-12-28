# Task 1061 · 收束主题与表现数据权威来源

状态：待验收

## 1. 建设目标与范围

Base 生成 withDefaultPresentation 复制 theme/name/description，多个消费者可能选择不同默认。

## 2. 当前实现

基线 209003f2。依据正式源码、实际 base@1.0.3 产物及 Datapack 审查（2026-12-28），以当前源码核实为准。

## 3. 目标设计

完整 Theme 为可复用静态定义；可获得 ThemeDesign 和 ColorEquipment 仍拥有玩家选择身份，不混作共享 Theme 定义；纯图不必用 Theme；Theme 内部图层内联。默认表现仅存真正差分；不将运行时选中的主题或默认派生数据写入作者文件。

## 4. 施工方案

按实际 Registry、Schema、作者编辑、引用索引、Next 局部主题与用户装配机制迁移，确保持有、选择、覆盖、缺省/none 语义。Base 去重且保持原视觉行为；引用可用性明确检查。

## 5. 依赖与施工边界

依赖：1058、1060。保留单 main 工作树、不推送、不修改用户存档；不将运行期聚合强制文件化；不维护无价值历史兼容。

## 6. 验收标准

采用成功/失败、跨包共享 Theme、默认差分与颜色装备、作者保存重新打开、真实 Next 页和主题切换回归。

## 7. 检查点

- [x] 实际消费者迁移
- [x] 针对性验证
- [x] 回写结果与待人工验收事项

## 8. 施工记录

2026-12-28：负责人正式授权开始。基线 209003f2，工作树干净；用户要求单一图像资源管理及独立实体设计。

1061 施工完成，基于 85bfd620。新增 themes 独立作者声明（ThemeDeclaration.id + theme），明确 themeId 引用；一次有效 Registry 安装负责解析，不更改原始作者行。默认与玩家差分仍由 EntityPresentationService 选择，Next 根层/区域与角色局部和 Legacy 读取同一作者主题，sceneOnly 只读作者默认，玩家装配 ThemeDesign/ColorEquipment 仍各自持有身份。作者主题源码集中在 base-themes.ts，原 Init Theme 工厂迁入而不是扩写重复配置；World/Variant/Shop 明确写 themeRef/themeId，不在 export 猜 ID。合法局部 ThemeDef、ThemeDesign 专属 theme 仍可内联，图层留原 Theme 归属。

Schema、清单顺序、分文件、运行目录、引用索引、NEO 实体工作台主题选择与空 Theme 创建（实际 createWorkingDefinitionFile），以及现有 Story Theme 编辑会话接入。跨包主题必须在当前包可见依赖图内；完整 ID 的有效声明在 Registry 按应用顺序重解析，Next 字段来源保留实际 Theme 所有者 Mod+version+ID。嵌套表现覆盖允许 themeId，引用与完整 inline 不得同时声明。作者主题会话写实际 themes 文件，不对多个引用者回写展开值；其他 Mod 主题不可从当前包默默克隆或跨所有者修改。

独立复审比对 85bfd620 → 本次 Base：还原 themeId 的引用并仅忽略完全重复的旧 presentation.default（Variant 用 displayName||name），354 原实体、各表顺序与非数组配置全部等价，83 个默认重复清退、17 新主题身份，issues=[]。Base 发行 377 个文件（371 声明 + 2 配置 + manifest + 3 images）。Base Windows 目录替换遇到 EPERM，未杀用户服务、未放宽发布保护；通过真实 exporter 生成独立 staging，检查原 Git 清洁/第二轮与前次完整产物字节一致，无未知路径、无删除，逐项同步并复核标准 --check。Bundle 重新由正式生成器写出。

验证：tsc、Schema、Base/Bundle --check、development-packs --check 全通过。Architecture boundary check 通过（原有 review-only notices）。Theme 重点 7 suites 24/24；添加空 Theme 创建回归后综合跑 24/25，唯一失败是测试未按 1060 完整 ID 编码的路径断言；修正为 visual/themes/themeproof%3Atheme%3Ashared.json 后同作者文件套件独立复跑 7/7。实际浏览器操作与整轮联合验收留 1062；本阶段不提前关闭 Task、不推送、不触碰用户存档。

1062 联合验收：将一切 Theme/Pic 新字段补到实际 IAS 业务编辑器，不止通用实体表单。真实 Chrome 打开独立 Theme 保存 r1，只改变目标主题文件；Area 仍指向主题，运行 Theme JSON 原封不变。三版本实际只读/可编辑切换通过。保留现有通用 Theme 编辑及专用主题内容服务，未另建美术编辑框架。详见 result.md。
