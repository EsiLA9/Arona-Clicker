# Task 0730 · 接入实体控件、聊天与剧情演出

状态：待验收

## 1. 任务目标与范围

使场景中每个实体能保有自身视觉身份，角色与剧情切换后不污染其他实例。

归属 [[ai/initiatives/theme-proof/README|Theme V · 现有主题转写与手动验收]]。开工前读该组接口定义和 [[ai/initiatives/theme-switch/README|允许共享及禁止依赖清单]]。

## 2. 当前实现

src/ui/components/shared/production.ts 使用 themeTreeFromThemeDef 和 accentPalette 写入设施样式，inventory/enhancements.ts 直接构建 card.action，story/story.ts 为气泡和选择项写局部表现。src/ui/components/story/story-identity.ts 另有前景检查。

production.ts、enhancements.ts 局部调用 nextCardStyle，story.ts、header.ts、tabs.ts 仍直接构建旧宿主和文字模式。

## 3. 目标设计

组件只提交 SurfaceKey、声明引用、父实例和业务状态。公共渲染入口统一绑定计划，业务模板仍保留命令、ARIA 与内容。按页面列出每个旧入口、替代入口和消费者。

建立组件消费表，列出组件入口、viewId、hostId、instanceId 生成依据、父实例、触发状态的事件、更新范围以及可删除的旧类名。动态列表用业务 ID 加窗格 ID，禁止用数组下标。浮层跨 body 挂载由打开者传入父实例，关闭释放。新增组件通过同一个挂载 API 获取计划，禁止按组件追加 nextXxxStyle 分支。

## 4. 施工方案

按主栏和通用控件、Spot 与强化、聊天与 Story、地图选择页、弹窗和 body 浮层逐批迁移。移除 Next 分支中的手工主题 style、accentPalette、旧 Host 生成与固定深浅强制规则。具名固定色列用途及理由。

## 5. 依赖与施工边界

依赖 0728、0729。复用原 owner 生命周期。 保留 Legacy 对照。实现不可用时提供可定位的失败结果，不得调用旧求值作为 Next 的兜底。

## 6. 验收标准

同屏两张卡、同角色两窗格分别变色和撤销。实际购买、悬停、禁用、剧情中断、跨 Init 重播、浮层退出逐项比对前景和背景。对照历史消息数量、节点及事件次数，逐页列无旧调用证据。

同屏两张卡只改一张，禁用、激活、悬停和购买均正确。角色对话、故事覆盖、重播及中途退出后核对来源和 DOM，历史消息不重复。检查顶栏和 body 浮层实际计算样式。

相关回归统一用 `npm test`。记录首个失败用例、修复后结果、真实入口和剩余依赖。临时日志与截图归入 `.test-artifacts/`。涉及界面的项目附真实浏览器证据。

## 7. 工作项

- [x] 控件与页面迁移
- [x] 角色剧情隔离及 CSS 审查
- [x] 按第 6 节逐项提交实测结果与失败路径证据

## 8. 施工记录

以下保留 31bdf0fa 旧原型的施工记录，用于复现返工前的问题。本轮候选的结果与边界见后文。

523de452 · 接入 Spot、强化卡片、共享宿主和聊天旁白，沿用角色、Story owner 及恢复机制。主厅截图发现的浅底浅字已修正。地图、浮层、部分角色身份样式仍用共享变量及已有 CSS，未逐项验证所有业务操作。 验证范围及复测入口见 [[ai/plan/task-0732-theme-manual-proof]]。

2026-12-23 · 云端返工：普通消费者经 createNextUIContext 和 renderHostDecoration/renderRegionDecoration 路由，Next 不进入 Legacy 视觉函数。Spot/强化实体 ID、窗格业务键和聊天 flow 实例构成 SurfaceKey；显式局部主题及实体表现读取原声明，工具条、Tab、卡片、动作、气泡和选择器共用宿主计划。作者试播 stage 使用 sandbox 原始主题来源，不读取旧投影。Next 会话保留一份局部缓存，绑定层不读取计算样式；固定色仍限羁绊心形图标等既有图案语义。

| 消费入口 | 主题宿主 / 实例 | 状态 / 更新范围 |
| --- | --- | --- |
| shared/header.ts、tabs.ts、workspace-frame.ts | header / header.button / *.tab / 各栏 host；栏目实例与按钮业务键 | disabled、active、hover；统一写入器只更新拥有字段 |
| shared/production.ts、inventory/enhancements.ts | card / card.action；窗格+设施或强化 ID / 购买命令键 | owned/unlocked/disabled、hover；实体局部色与同屏兄弟独立 |
| story/story.ts、character/contacts.ts | bubble / card.action；flow entry key / 对话宿主 | 左右语义角色、目标角色、按钮状态；不改演出命令与消息实例 |
| presentation-service.ts、workspace-renderer.ts | region 与统一装饰标记 | 原始 region 组件位置和条件；背景由同一宿主计划绘制 |
| story-editor/preview-view.ts | preview / sandbox 视图 | 使用试播自己的原始上下文，退出不写玩家状态 |

首轮冷启动阻断从 ColorSystem.selectorBaseTheme 推进至 renderPresentationHostBackground，再至 renderPresentationRegion；二者需要调用入口分流，不能进入函数后再判断。均已改为统一外层分流。组件单测含双窗格相同业务 ID、按钮身份保留、禁用和监听器，旧管线撤销样式清理。联合浏览器最终结果及剩余边界由 0734 归档，不以本条代替人工验收。

真 Chromium 独立验证 `--theme-consumers` 第八轮退出 0。由于发行 Base 的设施没有两个不同的自有局部主题，测试只在隔离 GameInstance 复制基础包时给两张设施赋予明确原始主题并加入一个未达到 utility 条件的设施；所有卡片、动作、购买、弹窗和聊天渲染仍来自产品真实 UI。录得设施主色 #97405e 与 #35816b，相互隔离且实例键不同；原生 hover、disabled 有计划回执；点击信用点制造机升级 Lv.1→2，钱包 1010→910，恰好一次 spotLevelChanged。由着色设施实际招募按钮打开 body 弹窗，弹窗主色等于点击宿主 #97405e，非全局色；关闭时清理。实时 Story talklet 的 flow entry key、文本与历史在原生 Legacy→Next 后一致，无重复消息。证据 `.test-artifacts/theme-consumer-proof.json`、theme-consumer-{cards,portal,chat}.png、theme-consumer-run8.log；正式 0734 覆盖真实角色、跨世界线重读路由和销毁。此处不声称完成每份内容包每个可能节点的逐像素视觉人工验收。

2026-12-23 · [[ai/plan/task-0735-theme-acceptance-repairs|0735 整改]] 复测候选 4bdd9b0b。顶栏符号、SVG、强化箭头和交互控件边界消费独立前景。夏莱已完成剧情选项以独立卡片和操作宿主挂载，标题从浅色气泡色改用正文前景。真实“选项”和两条正文实测 rgb(17, 30, 44)，“已选择”为 rgb(23, 32, 51)。见 theme-location-proof.json 的 choiceInk 和 controlInk。
