# 1048-A · 现有剧情数据与投放清点

基线：本机 main / 1d318f71，读取 src/arona-clicker/content/base-pack/content.json。只列事实，不改 Base 或作者稿件；表中 ID 去掉共同 base: 前缀。来源是 JSON 真实引用，并非路径推断。建议归属中待裁定条目不能当作新契约。

## 1. 正文
正文 46 篇；入口 42 项（active 15，random 22，affection 5）；显式 storyDirectories 0。每个入口的 availableInits 长度都是 1。

| Story | 资源 Init | 起始环境（旧契约） | 节点/转移/移动 | 直接入口 |
| --- | --- | --- | --- | --- |
| story:abydos_daily_committee | init:abydos | `{"type":"area","areaId":"base:area:abydos_campus"}` | 4 节； | passivestory:abydos_daily_committee |
| story:abydos_money | init:abydos | `{"type":"area","areaId":"base:area:abydos_campus"}` | 4 节； | passivestory:abydos_money |
| story:abydos_serika_shift | init:abydos | `{"type":"area","areaId":"base:area:abydos_campus"}` | 4 节； | passivestory:abydos_serika_shift |
| story:abydos_siesta | init:abydos | `{"type":"area","areaId":"base:area:abydos_campus"}` | 5 节； | passivestory:abydos_siesta |
| story:abydos_welcome | init:abydos | `{"type":"area","areaId":"base:area:abydos_campus"}` | 14 节； | activestory:abydos_welcome |
| story:affinity_hoshino_1 | init:abydos | `{"type":"chara","characterId":"base:variant:hoshino"}` | 3 节； | passivestory:affinity_hoshino_1 |
| story:affinity_hoshino_2 | init:abydos | `{"type":"chara","characterId":"base:variant:hoshino"}` | 4 节； | passivestory:affinity_hoshino_2 |
| story:affinity_hoshino_bond_tail | init:abydos | `{"type":"chara","characterId":"base:variant:hoshino"}` | 5 节； | passivestory:affinity_hoshino_bond_tail |
| story:bond_hoshino_1 | init:abydos | `{"type":"chara","characterId":"base:variant:hoshino"}` | 16 节；go-embankment:moveToArea→area:abydos_embankment；back-to-contact:moveToCharaspace→variant:hoshino | activestory:bond_hoshino_1 |
| story:bond_hoshino_evening | init:abydos | `{"type":"chara","characterId":"base:variant:hoshino"}` | 11 节； | activestory:bond_hoshino_evening |
| story:hoshino_bond_invite | init:abydos | `{"type":"chara","characterId":"base:variant:hoshino"}` | 7 节； | passivestory:hoshino_bond_invite |
| story:hoshino_rooftop_hint | init:schale_office | `{"type":"chara","characterId":"base:variant:hoshino"}` | 22 节； | passivestory:hoshino_conv_2 |
| story:hoshino_selfie | init:schale_office | `{"type":"chara","characterId":"base:variant:hoshino"}` | 8 节； | passivestory:hoshino_selfie |
| story:hoshino_tea_time | init:abydos | `{"type":"chara","characterId":"base:variant:hoshino"}` | 8 节； | passivestory:hoshino_conv_1 |
| story:millennium_calculation | init:millennium | `{"type":"area","areaId":"base:area:millennium_lab"}` | 4 节； | passivestory:millennium_calculation |
| story:millennium_game_crisis_bribe | init:millennium | `{"type":"area","areaId":"base:area:millennium_lab"}` | 5 节；p2-transfer:goto→story:millennium_game_crisis_end | 无直接入口 |
| story:millennium_game_crisis_debug | init:millennium | `{"type":"area","areaId":"base:area:millennium_lab"}` | 5 节；p2-transfer:goto→story:millennium_game_crisis_end | 无直接入口 |
| story:millennium_game_crisis_end | init:millennium | `{"type":"area","areaId":"base:area:millennium_lab"}` | 5 节； | 无直接入口 |
| story:millennium_game_crisis_intro | init:millennium | `{"type":"area","areaId":"base:area:millennium_lab"}` | 12 节；p3-transfer:insert→story:millennium_game_crisis_whisper；p4-option1-transfer:goto→story:millennium_game_crisis_debug；p4-option2-transfer:goto→story:millennium_game_crisis_bribe | activestory:millennium_game_crisis |
| story:millennium_game_crisis_whisper | init:millennium | `{"type":"area","areaId":"base:area:millennium_lab"}` | 2 节； | 无直接入口 |
| story:millennium_game_dev | init:millennium | `{"type":"area","areaId":"base:area:millennium_lab"}` | 4 节； | passivestory:millennium_game_dev |
| story:millennium_hack | init:millennium | `{"type":"area","areaId":"base:area:millennium_lab"}` | 4 节； | passivestory:millennium_hack |
| story:millennium_server | init:millennium | `{"type":"area","areaId":"base:area:millennium_lab"}` | 4 节； | passivestory:millennium_server |
| story:millennium_welcome | init:millennium | `{"type":"area","areaId":"base:area:millennium_lab"}` | 11 节； | activestory:millennium_welcome |
| story:run_chain_1 | init:schale_office | `{"type":"area","areaId":"base:area:schale_main"}` | 8 节； | activestory:run_chain_1 |
| story:run_chain_2 | init:schale_office | `{"type":"area","areaId":"base:area:schale_main"}` | 7 节； | activestory:run_chain_2 |
| story:run_chain_3 | init:schale_office | `{"type":"area","areaId":"base:area:schale_main"}` | 7 节； | activestory:run_chain_3 |
| story:schale_archive | init:schale_office | `{"type":"area","areaId":"base:area:schale_main"}` | 4 节； | passivestory:schale_archive |
| story:schale_briefing | init:schale_office | `{"type":"area","areaId":"base:area:schale_main"}` | 5 节； | passivestory:schale_briefing；passivestory:cooldown_demo_1 |
| story:schale_flow_show | init:schale_office | `{"type":"area","areaId":"base:area:schale_main"}` | 44 节； | activestory:schale_flow_show |
| story:schale_night | init:schale_office | `{"type":"area","areaId":"base:area:schale_main"}` | 4 节； | passivestory:schale_night |
| story:schale_planner | init:schale_office | `{"type":"area","areaId":"base:area:schale_main"}` | 8 节； | passivestory:schale_planner |
| story:schale_printer | init:schale_office | `{"type":"area","areaId":"base:area:schale_main"}` | 4 节； | passivestory:schale_printer |
| story:schale_sunset | init:schale_office | `{"type":"area","areaId":"base:area:schale_main"}` | 4 节； | passivestory:schale_sunset |
| story:schale_tea | init:schale_office | `{"type":"area","areaId":"base:area:schale_main"}` | 4 节； | passivestory:schale_tea；passivestory:theme_showcase |
| story:schale_theme_lite_finish | init:schale_office | `{"type":"area","areaId":"base:area:schale_main"}` | 5 节； | 无直接入口 |
| story:schale_theme_lite_insert | init:schale_office | `{"type":"area","areaId":"base:area:schale_main"}` | 6 节； | 无直接入口 |
| story:schale_theme_lite_test | init:schale_office | `{"type":"area","areaId":"base:area:schale_main"}` | 32 节；p7-option1-transfer:insert→story:schale_theme_lite_insert；p7-option2-transfer:goto→story:schale_theme_lite_finish | activestory:schale_theme_lite_test |
| story:schale_vending | init:schale_office | `{"type":"area","areaId":"base:area:schale_main"}` | 4 节； | passivestory:schale_vending |
| story:schale_welcome | init:schale_office | `{"type":"area","areaId":"base:area:schale_main"}` | 13 节； | activestory:schale_welcome |
| story:serika_side_1 | init:abydos | `{"type":"chara","characterId":"base:variant:serika"}` | 10 节； | activestory:serika_side_1 |
| story:serika_side_2 | init:abydos | `{"type":"chara","characterId":"base:variant:serika"}` | 7 节； | activestory:serika_side_2 |
| story:shiroko_drink | init:schale_office | `{"type":"area","areaId":"base:area:schale_main"}` | 5 节； | activestory:shiroko_drink |
| story:shiroko_drink_invite | init:schale_office | `{"type":"chara","characterId":"base:variant:shiroko"}` | 5 节； | passivestory:shiroko_drink_invite |
| story:shiroko_rooftop | init:schale_office | `{"type":"area","areaId":"base:area:schale_rooftop"}` | 5 节； | activestory:shiroko_rooftop |
| story:shiroko_rooftop_invite | init:schale_office | `{"type":"chara","characterId":"base:variant:shiroko"}` | 5 节； | passivestory:shiroko_rooftop_invite |

## 2. 入口逐项对照
条件、唤起、奖励均记录原始字段；— 表示省略而非默认值，空 AND 不应硬化为额外声明。旧分类只能作为策划线索。

| Entry → Story | Init | 唤起/角色 | 独立条件 | 旧分类 | 实际引用与投放 | 建议目录 |
| --- | --- | --- | --- | --- | --- | --- |
| activestory:shiroko_drink → story:shiroko_drink | init:schale_office | `{"kind":"active"}` — | `{"type":"AND","conditions":[]}` | `{"category":"side","part":"part_4","order":1}` | story:shiroko_drink_invite · .nodes[1].interaction.card.request.entryId | 待裁定：小故事（part_4），不由场景/owner 猜归属 |
| activestory:shiroko_rooftop → story:shiroko_rooftop | init:schale_office | `{"kind":"active"}` — | `{"type":"AND","conditions":[]}` | `{"category":"side","part":"part_4","order":3}` | story:shiroko_rooftop_invite · .nodes[1].interaction.card.request.entryId | 待裁定：小故事（part_4），不由场景/owner 猜归属 |
| activestory:schale_welcome → story:schale_welcome | init:schale_office | `{"kind":"active"}` — | `{"type":"AND","conditions":[]}` | `{"category":"main","part":"part_1","chapter":"ch_1","order":0}` | init:schale_office · .startStoryId | Main / part_1/ch_1 |
| activestory:schale_flow_show → story:schale_flow_show | init:schale_office | `{"kind":"active","fallback":{"kind":"current-area"}}` — | `{"type":"AND","conditions":[]}` | `{"category":"main","part":"part_1","chapter":"ch_2","order":0}` | 明确调用者待核 | Main / part_1/ch_2 |
| activestory:schale_theme_lite_test → story:schale_theme_lite_test | init:schale_office | `{"kind":"active","fallback":{"kind":"current-area"}}` — | `{"type":"AND","conditions":[]}` | `{"category":"main","part":"part_1","chapter":"ch_2","order":1}` | 明确调用者待核 | Main / part_1/ch_2 |
| activestory:abydos_welcome → story:abydos_welcome | init:abydos | `{"kind":"active","fallback":{"kind":"current-area"}}` — | `{"type":"AND","conditions":[]}` | `{"category":"main","part":"part_2","chapter":"ch_1","order":0}` | 明确调用者待核 | Main / part_2/ch_1 |
| activestory:millennium_welcome → story:millennium_welcome | init:millennium | `{"kind":"active","fallback":{"kind":"current-area"}}` — | `{"type":"AND","conditions":[]}` | `{"category":"main","part":"part_1","chapter":"ch_3","order":0}` | 明确调用者待核 | Main / part_1/ch_3 |
| activestory:millennium_game_crisis → story:millennium_game_crisis_intro | init:millennium | `{"kind":"active","fallback":{"kind":"current-area"}}` — | `{"type":"AND","conditions":[]}` | `{"category":"main","part":"part_1","chapter":"ch_3","order":1}` | 明确调用者待核 | Main / part_1/ch_3 |
| activestory:serika_side_1 → story:serika_side_1 | init:abydos | `{"kind":"active","fallback":{"kind":"current-area"}}` — | `{"type":"AND","conditions":[]}` | `{"category":"side","part":"part_1","order":0}` | 明确调用者待核 | 待裁定：小故事（part_1），不由场景/owner 猜归属 |
| activestory:serika_side_2 → story:serika_side_2 | init:abydos | `{"kind":"active","fallback":{"kind":"current-area"}}` — | `{"type":"AND","conditions":[{"target":"hasReadStory","key":"base:story:serika_side_1","comparator":"==","value":1}]}` | `{"category":"side","part":"part_1","order":1}` | 明确调用者待核 | 待裁定：小故事（part_1），不由场景/owner 猜归属 |
| activestory:run_chain_1 → story:run_chain_1 | init:schale_office | `{"kind":"active"}` — | `{"type":"AND","conditions":[]}` | `{"category":"side","part":"part_2","order":0}` | story:schale_flow_show · .nodes[38].action.command.content.card.request.entryId | 待裁定：小故事（part_2），不由场景/owner 猜归属 |
| activestory:run_chain_2 → story:run_chain_2 | init:schale_office | `{"kind":"active","fallback":{"kind":"current-area"}}` — | `{"type":"AND","conditions":[{"target":"hasReadStoryInRun","key":"base:story:run_chain_1","comparator":"==","value":1}]}` | `{"category":"side","part":"part_2","order":1}` | 明确调用者待核 | 待裁定：小故事（part_2），不由场景/owner 猜归属 |
| activestory:run_chain_3 → story:run_chain_3 | init:schale_office | `{"kind":"active","fallback":{"kind":"current-area"}}` — | `{"type":"AND","conditions":[{"target":"hasReadStoryInRun","key":"base:story:run_chain_2","comparator":"==","value":1}]}` | `{"category":"side","part":"part_2","order":2}` | 明确调用者待核 | 待裁定：小故事（part_2），不由场景/owner 猜归属 |
| activestory:bond_hoshino_1 → story:bond_hoshino_1 | init:abydos | `{"kind":"active"}` variant:hoshino | `{"type":"AND","conditions":[]}` | — | story:affinity_hoshino_bond_tail · .nodes[1].interaction.card.request.entryId | 待裁定：接续/入口卡（非好感唤起不自动定 Affection） |
| activestory:bond_hoshino_evening → story:bond_hoshino_evening | init:abydos | `{"kind":"active"}` variant:hoshino | `{"type":"AND","conditions":[]}` | — | story:hoshino_bond_invite · .nodes[5].interaction.card.request.entryId | 待裁定：接续/入口卡（非好感唤起不自动定 Affection） |
| passivestory:schale_briefing → story:schale_briefing | init:schale_office | `{"kind":"random","weight":1,"repeatable":true}` — | `{"type":"AND","conditions":[]}` | — | passivepool:schale_daily · .children[0].id | 待裁定：日常/随机目录，不从 startContext 推断 |
| passivestory:schale_tea → story:schale_tea | init:schale_office | `{"kind":"random","weight":2,"repeatable":true}` — | `{"type":"AND","conditions":[]}` | — | passivepool:schale_daily · .children[1].id | 待裁定：日常/随机目录，不从 startContext 推断 |
| passivestory:schale_printer → story:schale_printer | init:schale_office | `{"kind":"random","weight":1,"repeatable":true}` — | `{"type":"AND","conditions":[]}` | — | passivepool:schale_office_topic · .children[0].id | 待裁定：日常/随机目录，不从 startContext 推断 |
| passivestory:schale_archive → story:schale_archive | init:schale_office | `{"kind":"random","weight":2,"repeatable":true}` — | `{"type":"AND","conditions":[]}` | — | passivepool:schale_office_topic · .children[1].id | 待裁定：日常/随机目录，不从 startContext 推断 |
| passivestory:schale_sunset → story:schale_sunset | init:schale_office | `{"kind":"random","weight":1,"repeatable":true}` — | `{"type":"AND","conditions":[]}` | — | passivepool:schale_daily · .children[2].id | 待裁定：日常/随机目录，不从 startContext 推断 |
| passivestory:schale_planner → story:schale_planner | init:schale_office | `{"kind":"random","weight":2,"repeatable":true}` — | `{"type":"AND","conditions":[]}` | — | passivepool:schale_daily · .children[3].id | 待裁定：日常/随机目录，不从 startContext 推断 |
| passivestory:schale_vending → story:schale_vending | init:schale_office | `{"kind":"random","weight":1,"repeatable":true}` — | `{"type":"AND","conditions":[]}` | — | passivepool:schale_office_topic · .children[2].id | 待裁定：日常/随机目录，不从 startContext 推断 |
| passivestory:schale_night → story:schale_night | init:schale_office | `{"kind":"random","weight":2,"repeatable":true}` — | `{"type":"AND","conditions":[]}` | — | passivepool:schale_night_owl · .children[0].id | 待裁定：日常/随机目录，不从 startContext 推断 |
| passivestory:abydos_daily_committee → story:abydos_daily_committee | init:abydos | `{"kind":"random","weight":2,"repeatable":true}` — | `{"type":"AND","conditions":[]}` | — | 未被显式池引用（默认独立叶） | 待裁定：日常/随机目录，不从 startContext 推断 |
| passivestory:abydos_siesta → story:abydos_siesta | init:abydos | `{"kind":"random","weight":1,"repeatable":true}` — | `{"type":"AND","conditions":[]}` | — | 无显式池边：核对根池/默认随机入口 | 待裁定：日常/随机目录，不从 startContext 推断 |
| passivestory:abydos_serika_shift → story:abydos_serika_shift | init:abydos | `{"kind":"random","weight":2,"repeatable":true}` — | `{"type":"AND","conditions":[]}` | — | 无显式池边：核对根池/默认随机入口 | 待裁定：日常/随机目录，不从 startContext 推断 |
| passivestory:abydos_money → story:abydos_money | init:abydos | `{"kind":"random","weight":1,"repeatable":true}` — | `{"type":"AND","conditions":[]}` | — | 无显式池边：核对根池/默认随机入口 | 待裁定：日常/随机目录，不从 startContext 推断 |
| passivestory:millennium_calculation → story:millennium_calculation | init:millennium | `{"kind":"random","weight":2,"repeatable":true}` — | `{"type":"AND","conditions":[]}` | — | 无显式池边：核对根池/默认随机入口 | 待裁定：日常/随机目录，不从 startContext 推断 |
| passivestory:millennium_game_dev → story:millennium_game_dev | init:millennium | `{"kind":"random","weight":2,"repeatable":true}` — | `{"type":"AND","conditions":[]}` | — | 无显式池边：核对根池/默认随机入口 | 待裁定：日常/随机目录，不从 startContext 推断 |
| passivestory:millennium_hack → story:millennium_hack | init:millennium | `{"kind":"random","weight":1,"repeatable":true}` — | `{"type":"AND","conditions":[]}` | — | 无显式池边：核对根池/默认随机入口 | 待裁定：日常/随机目录，不从 startContext 推断 |
| passivestory:millennium_server → story:millennium_server | init:millennium | `{"kind":"random","weight":1,"repeatable":true}` — | `{"type":"AND","conditions":[]}` | — | 无显式池边：核对根池/默认随机入口 | 待裁定：日常/随机目录，不从 startContext 推断 |
| passivestory:hoshino_conv_1 → story:hoshino_tea_time | init:abydos | `{"kind":"random","weight":1,"repeatable":true,"cooldownFrames":600}` variant:hoshino | `{"type":"AND","conditions":[]}` | — | passivepool:hoshino_conv · .children[0].id | 待裁定：日常/随机目录，不从 startContext 推断 |
| passivestory:hoshino_conv_2 → story:hoshino_rooftop_hint | init:schale_office | `{"kind":"random","weight":1,"repeatable":false}` variant:hoshino | `{"type":"AND","conditions":[]}` | `{"category":"side","part":"part_3","order":0}` | passivepool:hoshino_conv · .children[1].id | 待裁定：日常/随机目录，不从 startContext 推断 |
| passivestory:hoshino_bond_invite → story:hoshino_bond_invite | init:abydos | `{"kind":"random","weight":1,"repeatable":false}` variant:hoshino | `{"type":"AND","conditions":[]}` | — | passivepool:hoshino_conv · .children[2].id | 待裁定：日常/随机目录，不从 startContext 推断 |
| passivestory:shiroko_drink_invite → story:shiroko_drink_invite | init:schale_office | `{"kind":"affection","when":{"kind":"level","level":1}}` variant:shiroko | `{"type":"AND","conditions":[]}` | `{"category":"side","part":"part_4","order":0}` | 好感候选（依 owner） | Affection / variant:shiroko / 直属 |
| passivestory:shiroko_rooftop_invite → story:shiroko_rooftop_invite | init:schale_office | `{"kind":"affection","when":{"kind":"level","level":1}}` variant:shiroko | `{"type":"AND","conditions":[{"target":"hasReadStory","key":"base:story:shiroko_drink_invite","comparator":"==","value":1}]}` | `{"category":"side","part":"part_4","order":2}` | 好感候选（依 owner） | Affection / variant:shiroko / 直属 |
| passivestory:cooldown_demo_1 → story:schale_briefing | init:schale_office | `{"kind":"random","weight":1,"repeatable":true}` — | `{"type":"AND","conditions":[]}` | — | passivepool:cooldown_demo · .children[0].id | 待裁定：日常/随机目录，不从 startContext 推断 |
| passivestory:hoshino_selfie → story:hoshino_selfie | init:schale_office | `{"kind":"random","weight":2,"repeatable":true}` — | `{"type":"AND","conditions":[]}` | — | 无显式池边：核对根池/默认随机入口 | 待裁定：日常/随机目录，不从 startContext 推断 |
| passivestory:affinity_hoshino_1 → story:affinity_hoshino_1 | init:abydos | `{"kind":"affection","when":{"kind":"level","level":1}}` variant:hoshino | `{"type":"AND","conditions":[]}` | — | 好感候选（依 owner） | Affection / variant:hoshino / 直属 |
| passivestory:affinity_hoshino_2 → story:affinity_hoshino_2 | init:abydos | `{"kind":"affection","when":{"kind":"level","level":3}}` variant:hoshino | `{"type":"AND","conditions":[]}` | — | 好感候选（依 owner） | Affection / variant:hoshino / 直属 |
| passivestory:affinity_hoshino_bond_tail → story:affinity_hoshino_bond_tail | init:abydos | `{"kind":"affection","when":{"kind":"level","level":3}}` variant:hoshino | `{"type":"AND","conditions":[]}` | — | 好感候选（依 owner） | Affection / variant:hoshino / 直属 |
| passivestory:theme_showcase → story:schale_tea | init:theme_showcase | `{"kind":"random","weight":1,"repeatable":true}` — | `{"type":"AND","conditions":[]}` | — | 无显式池边：核对根池/默认随机入口 | 待裁定：日常/随机目录，不从 startContext 推断 |

## 3. 奖励及其余显式字段
| Entry | 完成奖励 | 其余规则（原值） |
| --- | --- | --- |
| activestory:shiroko_drink | — | `{"replayable":true,"openingTitle":"白子 · 出发前的饮料"}` |
| activestory:shiroko_rooftop | — | `{"replayable":true,"openingTitle":"白子 · 天台上的约定"}` |
| activestory:schale_welcome | — | `{"replayable":true}` |
| activestory:schale_flow_show | — | `{"replayable":true}` |
| activestory:schale_theme_lite_test | — | `{"replayable":true}` |
| activestory:abydos_welcome | — | `{"replayable":true}` |
| activestory:millennium_welcome | — | `{"replayable":true}` |
| activestory:millennium_game_crisis | — | `{"replayable":true,"completionStrategy":"conditional","conditionalRewards":[{"condition":{"type":"AND","conditions":[{"target":"visitedStoryInChain","key":"base:story:millennium_game_crisis_debug","comparator":"==","value":1}]},"effects":[{"op":"addResource","target":"base:resource:pyroxene","value":40}]},{"condition":{"type":"AND","conditions":[{"target":"visitedStoryInChain","key":"base:story:millennium_game_crisis_bribe","comparator":"==","value":1}]},"effects":[{"op":"addResource","target":"base:resource:pyroxene","value":15}]}],"branchGuards":[{"storyId":"base:story:millennium_game_crisis_bribe","prerequisites":[{"storyId":"base:story:millennium_game_crisis_bribe","talkletIndex":-1}],"denialMessage":"你还没有真正走过这条路线，无法回顾该分歧。"}]}` |
| activestory:serika_side_1 | — | `{"replayable":true}` |
| activestory:serika_side_2 | — | `{"revealTriggers":[{"reveal":"name","condition":{"type":"AND","conditions":[{"target":"hasReadStory","key":"base:story:serika_side_1","comparator":"==","value":1}]}},{"reveal":"condition","condition":{"type":"AND","conditions":[{"target":"hasReadStory","key":"base:story:serika_side_1","comparator":"==","value":1}]}}],"replayable":true}` |
| activestory:run_chain_1 | — | `{"replayable":true}` |
| activestory:run_chain_2 | — | `{"revealTriggers":[{"reveal":"name","condition":{"type":"AND","conditions":[{"target":"hasReadStoryInRun","key":"base:story:run_chain_1","comparator":"==","value":1}]}},{"reveal":"condition","condition":{"type":"AND","conditions":[{"target":"hasReadStoryInRun","key":"base:story:run_chain_1","comparator":"==","value":1}]}}],"replayable":true}` |
| activestory:run_chain_3 | — | `{"revealTriggers":[{"reveal":"name","condition":{"type":"AND","conditions":[{"target":"hasReadStoryInRun","key":"base:story:run_chain_1","comparator":"==","value":1}]}},{"reveal":"condition","condition":{"type":"AND","conditions":[{"target":"hasReadStoryInRun","key":"base:story:run_chain_2","comparator":"==","value":1}]}}],"replayable":true}` |
| activestory:bond_hoshino_1 | — | `{"replayable":true,"openingTitle":"星野 · 午后的堤防"}` |
| activestory:bond_hoshino_evening | — | `{"replayable":true,"openingTitle":"星野 · 傍晚的河堤"}` |
| passivestory:schale_briefing | `{"first":[{"op":"addResource","target":"base:resource:pyroxene","value":15}],"repeat":[{"op":"addResource","target":"base:resource:pyroxene","value":5}]}` | `{"tags":[["theme","daily"]],"revealTriggers":[{"reveal":"name","condition":{"type":"AND","conditions":[{"target":"stat","key":"$GlobalInflowAmount base:resource:credit","comparator":">=","value":30}]}}],"interruptible":true}` |
| passivestory:schale_tea | `{"first":[{"op":"addResource","target":"base:resource:pyroxene","value":15}],"repeat":[{"op":"addResource","target":"base:resource:pyroxene","value":5}]}` | `{"tags":[["theme","daily"]],"interruptible":true}` |
| passivestory:schale_printer | `{"first":[{"op":"addResource","target":"base:resource:pyroxene","value":15}],"repeat":[{"op":"addResource","target":"base:resource:pyroxene","value":5}]}` | `{"tags":[["theme","office"]],"interruptible":true}` |
| passivestory:schale_archive | `{"first":[{"op":"addResource","target":"base:resource:pyroxene","value":15}],"repeat":[{"op":"addResource","target":"base:resource:pyroxene","value":5}]}` | `{"tags":[["theme","office"]],"interruptible":true}` |
| passivestory:schale_sunset | `{"first":[{"op":"addResource","target":"base:resource:pyroxene","value":15}],"repeat":[{"op":"addResource","target":"base:resource:pyroxene","value":5}]}` | `{"tags":[["theme","daily"]],"interruptible":true}` |
| passivestory:schale_planner | `{"first":[{"op":"addResource","target":"base:resource:pyroxene","value":15}],"repeat":[{"op":"addResource","target":"base:resource:pyroxene","value":5}]}` | `{"tags":[["theme","daily"]],"interruptible":true}` |
| passivestory:schale_vending | `{"first":[{"op":"addResource","target":"base:resource:pyroxene","value":15}],"repeat":[{"op":"addResource","target":"base:resource:pyroxene","value":5}]}` | `{"tags":[["theme","office"]],"interruptible":true}` |
| passivestory:schale_night | `{"first":[{"op":"addResource","target":"base:resource:pyroxene","value":15}],"repeat":[{"op":"addResource","target":"base:resource:pyroxene","value":5}]}` | `{"tags":[["theme","night"]],"interruptible":true}` |
| passivestory:abydos_daily_committee | `{"first":[{"op":"addResource","target":"base:resource:pyroxene","value":15}],"repeat":[{"op":"addResource","target":"base:resource:pyroxene","value":5}]}` | `{"interruptible":true}` |
| passivestory:abydos_siesta | `{"first":[{"op":"addResource","target":"base:resource:pyroxene","value":15}],"repeat":[{"op":"addResource","target":"base:resource:pyroxene","value":5}]}` | `{"interruptible":true}` |
| passivestory:abydos_serika_shift | `{"first":[{"op":"addResource","target":"base:resource:pyroxene","value":15}],"repeat":[{"op":"addResource","target":"base:resource:pyroxene","value":5}]}` | `{"interruptible":true}` |
| passivestory:abydos_money | `{"first":[{"op":"addResource","target":"base:resource:pyroxene","value":15}],"repeat":[{"op":"addResource","target":"base:resource:pyroxene","value":5}]}` | `{"interruptible":true}` |
| passivestory:millennium_calculation | `{"first":[{"op":"addResource","target":"base:resource:pyroxene","value":15}],"repeat":[{"op":"addResource","target":"base:resource:pyroxene","value":5}]}` | `{"interruptible":true}` |
| passivestory:millennium_game_dev | `{"first":[{"op":"addResource","target":"base:resource:pyroxene","value":15}],"repeat":[{"op":"addResource","target":"base:resource:pyroxene","value":5}]}` | `{"interruptible":true}` |
| passivestory:millennium_hack | `{"first":[{"op":"addResource","target":"base:resource:pyroxene","value":15}],"repeat":[{"op":"addResource","target":"base:resource:pyroxene","value":5}]}` | `{"interruptible":true}` |
| passivestory:millennium_server | `{"first":[{"op":"addResource","target":"base:resource:pyroxene","value":15}],"repeat":[{"op":"addResource","target":"base:resource:pyroxene","value":5}]}` | `{"interruptible":true}` |
| passivestory:hoshino_conv_1 | — | `{"interruptible":true}` |
| passivestory:hoshino_conv_2 | — | `{"replayable":true,"interruptible":false,"leaveArea":false}` |
| passivestory:hoshino_bond_invite | — | `{"replayable":true,"interruptible":true}` |
| passivestory:shiroko_drink_invite | — | `{"replayable":true,"interruptible":true}` |
| passivestory:shiroko_rooftop_invite | — | `{"replayable":true,"interruptible":true}` |
| passivestory:cooldown_demo_1 | — | `{"interruptible":true}` |
| passivestory:hoshino_selfie | `{"first":[{"op":"addResource","target":"base:resource:pyroxene","value":15}],"repeat":[{"op":"addResource","target":"base:resource:pyroxene","value":5}]}` | `{"tags":[["theme","daily"]],"interruptible":true}` |
| passivestory:affinity_hoshino_1 | — | `{"interruptible":true}` |
| passivestory:affinity_hoshino_2 | — | `{"interruptible":true}` |
| passivestory:affinity_hoshino_bond_tail | — | `{"replayable":true,"interruptible":true}` |
| passivestory:theme_showcase | — | `{"tags":[["theme","showcase"]],"interruptible":true}` |

## 4. 独立池与外部条件
目录不取代下列随机池、边权重、冷却、owner、条件或可见性。

- passivepool:schale_root `{"id":"base:passivepool:schale_root","children":[{"id":"base:passivepool:schale_daily","weight":3},{"id":"base:passivepool:schale_office_topic","weight":2},{"id":"base:passivepool:schale_night_owl","weight":2}],"name":"夏莱闲聊","tags":[["place","schale"]]}`
- passivepool:schale_daily `{"id":"base:passivepool:schale_daily","children":[{"id":"base:passivestory:schale_briefing","weight":1},{"id":"base:passivestory:schale_tea","weight":2},{"id":"base:passivestory:schale_sunset","weight":1},{"id":"base:passivestory:schale_planner","weight":2}],"name":"日常","tags":[["theme","daily"]]}`
- passivepool:schale_office_topic `{"id":"base:passivepool:schale_office_topic","children":[{"id":"base:passivestory:schale_printer","weight":1},{"id":"base:passivestory:schale_archive","weight":2},{"id":"base:passivestory:schale_vending","weight":1}],"name":"办公区专题","tags":[["theme","office"]],"condition":{"type":"AND","conditions":[{"target":"tagCount","key":"spots:office","comparator":">=","value":1}]}}`
- passivepool:schale_night_owl `{"id":"base:passivepool:schale_night_owl","children":[{"id":"base:passivestory:schale_night","weight":1}],"name":"深夜闲聊","tags":[["theme","night"]],"condition":{"type":"AND","conditions":[{"target":"flag","key":"night_mode","comparator":"==","value":1}]}}`
- passivepool:hoshino_conv `{"id":"base:passivepool:hoshino_conv","children":[{"id":"base:passivestory:hoshino_conv_1"},{"id":"base:passivestory:hoshino_conv_2"},{"id":"base:passivestory:hoshino_bond_invite"}],"name":"星野对话空间","owner":"base:variant:hoshino"}`
- passivepool:cooldown_demo `{"id":"base:passivepool:cooldown_demo","children":[{"id":"base:passivestory:cooldown_demo_1"}],"name":"冷却演示池","cooldownFrames":1200}`

## 5. 迁移裁定与反例
- 两个共享正文 case：schale_tea 与 theme_showcase 分属两个 Init，办公室权重2且首次/重复青辉石15/5，主题演示权重1且无奖励；schale_briefing 与 cooldown_demo_1 同属办公室，是更直接的同 Init 首次资格反例（后一项可重复、无完成奖励）。
- 白子天台：等级 Lv.1 与 hasReadStory 饮料邀请是两项独立资格；不应改为前篇完成型。星野 Lv.1/Lv.3/Lv.3 均可在同一变体锚点并列，不创建等级目录。星野的主动羁绊、随机邀请和普通闲聊分别保留原有唤起行为；具体归档类型需明确，不能从 owner 或场景反推。
- 旧 story-hierarchy.ts 有 main 的夏莱篇三章及阿比多斯篇一章，side 有芹香、跑腿、星野、白子四个系列，club 为空。列表的 items 为空，由 authored-story-catalog 按声明填入；不要为历史空结构硬造作者目录。
- 建议只先核定 Main 和 Affection：Main 按原篇章、Affection 按明确变体。随机日常、角色随机、主动支线和子入口的合法展示类型/不公开组织位置尚无充分裁定；Location 须显式组织 Area/Spot，不能从初始场景推断。Club/Work 暂不创建空实现。
- 当前资料没有 after-story 的 Base 好感入口（工厂/测试仍支持）；其专用参数、额外条件和补发需用现有测试验证。通讯录进入时由 readyStepCount 判定，空闲点击由 triggerAffectionPush 重新求值；完成持久回执时 prepareCompletionTailRequest 只尝试匹配当前结算正文的尾篇，不自动在每次条件变更时推送。随机抽取在请求时求值，池条件/边冷却单独保留。
- 默认值：随机 weight 与 repeatable 当前是必填；缺省冷却表示无额外冷却，明确 0 不是缺字段；权重1、好感等级1仅可作创建建议。额外条件空组通过。无奖励省略；明确 false（例如 repeatable=false）必须保持。不得借目录补写 entry 的场景、owner、默认等级或奖励。
- 结算与阅读：storyLog、storyReadLogs、storyEntryReads、冷却均当前 InitRun 保存。hasReadStory 现通过 settlementStoryId 判断，不等同实际正文阅读；storyReadLogs 记录 talklet 交付。原 after-story、结局条件、hasReadStoryInRun、reveal 以及终篇分支守卫的真实需求需逐一重验；未裁定的跨 Init 阅读保留现有 InitRun 限制。
- 星野 bond_hoshino_1 中 go-embankment 和 back-to-contact 分别为旧 moveToArea 与 moveToCharaspace。前者现可能真实旅行，后者换频道；不能把两者一律变成纯场景。千禧年危机的 whisper 是 insert，分支 debug/bribe 与共同 end 用 goto。入篇换场不得抹掉原有真实移动与副作用。
- PassivePoolSystem.pickPath 遍历根池，再遍历未被池引用的随机 Entry；累乘入口权重和各层边权重，owner 可继承池 owner，检查池/边/Entry 冷却及条件。故 schale_tea 的声明权重 2 不等同实际总抽取权重。
- 开发样例 addition_test 的 welcome 为主动入口，含本篇 cast observer、两个选择及不同状态奖励；signal 为随机权重 2、可重复，仅重复奖励 signal-chip，显式池边权重 1。StoryBuilder.build 现在强制 startContext；需与工厂、Schema、导出消费者同改，不能先删字段。
- 生成/发行链：src/arona-clicker/content/base-pack/content.json、content/story 工厂、src/arona-clicker/content/def-factory/story.ts、scripts/base-datapack-export.mjs、scripts/sync-base-datapack-bundle.mjs、datapack-dev/sources/addition_test/02-story.json，配合现有 Schema、ZIP 演示、测试工厂一起联切。1041 未批准的作者流程不切换，禁止旧协议旁路。

1048-A 完成只读清点；正式联切仍须等待 1042–1047 契约稳定、1041 相关裁定。
