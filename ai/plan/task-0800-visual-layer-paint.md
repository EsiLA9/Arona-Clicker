# Task 0800 · 在 AreaHero 与设施插画内合成多图层

状态：待验收

## 1. 任务目标与范围

在左侧 AreaHero 封面、中栏区域全景、右侧 Spot 插画三处实际绘制作者多层声明，同时保留组件固定的轮廓、文字可读性和点击区域。

## 2. 当前实现

src/ui/components/world/next-area-page.ts 的 areaArt 和设施图标输出固定部位。src/ui/workspace/next-area-visual.ts 的 applyParts 查找单个 img[data-next-managed-image]。核查 css/next-area-page.css 的底色、抽象图、::after 遮罩、cover 与 contain，以及 game-page-theme.ts 的局部颜色。

## 3. 目标设计

从下到上依次为组件固定底色或约定占位、隔离的作者层组、固定可读性遮罩、内容与交互。作者只能改变绘制部位内部。裁切跟随组件既有圆角；装饰不可聚焦、不可拦截指针、不进入可访问名称，不改变布局与命中范围。无素材时保留已有降级；透明素材不应透出多余占位图案。

实现实色、渐变、图片与空层，按已有合法值处理 position、size、repeat、blendMode、scale、rotation、attachment。选择能保持层顺序和混合语义的实现。连续静态背景可合成 CSS 多背景，注意首项在最上；独立变换或动态更新可用独立装饰元素。不要在只有单个背景的元素上设置 background-blend-mode 就假定能与兄弟混合。混合不得穿透到正文、其他卡片或页面。明确固定视口背景与组件裁切冲突时的局部降级并测试。组透明度作用于作者组整体，子层仅应用自身透明度。

## 4. 施工方案

先用确定性重叠色片核对次序与组透明，再接入三处和原有占位。复用可信颜色、渐变与 URL 解析，禁止拼接未校验作者 CSS、HTML 或任意 URL。默认布局遵循部位原有 cover/contain，显式合法绘制值在裁切内生效。移除新页中误把多张图当备选的旧显示分支，不动 Legacy 和编辑器。

## 5. 依赖与施工边界

依赖 0798～0799。优先一个小型可复用绘制实现。无需先造多套渲染后端；如无法等价优化，保留可验证的正确合成。

## 6. 验收标准

同屏真实显示校园、渐变、网格和花瓣。实测混合与普通模式有可解释差异，验证组透明、层顺序、位置、平铺、缩放、旋转、边缘裁切和未知值回退。对照单图、无图、纯色与仅渐变。主图点击、通讯录角钮和购买按钮均正常，正文和可读性遮罩不随作者组淡出。

## 7. 工作项

- [x] 完成隔离绘制及字段映射
- [x] 接入三处并移除单图捷径
- [x] 用像素或浏览器证据核对混合与交互

## 8. 施工记录

- 真实三个组件内部固定图槽保持作者不可改变的几何和交互：中性底/原几何降级→作者组→既有可读性遮罩→内容和按钮。组 isolation:isolate、pointer-events:none，所有装饰子节点 aria-hidden（组），统一 CSS 裁切归 native 组件。纯图片、色、渐变和空层共同有序；透明素材在固定底上、不透出不相关几何；明确清空仅余固定底。
- next-visual-layer-paint 使用共享已验证 Next 的 layerStyles / paintImage / resolvePaint 解析 CSS，不恢复全 DOM Surface 扫描。每层独立 background position/size/repeat、mix-blend-mode、alpha、scale/rotation；同组 opacity 仅一次施加到隔离的整体。原来 cover/contain 默认保持；position 使用 Next 百分位，合法 size/repeat/既有受支持 blend；fixed attachment 在固定裁切组件内明确降级 scroll。非法几何、URL、渐变不生效，旧 Next 本身尚不接受的混合值本批不新增。作者装饰不能改内容文字、外框边距、按钮或布局。
- 专项绘制2项，真实 Chrome 五层正式声明/像素实证：红基线→蓝顶层，半透明顶层为[0,127,128]、移除/重排为绿，整组.5在完全遮挡底层处实际[126,112,240]，与固定底[253,224,224]和纯蓝的一次合成吻合。独立装饰场景5层：真实校园、光影、可平铺36px纹理的 multiply、screen 渐变及粉花瓣、旋转配合；两张实际图 .test-artifacts/game-visual-layer-decorative-01-campus-detail.png/-02-campus-chat.png。
