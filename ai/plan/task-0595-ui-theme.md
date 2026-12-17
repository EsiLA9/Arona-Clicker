# Task 0595 · 公共主题、图标边界与独立加载

状态：待验收

## 1. 任务目标与范围

World 与实体工具在未打开 Story 时同样完整可用。归属 [[ai/initiatives/frontend-services/README|服务边界与迁移]]，对应 [[ai/initiatives/module-health/reports/task-0540|审查 0540]]。

## 2. 当前实现

已有颜色 CSS 回归涉及 World 独立加载，工具图标与容器约束散落。

- `src/ui/presentation/presentation-service.ts`，直接引用见 `src/ui/components/character/contacts.ts`
- `src/ui/components/shared/editor-entity-icon.ts`，直接引用见 `src/ui/components/story/story-identity.ts`
- `src/ui/controller/controller-actions-theme.ts`，直接引用见 `src/ui/controller/controller-panels.ts`

## 3. 目标设计

将外壳、目录、文字和通用图标纳入共享样式入口，工具只拥有领域装饰。统一正常、选中、命中、禁用和错误的组合优先级，不能只靠颜色表达错误。

容器限定 SVG 与缺图占位尺寸，长文本可收缩。主题切换以现有语义变量更新，不重新创建编辑会话或重置滚动。

## 4. 施工方案

从冷启动单独打开 World 开始，删除依赖 Story 选择器、重复色值与工具私有图标尺寸。保留有业务用途的局部样式。

## 5. 依赖与施工边界

正式接线依赖 [[ai/plan/task-0580-ui-layout|0580]]。可先复演现状和编写失败样本。按[[ai/initiatives/engine-pipeline/transition|开发期切换与联合验收]]核对职责和退出条件。

直接后续为 [[ai/plan/task-0600-ui-accept|0600]]。

## 6. 验收标准

两主题交换打开次序，复查命中与选中叠加、长标题、极端比例及缺图。实际计算样式与截图均能证明独立加载，无残留类。

定向回归从 `npm test -- tests/ui/theme/presentation-text-color-css.test.ts tests/ui/theme/selector-label-contrast.test.ts tests/ui/story/story-editor-theme.test.ts` 开始。

## 7. 工作项

- [x] 收回公共样式与图标所有权。
- [x] 验证独立加载和双主题交叉状态。
- [x] 记录实际改动、退出入口、回归证据与未验范围。

## 8. 施工记录

待施工。

### 公共视觉归属

World 冷启只请求工作台、目录与滚动条样式，不再等待 Story 样式。Story 的真实页面路由按需加载其专有规则；书本与场记板图稿归属共享资源，既用于编辑树也用于玩家剧情导航。表单字段、提示、错误、Ribbon 控件移到工作台，Story、World、实体与公共文件工具共享，未保留旧命名的兼容 CSS。目录命中底色不会抹掉选中标线；错误仍有边线与文字。

宿主并发样式请求只有最新、还挂载且路由令牌相符的请求可以打开工具；失败移除忙状态以允许重试。资源直接激活 Story 时，迟到的 CSS 只加载资源，不改已经换掉的页面。

### 验证与留界

2 GiB 定向覆盖工作台真实诊断、主题和样式请求失败/重试与抢占（4 套 16 项）。Chromium 独立 profile 实测 World 第一次可进入详情，不读取 Story 专用样式；使用可写作者包打开 Item，字段为 flex、标签间距 4px，先打开并退出 Story 再打开 World/Item 时该表现不改变。外壳与字段有计算样式及截图。未穷举极端比例图片、全部视觉状态与移动端；这不是无条件视觉验收。

独立 Chromium 补测以真实作者夹具初始化未挂载领域的公用外壳，可信点击「经济」Rail 与准确 Item 目录项作为首个工作台领域工具：没有 World 详情或 Story 专用 CSS，字段自然获得焦点并可写，随后实际退出。两种顺序统一到高级布局后，World 详情宽 705、目录文字 13px/间距 5px，前八个实际 SVG 的类型、viewBox 与 path 一致；Item 字段宽 720px、标签间距 4px。切换到实际配色组未替换同一个标签或目录行。此夹具不是宣称产品具有新的顶栏实体入口。
