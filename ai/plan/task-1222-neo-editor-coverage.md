# Task 1222 · 退出旧会话并接通当前稿保护

状态：进行中

## 1. 任务目标与范围

退出旧 Runtime 会话与恢复树，无旧格式读取、迁移、导出、兼容或旧 UI 恢复义务。当前工作稿和历史只读是现行能力。

## 2. 当前实现与调查入口

runtime-editor/recovery-tree.ts、actions.ts、persistence.ts、utilities/legacy-authoring.ts 及 runtime-draft 注册。 从当前工作树核实直接消费者、既有测试和已落地变更，UI 路径相对 src/ui。

## 3. 目标设计与施工方案

追踪 recovery-tree、runtime-draft 注册、旧存储键与共用保存服务。移除旧会话新建和路由依赖，仍在使用的当前稿功能直接接正式文档。历史遗留数据允许不读取，禁止主动删除用户磁盘或存储。

记录实施前后真实调用路径与仍保留的职责。已有成果可直接核验证据并补缺，不重复建设。遵循 [[ai/initiatives/neo-editor-coverage/README|专题边界]]。

## 4. 依赖与施工边界

前置与协作要求为1208、1217。与 1218–1221 独立推进。保留现有工作稿与其他施工差异。以[[ai/initiatives/editor-capabilities/layers|分层与工具组合]]与[[ai/initiatives/editor-capabilities/member-inventory|成员及工具底表]]确定范围。无旧 UI、旧格式或旧偏好兼容义务。

## 5. 验收标准

空环境与带有旧键的环境均进入正式工作台。旧格式不参与解析；当前稿失败、重试、冲突、关闭保护和有效当前历史版本读取正常。旧会话无法恢复不阻断。

## 6. 工作项

- [ ] 退出旧会话并接通当前稿保护，核对实际入口及受影响消费者
- [ ] 完成上述正反例验证，登记证据、偏差和未覆盖项

## 7. 施工记录

正式 /game 启动已有 retireLegacyAuthoring 拦截旧 Runtime/Story local loader；neo-source-final 真实 NEO Entry 在此启动条件下可读未采用的作者文件，预置旧 localStorage 两 key 不变。尝试撤旧 loader/持久化/恢复注册及打开 fallback 的整体补丁和单独旧 runtime-draft 注册退出均被权限审查拒绝，未落地，不再重试；清退物理入口仍阻塞，不宣布任务完成。
