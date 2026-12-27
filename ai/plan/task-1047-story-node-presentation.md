# Task 1047 · 剧情结构 · 节点演出、场景动作与表现字段收敛

状态：待处理

## 目标与交接

依赖 1045 的入篇规则。收敛作者结构与运行执行，编辑控件及数据填写路径必须逐项等待 1041。

遵循 [[ai/initiatives/story-structure/README|剧情结构重构]] 的共同契约。涉及内容编辑、输入默认值或工作稿写回的部分须先由负责人在 [[ai/plan/task-1041-story-flow-review|1041]] 裁定。可先完成独立验证，不能以破坏现有编辑流或保留旧格式双读来提前交付。

## 当前入口

src/data-services/contracts/story-node.ts、story-node-actions.ts 与 authoring/story-definition-projection.ts 定义外观、节奏、移动和覆盖层。src/arona-clicker/services/story 下 story-node-action-host.ts、story-node-presentation-host.ts、story-playback-coordinator.ts、story-node-session.ts 分别执行、投影与保存输出。

## 施工要求

1. 保留 Talklet、Click、Operation、Transfer、Scene 五类能力。Click 维持继续、连续按击、互斥选择和入口卡语义。将 moveToArea 和 moveToCharaspace 的演出切换统一到 Scene。逐例区分真实世界移动与纯换景，给 1048 明确改写表。
2. 外观只存 appearance，位置与节奏只存 performance。拆清消息内容、显示覆盖与发出方身份，直接使用 Variant、NPC 或当前正文 cast。移除旧 presentation、pacing 等重复作者字段时区分同名正式动作。
3. 对照普通流消息、定位消息与 Overlay 的等待、清理、历史、覆盖层身份、主题及回放。行为等价才共用表示，保留不可替代的独立动作。禁止为压缩类型牺牲演出效果或提前引入预设系统。
4. Node 在本篇判重，clearNode 按目标 Story 和节点精确定位，播放时还需限定历史。维护嵌套消息、选项、入口请求、场景及组合引用的真实来源。只提供领域规则，不另造改 ID 管线。

## 验收与证据

- 禁止从目录、好感角色或入口所在 Init 补写 cast、speaker、默认场景或节点动作。用不同组织变体、发言者和场景的同一篇正文验证输出独立。

- 同名节点跨篇不误清，隔离重读不清正式输出。插入篇使用自己的 cast。位置、发言方向、节奏、按击进度、主题清理与旧样例意图一致。
- 真实移动只执行一次，单独换景不改变世界。旧输入得到精确诊断，新结构可导出再读。

通过 npm test 运行 story-speaker.test.ts、story-press-resume.test.ts、story-presentation-session.test.ts、story-projection-golden.test.ts，按上述边界补充回归。移交实际命令、结果、关键样例及未验证项。涉及作者字段时按 [[ai/guide/conventions/schema-sync]] 同步，禁止手改生成文件。

## 施工记录

独立核对与施工：现有 clearNode 已按 Story.id + Node.id + 本次 historyId 对输出清除；将节点清除与场景定位清除共用按历史筛选，不改无关频道快照。新增真实 GameInstance 反例：A/B 有同名节点和同名 cast，插入 B 正确使用 B 声明；正式会话保留两节点，隔离重读只清 B 自己的节点，不影响正式历史、不写结算。现有 speaker、projection、press、presentation 套件正常。

尚待：StoryNodeDocument 仍有旧 moveToArea/moveToCharaspace、旧 presentation/pacing 等作者字段。1041 尚未批准填写、默认值、拖拽、即时写回与撤销等切换，故不改作者结构，不用兼容层双读新协议。Overlay 仍独立拥有关闭、历史、持久和重读语义，不能强行并入普通消息。1047 不结项。
