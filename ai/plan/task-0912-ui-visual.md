# Task 0912 · 主题会话、资源与局部绘制

状态：待处理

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

- [ ] 核对入口、状态所有者、主责路径和行为对照。
- [ ] 沿同一控件从原始资源到局部主题、图层及 DOM 追写入点，复用真实运行时。
- [ ] 运行 tests/ui/theme 相关回归。
- [ ] 回写验证、文件去向、保留理由与未验项。

## 8. 施工记录

待施工。
