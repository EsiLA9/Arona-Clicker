# Task 0577 · 前端失败清单与受控工作台夹具

状态：待处理

## 1. 任务目标与范围

让每条旧失败都有真实行为判据和唯一承接位置。归属 [[ai/initiatives/frontend-services/README|服务边界与迁移]]，对应 [[ai/initiatives/module-health/reports/task-0542|审查 0542]]。

## 2. 当前实现

历史 186 条失败混有工具、Story、World 与进程池错误。0545 已处理归档和协议样本，不能把 176 条模块归属计作 176 个产品缺陷。

- `src/ui/story-editor/controller.ts`，直接引用见 `src/ui/controller/controller.ts`
- `src/ui/runtime-editor/world-authoring-source.ts`，直接引用见 `src/ui/controller/controller.ts`

## 3. 目标设计

以文件和完整用例名关联旧清单及新结果，逐条标为现已通过、初始化失效、产品回归、已撤需求、环境阻断或未报告。每一类要有可重放证据，缺失测试不能算通过。

共用当前可写包、只读依赖、双实例、可控写入失败和慢请求夹具。由真实入口创建文档，禁止直接伪造已完成的 DOM 或绕过定位。

## 4. 施工方案

优先复演 Story Logo 手势和目录创建三例、World 返回、说话人、顶栏和主题；只替换失效夹具。旧断言退出时登记当前需求与替代用例，产品故障交回具体任务。

## 5. 依赖与施工边界

可独立启动。可先复演现状和编写失败样本。按[[ai/initiatives/engine-pipeline/transition|开发期切换与联合验收]]核对职责和退出条件。

直接后续为 [[ai/plan/task-0600-ui-accept|0600]]。

## 6. 验收标准

重跑前后按完整标题对账，进程中断单列。刻意撤掉写权限仍能捕获拒绝。每项在 0600 前有结果、责任项和未验说明。

定向回归从 `npm test -- tests/ui/story/story-editor-authoring.test.ts tests/ui/runtime-editor/runtime-editor-world-browser.test.ts` 开始。

## 7. 工作项

- [ ] 提交历史失败到新用例的逐条映射。
- [ ] 交付无需旧编辑页的共享夹具。
- [ ] 记录实际改动、退出入口、回归证据与未验范围。

## 8. 施工记录

待施工。
