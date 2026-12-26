# 资源与还原边界

## 当前导入内容

九份结构化根预制体、84 张内嵌纹理 PNG、四份 TMP 字形配置、角色静态资料与四号谷地/武陵工业科技表已接入。预制体入口是 `resources/game/supplemental/ui/manifest.json`；各页面为 `{名称}/prefab.json`，字体为 `fonts/*.json`。

| 页面 | GameObject/Transform 节点数 | 显式键鼠状态数 |
|---|---:|---:|
| MainHud | 947 | 1 |
| QuickMenu | 199 | 0 |
| CharInfo | 890 | 1 |
| CharUpgrade | 570 | 0 |
| CharInfoWeapon | 1209 | 0 |
| CharInfoEquip | 1589 | 0 |
| CharInfoPotential | 863 | 0 |
| CharInfoProfile | 476 | 0 |
| FacTechTree | 639 | 1 |

状态数为预制体中显式指定的键鼠切换，不表示无配置的页面缺少 PC 版本。客户端按 PC 变体、通用预制体回退；当前使用已有的通用版本及其键鼠配置。

## 对象身份与引用

结构化 JSON 顶层包含 `name`、`asset_path`、`bundle`、`externals`、`objects` 和 `display_names`。本地身份为 `(file, path_id)`；外部 PPtr 先按当前文件的 `m_FileID` 查 `externals`，再查目标文件中的 `m_PathID`。名称仅用于显示，不参与对象匹配。

`path_id` 和发送到浏览器的超出 JavaScript 安全整数范围的 ID 均转为字符串。脚本类型通过已有明文导出中的同一 CAB 与脚本 path ID 对应，不按字段相似度猜测。尚未识别的脚本引用保留在布局数据，并在页面状态中计数。

九份文件的本地 PPtr 与外部文件表条目均可对应。**这仅证明引用身份保留完整，不代表所有外部文件内容已提供。** `m_Script`、字体、材质、Sprite、子控件等外部引用必须区分类型，不能把全部外部引用当成子预制体。

## 日常页面

首页提供中文文字入口，角色六个页签、武器/装备目录和两地工业计划均直接读取已有静态资料。工业计划默认显示文字列表，可筛选阶段、搜索研究名称、查看前置与消耗，也可切换关系图。图片与字体资源不作为这些页面的运行前置。

等级对比按原表的等级和突破阶段计算属性差值；“应用为预览等级”仅更新内存中的页面状态。角色持有、装备状态、材料数量与研究进度均未接入，不显示为已拥有或已解锁。

## 布局参考如何显示

`tools/native_ui.py` 将对象图编译为 `web/data/layouts/*.json`，`web/native-layout.js` 统一显示：

- 原始 RectTransform 父子关系、锚点、尺寸、位置、缩放及平面旋转。
- 常见水平、垂直、网格布局组，LayoutElement、ContentSizeFitter、文本和矩形遮罩。
- `styleConfigs` 中明确指向键鼠输入的 UIStateController 状态。
- LuaReference 的正式按钮引用。主 UI 的角色、工业计划按钮可打开对应布局；其他按钮仅显示未接入提示。

预制体根画布由网页宿主按所选分辨率初始化，随后按容器缩放。布局组、文本测量和遮罩是浏览器实现，尚未复刻完整 Unity 布局、原生脚本、动画、材质效果与动态列表初始化，不能据此宣称像素一致。

工业科技静态资料来自 `FacSTTGroup/Category/Layer/NodeTable`，依赖来自 `preNode`；节点尺寸通过根 LuaReference 的 `nodeCell` 读取为 `120×120`，视图原点和线宽来自 LuaCustomConfig。账号科技进度未接入。

## 字体与图片

已导入的字体字符数为：CN_3500：3746，CN_500：475，CN_Dynamic：72，I18N：311。字形度量和字符到字形映射可辅助文本排版；图集引用仍不等于字体像素，当前使用系统替代字形。

84 张已导出 PNG 位于各面板的 `textures/`，尺寸与对应 Texture2D 一致。导入器按导出文件名定位 PNG，再通过带文件作用域的对象 ID 连接 `Image.m_Sprite → Sprite.m_RD.texture → Texture2D`，不把图片名称当作对象身份。全部 84 个本地 Sprite 已连接。

`web/native-sprites.js` 按 Sprite 矩形转换 Unity 底部原点坐标，通过 SVG 显示切片并逐通道乘以 `Image.m_Color`，保留原图颜色和透明度；支持普通拉伸、保持比例、九宫格、无边框平铺、水平/垂直填充。旋转打包、紧密网格、独立 alpha、带边框平铺与部分径向填充尚未实现，会计入绘制缺口，不冒充缺少 PNG。

内嵌 PNG 不覆盖外部共享对象，MainHud 当前没有本地 Texture2D，故仍无可用本地图片。四份字体只有字形表，`fonts/` 下尚无图集 PNG，继续使用系统字形。

外部引用清单 `local/ui-external-dependencies.json` 保留 CAB 路径、目标 path ID、引用对象和字段位置；类别由使用字段标注，不冒充目标真实类型。MainHud 的 `CAB-5f527d7b7706baccdad9f794cf46420c` 在当前数据中用于 `m_Script`，没有被 Image 的图片字段引用，不能当作共享图片包处理。

资源状态分别显示根文件、控件树、字形配置和实际媒体文件数量。可用图片按实际切片显示，缺失图片使用几何占位。默认不叠加缺口文字，可手动打开“标记缺失贴图”。页面分别统计有图、缺像素与绘制类型待适配的图片控件；控件实例数不等于 PNG 文件数。

## 其他明文来源

页面组织与控件名称参考 `PanelConfig.lua`、`UIConst.lua`、`UIManager.lua` 及对应 MainHud、CharInfo、FacTechTree 控制器。资料浏览页读取角色、武器、装备、物品与职业表；中文说明来自 `I18nTextTable_CN`。这些静态资料不代表账号余额、持有角色、装备或研究状态。

导入过程只读现有明文文件，不连接游戏服务器，也不调用原项目的协议执行或受保护资源解码流程。
