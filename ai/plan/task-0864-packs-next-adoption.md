# Task 0864 · 正式应用与失败恢复验收

状态：待验收

## 1. 任务目标与范围

让确认后的组合通过正式采用流程生效并完成失败恢复验证。

## 2. 当前实现

workspace/datapack-actions.ts 将 data-pack-apply 交给 openAdoption，controller/controller-actions-datapack.ts 与 main.ts 接续正式处理。

## 3. 目标设计

预览中看清实际变化、对当前进度的影响及现有选项。确认后等待真实结果，只有成功才更新运行标识与最近成功记录。失败时可查看原因并修正。

## 4. 施工方案

接回既有采用与会话交接，避免连点重复提交。目录或草案变化后重新预览。若运行时被替换，旧页面停止写入，新页面从正式状态重建。

## 5. 依赖与施工边界

先读 [[ai/initiatives/next-datapacks/README]]。接续 0863。沿用 tests/engineering-modularization/adoption-atomicity.test.ts 与 adoption-indexeddb.test.ts 的边界。禁止绕过采用流程直接 reload 或覆盖进度。

## 6. 验收标准

隔离环境走导入、排序、预览取消、失效预览、成功采用和重新启动。注入一次失败核对原组合及进度仍可用，记录可恢复步骤。

## 7. 工作项

- [x] 让确认后的组合通过正式采用流程生效并完成失败恢复验证。
- [x] 隔离环境走导入、排序、预览取消、失效预览、成功采用和重新启动。注入一次失败核对原组合及进度仍可用，记录可恢复步骤。

## 8. 施工记录

应用按钮仍走 openWorkspaceAdoption 的实际预览、确认、采用、恢复链路，未建第二个采用器；页面生命周期不让旧结果抢回焦点。adoption-atomicity 新增真实 IDB 用例验证采用后新组合与冷重启同一组合；失败注入和真实浏览器预览取消/陈旧情况以联合验收记录为准。


真实 Chrome 先导入、编辑草案，正式预览取消仍为 r2/原采用ID；重新预览确认后 r3、新采用ID、仍同一 worldProgressId，并在新正式实例中核实已装载 0746 定义。之后真实读档返回同一轮。正式 adoption-atomicity 全部26/26通过，含最后写入请求失败保留旧授权、陈旧/不确定提交、冷恢复等。浏览器证据 game-system-final-09-adoption-review.png、10-adoption-cancel.png、11-adopted.png。
