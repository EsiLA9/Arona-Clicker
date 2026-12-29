# NEO 地图右栏与节点编辑验收记录

## 已交付

- 概述、节点关系、节点内容/外观/关系三页沿用 NEO 的字段、关系卡、SwitchTabs、工作台返回和自定义滑条。不再制作统计格、逐行展开、单侧选中线。
- 局部节点身份以当前地图及节点 ID 确认。图内重复 ID 只允许逐条只读检查，不画重复点、不定位、不作为写入目标；无坐标但 ID 唯一的节点仍可检查。
- 引用已存在时可以沿用作者引用或正常声明跳转。授权反查匹配 Affector 已声明的目的地图/局部落点，非玩家解锁状态；历史反查仅显示已核实来源，不借用现行值。Base 根图与基建图五处同 ID 是不同图的独立局部点，实体状态由显式 action 引用共享。已存在全能基建的 graph capability 授权；保留它，去掉再次进入当前图的入口。
- 当前工作稿开放名称、描述、X/Y、动作与合法目标、行动条件、图片、外观、阴影、环、星座与回望参数。复用 Navi 选择、条件编辑器和共享身份/影响确认。星座明确选择图与局部落点，确认完整有效后才提交。
- 新建、复制、更改节点 ID、删除由实体文档工作稿接收，一次提交合法节点数组/连线，不直接修改运行时。删除内部连线明确确认，同图改名更新确切内部引用；外部引用如无法原子迁移则阻止。复制不会复制边或额外授权。继续复用工作稿保存、版本与冲突机制。
- 坐标入口为当前源拥有的 NeoMapNodeEditor.edit(localId,{position:{x,y}})，保留高程和其余字段。未来中栏拖动可复用此入口，预览移动不写入；释放时用完整地面坐标调用一次，取消零写入。没有启用拖拽、吸附、额外模式或手柄。

## 定向验证

`npm test` 对地图、NEO controls、节点编辑、授权反查、字段选择、共用身份对话框、Story 及集合/关系、Navi、玩家星图、地图数据合同，共 13 文件、48 项已通过。测试覆盖同图重复 ID、历史迟到结果、三版本资源读、地图复用、授权目标隔离、局部 ID 写入、跨图重名、引用保护与变更前后二次检查。Schema 检查通过。全仓 tsc 仍受旧测试的 travel-fault.json、gacha-prefix.json、story-press.json 和 story-projection-golden.json 缺失及随附隐式 any 阻塞；并非此次生成 Schema 失败。

隔离 Chrome + 临时 Vite/游戏存档运行 `ARONA_ATLAS_STAGE=1085-neo-map-crud-final` 和 `--game-visual-runtime-proof`，已实际打开夏莱、千禧年、世界根图、基建图，点选每张图未增加工作稿修订。千禧年从真实节点把 X 改为 -5.5，保持地图 SVG 同一元素、未提前写工作文件；撤销恢复，重新修改后保存。继续复制、改名、删除，再新建 proof_new，X=30/Y=-15 保存，均通过。期间真实浏览器揭露保存回执后的右栏断连与误报引用，已修正并重跑通过。

证据路径（本机 .test-artifacts 下）：
- game-atlas-1085-neo-map-crud-final.json
- game-atlas-1085-neo-map-crud-final-millennium.png、millennium-edited.png、millennium-created.png
- game-atlas-1085-neo-map-crud-final-world.png、foundation.png、schale_office.png

真实浏览器未逐一验证所有外观、Navi、条件字段和三版切换组合；三版来源和迟到结果有自动用例。负责人可继续在 NEO 左栏选择 areaMaps 地图，依次点节点、内容/外观/关系、返回列表，当前编辑工作稿内测试增删改与保存，历史态仅查看。跨文件无法保证原子迁移的更名应保留阻止提示。中栏拖动待另行裁定。

追加稳定复验：`ARONA_ATLAS_STAGE=1085-neo-map-acceptance` 完整通过，保存后原节点名称保持正常；同宽度 StoryNode 对照截图为 game-atlas-1085-neo-map-acceptance-story-node-comparison.png。其余同前缀的四图与编辑截图亦已保存。
