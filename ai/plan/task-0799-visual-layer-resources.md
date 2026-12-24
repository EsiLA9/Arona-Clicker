# Task 0799 · 按图层身份管理图片就绪、失效与复用

状态：待验收

## 1. 任务目标与范围

复用 0792 的资源准备能力，让多层同时就绪，单层失败、换图和重排相互独立。

## 2. 当前实现

src/ui/components/world/next-visual-image.ts 中 NextVisualSource.part、Slot、NextImageState.ready 和 receipt 按部位只维护一张图。src/data-services/assets/pic-service.ts 的 register 通知 Pic ID，PicQueryPort.onChanged 可选。查 tests/ui/workspace/next-visual-image.test.ts 的并发共享、迟到首选、失败重试与 A→B→A。

## 3. 目标设计

一个部位可持有多个独立图片层，每层至多一张胜出的候选。尽量复用现有单图会话，使用有作用域的层键；不能以 URL 或 Pic ID 单独作为图层身份。纯色、渐变不进入图片加载器。按 Pic ID 找到所有在场依赖，按有效 URL 共享并发加载与解码。相同 URL 的两个图层仍有独立位置、透明度、错误回执与生命周期。

移除一层只解除该消费者。最后一个消费者离开后清理本地等待与回调，不撤销共享 ImageStore 地址。重排、调透明度及仅改颜色不重启图像请求。过期解析、旧 img.onerror、失效的同名层不得影响后来者。

## 4. 施工方案

扩展现有快照与通知到受影响层集合，保留部位归属以便局部提交。处理缺引用、无事件服务、服务替换、来源更新、加载超时、解码失败和重试。仅在正式允许的地址上解码，保留 safeImageUrl 与 Pic 边界。不要把临时失败记成永久黑名单。

## 5. 依赖与施工边界

依赖 0798。资源加载和绘制分离，复用现有有界等待；不新增全局永久缓存或每图层独立的全局监听器。

## 6. 验收标准

可控 Promise 乱序完成三层仍保持声明顺序。相同 URL 两层并发仅准备一次，删一层另一层成功；同一 ID 被多个部位引用时通知全部且仅通知它们。验证无关更新零重载、失效层恢复、失败层不清空其余层、跨实体同名层和退出后零迟到写入。

## 7. 工作项

- [x] 接通层身份与共享准备
- [x] 覆盖失效和回收
- [x] 复测单层候选及并发乱序

## 8. 施工记录

- 保留 0792 的唯一 NextImageReadiness（一个已挂载 Play），每个独立 image 层转换成 [part,实体,来源,layer.key] 的请求。原候选能力仍完全限于该层；本批无需扩充 Schema，现有单引用只生成一个候选。透明度、几何、次序不计入资源请求 receipt，避免重排/样式 edit 重启解码。
- 依真实 PicQueryPort 及注册通知定位所有匹配层、按有效 URL 合并一次有界浏览器 load/decode；直接受控 URL 继续沿 Next 规则，危险/未登记不请求。色彩和渐变不进入加载器。删一层仅撤销其受管请求，最后一个消费者离开才清等待；退出整个 scope 解除订阅、资源等待、本地状态。不会 revoke ImageStore 的 URL；不保证同 URL 未通知字节变化和外站 no-store 永不重复 HTTP。
- 可控 Promise 覆盖同地址两个独立 layer 解码一次、删除再新增 receipt、旧错误回执不干扰、无关事件、重试/退出/直接受控 URL。真实 dev /game 从实际 PicService register 在三部位复用一次 HTTP 请求，真实404仅该层消失，恢复与 A→B→A 正确。统一实际 CSS paint 没有原生 img.onerror，所以展示阶段异常仍依预解码、图片变更通知；无需假隐藏 img，不声称捕获 CSS 后续所有网络错误，失败图本身透明不会显示裂图。
