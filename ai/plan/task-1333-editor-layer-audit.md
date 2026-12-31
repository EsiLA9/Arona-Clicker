# Task 1333 · 建立五层职责与端到端样本清单

状态：待验收

## 1. 任务目标与范围

给后续调查建立可复用的调用链与证据格式。

## 2. 当前实现

从 ui/main.ts、runtime-ui-host.ts、editor-application/application.ts、documents.ts 到实际 Provider。目录名不足以说明谁持有状态。

## 3. 目标设计

按引擎、文件服务、编辑管理、UI 组件、NEO 页面记录实际职责。分清静态依赖方向与事件回传，允许合理跳层。

## 4. 施工方案

选普通实体可选字段、Story/Entry 关联创建、IAS 默认区域增删、Map 节点移动、Pic 替换、Markdown 失败重试。记录入口至写入、回执、视图更新的完整链路，另列正式采用对运行实例的影响。

## 5. 依赖与施工边界

可与维护组并行。记录 HEAD 和并行修订，后续仅复核受影响链路。 遵循 [[ai/initiatives/editor-layer-audit/README|专题约定]]。

## 6. 验收标准

每例给出实际路径和符号、数据身份、权威写入点、失败归属、相应测试。写清谁发起、谁裁定、谁提交、谁刷新。

## 7. 工作项

- [x] 建立分层基线
- [x] 完成六条代表链路

## 8. 施工记录

以 8b417b8d 主产品与 86c97e74 并行修订为基线，核对启动、实际 Provider、作者存储与采用隔离，完成 Item 可选售价、Story→Entry、IAS 默认集合、Map 拖动、Pic 替换、Markdown 失败重试六条调用链和对应已有测试。无产品修改、未重跑测试。

证据：[[ai/initiatives/editor-layer-audit/evidence-1333|1333 调查交付]]。本专题只读产品源码与已有测试，未修改产品或用户数据，等待负责人验收。
