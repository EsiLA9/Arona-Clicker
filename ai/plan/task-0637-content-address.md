# Task 0637 · 统一 Mod、类型与声明 ID 的寻址和引用导航

状态：待验收

## 1. 任务目标与范围

让目录、搜索、收藏和引用以同一个 Mod、类型、ID 打开声明。明确区分可导航的逻辑对象与一次读写需要的物理地址。

## 2. 当前实现

src/data-services/authoring/authoring-project-index.ts 的 resolve 接受 recordId、table、key。src/ui/workspace/author-semantic-reference.ts 对历史链接再按多张表查找，src/ui/controller/controller.ts 单独解析按钮并调用 openAuthorDeclaration。package-library.ts 的 editing:UUID 与 Mod 名并不相同。

## 3. 目标设计

在 data-services 的作者索引边界建立唯一的 ContentId 值类型 {mod,type,id}。mod 取 manifest.modName，type 使用现行声明表名，id 复用 declarations.ts 的 declarationKey，包括 resourceDefinitions.resourceId 和单例表自身的键。保留大小写与原始字符串，展示可用 mod:type:id，内部使用元组或无碰撞编码，禁止按冒号随意切分。无独立键的节点使用所属声明及内部选区定位，不设第四种身份。

编辑会话从已选工程取得 Mod 到作者来源的映射。同 Mod 多个导入版本共存不构成重复声明。明确指定的 Mod 直接查，裸引用先按所属 Mod，跨包使用既有依赖可见性和类型规则，未限定来源且多义时列出候选，禁止按哈希或最新版本猜。Entry 的具体表已知就直达，泛 Entry 同时命中主动和被动时才提示选择。返回命中、缺失、多义及必要的候选地址。路径、数组下标、recordId、修订只由内部定位结果携带。

统一 open(ContentId, 可选选区)；普通点击激活已有目标或新开目标，显式另开保留原能力。引用不携带发起方版本，不重置目标选择。缺失只影响该链接，显示可复制 ID。

## 4. 施工方案

先扩展 tests/ui/workspace/author-file-version-selection.test.ts 与 author-linked-story-navi.test.ts，构造路径不同、同 Mod 两个记录的反例。把索引适配集中在一处，接入 openAuthorDeclaration、树和搜索的最终打开动作，再迁移收藏、Navi 和历史按钮。物理文件工具保留文件入口。列出尚待 0643 清退的旁路。

## 5. 依赖与施工边界

首项。只改作者寻址及其 UI 消费口，不改变游戏 Registry 的 ID 规则、依赖优先级、包安装协议或原始 JSON 引用格式。

归属 [[ai/initiatives/editor-content-versions/README|高级编辑器统一内容服务]]。本任务不要求兼容旧实现。

## 6. 验收标准

同 Mod 旧 Entry 指向已移路径且改过标题的 Story，只出现普通可点击 ID。不同 Mod 同名互不串联。覆盖单例、resourceId、键含冒号、索引重建后旧点击、真实重复及缺失。断言打开结果和原标签状态，不以按钮存在代替导航。

## 7. 工作项

- [x] 建立声明键及来源映射
- [x] 统一真实导航入口
- [x] 补齐跨版本和多义反例

## 8. 施工记录

作者索引现公开逻辑 ContentId、单项目实际定位和引用候选解析。工作台从已装载来源选择具体作者工程，以表和原 ID 打开声明。历史链接、普通关联剧情卡片和作者文件工具的声明收藏都调用统一打开入口；物理文件收藏仍检查文件延续性。目录／搜索保留命中与位置，仅在最终打开时核对所属声明，不把搜索状态或发起方版本传给目标。相同 ID 在主动与被动 Entry 表可用明确表名打开，泛 Entry 查到两项不猜。写入见证与包注册身份原样留在物理层，游戏 Registry 未变。

自动回归覆盖 Mod 大小写、含冒号的 ID、同 Mod 导入来源、移动后重定位、资源键/单例、依赖范围和泛 Entry 多义；同时运行 Story/Navi 与作者保存定向测试。真实 /game 的跨版本链及旧按物理文件展示的退役在 0643、0645 验收。本项未宣称整轮浏览器验收通过。
