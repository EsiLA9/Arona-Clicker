# Datapack 实体文件与视觉资源统一：施工结果

基线 `209003f2`，本机 `main`。本次施工只在同一工作树完成。没有推送、没有修改负责人原本的游戏档案。浏览器验收使用独立空白 Chrome 配置及本机独立端口。

## 1. 改完后的实际结构

- **图片身份**：`PicDef.id` 是声明身份，`PicDef.src` 是资源来源；不同 Id 可以指同一个物理文件。正式运行已固定的图像字节继续由 `ImageStore` 提供给 `PicService`。没有解析到的 Pic 不当作 URL。
- **使用位置**：Area 可填 `coverPicId`；Spot、Enhancement、Item、Gear 可填 `iconPicId`；Variant 保留 `avatar`。Theme、剧情演出、地图自己的图层或节点使用原有 Pic 引用与局部配置。无图沿用原控件后备样式，不要求创建 Theme。真正有显式视觉图层的 Theme 保留其图层优先级。
- **独立 Theme**：`themes` 是静态定义，实体以 `themeId` 引用。ThemeDesign 仍是具有获得/装配语义的玩家外观定义，ColorEquipment 仍是配色装备，ColorGroup 仍是色彩组；不把它们混同为 Theme。Theme 自己的图层、构图、状态变体等仍属于该 Theme，不拆成全局独立对象。
- **表现差分**：默认名字、描述来自实体；只声明确有差分的 `presentation.default` / additions，运行选择与临时演出优先级保留。Registry 安装时解析共享 Theme 对象，作者文件始终保留引用。片段可正常独立保存、采用和查历史。
- **文件组织**：本文所称实体文件是物理作者文件，而非运行时每次查询的文件。Base、合法无源记录、新实体创建、CLI 按实体拆分共用规范；Manifest 记录实物路径和声明顺序。外部原文件按真实内容与清单定位，不强制搬迁；未声明 JSON 不进入编辑后的游戏构建。运行仍使用已建立的聚合数据和 Registry 索引。
- **正式作者副本**：补上内置 Bundle 从静态本地 URL 取得原始图像字节的实际入口。生成作者副本复用已有本地图像读取服务，同一个来源只读一次，写入 `images/` 并令 Pic 引用 `zip:`；不会把多个别名复制成多份图像，也不会擅自抓取外部 URL。无本地资源服务的纯编译测试输入仍按其明确声明的源类型处理。

示例（实际 Base 路径与值）：

```text
datapack/base@1.0.3/
  datapack.json
  world/areas/base%3Aarea%3Aschale_main.json
  visual/themes/base%3Atheme%3Aarea-schale_main.json
  pics/base%3Aavatar%28pic%29%3Ahoshino.json
  pics/base%3Abackground%28pic%29%3Ahoshino.json
  images/Hoshino.png
  config/gear.json
  config/extras.json
  story/stories/...
  story/entries/active/...
  story/entries/passive/...
  items/...
```

37 个支持的实体表使用同一文件规划逻辑；有独立 ID 的定义才独立成册。完整 ID 经安全文件名编码，大小写、符号、类型不会把两种 Pic 或两个 Story Entry 混为一份；不以标题或业务归属作为物理文件身份。

## 2. 全实体归属复查

| 领域 | 实体表及 Base 数量 | 明确保留内联或独立的边界 |
| --- | --- | --- |
| 世界 | inits 6、areas 15、spots 25、areaMaps 6、maps 0（由 Gameplay B 包提供） | 地图的节点、边、画法和局部事件是地图的内部组成；Area 通行关系和导航图仍有各自实际用途。设施价格、功能、升级属于设施；不是为了拆文件而拆成实体。 |
| 剧情 | stories 46、activeStories 15、passiveStories 27、passivePools 6、storyDirectories 0 | Story 是演出所有者；节点、回复、条件是内部顺序数据，Entry 与目录各自独立身份。保持原 Entry/Story 关系。 |
| 角色 | characters 9、characterVariants 10、npcs 7、charaProfiles 1、cultivateCurves 1、gears 6，favoriteItems/uniqueWeapons/traits 当前 Base 各 0 | 原型、差分、装备、曲线独立；等级数值数组、进阶条目、技能规则等保持原局部结构。差分 displayName 保留，不硬合并不同角色信息。 |
| 资源与经济 | items 74、dropTables 5、gachaPools 2、shops 1、resourceDefinitions 2 | 独立资源 ID、物品、掉落表、卡池、商店；奖池候选、掉落条目、商品、购买条件留在其真正所有者内部。 |
| 规则与进展 | enhancements 27、affectorPacks 17、triggerDefs 10；funcletDefs、milestones、milestoneListeners、achievements 当前 Base 各 0 | 效果表达式、触发条件和规则组成仍留内。其他包拥有的成就、地图等支持没有清退。 |
| 视觉与辅助 | pics 5、themes 17、colorGroups 26、colorEquipments 5、themeDesigns 0、tags 0 | 图片身份和实际字节分离；主题独立且图层留内；ColorGroup 部分色彩覆盖保留；玩家拥有的主题设计不是作者默认主题。Tag/关系索引不从物理目录推断。 |
| 包级 | gearConfig、extras 各 1；characterPersistConfig、affectionConfig 当前未声明 | 不伪造实体 ID；全包配置按定义独立保存。extras 多来源仍需明确拆到实际所属键，不选择任意同名文件重写。 |

## 3. 实际数据核对

- 旧 Base：33 文件；新 Base：377 文件，其中 371 个独立实体、2 个配置、3 个图像、1 个 Manifest。
- Manifest 实际 373 条定义文件路径；371 个实体声明键全唯一。17 个带明确顺序的表仍共 266 个顺序键。
- 对比 1059/1060 后的旧内置数据与 1061 新数据：解析 17 个主题引用、剥离仅重复的默认名字/描述/Theme，共比较 354 个原实体与表内顺序、全部非数组配置，未发现其他值差异。新增 17 主题，83 处默认表现重复被清退。
- 原三个物理图片完全逐字节相同（对照 209003f2 Git blob）：Hoshino.png 1,086,625 bytes（SHA-256 前缀 d5c699d55d809e9e）；background-triangles.svg 438 bytes（76a4f0c30e06fd6f）；ba_triangles.svg 121,728 bytes（946fc074ba8d0baf）。
- 真实作者副本也不再只保存本地 Web URL：生成后含原图资产和 zip 引用。实际工作台 Theme 保存只改主题文件而不是 Area。

## 4. 实际验证

- 最终一轮 7 个测试文件 65/65；含 Pic 身份与资产、单实体往返、历史作者支持、原始文件字节、独立 Theme 声明、共享来源、IAS 作者字段及现有世界表单。前序 1059 48/48、1060 扩展 51/51、独立文件持久化 4/4、Base 发行安全 9 通过/2 平台跳过；详细记录见各 Task。
- TypeScript `--noEmit`、生成 Schema 检查、开发包检查、Base 分发与内置产物检查、架构边界检查、任务索引、Git 差异规范通过。架构脚本仍显示以前的仅审查提示，没有将其冒称全部消失。
- 独立真实 Chrome：4 个包（base@1.0.3、gameplay-b@1.0.1、addition-test@0.1.0、area-achievement-demo@1.0.0）正式启动。17 个 Theme 已装入；Hoshino 两 Pic 解析出的图像数据相同且实际解码 914×1125。进入夏莱办公室和 AreaHero，实际绘制 9 个图层；打开数据包管理、生成编辑副本、正式采用、打开真实 IAS Area 与 Theme。Area 指向独立主题，副本含图片资产。将 Theme 的 primary 改为 #224466 后保存 r1，仅对应 Theme 文件变化；不改 Area 文件。完整运行 Theme JSON 前后完全一致。随后实际点击「上一大版本」「上次可运行」「当前编辑」，前两种均显示旧数据且只读，当前恢复 r1 编辑态；浏览器无未捕获异常。
- 浏览器截图和报告见本机 `.test-artifacts/task1062-browser-area-hero.png`、`.test-artifacts/task1062-browser-author.json` 以及 `task1062-browser-author-*.png`。测试配置不是负责人的浏览器。

**已观察的未覆盖项**：手动开启默认跳过的旧浏览器脚本 `author-integrated-buttons.test.ts` 和 `author-pack-indexeddb.test.ts` 时，前者已有的 esbuild 脚本未设置 `import.meta.env.DEV`（最初的真实版本切换和原始字节检查先通过）；后者调用早已退出的 `UIController.openStoryEditor`。基线源码已存在这两个接口差异，不冒称这些旧脚本整套通过。没有为了这两份旧夹杂多功能的验证代码恢复旧 UI 接口。本轮用真实 /game 流程和独立定向测试验证上述实际功能。不做全仓严格验收，也没有修改用户的已有保存或对外数据包。

## 5. 人工验收建议

1. `npm run dev`，进入 /game；旧开发存档如因作者定义版本不符，使用项目已有的开发态重新读取默认本地内容选项。不要用游戏保存文件反推作者声明。
2. 进入夏莱主厅，观察 AreaHero、Spot、角色和剧情图片是否仍正常；没有专属图片的实体仍使用原生后备图标。
3. 进入设置 → 高级编辑器 → 数据包管理，创建一个 Base 编辑副本；采用该副本（测试新副本，不改原版）。在 IAS 打开 Area / Spot，可直接选择主题声明及封面 / 图标 Pic；对象原文件只保存引用。
4. 在表现类打开独立 Theme，修改它的实际源文件；若多个实体使用它，无需在每个实体中贴一份。Theme 的完整通用属性暂沿用通用实体编辑器及已有主题内容编辑服务，没有专门重做完整主题美术编辑器。保存后可查看历史/当前版本，检查采用前后变化。
5. 导出运行 ZIP 查看 `datapack.json`、单实体 JSON 与 `images/`。原始外部数据包导入后的源文件不应被自动搬家；只有主动生成或显式布局转换采用新规范。

## 6. Git 检查点

- `902d3d17` 正式 Initiative/1058–1062
- `d92eb15d` Pic 身份、资产与实体图片
- `e3d3d195` 作者文件清单与真实定位
- `85bfd620` 统一单实体文件规划及 Base 生成
- `fbf77ca5` 独立 Theme 与表现来源
- 1062 的综合入口修复及本文作为最后一个提交。

保持 Initiative active、五个 Task 待负责人验收；不擅自替负责人结项。
