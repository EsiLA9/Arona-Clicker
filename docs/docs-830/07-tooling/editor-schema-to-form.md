# 现行结构与作者控件的关系

TypeScript 内容合同描述作者能声明什么。Node 生成器把字段、类型、分支与帮助投影为一份确定性 JSON；仓库通过 `npm run gen:schema` 更新，用 `npm run check:schema` 查漂移。游戏内通过 `checkCurrentFragment` 检查已解码的 v2 定义，路径报错仍指向原文件。读服务不依赖页面、控件库或 TypeScript 编译器。

作者控件则决定一个字段现在是否可写、使用哪种交互和哪些值能安全产生。Story、World 和资源实体的结构化入口参照 `src/data-services/authoring/content-policy.ts`、`content-policies.ts` 以及各自的产品编辑器。没有表单覆盖的字段仍可通过工作文件修正；查询里的物理位置不授予写权限，正式提交由作者修订服务检查。

业务层独立核对二级规则。例如 Effect 枚举属于结构；指定 op 可否在当前 Story、Operation 或 Trigger 使用、所需引用是否有效，由对应语义验证或链接负责。不得用在界面下拉框出现过代替通过这些验证。

Schema 生命周期见 [[ai/guide/conventions/schema-sync]]。布局与终端查询见 [[datapack-editor-and-schema]]；运行编辑入口见 [[runtime-editor-and-project-checks]]。
