# Task 0651 · 工作台会话、切换事务与宿主边界

状态：待验收

## 1. 任务目标与范围

归属 [[ai/initiatives/workbench-core/README|高级编辑器工作台架构与交互复用]]。

作者在 Story、World、实体、工具之间切换，失败时原页仍可继续操作。让新增普通文档只需注册 Provider 和业务适配。

## 2. 当前实现

src/ui/controller/controller.ts 的 registerWorkbenchDocuments、transitionWorkbench、endEditorSession 与 src/ui/workspace/editor-workbench.ts、browse-instance-manager.ts 共同维护会话。路由、挂载和回滚仍交织。

## 3. 目标设计

工作台负责切换事务与实例生命周期，实例管理器独占顺序、活动与复用。宿主只提供路由、渲染挂载、游戏暂停租约及通知。Provider 负责业务准备、离开检查与释放。明确准备、挂载确认、提交、回滚、销毁各阶段唯一责任人。

## 4. 施工方案

先锁定旧行为，再迁移注册和切换，最后迁移退出清理。挂载成功后才发布新活动状态、记录偏好和释放旧视图。切换失败恢复原命令凭据。删除平行分派分支。

## 5. 依赖与施工边界

首项。保留已受理写入的独立生命周期及既有游戏恢复语义。无需重写游戏路由或另建事件总线。

## 6. 验收标准

用测试 Provider 完成打开、复用、复制、关闭和撤出，无需新增 Controller 类型分支。注入离开拒绝、挂载失败、迟到回调，旧页输入和命令仍有效。双窗口仅最后退出释放暂停，原本暂停的游戏不启动。

## 7. 工作项

- [x] 核对施工基线。验收时 HEAD 为 7022f2c8，标签恢复、启动位置、调试跳转与部分 Story 改动仍在本机工作树。核实相关入口后再施工，保留已有改动。
- [x] 补充上述行为回归，按施工方案迁移并清理旧分支。
- [x] 通过 npm test 运行相关套件（workbench-registration、entity-document-close、r1-regressions-pack-recovery），核对类型检查和真实操作，记录证据与未验项。

## 8. 施工记录

2026-12-19，本机 7022f2c8 叠加既有工作区修改。EditorWorkbench.switchView 接管意图、准备、挂载确认、回滚与提交后释放，endSession 统一退出清理。Controller 保留路由、DOM、游戏租约和业务入口适配。内置文档注册移至 src/ui/controller/workbench-documents.ts。通用 openWorkbenchDocument 用于已打开的工作台，Story 与 World 继续提供各自的首次进入参数。未启动 0652–0655。

测试 Provider 覆盖复用、复制、离开拒绝、原输入与 Ribbon 回滚、旧写权限失效、关闭释放及撤出。补测未确认挂载和迟到提交。中途发现绑定时提前捕获 World 定位方法导致失效测试失败，改为调用时读取，保留原断言。

最终 npm test -- workbench-registration entity-document-close r1-regressions-pack-recovery ui-host-lifetime author-content-version-workbench dev-navigation-routing author-version-provider-targets entity-document-views editor-theme-memory author-file-version-selection r1-regressions-layout-recovery 通过 11 套 63 项，含双宿主、主动停止、保存冲突与布局失败。tsc --noEmit 与 git diff --check 通过。未跑全量。Chrome 和 Chrome Headless Shell 启动均未生成 DevToolsActivePort，未进入浏览器场景。首个复核动作是在具备浏览器调试端口的环境执行 node scripts/check-browser-adoption.mjs --content-versions-proof-dev，核对切换与退出。证据在 .test-artifacts/651-browser.log 和 651-shell.log。
