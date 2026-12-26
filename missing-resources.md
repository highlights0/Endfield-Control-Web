# 第一批缺失的 UI 资源

范围为主 UI、角色和工业计划，不包含背包、地图、角色战斗技能图标或音频。这是网页还原所需的明文资产清单。

**当前已收到下列九份根预制体的 JSON。无需重复提供同一格式的文件。** 尚缺的是保留原始对象身份和外部文件表的引用信息，以及实际图片/字体数据；详见 [资源与还原边界](resources.md)。下表保留原始资产路径对照。

## 页面根预制体

以下路径相对 `Assets/Beyond/DynamicAssets/Gameplay/UI/`：

| 页面 | 通用预制体 |
|---|---|
| 主界面 | `Prefabs/MainHud/MainHudPanel.prefab` |
| 快捷菜单 | `Prefabs/MainHud/QuickMenuPanel.prefab` |
| 角色总览 | `Prefabs/CharInfo/CharInfoPanel.prefab` |
| 角色升级 | `Prefabs/CharInfo/CharUpgradePanel.prefab` |
| 角色武器 | `Prefabs/CharInfo/CharInfoWeaponPanel.prefab` |
| 角色装备 | `Prefabs/CharInfo/CharInfoEquipPanel.prefab` |
| 角色潜能 | `Prefabs/CharInfo/CharInfoPotentialPanel.prefab` |
| 角色档案 | `Prefabs/CharInfo/CharInfoProfilePanel.prefab` |
| 工业计划 | `Prefabs/FacTech/FacTechTreePanel.prefab` |

PC 变体是在 `Panel` 后添加 `_PC`，例如 `MainHudPanel_PC.prefab`。PC 安装资源有对应变体时优先提供；没有时提供通用版本即可。当前已有路径目录确认列出了上表通用版本，未列出这九项的 PC 变体，但这不能证明 PC 安装资源中不存在变体。

可提供带完整对象与引用的 `.prefab.json` 明文导出，保留 GameObject、RectTransform、布局组、控件配置、颜色、文本与图片引用；仅有名字或路径的清单不能还原布局。页面引用的子控件预制体也需要一并保留。

## 图片与字体

- 主菜单：对应功能入口按钮和相关背景，不包括小地图、战斗技能按钮。
- 角色：`Sprites/CharRoundIcon` 中角色头像，`Sprites/CharInfo` 中页签与公共控件；平面立绘位于 `Sprites/CharacterPortrait`，可后补。
- 工业计划：`Sprites/Factory/TechIcon` 中节点图标，以及页面实际引用的公共装饰。科技图标与角色战斗技能图标是两类资源。
- 公共控件：上述预制体实际引用的边框、按钮、背景、分隔线等；若来自图集，需要实际纹理与 Sprite 切片信息。
- 中文字体：`Assets/Beyond/InitialAssets/UI/Fonts/DefaultFont_I18N.asset` 及其中文字体引用、字形图集；只有字体配置 JSON 不足以还原字形。如有可供网页使用的原字体文件，可一并提供。

已知图片与字体的原始路径逐项列在 [required-assets.json](required-assets.json)。图片目录中可能含多个页面共用的装饰；清单不表示其中每个文件都已经证明为必需，最终依赖要以根预制体引用为准。

## 当前已经有的材料

页面 Lua、中文文本表、角色数值及工业科技节点关系已经存在，不需要再次提供。当前缺的是所列页面的实际布局与视觉资源。

可将明文导出按原始目录结构放在 `local/ui-assets/`，其中 `Assets/Beyond/...` 或 `gameplay/ui/...` 资产路径需保留，便于区分同名资源。网页导入方式见 README。
