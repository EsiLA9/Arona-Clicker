# Task 1118 · 按有效单项提供数值、交通和正向授权

状态：待处理

专题见 [[ai/initiatives/affector-foundation/README|Affector 基础统一与即时获得]]。以 4bd9bc9a 为调查基线，开工时复核工作树。

## 1. 任务目标与范围

让所有既有消费端只收到自己当前有效的贡献。

## 2. 当前实现

AffectorEngine 的 getActiveServiceCapabilities 与 getActiveGraphCapabilitySources 读取 Active 组顶层授权，交通已按有效项筛选。核对 runtime-wiring.ts、runtime-game-instance.ts、user-theme-service.ts、selector-graph.ts 和 area-travel-routes.ts。

## 3. 目标设计

共用有效项遍历和来源标识；数值、流、交通与授权按原领域合并。服务权限按任一有效来源成立，图授权保留 graphId、nodeId 和来源。旧组授权按 1120 原规则。玩家入口条件仅限制操作，不撤回仍有效的授权。

## 4. 施工方案

核对数值投影、标签依赖、设施上限、分区、交通查询及界面失效订阅。清除新声明绕过单项状态的直接读取。星图撤权沿用现有安全返回与操作重检，保护未揭示目标。保留既有服务的输出接口与来源诊断。

## 5. 依赖与施工边界

依赖 1117。无通用禁止项；不把交通等同开图，不加入新玩法。

## 6. 验收标准

用同组常驻倍率和条件星图验证倍率不变而授权可开关。两个来源授同一服务或路线，撤一仍有效，撤完失效；同图不同落点不串。对照 Base 全能基建倍率、主题编辑、单向与双向交通、网络和每周期实际产出。

## 7. 施工记录

待施工。
