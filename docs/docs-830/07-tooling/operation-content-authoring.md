# 怎样写一条 Gameplay B 调查路线

作者仍使用正常地图声明和已有世界编辑器。填写路线、地点、场景、单位和牌，设施通过 mapEntry 指定地图；没有单独的 Operation 事件表或策略编辑工作区。

从 `src/arona-clicker/content/gameplay-b/ruins-field-trip.ts` 的门、可选箱和陌生学生开始：定义目标、显示词和有限动作即可。牌/物品的本地 ID、角色与装备引用、软失败能否用于演习均在载入时校验。见 `src/data-services/validation/field-trip.ts`。

[[ai/guide/afterclass-evidence/afterclass-playback/verification|现行废墟调查：游玩入口、验收与限制]]
