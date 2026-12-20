# 复杂行的实际填写顺序

[回到逐页编排](layouts.md) · [查看成员总账](mapping.tsv)

当顶层成员是数组或对象时，中栏先给出可扫读的一行，选中才在右栏展开。下列关键路径补充顶层映射，优先于通用规则。括号中的路径给维护者定位，界面只用中文名称。

## 商店 · 同一行里的三种数量

| 路径 | 作者看到和操作的内容 | 影响与边界 |
| --- | --- | --- |
| sections[].id、entries[].sectionId | 选择本店分区，允许回到未归组 | 删除分区时列出受影响的商品。跨店同名分区不参与 |
| entries[].id | 只读的商品编号与复制按钮 | 购买记录绑定此身份。复制商品不能复用原编号 |
| offer.type、itemId、resourceId | 给物品／给资源，切换相应目标选择器 | 先保留原值，确认换种类后只写合法分支 |
| offer.amount | 买一份，给多少 | 物品填数值；资源可打开计算方式 |
| price.unitCosts[] | 每份同时支付哪些东西 | 逐项选物品或资源再填数量。买两份乘二，不在预览中结算 |
| stock.type、max | 未设置／不限量／仅一份／限量 | 缺省和不限量运行效果相同，解除覆盖和显式保存仍需分开 |
| purchase.quantity、min、maxPerCheckout | 每次能买几份 | 单份模式避免填互相冲突的上下限；切换前提示保留或清理 |
| purchase.scope.owner、lifetime | 按商店还是地点累计，计数维持多久 | 先解释统计范围，避免让作者编辑玩家已购数量 |
| condition、revealTriggers、visibility | 何时出现，未满足时隐藏还是显示锁定 | 区分未发现与当前不可购买 |
| onPurchase[]、extra | 购买后还会发生什么，另有哪些附加资料 | 仅允许交易可用动作，未知资料保持原样 |

依据为 src/data-services/contracts/shop.ts、cost.ts 和 src/arona-clicker/services/economy/shop-service.ts。若只能按 entries 整体保存，提交前比较整个字段原值，出现竞争时必须按实际冲突粒度说明。

## 容易混淆的相邻结构

| 路径 | 中栏如何读 | 右栏如何填、如何拦错 |
| --- | --- | --- |
| areaMaps.nodes[].position、appearance | 名称、位置、外观图标 | x、y 为布局坐标。地标或传送门外观不替作者决定动作 |
| areaMaps.nodes[].action、actionCondition | 查看／尝试移动／打开另一张图 | 选移动时给区域和移动方式；开图才给地图。允许地图间循环，不套用被动池的查环规则 |
| areaMaps.edges[] | 从哪个节点指向哪个节点 | 仅选本图节点。检查端点存在，说明绘制连线不会授予区域移动权限 |
| maps.nodes[].encounter、activities | 单次遭遇或依次执行的活动 | 两支互斥。切换需先看受影响内容，活动顺序不能按名称自动重排 |
| maps.nodes[].partySetup | 沿用地图初值或为本节点单独设置 | 展示本节点覆盖，不暗示它会延续到下一节点 |
| operationEvents.locationIds、initialLocationId | 事件包含的地点和开始地点 | 加入用跨表选择，起点用局部单选。移走起点须同次改选或取消 |
| operationEvents.characterHandSize、resumeVersion | 手牌数、恢复兼容版本 | 手牌缺省 3，范围 1 至 10。恢复版本仅展示兼容影响，不能代替保存修订号 |
| operationCardPools.entries[].actionId、weight | 可抽到的动作与权重 | 查动作，填权重；selector 另作有限资格筛选 |
| operationStrategyProfiles.biases[] | 策略标签与偏好强度 | 保留 biasBps 原精度，策略标签不与通用 tags 或组合标签混用 |
| gears.tiers[] | 本阶升级需要什么，升一级获得什么 | 分开到阶消耗、每级经验、基础效果和每级效果 |
| passivePools.children[] | 目标、权重、冷却帧 | 候选含入口和池，先校验重复与循环，复用专用池编辑器 |
| passiveStories.activation.when | 达到好感等级或完成前置剧情 | 条件互斥。好感分支要求 owner，随机分支保留自己的权重和重复设置 |
| followUps[].waitFor、outcome | 下次进入指定区域时启动哪个入口 | 分别选 Area 和 Entry，不能拿剧情正文编号填入口 |
| branchGuards[].prerequisites | 需要先读到哪些剧情位置 | 选剧情再选其中的位置，内容变动后提示原位置失效 |
| affectionConfig.expCurve[] | 从当前等级到下一级的经验 | 第 i 行对应 i 级，实际数组下标 i−1，达到上限不再展示升级需求 |

以上选择依据 area-map.ts、gameplay-map.ts、operation.ts、character-progression-def.ts、passive-pool.ts、story-entry.ts 与 affection-system.ts。尤其要注意 entity-document.ts 的排序字符串出现 maps.encounters，但当前 GameplayMapNodeDef 将 encounter 放在具体节点。不能按排序字符串生成空的顶层“遭遇表”。

## 暂不开放写入的 21 处

| 区域 | 未核实成员 | 本轮建议 |
| --- | --- | --- |
| Story、Entry（4） | stories.extra，主动与被动 kizuna，主动 owner | 旧关系兼容与当前录入区分开。working-entry-fields.ts 的好感 owner 控件不能用来证明主动入口已支持归属 |
| 目录（3） | characterId、initId、parentId | 先视为上下文或位置身份。目录移动、自动生成与显式声明另核，不能在正文提供任意字符串改写 |
| 世界（14） | Init 的 enterEffects、extra、presentation、theme、triggers；Area 的 enterEffects、extra、presentation、theme；Spot 的 colorGroupId、extra、metadata、presentation、theme | 保留现有读取和源资料入口。能否复用专门的表现、条件和效果服务需按写权再确认，未证实前不生成空表单 |

这组边界仅约束拟议新控件，不关闭现有编辑能力。
