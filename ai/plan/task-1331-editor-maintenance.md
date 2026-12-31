# Task 1331 · 定位并修复开发包漂移

状态：待验收

## 1. 任务目标与范围

查明 addition-test-0.1.0.zip 的字节差异，恢复开发包可复现生成。

## 2. 当前实现

scripts/sync-development-datapacks.mjs 从 sources/addition_test 等目录生成并解析 ZIP，再逐字节比较。1269 前后均失败。

## 3. 目标设计

保留严格比较。区分源内容变化、检出换行、遍历顺序、时间戳、压缩参数或工具版本。

## 4. 施工方案

记录修订和依赖版本，在隔离目录生成两次。逐项比路径、解压后字节、归档元数据与 Git 原始内容。以 area-achievement-demo 为对照。证实源为权威后按根因最小修正并按需更新目标产物。

## 5. 依赖与施工边界

独立。若已交付 ZIP 独有业务内容，保留双方并列出冲突等待裁定。不得全局规范化用户文件或忽略差异。 遵循 [[ai/initiatives/editor-maintenance/README|专题约定]]。

## 6. 验收标准

独立检出按锁文件安装，连续两次 check:development-packs 通过。验证两包解析与声明、资源无意外变化，隔离副本改动源文件仍能报错。

## 7. 工作项

- [x] 定位首个不同条目和原因
- [x] 复验生成与漂移反例

## 8. 施工记录

- 基线 afd039f0，Node v26.7.0、npm 11.19.0、JSZip 3.10.1、Vite 5.4.21。独立临时检出使用相同 lockfile 运行 npm ci --offline（成功；无额外审批安装脚本）。未创建产品分支或 worktree。
- 初次干净检出 `check:development-packs` 正确报告 addition-test 漂移（退出 1）。逐条比较 Git blob、工作区、旧 ZIP 与独立生成 ZIP：addition-test 的 8 条路径及排列相同，6 条内容完全一致；03-systems.json 为 1783 → 1748 字节、04-records.json 为 2458 → 2408 字节，差异仅 CRLF → LF。两条 JSON 的解析值完全相等。归档时间、压缩类型、平台属性、标记以及 extra/comment 均一致；仅内容变化的两条 CRC 与长度变化。对照包 4 条路径及整个 ZIP 字节完全相同。旧 ZIP 未包含独有业务内容。
- 两个源文件的工作区曾被写入 CRLF，Git blob 一直为 LF，已有 .gitattributes 指定 LF。仅恢复这两个已证明等价的本机开发源文件为 LF（不形成 Git 内容差异），更新 addition-test ZIP 为独立检出实际生成的版本。无序列化器改写，无比较降级，不处理外部作者文件。
- 独立生成两次的 SHA-256 均一致：addition-test = d2b422e766f373981b3b3ccd46f8ad17edbe124eab127ce73bdcc03dd95334f0（旧包 684dafb3d014cab050f2aecb012c68dc3306d11e6154dfc9781e4a3fe2c69ca8）；area-achievement-demo = 155b85fe1aa1d82ad34cc65ae5641853c17f4d121a8366fd7b3c4fefbe21a0ed。
- 独立连续两次严格检查均通过，主工作区严格检查通过；脚本每次调用正式 ZIP parser 验证两个包（8/4 项）。在独立副本将 manifest name 改为有效的新值，check 以退出码 1 检出实际漂移；恢复源后再次通过。未改用户数据或游戏规则。
