# Task 0939 · 正式内容、定义工厂与主题服务

状态：待处理

## 1. 任务目标与范围

把静态定义和运行中的内容使用分开，完成产品层剩余依赖收口。

## 2. 当前实现

content/def-factory、default-datapack、base-datapack-source、src/data 与 services/presentation 相邻但职责不同。

主责索引 0939 共 39 条。基准路径样本 `src/arona-clicker/content/affector-packs.ts`、`src/arona-clicker/content/base-datapack-source.ts`、`src/arona-clicker/content/def-factory/area.ts`。

## 3. 目标设计

静态内容、构造器、正式打包与玩家主题应用各有入口。内容只描述规则和资源，不能初始化运行对象。高内聚声明表允许保持规模。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。检查内容装载和按需消费，清理由导出聚合或主题默认值形成的反向环。核对基础数据、测试数据、作者主题与正式主题之间的边界。总结 Runtime 残余业务。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/runtime-composition/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0938，只以本项实际消费的既有成果为前置。保持序列化格式、已采用内容身份、交易顺序、正式写入与可恢复语义。隔离测试存储。禁止为降低扇出改用万能依赖容器。

## 6. 验收标准

核对 current-base-export、现有主题测试、基础包启动与切换。保持内容标识、顺序和默认色不变，列出保留的大型声明和装配文件。

## 7. 工作项

- [ ] 核对入口、状态所有者、主责路径和行为对照。
- [ ] 检查内容装载和按需消费，清理由导出聚合或主题默认值形成的反向环。
- [ ] 核对 current-base-export、现有主题测试、基础包启动与切换。
- [ ] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

待施工。
