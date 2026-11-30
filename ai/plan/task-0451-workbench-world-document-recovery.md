# Task 0451 · R01-B2 World 文档与恢复入口接管

状态：已完成

施工与产品验收入口为 `/game` 内的高级编辑器。本文的 IAS、Datapacks 与恢复树均指该 Workbench 内的入口。

## 1. 任务目标与范围

交付 R01-B2。World 文档、运行编辑入口与 Workbench 恢复条目通过 0450 交付的公共宿主工作。用户从 IAS、Datapacks、引用和恢复树打开时，活动标签、源身份和写入目标保持一致。后续 World 内部重整从该 Provider 接入。参见 [编辑器内部设计](../../docs/prototype-blueprints/engineering-modularization/06-editor-internals.md)。

## 2. 当前实现

`world-browser-provider.ts` 的 `WorldEntityRef` 包含 Init、Area、Spot。`prepareWorldBrowseSeed()` 为普通 World 文档使用固定 `worldBrowseReuseKey = 'world-browser'`，因此不同资源会改变同一记录的 target。`openEditorResource` 的 `runtime-draft` 分支先匹配 `runtimeEditorRecoveryItems` 并打开候选 World 实例，再调用 `openRuntimeEditorRecovery`。标签激活和关闭另有 World 分支。

## 3. 目标设计

### 文档与来源身份

普通 World 文档身份为 `(providerKey, sourceKey, resourceKey)`。打开同来源同资源时激活已有标签，打开另一资源或另一来源时建立独立标签。显式复制始终得到新的 `instanceId`。已打开的 scanner 使用同一规则。版本凭据用于读写、恢复及重绑定校验。合法元信息更新只替换凭据。

```ts
interface WorldDocumentRef {
  resource: { kind: 'init' | 'area' | 'spot'; id: string };
  source: {
    sourceKey: string;
    packRecordId?: string;
    digest?: string;
    runtimeRevision?: number;
  };
  access: 'browse' | 'edit';
}

type WorldOpenRequest =
  | { kind: 'open'; document: WorldDocumentRef }
  | { kind: 'recover'; document: WorldDocumentRef; recoveryId: string };
```

`resourceKey` 由资源种类与规范 ID 派生。Provider 使用既有显式来源标识生成稳定 `sourceKey`。确切包记录有独立来源标识，缺少包记录的有效内容用运行来源身份表达，缺失来源的恢复记录保留原绑定。`digest` 和 `runtimeRevision` 属于版本凭据。`recoveryId` 只在恢复请求中临时解析，解析后从标签记录移除，标签身份仍由三个文档字段决定。标签只保存引用和浏览状态。普通打开与恢复都先核对来源、读写资格和编辑会话绑定，再决定复用或准备候选。

以 0450 的准备端口承接既有 IAS／Runtime 内容句柄，旧写入口仅承担既有显式操作的过渡兼容。普通打开、恢复候选读取与标签切换均不调用临时载包或热写。M04 接入后，Provider 将源标识和实体定位解析为 `workingCopyId`、规范文件路径、声明位置与期望 `fileRevision`，并消费同一个文件缓冲。Registry owner 只服务运行视图和已有运行来源解析。见 [文件内容迁移合同](../../docs/prototype-blueprints/engineering-modularization/07-file-content-ownership.md)。

如果历史记录 A、B 指向同一来源和资源，且 A 已经绑定当前可写会话，打开 B 时保留 A、展示冲突并保留 B 的原始恢复数据。用户可在明确确认且已妥善保存 A 后，将恢复内容换入同一编辑目标。重复打开同一恢复记录可直接复用；显式复制浏览标签仍共享该编辑会话。此冲突规则适用于历史草稿，M04 将为各实体统一交付每原始包一个可写工作副本，后续恢复都归入该副本。

| 来源情况 | 入口行为 |
| --- | --- |
| 当前生效的记录 | 按资格浏览或编辑。 |
| 未激活普通包 | 本批在管理或配置视图可见，显式载入才纳入运行来源。M04 可从作者视图打开原文件或已存在的工作副本。 |
| 显式临时加载 | 可浏览并标明临时来源，编辑仍检查写资格。 |
| 未激活编辑包的已有草稿 | 本批保留旧 Runtime 提交对显式加载的要求。M04 文件编辑及恢复以工作副本权限为准，可在游戏未启动时完成。 |
| 来源已删除 | 保留恢复记录与不可用原因，用户能继续处理当前文档。 |
| 只读来源 | 提供浏览，写命令返回只读原因。 |

### 恢复准备与提交

`prepareEnter` 只读核对来源、资源、恢复资格与内容引用，准备目标视图与路由。恢复树的显式打开先验证恢复记录和冲突。有内容替换时要求明确确认，由既有内容端口独立提交，再打开已恢复目标。可直接读取既有草稿时准备引用即可。旧 `openRuntimeEditorRecovery` 拆出纯读取和显式写入。恢复命令失败保留原内容，挂载失败保留旧界面与已确认持久化的内容。查询、列表和投影走只读路径。

## 4. 施工方案

1. 从 `prepareWorldBrowseSeed` 与 `runtimeEditorRecoveryItems` 对照 IAS、Datapacks 和恢复树。删除普通文档的固定复用键，按文档身份查找。有意打开 World 启动页时，使用现有活动/最近文档或明确选择默认资源。
2. 将余下 World 打开、标签激活、背景关闭和活动关闭改接 0450 宿主；迁恢复请求的精确匹配与目标预备，保留实际写入、显式载入与导出命令的行为。
3. 对照有效来源、普通未激活记录、显式临时来源、未激活编辑包草稿和来源缺失。移除中央 World 生命周期分支，用迁移前调用表核对剩余运行编辑独立入口。

## 5. 依赖与施工边界

0450 验收后，World Provider 的内部实现可与 0452 的 Provider 内部实现并行。中央资源分发、标签切换、关闭及路由先合入 0451，再合入 0452，随后验收双向切换。0453 消费接管后的打开和定位。Enhancement 暂沿现有入口，R02-C 负责其文件定位、表单适配与导出衔接。现有 Runtime 热改和临时载包归暂缓范围。

[[ai/plan/task-0456-authoring-form-save-apply-restart]] 使用本 Task 提供的来源与恢复入口定位 Init、Area、Spot 的实际文件，接管领域表单写入和历史草稿导入。Provider 只打开和定位资源，由工作副本管理编辑内容。

## 6. 验收标准

- World A、B 可同时打开并反复返回。同一来源同一资源经不同 Explorer 打开复用同一标签，同一资源绑定不同来源以及显式复制各自独立。摘要合法更新后标签身份仍稳定。
- 无法编辑的来源仍按现有资格可浏览或拒绝。未激活普通记录与有效内容树分开，显式加载动作才改变运行内容。
- 从恢复树打开可恢复草稿。注入来源失效、实际恢复准备失败及目标挂载失败，旧文档仍可工作，实例列表、活动 ID、历史与路由无半恢复状态。
- 对同源同资源的两条历史恢复记录验证正常复用、拒绝自动替换、确认后换入，以及换入失败时的恢复。保留两条历史记录的数据，全程只有一个可写编辑目标。由 IAS、Datapacks 与引用分别打开目标，确认复用既有写入口和草稿引用；M04 接入时再验证三条路径解析到同一文件位置。
- Enhancement 从既有入口继续可用。
- 通过 `runtime-editor-world-browser`、`runtime-editor-persistence` 及 Explorer 入口验证。真实 World 标签激活和关闭归宿主。

## 7. 工作项

- [x] 落实文档与来源身份，退出普通 World 固定复用键。
- [x] 改接其余 World 资源、恢复和生命周期。
- [x] 验证来源、恢复失败、返回行为和中央分支退出。

## 8. 施工记录

普通 World 文档使用包来源或 Runtime 来源与资源键复用。IAS 树、包树和引用共享同一打开路径。摘要和运行代次单独记录，显式复制只产生新标签。恢复请求先验证精确草稿身份，与普通标签共享规范资源身份。历史草稿冲突在宿主切换前确认并保存当前草稿，恢复面板在工作台提交后打开。Runtime 草稿缓存以草稿身份索引，旧本地持久化仍是单会话兼容格式；已登记工作副本的历史草稿继续只读查看。

本地 `3ebe2ba` 交付基本实现。World 浏览和入库集成回归 36 项通过，覆盖来源和资源复用、显式复制、关闭标签和跨 Story／World 切换。补充回归从实际 Workbench 打开分发注入两份同源恢复草稿，验证取消、保存失败、候选挂载失败都保留原绑定，确认后复用原标签并只打开新草稿一次。World 栏位绑定使用实例和恢复来源，准备动作由文档注册提供。旧持久化仍只保存单个活跃 Runtime 会话，历史恢复入口兼容此格式。
