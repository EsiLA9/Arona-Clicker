# 0576 · E2/E3 复演：消费回执改版，不改跨线语义

本次独立检出 `e5f2aeb3b6be2ae78ad67f9d8853f9d2cc582567`，树 `f6702add9d76ff748f61946de7ab03fa675abee7`。Node v24.24.0、Vitest 2.1.9、Linux；复用同锁定依赖。使用真实 Runtime、ZIP 解析、规则链和正式采用存储适配器；IndexedDB 环境为替身，不代签浏览器交互或原生事务。

## 为什么保留两个补丁

[原档案](0576-resource-crossing.patch) 坚持旧 0576 证据，不作覆盖，SHA-256 `3e3d8af89a8443312e5ddc82454f5ae5133b0330b7657cbb6345eb488513589f`。它按原说明用 `--unidiff-zero` 可应用；普通应用不能通过。当前用原档案实跑为 13 通过、2 失败。两处都在共享物品夹具把已提交结果错判为失败：旧断言要求 `{success:true}`，实际调用在当前引擎返回 `{status:'committed',result:{itemId,owned:0}}`；此时还没执行下游跨线账断言。其余 6 个实验用例（阈值、缺字段、强链接、Story 追踪和回滚）及 7 个结构用例均通过，不把这两处断言失败推断成规则退化。

[当前可逆复演补丁](0576-resource-crossing-replay-e5f2aeb3.patch) SHA-256 `99f8febbbaaff9ecdd09ecbea488fb3ee3f0917a40f7696e43666cf718371514`。本次留常规上下文，使普通 `git apply --check` 可核查。仍只包含六个手写产品实验文件（+27/-3）和一份 257 行夹具；夹具只换共享的成功回执断言，不添运行兼容层、不降低数值、来源、观察与失败回滚条件。生成结构不进补丁。

## 实跑证据

- **E2：15 通过，0 跳过，0 失败。** 8 项玩法与 7 项现行结构。序列 X 依次为 29、30、30、31、25、34；两份计数为 0/0、1/1、1/1、1/2、1/2、2/3，30→30 没有伪造账户事实。禁用包后真实重穿仍是 2/3，重启用不补发，新的穿越才到 3/4。先行规则把 40 改为 25，跨线仍使用真实 0→40，实时余额条件不奖；Story 可追到该事实。必要规则失败仍不发布并不保留账、剧情历史或新采用记录。负阈值、超精度、缺字段、缺资源分别拒绝。TypeScript、架构和结构校验通过。
- **E3：17 通过，0 失败，另 7 跳过。** 通过项为 9 个纵向、7 个结构及 1 个撤回拒绝；7 项仅在实验实现存在时运行，已按设计跳过、不归入通过。撤出源码后保留同份实验 ZIP 夹具，以 `experiment.json#/triggerDefs/0/on/kind` 的 `shape.variant` 拒绝，先前采用头及持久记录不变。这个验收不要求由实验版生成的旧存档兼容回读。
- **物理撤回。** 结构 1210→1212→1210；试验结构 SHA-256 `9f1747bb6d71eba4817b78149d60d6a809e4191bedca3ff4f4142bef6b96461b`。末次 SHA-256 `d1f3d327105ee659bac26453fbcf43566d3eb2153a7312dceb72b4cf1aa9ce61` 与检出时文件及 Git blob 均逐字节相同。删去唯一的临时夹具后，产品源码、锁文件、生成物和整个 Git 工作树均零差异；活动源码没有 selector、试验规则版本或试验环境变量。没有通过重置整棵树冒充撤回；只逆向应用记录补丁并重新生成。

原红灯日志 SHA-256 `7e2e44db7a081ae5726a48adef89f9e0fbe8fa6a0248046768519d06d43f356c`；E2 `2bce04e6d01e1fdf45b42265981d313c47d9a4745d3c9a940445f28eade8872e`；E3 `25a69a603e7d2767d8448d133cbed060d07fda5b07ef9cfd85d789949a974f1c`。这些结果只签名所列快照；后续整合候选应独立验证其源码。

## 复演顺序

从上列快照另开干净检出，复制补丁到检出之外，在该检出准备锁定依赖：

```sh
patch=/outside-checkout/0576-resource-crossing-replay-e5f2aeb3.patch
sample=tests/engineering-modularization/engine-vertical/e2-experiment.test.ts
schema=src/data-services/authoring/schema/current.gen.json
git apply --check "$patch"
git apply "$patch"
npm run gen:schema
npm run check:schema
npm run check:architecture
node node_modules/typescript/bin/tsc --noEmit
npm test -- "$sample" tests/engineering-modularization/current-schema.test.ts --maxWorkers=1 --minWorkers=1
git apply -R --exclude="$sample" "$patch"
npm run gen:schema
npm run check:schema
git show "HEAD:$schema" | cmp "$schema" -
git diff --exit-code HEAD -- src package-lock.json
ENGINE_E2_REMOVED=1 npm test -- "$sample" tests/engineering-modularization/engine-vertical/product.test.ts tests/engineering-modularization/current-schema.test.ts --maxWorkers=1 --minWorkers=1
# 删去本轮临时样本，核对没有忘记它或其他未跟踪文件。
rm -- "$sample"
git diff --exit-code HEAD
test -z "$(git status --porcelain --untracked-files=all)"
```

## 58a94ae1 整合候选复验

另在完全独立的干净工作树检出 `58a94ae10205cea292e1ad14f2b465e15c714f59` / 树 `699e420e367141e80d7c546783f7813f08b68681`，用本文件链接的正式归档补丁 `99f8febbbaaff9ecdd09ecbea488fb3ee3f0917a40f7696e43666cf718371514` 完整执行上述 E2/E3 顺序。E2 2 文件、15 通过、0 跳过；更新后的夹具与试验代码一起通过 TypeScript、架构及结构检查。E3 3 文件、17 通过、7 个仅实验启用场景明确跳过、0 错误，旧 ZIP 的拒绝发生在原证据所列的同一 JSON 指针。结构仍为 1210→1212→1210，试验及撤回文件摘要分别与上述两值相同，撤回结构和候选原件逐字节一致；临时夹具删除后，整个工作树没有差异和未跟踪文件，普通补丁预检再次成功。

本次 E2 日志 SHA-256 `5729b819f2e436a0383ab546963e4acfb28e98ba05311f207cdbb678f94a8c6f`；E3 日志 SHA-256 `5ca3f972e82600ec5dfa2cad3d9176b82b8301bf83c8c56ca46a871f9291a034`。这是对 58a94ae1 引擎快照的验证，不将其混写为后续提交的 UI 或浏览器门禁。
