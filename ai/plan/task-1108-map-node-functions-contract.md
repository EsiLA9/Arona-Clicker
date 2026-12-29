# Task 1108 · 确定独立节点与内联功能列表契约

状态：待验收

[[ai/initiatives/map-node-functions/README|节点功能迁移裁定]]

## 当前入口

src/data-services/contracts/area-map.ts 中每个节点只有 action 和 actionCondition。world.ts 的 SpotFunctionalityDef 含设施持有规则，mapEntry 指向玩法 maps。

## 目标与约束

保留节点身份和坐标，在节点内声明 functionalities。沿用原四种判别值和目标字段、travelMode，增加节点内唯一且稳定的 id 与可选 condition。共用种类选项、目标提取与校验，复用已有条件类型。无功能合法，不需要假实体。

## 施工与依赖

先对照 1103–1107 实交字段。同步 area-map-validation.ts、作者临时校验和类型限制。以一个节点两个同类不同目标及一个空节点做最小测试。

## 验收标准

缺省与空数组等价。拒绝非法种类、空或重复功能键、目标错类、非全局强化、结构缺字段。不同节点可复用功能键。无新增全局表、存档键或独立功能文件。

## 作者端联调要求

统一为 NEO 提供类型选项、目标表及限制、局部键生成与重复检查。单项 main 只用于旧格式转换，新增项不可按数组下标生成。功能条件与节点 reveal 不共用数据路径。

## 施工记录

已施工，详见 [[ai/initiatives/map-node-functions/acceptance|验收记录]]。已验证范围与尚未逐项验收的场景以该记录为准。
