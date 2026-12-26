# 资源与还原边界

## 使用的明文资料

- `LuaScripts/UI/Panels/PanelConfig.lua`：页面名称与目录。
- `LuaScripts/Const/UIConst.lua`、`Common/Core/UIManager.lua`：预制体路径与 PC → 通用回退规则。
- `UI/Panels/MainHud/MainHudCtrl.lua`：主界面的左右菜单分组。
- `UI/Panels/CharInfo/CharInfoCtrl.lua`：角色总览、武器、装备、潜能页签。
- `UI/Panels/FacTechTree/FacTechTreeCtrl.lua`：分类、分期、节点位置与连线组织。
- `CharacterTable`、`WeaponBasicTable`、`EquipTable`、`ItemTable`、`CharProfessionTable`：静态角色与物品资料。
- `FacSTTGroupTable`、`FacSTTCategoryTable`、`FacSTTLayerTable`、`FacSTTNodeTable`：两地工业计划、坐标与前置关系。
- `I18nTextTable_CN`：中文名称与说明。
- `ExtendData/Main/StringPathHash.json`：已有资产路径目录，只读取其明文路径，不使用哈希恢复密钥。

## 尚未补齐

现有 `resources/game/supplemental/ui/` 已包含九份根预制体和 84 份 Sprite 信息，没有实际 PNG。根文件存在与引用完整性分别判断，不能继续把这些文件标为未提供。

导出中的 `@类型:名称` 不保留对象身份。同一页面有大量同名或空名组件，名称无法代替 `(所属文件, m_FileID, 64位m_PathID)`。外部文件表 `SerializedFile.externals` 未导出，也不能把 `@1:<编号>` 直接解释成子预制体；其中大量引用来自 `m_Script`。修复后的明文导出应保留原始引用、文件表和显示名称，不能按名称或 `m_Dependencies` 的位置猜回身份。

84 份 Texture2D 的 `image data` 为空，记录的像素来源是 `m_StreamData`。其 `archive:/CAB-.../*.resS` 是流引用，不足以证明存在另一个 CDN 清单。仅有 Sprite 子矩形、九宫格和顶点不能补回图像像素。

当前 UnityPy 1.25.4 的 Texture2D 有 `m_Name` 字段，没有 `name` 别名。已有工具使用 `tex.name` 后吞掉异常，会在真正读取图片前跳过对象；因此当前 `texture_count=0` 不能用来判定 ASTC 不支持或所有流源都丢失。ASTC 纹理压缩、流读取和资源容器保护需要分开判断。

现有原始包读取并非标准 UnityFS，仍依赖原项目的受保护资源解码器，本项目不调用该流程，也未继续提取实际像素。

## 已定位的字体资料

已有中文字体配置位于 `supplemental/unity/assets/beyond/initialassets/ui/fonts/cn/`，类型为 `TMPro.TMP_FontAsset`，属于 MonoBehaviour，不应只统计 Unity `Font` 类型来判定是否包含字体。

现有明文资产清单对应关系：

| 字体资产 | 所属 bundle |
|---|---|
| `Fonts/CN/DefaultFont_CN_3500.asset`、`DefaultFont_CN_500.asset`、`DefaultFont_CN_Dynamic.asset` | `Data/Bundles/Android/initial/3add424801293fe29591b3eb.ab` |
| `Fonts/DefaultFont_I18N.asset` | `Data/Bundles/Android/initial/bd24c656f41909751a67107b.ab` |

路径相对 `Assets/Beyond/InitialAssets/UI/`。这里只完成了字体位置与已有配置的核对，没有声称字体像素或可供浏览器使用的字体文件已经导出。

网页“资源状态”逐页显示 PC 与通用候选、已导出文件、未解析图片引用及缺失状态。源路径目录里没有 `_PC` 不代表页面不可用：客户端键鼠输入优先选 `_PC`，没有时使用通用预制体。当前资产路径目录来自已有本地资源，并不能证明 PC 安装包中不存在其他变体。

已导出的示例活动页面证明布局 JSON 保留 `GameObject`、`RectTransform`、布局组和控件引用，但示例页面不属于本轮交付，不复制到主 UI 冒充其布局。

## 网页当前如何呈现

- 主菜单只接通本轮三个页面，其他入口显示尚未实现状态。
- 角色列表是静态资料目录，不代表账号已持有；默认武器不代表当前装备。
- 等级切换读取原表对应等级与突破阶段的基础数值，不修改游戏状态。
- 工业计划使用原表的坐标、分类、分期、消耗与依赖，连线直接来自 `preNode`。
- 节点宽高、字体、间距和颜色使用临时网页参数。缺少预制体中的单元尺寸和视图配置时，不宣称像素一致。
- 没有真实的账号余额、持有数量或科技进度；相应字段显示未接入，提交按钮禁用。

## 明文资产导入

`tools/import_resources.py` 可读取路径完整的已导出 `*.prefab.json` 和图片。预制体导入保留父子关系、锚点、位置、尺寸、缩放、文本样式和图片引用，并将 64 位对象 ID 转成字符串，避免 JavaScript 精度丢失。

读取到预制体仅代表布局数据已导入。其外部对象引用、实际图片文件和网页视觉转换仍需检查，不能直接把资源状态等同于还原完成。
