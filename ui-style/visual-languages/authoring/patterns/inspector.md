# Inspector、属性表单与页签

> 当前相关回归见 `tests/ui/workspace/neo-story.test.ts`。文中带提交号的测试为历史用例，可用 `git show 提交号:路径` 查阅原始断言。

**已采用的复用约定。** 本页以列出的现有实现为准。组件专用尺寸、构成和特例适用于对应界面。

## Story 概述和节点属性

Story 右栏未选节点时用「概述／关系／Flag 表」三个页签；概述提供身份色卡、名称、公开简介、Story ID、Mod、来源、版本及本篇角色。选择节点时切换为对应属性，不叠加旧工具包。关系与 Flag 页复用 NEO 关系卡及精确来源的跳转。选中历史声明时所有编辑入口锁定，版本来源必须明确；没有同版本引用证据不得跳到当前引用。

节点类型 Switch 为 Talklet、Click、Operation、Transfer、移动到 Area／Chara。Talklet 与 Click 提供「内容／外观／演出」；其他类型仅展示其适用内容。切换节点类型时清除目标类型禁止的字段，例如 Click 不保留 Talklet 的头像呈现、模板或输入节奏，却保留共用 style 和 layout。普通字段、引用、条件及动作使用 `neo-fields.ts` 与共享 `neo-controls.ts`、Navi、条件树对话框。有序集合通过对应领域列表命令写入而不是整块自由 JSON。

## Click 与 Choice

Click 单按钮的正文、基础按击次数和随机增量在内容页；结果或转移由后续独立节点表达。基础次数是可选 press 结构的必要正整数，清空基础次数移除整组；随机增量不能脱离基础次数独立写入。Choice 每个选项使用稳定 ID 和独立文案，按选项提供条件与局部 Flag 引用。条件使用共享条件对话框，确认后才提交，不将旧禁用条件默认为可见条件。避免为 Choice 伪造共同的正文或结果字段。

## 外观与演出

Talklet 外观可设置模板、气泡位置、文字对齐与头像（按内容类型选择适用字段）；Click 仅设置共用局部文字／按钮样式。演出页支持流式／定位、X/Y、锚点及适用 Talklet 的输入节奏。各页恢复默认操作只重置该组。数字输入的空白和 0 保持不同语义；无效输入不提交，局部原始值、焦点、组合输入和滚动保留。参考 `tests/engineering-modularization/r1-regressions-story-forms.test.ts` 与 `neo-story-pending-input.test.ts`。

## StoryEntry 中栏页签

Entry 使用 `neoDocumentColumns()`，中栏「基本信息／奖励信息／详细门控／编排与归属」切换活动正文，每页独立滚动。基本信息使用身份预览及普通字段，奖励等列表复用效果、门控和引用控件；编排与归属由本页表达目录关系及入口相关的作者声明。右栏展示 Entry 身份、来源和版本以及关系和 Flag，不在这里重复一份可写表单。保存与重试按当前文档命令和回执呈现；历史态可查阅已明确的关系，不授予写权。

源码为 `story-editor/view.ts` 的 `createNeoEntryColumns()`、`authoring-view.ts`、`neo-fields.ts`、`working-entry-fields.ts`；公共装配和样式见 `workspace/neo-document-columns.ts`、`css/neo-document-shared.css`。回归见 `tests/ui/workspace/neo-entry.test.ts`。
