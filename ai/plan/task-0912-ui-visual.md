# Task 0912 · 主题会话、资源与局部绘制

状态：待验收

## 1. 任务目标与范围

让主题变动只重绘其真实消费者，并能准确释放旧资源。

## 2. 当前实现

next-theme-session、controller-theme、next-area-visual、next-visual-layer-paint 与 presentation 下的控件树、配方和资源投影协作。

主责索引 0912 共 70 条。基准路径样本 `src/ui/components/settings/user-theme-editor.ts`、`src/ui/components/settings/user-theme-layer-manager.ts`、`src/ui/components/world/next-visual-image.ts`。关联验证样本 `tests/engineering-modularization/theme-author-working-file.test.ts`、`tests/ui/theme/editor-theme-memory.test.ts`。

## 3. 目标设计

主题输入、纯颜色计算、视觉模型、实际绘制、缓存和释放具有单向关系。主控制器不再选择具体图片、拼业务主题或写多套颜色。

## 4. 施工方案

从本片入口核查最新实现、直接消费者、状态与测试，先确定最小可观察对照。沿同一控件从原始资源到局部主题、图层及 DOM 追写入点，复用真实运行时。消除重复提交与失效缓存，保留切图、缺图和原生过渡时的身份。文件边界和私有实现由施工者决定，完成真实接线并清理已被接管的旧职责。

## 5. 依赖与施工边界

依 [[ai/initiatives/ui-controller-decomposition/README|本组设计]] 和 [[ai/initiatives/architecture-foundation/night-run|全程施工约定]]。顺序接续 0911，只以本项实际消费的既有成果为前置。保留 0879–0887 的挂载、资源、滚动与刷新行为。外层负责安排时机，内层拥有具体操作。不能通过传回整份 Controller 完成拆分。

## 6. 验收标准

运行 tests/ui/theme 相关回归。在 Area、星图、系统页切主题与背景，检查相对和绝对位置、缩放、透明控件和旧请求晚到。无非预期资源重建。

## 7. 工作项

- [x] 核对入口、状态所有者、主责路径和行为对照。
- [x] 沿同一控件从原始资源到局部主题、图层及 DOM 追写入点，复用真实运行时。
- [x] 运行 tests/ui/theme 相关回归。
- [x] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

已完成主题所有权接线，保留已有 Next/Legacy 管线。

- NextThemeSession 从持有整份 UIController 改为实际 NextThemeSessionHost。输入由 controller 在组合处声明当前 scene（正式故事/重放的 owner 与场景）、editor raw override/revision、selector snapshot、content revision、previewInput 与资源查询；ThemeSession 保留 writer/cache/ControlIndex、真实 DOM 注册、资源订阅及取消、策略比较、局部增量计划与失败 checkpoint。只在有效当前代数接受 RAF/MutationObserver 更新，旧 lease 不会复活。现行独立 editor 兼容 scanner 与实际页面的独立 paint 分开，不混入下一页。
- controller-theme 的 Legacy 选择、:root/token/语义色写入、局部背景及宿主重绘继续归该模块，但真实入口全部接入 ThemeProjectionHost，只有当前读事实/必要命令和 Next 交接回调，不读 Controller。条件读取通过实际 ConditionQueryPort.evaluateExpr，保持原原子求值。ThemeTool 单独持有 lab、draft、previewEpoch、折叠/比较状态和释放，用 sceneWorld/selectSceneTheme/requestThemePipeline/requestThemeRecipe 真实端口与业务握手，原 controller 接口只安排时机及偏好/路由。旧 next-theme-session/controller-theme/theme-lab 三处控制器类型边均消失。
- 独立页面的实际 paint 授权、已有 visual runtime/update、source model 和局部 portal 生命周期归 workspace/next-page-appearance。NextPageHost 持有唯一 scope；NextPagePortals 创建 decorator 时捕获真实 scope+root lease，检查当前性、原设施资格、原/重建 opener，关闭失效 modal 后清理原登记。不存在全局查找试图恢复不同 scope。paintNextPagePortal 先实际完成再保存 scope.portal 记录，失败不覆盖旧记录。applyMountedPageAppearance 保留场景动画冻结/已初始化模型的行为，visual runtime 不因重复主题重建。controller 仅调用这些真实 owner，0910 挂载的回调未重写实现。
- 用户主题编辑从 controller-modals 移到 user-theme-dialog：一个真实 UserThemeDialogHost 持有当前 editor / game 主题编辑 session、draft 预览提交取消、layer manager 浮层的释放与 modal 身份。保留已建立 Scoped CSS/slot/图层校验与撤销机制。不引入新色彩系统或新缓存。非编辑器仍向正式 GameCommands 写入，编辑器 preview/discard/apply 只作用于其真实 workspace session。group3 之后再按 author/editor 职责拆其内部大块（当前 1068 行，仍有必要的 UI draft / layer manager 相邻耦合，不能当作全部分治完成）。
- 基准 70 主责：user-theme-editor/layer-manager 局部模板、next visual image/layers/next-visual-layer-paint 的解码和帧提交、presentation 中原纯色彩/主题数据/控件树/计划/resolver 的职责保持；它们已有 graph/index/局部 cache/writer，不再平行造一套工具。图层相对/绝对、缩放、透明控件及 native transition 保留并直接运行相关测试。上一组归整的契约继续消费，不增加无业务用途的空壳。
- 施工前并行基线 theme/visual 主组 40 files /181 tests 通过；同批 host-owned-portals 2 tests 因并行 0907 fixture 暂不兼容产生失败，最终整合后复验通过。最后执行 npm test -- tests/ui/interaction/hud-lifetime.test.ts tests/ui/theme tests/ui/workspace/next-game-page-handoff.test.ts tests/ui/workspace/next-visual-image.test.ts tests/ui/workspace/next-visual-layer-paint.test.ts tests/ui/workspace/next-visual-layers.test.ts tests/ui/interaction/host-owned-portals.test.ts tests/ui/workspace/surface-styles.test.ts tests/engineering-modularization/theme-author-working-file.test.ts：43 files /187 tests 全通过。npx --no-install tsc --noEmit exit 0。组负责人另报告正式浏览器设置、色彩实验室、Next↔Legacy 切换与返回已验证，此处不冒充本片独立浏览器操作。
- 0889 atlas 并行集成快照：value SCC 0；legacy UI mixed 大组 38,8,7,2，full 38,9,7,2，Controller 纯类型来源 23 文件；本片主题 owner 无 Controller 反边。Next 7 文件表示图内部类型组仍由同一实际控件图持有，并未声称所有内部 DAG 已经剥离。余项交后续收口复查。
