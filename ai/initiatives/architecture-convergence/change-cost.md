# 0960 · 典型变更成本：三个真实延伸实验

> **历史测量，不是当前文件表。** 原始测量版本、数据和结论均未改。第 1003～1027 批及后续界面重构将部分路径退役；这些路径使用 Git 的 `提交:路径` 记法。复制到 `git show` 后可读取对应退役前版本的源码（不代表该版本就是当年的测量版本）。当前去向见 [[ai/initiatives/afterclass-playback/retirement|退役台账]]。

## 结论

三个不同领域的实际新功能，在隔离的原版 b1796308 和第八组工作树（组前 9bc9a98d；取样时并行修改尚未全部结束）均执行了真正的生产入口和状态断言。**不是**将模拟函数通过测试等同于玩家入口；实验修改只存在于临时复制的源码，不交付这些三个未请求的正式功能。工作树唯一因实验产生的正式改动是把两个相同 HP snapshot 判定收敛为原规则的 `requiresPartyHpSnapshot`（下文说明）。

| 实验 | 实际手写源文件数（前→后） | 被改文件物理行数取样（前→后） | 静态混合闭包可达（前→后） | 静态值闭包可达（前→后） |
|---|---:|---:|---:|---:|
| Next 背包：只清除搜索 | 2→2 | 759→479 | 825→445 | 56→44 |
| Story 属性：自由显示名 trim | 2→2 | 7,079→910 | 825→744 | 227→187 |
| Map：新目标优先级 highestCurrentHp | 4→3 | 3,129→799 | 101→5 | 46→3 |

文件数仅计本改动必要的作者维护源文件；生成 schema、测试夹具和必要装配单独列出。行数仅是实验修改触及文件的物理行数、不等于开发者实际阅读每一行。闭包用 `experiments/dependency-reach.mjs` 从实际手写修改文件集合起步，TS 解析 src 内静态 import/export edges，排除根自身；混合含类型、值和重导出，值闭包仅沿非纯类型边；不包括动态 imports、非 TS 或测试，不能替代全仓 Atlas，也不能直接推导开发时间或运行性能。直接混合边数（允许两个根重复）：背包22→20、属性115→31、地图31→7。**前两项改文件数没有下降**，真正变化是旧中心职责和依赖访问范围缩小；属性渲染端依然有744个潜在混合可达文件，应继续收窄。

## 实验 1：玩家 Next 背包服务增加「仅清除搜索」

实际需求：在搜索区域追加按钮，只将当前 query 清空，不改变 rarity/type/ownedOnly 自定义筛选，不触碰物品使用或运行存档。两边修改：

- `src/ui/components/inventory/next-inventory-page.ts`（真实 Next renderLeft）。
- `0e666f00:src/ui/controller/controller-actions-inventory.ts`（真实委托点击）。原586行混有区域、强化、升级、重启等入口；新304行背包 owner 消费 `InventoryActionPort`，不是 UIController 整实例。

操作测试使用产品 app factory、真实 UIController.mount、主题切换、真实 Init 进入、service navigation，查找新增 DOM 按钮并 click；确认搜索清空，原 material、ownedOnly=false 保留；转 settings 后旧 button 不再改状态。两边通过（before 1, after 2）；后者另用**完全没有 GameInstance/UIController 实例/registry 初始化的 typed InventoryActionPort**，必要的 root/workspace/mounted/modal.isOpen/render 五类事实/触点，其余 port 能力一旦访问就 throw，执行一次 render，然后 dispose 后不执行。原 binding 类型直接要求 UIController；可以对私有结构进行鸭子替身/类型断言，但不属于稳定公开合同，真实对照使用完整产品。最终 renderer 的其他数据需求仍需正常 app；没有把 UI 测试耗时当作改造收益。

## 实验 2：Story 编辑器自由显示名去除首尾空白

实际需求：给自由显示名控件标记、只对该输入 trim，空白值删除 override 回到角色默认名称；不用修改 StoryDef contract 或运行表现。两边：

- `src/ui/story-editor/property-fields.ts`（真实 `renderStoryNodeBasicProperties` 的 `scalar` 添加属性）。
- 原 `src/ui/story-editor/controller.ts` 私有 `editStoryPropertyInDraft`（6440行中心）；现 `src/ui/story-editor/property-inspector.ts`（270行）同一实际消费方法以导出纯 draft mutation 供 controller/working inspector 使用。

使用真正 authoring model 创建 story、填写 composer/sender、append talklet；真实 property renderer 使用 app context，取得标记的 input。原私有方法通过 Reflect.apply + 显式路径测试（调用内部实现而非伪造新副本；这不等于原公开独立 typed port，原方法事实上不引用 this 如果显式给 path，故不宣称原实现完全不能隔离）。最终直接调用导出的 typed helper；输入 '  Persona  ' 存储 'Persona'，空白输入删除属性。最初前后测试夹具遗漏 composer text/sender 因而没有生成 talklet，分别重跑正确 fixture 后通过；后者再单独确认同一 typed mutation 可在无 app/runtime/controller 的 draft fixture 运行。真实 renderer 仍要 game/registry context，缩减的是需要改动的中心和 mutation 访问面；没有声称整个编辑器已完全独立。

## 实验 3：新增作者 Map 单位目标偏好 highestCurrentHp

实际需求：在已有 Party/Enemy 目标偏好中临时添加「当前 HP 绝对值最大」（非比例），对 Party target 若没有真实 HP snapshot 仍拒绝，避免 fallback 假值。两边均改合同 `fd244af8:src/data-services/contracts/gameplay-map.ts`、纯计算 `gameplay-b-target-selection.ts`、真实声明验证（原 `registry/registry-validate.ts` 1598 行，现 `validation/gameplay-map-action-catalog.ts` 195 行）。原版还必须在长 `gameplay-b-action-preview-resolver.ts`（932行）两处增加 HP snapshot 的拒绝；新拆分之初两份 Party/Enemy 投影中仍有同义 guard，真实收敛为 `gameplay-b-target-selection.ts:requiresPartyHpSnapshot`，双方调用。**正式产品仅保留同义 guard（仍只选最高 missing ratio），新 highestCurrentHp 没有留下。** 因此实验最终只触及三份手写文件，无需改两个投影或 AG1/Grouped/正式 Map owner。两边均在隔离复制树使用原 schema generator --write（生成器不是另一份业务规则；两个 schema 含新增枚举值，日志同为48字段/1238图节点）。若真的交付新规则，还要在必要时更新作者帮助/资源说明；本试验只验证 authored payload / runtime path 而非实际产品 UI 全链扩展。

测试通过真实 `Registry.load` 注册实际 Map，真实 `MapRunService.start/previewActions/commitEncounterRound`：白子3/10、芹香8/10，新友方治疗与敌方攻击都选择芹香；缺少真实 HP projection 拒绝，重复预览不改状态，AG-1 顺序执行治疗与攻击后芹香8HP，回执两个 target 均精确为芹香。原版和组末样本各 1/1；两边 schema generator 均 exit0。原型不是孤立比较函数：真实运行和作者声明接受均验证。

## 独立证据与复现

- 运行器 `experiments/change_cost.py` 使用两个具体输入树复制 src/scripts 到隔离目录，输入源码从不改动；依赖以只读 symlink 复用，真实 tests 运行独立日志。原版 b1796308 的 snapshot 已核对原 inventory 与 story projection blob。输出 `experiments/change-cost-evidence.json` 含每个实际手写修改文件的输入 SHA256、行数、最初结果、重跑更正和闭包数据。
- `python ai/initiatives/architecture-convergence/experiments/change_cost.py <b179源码> <最终源码> <新的隔离输出目录>`
- `node ai/initiatives/architecture-convergence/experiments/dependency-reach.mjs <输出目录>/before <输出目录>/after`
- 初始隔离流程中 before UI1、map1、schema、tsc 均通过；after UI2、map1、schema 通过，编辑器初始夹具两边失败，修正 composer 后 before editor1/after editor2 均通过。after 隔离取样时 runtime.ts 正在参与另一任务，5 个 candidate 控制流 narrowing 诊断与本样本无关；组主确认修复后，仅将该独立 runtime.ts 文件刷新进隔离副本，保留全部实验源和所有原日志，重跑 tsc exit0（before 初次 exit0、after corrected exit0）。初始失败不删除、不假装一次全绿。
- 这份报告只针对代表性延伸。没有测代码理解主观时长，没有覆盖全部 UI、作者工具/Map 规则/节点，未验证原生浏览器或实际用户数据。未把实验功能加入 live src（搜索三种新增标识无命中）。同一旧规则/投影现有回归 `.test-artifacts/0958-story-projection-final.log` 8文件/34通过含AG1两 golden；组末全仓结果由 0961 负责。
