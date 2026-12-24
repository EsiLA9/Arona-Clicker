# Task 0825 · 按学生身份缩小通讯录刷新范围

状态：待验收

## 1. 任务目标与范围

已知某一 Variant 改变时，只更新相关联系人行及确实依赖它的摘要、标题或视觉部位，避免全名单重新生成。

## 2. 当前实现

src/ui/controller/controller.ts 的 refreshCharacterColumns(variantId) 和实体更新分支在 Next 通讯录中请求左右栏。components/character/next-contacts-page.ts 的 renderNextContactRegions 生成完整 groups 和每个角色的 characterFacts，随后 patchContactRoster 遍历全部行。检查联系人消息、未读、升级和主题通知是否已携带具体 ID。

## 3. 目标设计

沿既有通知传递能可靠识别的 Variant ID 或小集合。纯字段更新复用行模板或直接更新目标字段。非选中学生变化不改当前学生摘要；会话标题和流以实际 conversationVariantId 为准，不能将 selectedVariantId 当成同一件事。头像变化按现有资源依赖更新两处对应部位，保留未变学生和其他待加载层。

影响排序、分组、资格、筛选或归属的变化允许更新相应分组或整表；缺乏可靠变更信息时明确回退。禁止按名字匹配或维护固化旧数据的第二份名单。多次通知按现有批次处理，不延迟必要的阅读或游戏动作。

## 4. 施工方案

先追踪一次真实消息或角色变化，记录投影、HTML、补丁和视觉更新的实际范围。接通真实调用者而非只加一个未使用的方法。审查 next-area-visual.ts 中局部 sources 的合并与删除，避免单行更新清空其他头像或保留已撤销的图片。

## 5. 依赖与施工边界

依赖 0824。复用 0822 的事件归属。没有独立查询能力时允许沿用正式名单查询，但要避免逐人重算表现、生成和比较整栏，并说明剩余成本。

沿用 0827 的独立组件身份。单行变化与头像补齐不新开涟漪，活动转场中不得因行更新造成名称冲突或重启整场。

## 6. 验收标准

长名单中更新一名未选学生的未读或等级，断言未调用全名单 HTML 生成、未重算所有角色表现，其他行与活动会话节点保持。更新选中学生时右栏同步。覆盖同名不同 Variant、换校或移除、头像迟到和快速换人。给出局部命中和整表回退各一个真实例子。

## 7. 工作项

- [x] 定位变更 ID 与扩大更新的条件
- [x] 接通定点刷新与视觉资源失效
- [x] 测量单行更新并回归名单结构变化

## 8. 施工记录

在新原生转场版本完成后实施。基于当前真实角色通知，而非维护第二份名单。

- `refreshCharacterColumns(variantId)`、角色主题/呈现通知、`refreshCultivation` 培养通知传递已知 Variant ID；目标场景正在等待原生回调时仍由 Controller 汇总真实事实，不提前写目标 DOM。
- 有效且已挂载的名单行按当前所属学校、稀有度、拥有事实、交互门控核对，使用同一模板仅生成该行。仅当目标是 selectedVariantId 时更新右侧摘要；仅当目标是实际 conversationVariantId 时更新中栏标题，不接管经典聊天流。不存在、隐藏、获得新学生、分组或门控变化回到普通名单投影。
- `NextAreaVisualRuntime` 的局部来源合并对指定 Variant 才有删除/替换权；其他图片层仍使用原 receipt，已有解码可共享，同一 URL 的其他消费者不被取消。页面主题改变或事务尚有待提交计划时回到完整颜色准备，未变局部方案可复用；保留 0827 deferCommit 和异步收尾。
- 正式 GameInstance + Base 定义追加 100 个拥有学生，实际点击进入通讯录、选中 Hoshino，对未选 Measure42 运行 `refreshCharacterColumns`：101 行的施工前后对照如下。

| 指标 | 施工前 5925f809 | 原生转场后定点刷新 |
| --- | ---: | ---: |
| 角色组重投影次数 | 1 | 0 |
| getOwned 调用次数 | 522 | 7 |
| getVariant 调用次数 | 415 | 7 |
| 原名单行引用保留 | 101/101 | 101/101 |
| 当前实际会话节点引用 | 保留 | 保留 |
| 单次 Happy DOM 耗时 | 129.16ms | 7.85ms |

施工前采样来自当时直接执行同一 Vitest 用例的原始终端输出（1/1），已即时回报其 101 行、groups 1、owned 522、variant 415、retained 101、thread true，未单独保存原始基线日志文件；施工后日志已落盘。耗时为本机单次采样，仅作参考，主要结论是实际查询和整表投影成本下降。保留扫描已挂载 DOM、当前已选择/会话身份门控和受管资源状态同步这些真实必要工作，不声称完全常数时间。

专项 `tests/ui/workspace/next-contacts-targeted-refresh.test.ts` 1/1，通过真实未选与已选角色 addExp（均不扫描角色组、正确显示 Lv.）、新角色 acquire 结构回退（保留原行和线程），以及真实正在持有的原生名称值/优先级保留。日志 `.test-artifacts/contact-target-native-final.log`。 `next-contact-visual.test.ts` 3/3，包括两个不同 Variant 共用一次实际 Pic 解码、目标变体更换装备后由图片切成 SVG 时未取消其它 Variant、晚到解码不写已撤离旧图、其它层节点不变。日志 `.test-artifacts/contact-target-visual.log`。

没有扩大到未知字段/批量作者编辑的静态推断，也没有新增常驻调试探针。最终浏览器以及跨区域/多快速行为回归由 0826 联合验收。
