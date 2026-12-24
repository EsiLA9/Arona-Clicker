# Task 0856 · 内嵌闲聊、色彩组、装备和角色图鉴

状态：待验收

## 1. 任务目标与范围

把完整图鉴的四类内容嵌入记录页。

## 2. 当前实现

components/inventory/collection-modal.ts 的 CollectionTab 包含 stories、groups、equipments、characters，对应闲聊收集、色彩组收集、装备图鉴和角色。collection.ts 提供已有内容。

## 3. 目标设计

闲聊用分组条目，色彩组按原收集关系，装备使用图标格，角色使用肖像卡。右栏放说明、来源与已公开的关联内容，保持原有角色选择层级。

## 4. 施工方案

抽取弹窗与页面共用的只读投影和必要绑定。复用背包格与通讯录肖像外观，剥离使用、培养等业务动作。改接本页完整图鉴入口，保留其他调用者的弹窗能力。

## 5. 依赖与施工边界

先读 [[ai/initiatives/next-records/README]]。接续 0855。对照 tests/ui/character/player-character-collection.test.ts。不得用注册表全集绕过发现条件，闲聊收集不扩成全剧情库。

## 6. 验收标准

逐类对照旧图鉴可见条目。验证未获得角色、缺图、空角色包和长内容。记录页内无需再开同一图鉴弹窗，其他入口可用。

## 7. 工作项

- [x] 把完整图鉴的四类内容嵌入记录页。
- [x] 逐类对照旧图鉴可见条目。验证未获得角色、缺图、空角色包和长内容。记录页内无需再开同一图鉴弹窗，其他入口可用。

## 8. 施工记录

四类均已内嵌；旧图鉴弹窗仍可由原其他入口使用。闲聊从共享 passiveCollectionGroups/collectStats 读取，修正旧组统计误读 storyId（真实 storyLog 以 entryId 记）；色彩组同 ColorSystem，装备同已装载数据和实际 owned 事实，角色严格 playerCharacterCollection 的已获得原型及形态，区分当前和全局历史，Pic 走共同视觉生命期，缺图回退。回归四类投影数量、真实获取两形态、重挂载原选中、未获得空态及 Legacy character collection 共8项通过。


真实浏览器查看闲聊、色彩组、装备及无收藏角色的合法空态；实际有收藏的角色、收集统计由 0856 专项实际 GameInstance 获取后验证。
