# 放课之后 · 第三阶段试玩
状态：待负责人实际游玩验收。独立原型；不替换正式游戏或正式存档。

## 怎么开
- 在仓库根运行 `npm run dev`，从初入页右侧 **AronaClicker 界面 Demo** 进入。直接路径：`/prototypes/afterclass/index.html`。
- 不启动服务：双击 `prototypes/afterclass/AronaClicker.html`。这是从同一份源码生成的本机单文件，不要求网络。不同浏览器或 file:// 与本机网址之间不会互通进度。
- 旧原型记录只读迁入新版键。已读消息、库存、购买、训练等继续保留，旧四步日常没有等价节点，从新故事开头读；旧奖励倍率折作远程联络协议，不保留故事完成即发钱的规则。

## 两条值得亲手走的路线
**先听人说话。** 从广播室底部点「十秒钟的回声」，按四下检查设备。点左上通讯录角键，回千禾一句，刷新再回来。按第五下，问阿遥。打开阿遥的手册，看到回信后再决定什么时候赴约：地图点节点只是看，只有「确认赴约」才回应她。再回广播室，从校刊编辑台点「收听试播」。另一局能选择自己去找开关，或留出十秒，让小满把话说完。没人为这十秒发钱。

**先经营，再离线。** 在编辑台领取校样或等自动生产，攒够 10 份买第二台（合计 2/s）。点 AreaHero、从左栏去校门口再回广播室，留意左右栏和通讯录的返回位置。用 12 份校刊开「远程联络协议」，到同一座校门值班亭撤离。线外概览显示预计收益，不领取；在大厅与星图随意逛，回来才结一次。试试另一条世界线的应急午餐电台。邀约与聊天都不是经营的前置条件。

## 施工前后
- 基线：`b7fb97de` 将用户已有可玩 Demo、初入页接线与任务记录独立保存；正式 /game 源码只读参考，公共 Focus 未动。工作区域为 `prototypes/afterclass/`。
- `engine.ts` 管本轮资产、停放、交付和人物；`stories.ts` 是十段手写内容及当前等待的输入；`spots.ts` 汇总所在地设施和可用行动；`main.ts` 负责桌面三栏、返回位置与逐次反馈。沿用原有 `art.ts` 插画与 `atlas.ts` 星图，配色与字阶延用 `style.css`。
- 对照正式实现：story-node-player 的多击输入与 `story-schale-main.ts` 的 p4-work → 单独确认；spot-functionality 的设施与强化授予；init-service 的 parkActive；area-map-controller 的预览与源位置恢复。独立原型没有加载正式引擎或数据包。

## 实跑及证据
- `npm test -- --config prototypes/afterclass/vitest.config.ts`：两套、10 项通过。覆盖无奖励收尾、效果一次、委托/日常交替、跨线、双交付、训练、旧档、终端零设备、暂离与返回等。
- 针对真实入口严格检查：`node node_modules/typescript/bin/tsc --noEmit --strict --skipLibCheck --target es2022 --moduleResolution bundler --module esnext --lib es2022,dom,dom.iterable prototypes/afterclass/main.ts`。
- `node prototypes/afterclass/build-offline.mjs`：Vite 独立构建到 `.test-artifacts/afterclass-phase3/build/`，同时生成上述离线单文件。没有改写正式构建目录。
- `node prototypes/afterclass/proof.mjs`：启动专用本地 Vite、临时 Chrome 配置和一个无头窗口，从初入页真实指针操作。Windows 自动尝试常规 Chrome 路径，其他机器用 `ARONA_TEST_CHROME` 指定可执行文件。两条新局、三视口、隔离 file:// 首击、报错监测；验收收据在 `.test-artifacts/afterclass-phase3/playthrough.json`。图、日志和离线 HTML 均为本地产物，不提交大批截图。
- 同目录的 `baseline-chat-1600.png`、`baseline-contacts-1600.png` 为动手前原图。01-chat、03-contacts、05-map、07-area、08-overview、09-lobby 分别含 1366×768、1600×900、1920×1080 原尺寸；02 为四击中途，04／06 为试播解锁前后，10 为离线游玩。
- 实际修正：一开始从私聊打开地图，左栏 Hero 仍取通讯录身份，且「赴约」与「只前往」两个并列蓝按钮容易误点。现左侧一直显示实际区域，赴约主按钮与普通移动次按钮分开。尾击弹出新输入时，对原位置留很短的连击保护；其他位置不受影响。
- 如想重拍原版，在基线运行同样采集程序的 `--baseline` 模式；不必切换当前工作树或改用户存档。

## 尚未声称验收的部分
只验证桌面 Chromium/Chrome，未在 Safari、Firefox、触屏竖屏、真实音响上验收。台标声音为本地合成三音符，有文字可读，不含角色语音。原型不覆盖正式游戏的全部候选池与通用编辑能力；正式全仓回归未作为本次独立 Demo 测试。小故事的阅读节奏、工作量和售价是否耐玩，请由负责人亲自判断。
