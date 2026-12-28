# Task 1059 · 统一作者文件位置与实体身份解析

状态：待验收

## 1. 建设目标与范围

文件目录并不是业务归属。现有读取包级配置/资源定义时强制要求规范路径，实际 Base 的 manifest 声明别处造成漏读。

## 2. 当前实现

基线 209003f2。依据正式源码、实际 base@1.0.3 产物及 Datapack 审查（2026-12-28），以当前源码核实为准。

## 3. 目标设计

工作稿按 manifest definitions 及声明 key 查找、修改实际源文件及 JSON 指针，忽略非声明文件；保留历史版本只读及原文件格式。明确新增实体的唯一规范路径。

## 4. 施工方案

核对 entity-setting-working、resource-definition-working、entity-document、working-definitions 的读取和新建分支，消除范围硬编码，防止同路径相撞。

## 5. 依赖与施工边界

依赖：1058。保留单 main 工作树、不推送、不修改用户存档；不将运行期聚合强制文件化；不维护无价值历史兼容。

## 6. 验收标准

真实聚合作者文件、混合字段、私有文件排除、保存同源字节范围、重名防覆盖、历史版本和新建测试。

## 7. 检查点

- [x] 实际消费者迁移
- [x] 针对性验证
- [x] 回写结果与待人工验收事项

## 8. 施工记录

2026-12-28：负责人正式授权开始。基线 209003f2，工作树干净；用户要求单一图像资源管理及独立实体设计。

1059: manifest definitions now drive working resource, settings and normal declaration reads; mixed document updates preserve siblings, private JSON does not participate, and automatic entity creation rejects occupied paths without mutating the draft. Existing physical paths and historical snapshots remain unchanged.

Validation: tsc --noEmit passed; targeted Vitest entity-files, author-required-creation, neo-story, neo-entry passed (4 files, 48 tests). Further independent/browser acceptance remains with 1062.

Supplement: malformed current manifests fail closed rather than exposing private JSON. World removal now uses the same declared-row removal path (including reference checks), and mixed source fields remain intact.

1062 联合验收：真实 Chrome 在正式复制/采用的作者副本中读取 canonical Area/Theme；保存 r1 后上一大版本/上次可运行只读、当前编辑回到自己的源文件，引用与现行运行值未被改写。详见 result.md。
