# Task 1123 · 统一信息目标与局部节点身份

状态：待验收

所属专题 [[ai/initiatives/reveal-foundation/README|统一信息揭示与临时发现]]。调查基线为 4bd9bc9a，开工先核实 Affector 首轮实际交付及本任务直接调用方。

## 目标与定位

world-information.ts 只列区域、地图与节点；旧实体另有 RevealTrigger。盘点 queryInformationReveal、revealKeyId、旧专用 target 和引用索引。

入口参考 src/arona-clicker/services/world/information-reveal-domain.ts、information-reveal-adapter.ts、src/engine/contracts/world-information.ts。1115–1118 对应能力落地后接临时贡献，其他工作可先行。

## 实施与边界

统一读取所需的实体种类、实体 ID、信息项；节点用地图 ID 加局部 ID。保留特有信息项，不将 unlock 当知识。缺失、错类、越界目标返回不可公开结果和作者诊断。引用改名只改能确认的路径。

沿用已有信息查询、条件监听和写入口。先为区域图与星图打通同一读取路径，再让其他实体使用同一结果。临时信息只读活跃贡献。永久发现按目标进度归属保存，节点继承地图。真正重开仅清该 Init，切换或读档保留；首次进入另记且同归属，不引入作者可选的存档范围。

## 验收

两图同名节点和同名实体互不影响；不存在的目标、重复节点、旧专用信息项均有测试，未知目标不能走默认公开。

通过 npm test 运行相关定向回归，记录具体入口和可观察结果。若改变作者输入，同步校验、引用路径和生成 Schema，按 schema-sync 检查；涉及界面复用已有组件并核对历史只读态。

## 施工记录

共用 InformationTargetRef 读身份及 informationTargetKey 写入/回执比较，旧作者 grant 仍限定原有作用域。重复局部节点 ID、未知目标不可公开。新增同名局部节点、不同实体类型、非法目标及属性顺序回归（2 项通过）；TS 与 Schema 生成通过。跨星图规则与实际归属由 1124/1125 接续。
