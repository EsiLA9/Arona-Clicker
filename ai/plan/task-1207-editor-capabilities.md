# Task 1207 · 分离作者工作副本与玩家运行来源

状态：待验收

## 1. 任务目标与范围

以显式作者来源、包、版本、文档及修订确定读取与权限。未采用的有效工作副本可独立编辑，包库、历史、外部依赖与运行预览按来源只读。

## 2. 当前实现与调查入口

editor-application/author-sources.ts、documents.ts、workspace/author-view-contracts.ts、author-file-versions.ts 和 AuthorContentSession。 从当前工作树核实直接消费者、既有测试和已落地变更，UI 路径相对 src/ui。

## 3. 目标设计与施工方案

检查 world-browser.ts 的 runtimePackAvailable 前置和 worldConditionContext 的 registry 回退，修正所有同类路径。将树、预览、候选、条件、关系、来源重试接同一作者上下文。当前作者版本不能从玩家实例拼补。

记录实施前后真实调用路径与仍保留的职责。已有成果可直接核验证据并补缺，不重复建设。遵循 [[ai/initiatives/editor-capabilities/README|专题边界]]。

## 4. 依赖与施工边界

前置与协作要求为1206。保留现有工作稿与其他施工差异。以[[ai/initiatives/editor-capabilities/layers|分层与工具组合]]与[[ai/initiatives/editor-capabilities/member-inventory|成员及工具底表]]确定范围。无旧 UI、旧格式或旧偏好兼容义务。

## 5. 验收标准

用运行包 A、未采用工作副本 B、同 ID 不同内容与依赖 C 验证。B 独立打开保存，A 不变，C 不获写权，缺来源能原位重试，历史不串稿。

## 6. 工作项

- [x] 分离作者工作副本与玩家运行来源，核对实际入口及受影响消费者
- [x] 完成上述正反例验证，登记证据、偏差和未覆盖项

## 7. 施工记录

作者树统一 editorPackSources；作者上下文读取当前具体 record、依赖闭包及对应工作副本，拒绝同名候选的不明确目标；World、Story、Entry、Navi、普通实体、配置通过此路径。未采用 B 的真实工作副本保存不修改运行 A；依赖 C 有读权无写权。neo-source-final 3 文件12项全通过（含 A/B/C、工作副本和 NEO Entry），旧原件 key 保持。浏览器未全面测试所有实体历史/来源重试。


追加重要修复：AuthorContentSession 的 history/probe/choice/clear 固定 exact author record+epoch；运行默认 selections/candidate capture 仍按正式采用组合。两份同Mod同ID的编辑包从原全局逻辑实例冲突改为 exact author scoped identity。真 Chrome neo-specialized-owner-history-verified 1/1：A adopted baseline 与 B 未采用 baseline 分别真实切换；B旧120只读、回current0、清除B不清A；Gacha/GameplayB 入口写入不改变玩家实例。会话18/18通过。
