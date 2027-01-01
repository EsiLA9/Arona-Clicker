# Afterclass · D01–D06 漫游回复与阶段对话

同一行为能随进展换句，连贯问答整组选取。沿用 R04–R11 的流内焦点和结算。保留固定文本，作者按需加入权重、阶段和情境，不引入性格系统、独立编辑器或剧情图。

| Task | 原型编号 | 交付 |
| --- | --- | --- |
| [[ai/plan/task-1422-afterclass-roam-dialogue|1422]] | D01 | 加权随机、表情与近期去重 |
| [[ai/plan/task-1423-afterclass-roam-dialogue|1423]] | D02 | 四种阶段及允许回退的规则 |
| [[ai/plan/task-1424-afterclass-roam-dialogue|1424]] | D03 | 整组抽取与说话者绑定 |
| [[ai/plan/task-1425-afterclass-roam-dialogue|1425]] | D04 | 情境条件与经历真值 |
| [[ai/plan/task-1426-afterclass-roam-dialogue|1426]] | D05 | 接入普通叙事、出牌准备和套皮回退 |
| [[ai/plan/task-1427-afterclass-roam-dialogue|1427]] | D06 | 重编六类挑战、日常样例与实机验收 |

以玩家入口、读档重放和同种子玩法对照验收。

## 作者速查

从 prototypes/afterclass/roaming-replies.ts 引入 say、stage、group、teacher、companion、narrator。已有事件的 lines 仍负责节点、语义和默认文案。普通事件在 replies 里按从零开始的节点编号覆盖，卡牌在 interaction.dialogue 里使用原卡名。未提供覆盖时沿用原句。

```ts
// 普通节点，可以只写固定句。第二项避开最近两次已选内容。
replies: {
  0: '走廊尽头传来了钟声。',
  1: say(['慢了一拍。', '又慢了。', { text: '和怀表对一对。', when: { item: 'watch' }, weight: 3, emotion: 'question' }], 2)
}
```

```ts
// 整组只抽一次。缺少同行时第一组整体退出。
replies: {
  1: group([
    [teacher('猜猜它能飞到哪里？'), companion('我赌它能过那棵树！', 'joy')],
    [teacher('今天的风向，是往学校。')]
  ])
}
```

```ts
// 在 interaction.dialogue 中按完成比例切换
询问情况: stage({ by: 'progress', steps: [
  { at: 0, lines: ['咪咪？', '别怕。'] },
  { at: 0.65, lines: ['想闻闻我的手吗？'] }
] })
```

- 选择不高于当前值的最大 at。progress 用行动前已完成比例，energy 用行动者剩余比例，两者范围 0 到 1。round 从第 1 轮起，uses 表示该行动者之前成功执行同名牌的次数。lock 默认为关闭，打开后保留最高进度或最低剩余精力。每次新事件重新开始。
- when 中 scene、target 的标签分别全部匹配。problem 匹配问题，item 匹配仍可用的模板，companion 支持有无同行或指定学生编号。past 读取近期足迹中的 event、outcome、site 和 target。target 只标识对象模板，不保证为同一台机器。旧足迹没有结果时不推测。interaction.ending 可依据 outcome 提供结局文案，未命中保留实际结果。
- 固定串、数组、say 都只替换一句。group 用于普通正文，最多 12 句。预先绑定说话者，同行中途离开则舍弃依赖他的剩余段落。额外台词仍需点击，场景成本为零。对峙维持每次出牌一句，实际携带物提示优先，否则按事件、套皮显示名、行为组和原描述回退。
- 近期选择按世界线保留最近 48 条，按事件与节点或卡牌过滤。默认避免重复上一条，候选不足时先放宽最旧限制。需要严格按权重独立抽取时把 avoid 设为 0。演出采样不推进玩法随机数。选中后由实际消息和待说队列持久化，历史不重抽。

## 交付记录

产品修订 257ab7aa，1422–1427 待体验验收。示例位于 challenge-daily.ts、challenge-sample.ts 与 roaming-content.ts。

- 从仓库根执行 `npm test -- --config prototypes/afterclass/vitest.config.ts`，37 文件 158 项通过，0 跳过。严格类型检查覆盖原型全部 TypeScript 文件。
- 沿用 R11 的 100 个种子和默认首选，各完成 12 个事件。372 次挑战，六类均有成功，56 条路线出现 58 次后续，214 次停留、场景消耗 12262，和上轮一致。点击共 32450 次，比上轮多 27 次，中位数仍为 18。另用指定维修路线更换台词和组长度，对照 RNG、选牌次数、结局、属性成长、物品、社章与现场。
- 隔离 Chrome 运行 challenge-proof.mjs，强制普通及特殊维修分支，逐张核对准备与生效的台词，并在普通维修中读档。仅指定种子 16 自然遇猫，截图保存在 .test-artifacts/afterclass-challenge/cat-dialogue.png。roaming-flow-proof.mjs 种子 52 自然完成同场三件事，另测窄屏强制邀约、切换选项与恢复，0 页面错误。
- 未逐句实机覆盖所有条件和角色组合，未跑正式游戏与编辑器全仓回归。实际语气和重复感留给负责人试玩判断。C09 不在本次交付范围。
