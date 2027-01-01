# C03 对抗实体与数值模型

[[ai/initiatives/afterclass-card-capabilities/challenge|共同裁定、概率与成本约定]] · 1392–1394 · 待验收

让作者用一个基本事件描述默认过程。地点只提供背景，事件选对象，随机问题随对象附加。

## 施工顺序

| Task | 原型编号 | 交付 |
| --- | --- | --- |
| [[ai/plan/task-1392-afterclass-challenge-entities|1392]] | C03-01 | 为基本事件声明默认结果和内联问题 |
| [[ai/plan/task-1393-afterclass-challenge-entities|1393]] | C03-02 | 在原场所抽取中加入可选修饰 |
| [[ai/plan/task-1394-afterclass-challenge-entities|1394]] | C03-03 | 按事件绑定对象与一个随机问题 |

## 接入点

roaming-catalog.ts 的 compile、Place、Site 与 roaming.ts 的 selectStep、SiteSnapshot。对照 roaming.test.ts、roaming-edges.test.ts。

## 交付证据

- 删掉全部修饰与出口仍可表达普通事件。错引对象、非正进度、非法权重、重复局部键和缺失结果能定位到事件及字段。旧闲聊无需增字段。
- 同一仓库可生成普通或昏暗版本，路由读最终环境；同一现场多条 Entry 不重新抽取。没有修饰声明时旧种子轨迹不变，正式坐标始终不变。
- 打印机 35 加积灰 5 得 40；未抽中积灰时不带灰尘干扰和清洁出口。无合法对象返回明确未发现结果，不全库重抽。已有角色引用不复制培养档。

## 施工记录

地点修饰已接入 selectStep。维修与搬运样例在 challenge-sample.ts，暂未登记到正式漫游池。本机检查点 eaedadbc。原型 30 文件 123 项、严格类型检查和 Chrome 既有流程回归通过。
