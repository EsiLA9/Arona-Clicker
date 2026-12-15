# 现行作者结构同步

包管理与内容编辑只有游戏内高级编辑器入口。旧独立页面和 Schema 增补表已退出。

1. 修改真实输入合同：`src/data-services/contracts/datapack.ts` 及它引用的领域类型，或 `src/data-services/datapack/manifest.ts` 的 `CurrentPackManifestSource`。引擎 Effect、Extra、Affector、Trigger 等结构跟随其权威引擎合同。
2. 执行 `npm run gen:schema` 将当前 TypeScript 类型投影到 `src/data-services/authoring/schema/current.gen.json`。禁止手改。生成结果区分必填字段、枚举值、判别联合、字典及递归节点，不含机器路径和时间。
3. 执行 `npm run check:schema` 和 `npm test -- tests/engineering-modularization/current-schema.test.ts tests/engineering-modularization/authoring-current-format.test.ts`。对新分支验证至少一个正例、一个缺字段或错枚举反例，并通过真正的 ZIP 或工作稿入口核对物理指针。
4. 静态检查只描述可读 JSON；业务键、排序、跨文件引用、Effect 在特定上下文的语义仍分别由现行声明、链接及运行领域验证负责。作者编辑能力和写权限归内容策略及工作修订，不由生成物推导。
5. 内置 Base 源变化后运行 `node scripts/sync-base-datapack-bundle.mjs --write`，默认发布分片参照 `npm run datapack:export-base`；开发样例只修改展开目录并运行 `npm run gen:development-packs`，可用 `npm run check:development-packs` 检查。
