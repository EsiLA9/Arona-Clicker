# Task 1110 · 逐项查询区域功能并校验移动与开图命令

状态：待验收

[[ai/initiatives/map-node-functions/README|节点功能迁移裁定]]

## 当前入口

src/arona-clicker/services/world/area-map-query.ts 将 ready、reason、target 和当前区域绑定到单动作。area-travel-routes.ts 另行读取 mapDirect，UI 控制器还会直接开图。

## 目标与约束

节点查询先核对地图和节点揭示，再逐项计算目标可见性、条件、可用原因与移动状态。功能隐藏不泄露目标名称和 ID。地图直达路线按每项条件计算，不可借同节点其他功能绕过限制。

## 施工与依赖

依赖 1109。联改查询契约、路线和 area-map-controller.ts 的提交路径。执行时按最新会话、修订、图、节点、功能和目标复核；重排、删除或换目标后拒绝陈旧操作。方向只在两端移动目标可唯一确定时沿用旧推导，否则保留声明边，不猜第一项。

## 验收标准

多个移动目标和开图共存，逐项允许或拒绝，禁用一项不影响其他项。验证 mapDirect、普通路线、位置标记、空节点、返回、失败重试和重复提交。

## 施工记录

已施工，详见 [[ai/initiatives/map-node-functions/acceptance|验收记录]]。已验证范围与尚未逐项验收的场景以该记录为准。
