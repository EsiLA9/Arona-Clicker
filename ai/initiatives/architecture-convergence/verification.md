# 怎么验收，又有哪些没有得到证明

本页分别记录四件事：同样输入有没有相同行为、浏览器实际能否操作、发布构建能否生成、结构指标是否达到。它们不能互相代替。负责人仍需试用，尤其是长期编辑体验及当地 Windows 环境。

## 建议手工顺序

1. **正式办公室和持久化**：正常进入原游戏，从星图进入办公室，推进、保存再刷新。检查仍在原世界、帧数/进度恢复；停放后查看实际离线到账，不应重复领取。不要用新建存档盖掉自己的原进度。
2. **Next / Legacy 与交易**：从正式世界概览进入主题展示世界，取得免费设施、获得足够资源，再在商店把两样商品都加入购物车，确认金额只扣一次。返回 Area，再从相同入口打开商店；不应保留购物车草稿，不应清除正式回执。切换 Legacy 后再切回，核对偏好、选区、返回位置、库存与余额。
3. **剧情与编辑器**：从通讯录白子的邀请进入子剧情，实际选择并结束，再从故事目录重读，确认已有日志没有新增一份。高级编辑器里看同一 Story 的原版、上次可运行和当前稿；切换历史态不能写入。只在工作稿改一句并试播，退出后正式版本和采用编号应原样保留。
4. **Gameplay B**：从真实地图页面进入遭遇。拖动卡牌后按 Escape 或落到错误目标，检查不耗费资源；拖到合法目标只改变一次草稿，正式提交才结算。缩放后再选对象。持指针时的离页重入、作战 Operation 的原生拖放仍建议单独实测，看下节证据边界。
5. **工程复核**：先读 [文件清单](file-coverage.md)，从任一旧路径找实际新持有者。若要继续拆巨类，先从 [剩余耦合](ui-coupling.md) 的实际整实例消费者入手，比盯着行数更有效。

## 可复跑命令

在同版本 Node、锁定依赖及隔离存档下运行。磁盘与浏览器权限必须正常。性能对照应使用相同机器、相同数据和同一组预热/采样；以下命令不是修改源码的操作。

~~~sh
npm test -- --maxWorkers=1 --minWorkers=1 --silent
node node_modules/typescript/bin/tsc --noEmit
npm run build
npm run check:schema
npm run report:architecture -- --compare ai/initiatives/architecture-foundation/baseline/atlas.json.gz
npm run check:architecture
node scripts/architecture/file-coverage.mjs --check --assert-current
npm run task -- check
npm run check:docs
~~~

- [真实浏览器及局限](browser.md) 逐项区分真实指针、DOM 点击、测试设置状态与原始引擎命令。
- [性能对比](performance.md) 保留每个样本，不将 DOM 工作量计数称为 FPS。
- [作者保存专项](author-regression.md) 区分完整 Vitest 进程用时、单条用例用时和原样 30 秒限制。
- 异常纳入证据而不扔掉：原始正式回归基线 `b1796308` 的 217 个文件中 210 通过、2 失败、5 跳过；1121 个用例中 1108 通过、2 失败、11 跳过，0 个未捕获异常，1143.68 秒。两个原始失败分别是编辑器长流程超时和旧 startup CSS 断言。后者原先把 Next 合法主题选择器误认为 Codex 布局已被提前载入；候选仍断言懒加载边界，检查的是实际布局规则而非类名碰巧出现。
