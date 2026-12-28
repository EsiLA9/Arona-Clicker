# 开发数据包自动加载目录

AC 启动时只读取本目录顶层的 `.zip` 文件，并识别符合命名规则的直接子目录。Vite 会将这些文件作为本地页面资源提供，游戏不需要文件选择器或额外目录配置。

## ZIP

- ZIP 直接放在本目录顶层。
- ZIP 根目录必须有 `datapack.json`。目录包和 ZIP 都使用 formatVersion 2。definitions 枚举实际参与构建的 JSON 相对路径。order 按表列出完整且不重复的业务键，顺序策略见 src/data-services/datapack/explicit-order.json。移动文件时更新 definitions，保留 order。清单外 JSON 不参与运行。未标版本及版本 1 的包须先由作者重新导出。
- ZIP 自动按普通态处理。

## 展开目录

目录名格式：`<modName>@<version>@<editing|finished>`。包内容直接放在该目录内，根部包含 `datapack.json` 与 JSON 分片；图片等资源可放在子目录。

```text
datapack-dev/
  example-mod@1.2.0@finished/
    datapack.json
    00-content.json
    assets/icon.png
  example-mod@1.3.0@editing/
    datapack.json
    00-content.json
```

`modName` 和 `version` 必须与 manifest 完全一致。`editing` 来源不会直接进入 Runtime；`finished` 来源首次发现且无 ModName 冲突时会加入启用序列。后续启动尊重已保存的启用选择。重复 ModName 的来源保留在包库中但不会自动启用。

## 仓库内置测试样例

`sources/` 是保留给受管展开源的目录，Vite 自动发现不包含它；里面的 `addition_test/` 与 `area-achievement-demo/` 仍可单独导入、查看或生成。每份只保留一个确定性 ZIP 作为默认开发发现入口。修改展开源后运行 `npm run gen:development-packs`，其余位置用 `npm run check:development-packs` 验证；不要手工修补归档内容。

## 内置游戏插画怎么用

在高级编辑器的图片目录里，可以用名字找到区域、设施、强化、玩法 B 卡心和头像等插画，再把它的 Pic ID 填到对应图片槽。比如夏莱办公室图是 `base:icon(pic):area_office`，不必在每个区域里复制 SVG。AreaHero 的宽幅构图仍由页面负责；同一幅办公室图也能用作小图标。

图片的「图片配色」有两种：**保持原色**适合人像和彩色插画；**随主题换色**让内置图形跟随所在组件的颜色。同一个图不必另做浅色、深色两份。导入的单色 SVG 可以选「随主题换色」把不透明轮廓当成单色图标；这不会把外部 SVG 当作页面代码执行。彩色照片请选「保持原色」。

玩法 B 卡面的背景和中央图案分别指定，背景目前只有 `default`：

```json
{"art":{"type":"default","centerPicId":"base:trip-art(pic):investigate"}}
```

换卡心不会改背景、卡牌效果或参与属性；手牌、放大和培养预览共用这项设置。内置 SVG 发布时放在 `images/art/<图片类型>/<名称>.svg`，对应声明在 `pics/`。普通按钮箭头、地图连线和实时绘制的动画不是可选插画，不在图片目录里。

### 在 NEO 查看与管理图片

进入高级编辑器，启用 NEO，选择「表现 → 图片」。目录显示按需加载的各图片缩略图；点击即可预览，并切换透明底、浅色底、深色底。图片右侧列出当前工程明确的 ID 引用，可以打开引用方；内置默认图还可能由游戏按语义类别选用。资源 ID 与物理文件路径放在折叠的技术详情中。

要导入新图或替换现有图，先将来源包切换为编辑态。目录中的「导入图片素材」要求文件、用途、ID 和显示名称；现有图片的「替换图片」保持 Pic ID 不变。每次导入或替换创建独立图像文件，与声明一起保存到当前作者工作稿，不改其他 Pic 共享的原件，也不会自动采用到游戏。临时文件和其他属性编辑依旧走现有保存、回退和版本设施。历史版只读；上次可运行版展示成功组织时记录的实际素材，旧记录如果缺乏图片文件证据便标明不可读取。当前项目不直接从该界面删除旧图片文件，因为它们可能仍被历史版或其他声明引用。
